import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.16";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

const ORG_ID = "6070dc4b-5c5e-402c-911b-735cb754d241";
const ALLOWED_ROLES = new Set([
  "Administrateur", "Direction", "Comptable", "RH", "Caissier",
  "Commercial", "Technicien", "Formateur", "Magasinier",
]);
const isAdminRole = (role: unknown) => role === "Administrateur" || role === "Super Administrateur";

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return respond(405, { error: "Méthode non autorisée." });

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) {
    console.error("Configuration Supabase manquante pour sib-invite-user.");
    return respond(500, { error: "Le service d'invitation n'est pas configuré." });
  }

  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token || token === authHeader) return respond(401, { error: "Connexion administrateur requise." });

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const adminClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userResult, error: userError } = await userClient.auth.getUser(token);
  if (userError || !userResult.user) return respond(401, { error: "Session invalide ou expirée." });
  const actor = userResult.user;

  let payload: Record<string, unknown>;
  try { payload = await req.json(); } catch { return respond(400, { error: "Corps JSON invalide." }); }

  // Invitation acceptance: only the invited account can activate its own
  // pending membership, and only after the invitation link established a session.
  if (payload.action === "activate") {
    // Seuls les comptes explicitement marqués comme invitation en attente
    // peuvent activer leur appartenance eux-mêmes. Un membre désactivé ne
    // peut pas contourner la décision de l'administrateur avec cette action.
    if (String(actor.app_metadata?.organization_id || "") !== ORG_ID || actor.app_metadata?.sib_invitation_pending !== true) {
      return respond(403, { error: "Aucune invitation SIB en attente n'est associée à ce compte. Contactez un administrateur pour rétablir l'accès." });
    }
    const { data: pendingMembership, error: pendingError } = await adminClient
      .from("organization_memberships")
      .select("role, active")
      .eq("organization_id", ORG_ID)
      .eq("user_id", actor.id)
      .maybeSingle();
    if (pendingError) {
      console.error("Impossible de vérifier l'invitation SIB:", pendingError.message);
      return respond(500, { error: "Impossible de vérifier l'invitation." });
    }
    if (!pendingMembership) return respond(403, { error: "Aucune invitation SIB n'est associée à ce compte." });
    // Consommer le marqueur serveur AVANT toute activation. Si cette écriture échoue,
    // l'appartenance reste inactive et ne peut pas être réactivée par une nouvelle tentative.
    const nextAppMetadata = { ...(actor.app_metadata || {}) };
    delete nextAppMetadata.sib_invitation_pending;
    const { error: metadataError } = await adminClient.auth.admin.updateUserById(actor.id, { app_metadata: nextAppMetadata });
    if (metadataError) {
      console.error("Impossible de consommer le marqueur d'invitation SIB:", metadataError.message);
      return respond(500, { error: "Invitation vérifiée, mais son statut sécurisé n'a pas pu être consommé. L'accès reste inchangé; contactez l'administrateur." });
    }
    if (pendingMembership.active === true) return respond(200, { ok: true, alreadyActive: true });
    const { data: updatedMembership, error: activateError } = await adminClient
      .from("organization_memberships")
      .update({ active: true, deactivated_at: null })
      .eq("organization_id", ORG_ID)
      .eq("user_id", actor.id)
      .eq("active", false)
      .select("user_id")
      .maybeSingle();
    if (activateError || !updatedMembership) {
      console.error("Échec de l'activation de l'appartenance SIB:", activateError?.message || "aucune ligne mise à jour");
      return respond(500, { error: "Statut d'invitation consommé, mais l'activation SIB a échoué. Le compte est conservé; contactez l'administrateur pour terminer l'activation." });
    }
    return respond(200, { ok: true, message: "Compte SIB activé." });
  }

  const { data: membership, error: membershipError } = await adminClient
    .from("organization_memberships")
    .select("role, active")
    .eq("organization_id", ORG_ID)
    .eq("user_id", actor.id)
    .maybeSingle();
  if (membershipError) {
    console.error("Impossible de vérifier le rôle de l'administrateur:", membershipError.message);
    return respond(500, { error: "Impossible de vérifier les autorisations." });
  }
  if (!membership || membership.active !== true) {
    return respond(403, { error: "Un membre SIB actif doit être connecté." });
  }

  // Communication interne : tous les membres actifs peuvent consulter
  // l'annuaire minimal de leur organisation, sans accès aux opérations admin.
  if (payload.action === "list_active_members") {
    const { data: activeMemberships, error: activeListError } = await adminClient
      .from("organization_memberships")
      .select("user_id, role, created_at")
      .eq("organization_id", ORG_ID)
      .eq("active", true)
      .order("created_at", { ascending: true });
    if (activeListError) {
      console.error("Impossible de charger les membres actifs pour la communication:", activeListError.message);
      return respond(500, { error: "Impossible de charger les membres actifs de l’organisation." });
    }
    const authUsers: Record<string, any> = {};
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: 100 });
      if (error) {
        console.error("Impossible de charger les noms des membres actifs:", error.message);
        return respond(500, { error: "Impossible de charger les profils des membres actifs." });
      }
      for (const user of data.users || []) authUsers[user.id] = user;
      if (!data.users || data.users.length < 100) break;
    }
    const members = (activeMemberships || []).map((item: any) => {
      const authUser = authUsers[item.user_id];
      const metadata = authUser?.user_metadata || {};
      const fullName = String(metadata.full_name || metadata.name || "").trim();
      const emailName = String(authUser?.email || "").split("@")[0];
      return {
        user_id: item.user_id,
        role: item.role,
        full_name: fullName || [metadata.first_name, metadata.last_name].filter(Boolean).join(" ").trim() || emailName || "Utilisateur"
      };
    });
    return respond(200, { ok: true, members });
  }

  const { data: mfaAllowed, error: mfaError } = await userClient.rpc("sib_mfa_aal2_guard");
  if (mfaError) {
    console.error("SIB user administration MFA verification failed:", mfaError.message);
    return respond(503, { error: "Vérification MFA indisponible. Réessayez." });
  }
  if (mfaAllowed !== true) return respond(403, { error: "Une vérification MFA (code TOTP) est requise pour gérer les utilisateurs." });

  if (!isAdminRole(membership.role)) {
    return respond(403, { error: "Seul un administrateur SIB actif peut gérer les utilisateurs." });
  }
  const actorIsSuperAdmin = membership.role === "Super Administrateur";

  // Retrait d'une appartenance SIB uniquement : le compte Auth et l'historique métier sont conservés.
  if (payload.action === "remove_membership") {
    const targetUserId = typeof payload.user_id === "string" ? payload.user_id.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetUserId)) return respond(400, { error: "Identifiant utilisateur invalide." });
    if (targetUserId === actor.id) return respond(400, { error: "Vous ne pouvez pas supprimer votre propre accès." });
    const { data: target, error: targetError } = await adminClient.from("organization_memberships").select("user_id, role, active").eq("organization_id", ORG_ID).eq("user_id", targetUserId).maybeSingle();
    if (targetError) return respond(500, { error: "Impossible de vérifier l'utilisateur ciblé." });
    if (!target) return respond(404, { error: "Aucune appartenance SIB trouvée pour cet utilisateur." });
    if (target.role === "Super Administrateur") return respond(403, { error: "Le compte Super Administrateur principal est protégé." });
    if (target.active && target.role === "Administrateur") {
      const { count, error: countError } = await adminClient.from("organization_memberships").select("user_id", { count: "exact", head: true }).eq("organization_id", ORG_ID).eq("active", true).in("role", ["Administrateur", "Super Administrateur"]);
      if (countError) return respond(500, { error: "Impossible de vérifier le nombre d'administrateurs actifs." });
      if ((count || 0) <= 1) return respond(409, { error: "Impossible de retirer le dernier administrateur actif." });
    }
    const { data: removed, error: removeError } = await adminClient.from("organization_memberships").delete().eq("organization_id", ORG_ID).eq("user_id", targetUserId).select("user_id").maybeSingle();
    if (removeError || !removed) return respond(500, { error: "L'appartenance SIB n'a pas pu être supprimée." });
    const { data: targetAuth, error: authLookupError } = await adminClient.auth.admin.getUserById(targetUserId);
    if (!authLookupError && targetAuth.user && String(targetAuth.user.app_metadata?.organization_id || "") === ORG_ID) {
      const nextMetadata = { ...(targetAuth.user.app_metadata || {}) };
      delete nextMetadata.organization_id;
      delete nextMetadata.sib_invitation_pending;
      const { error: metadataError } = await adminClient.auth.admin.updateUserById(targetUserId, { app_metadata: nextMetadata });
      if (metadataError) console.error("Appartenance retirée mais nettoyage des métadonnées impossible:", metadataError.message);
    }
    return respond(200, { ok: true, membershipRemoved: true, message: "Accès SIB retiré. Compte Supabase et historique conservés." });
  }

  // Le rôle Super Administrateur est réservé au compte principal et ne peut pas être attribué ici.
  if (payload.action === "update_role") {
    const targetUserId = typeof payload.user_id === "string" ? payload.user_id.trim() : "";
    const nextRole = typeof payload.role === "string" ? payload.role : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetUserId)) return respond(400, { error: "Identifiant utilisateur invalide." });
    if (targetUserId === actor.id) return respond(400, { error: "Vous ne pouvez pas modifier votre propre rôle." });
    if (!ALLOWED_ROLES.has(nextRole)) return respond(400, { error: "Ce rôle n'est pas attribuable depuis la gestion courante." });
    const { data: target, error: targetError } = await adminClient.from("organization_memberships").select("user_id, role, active").eq("organization_id", ORG_ID).eq("user_id", targetUserId).maybeSingle();
    if (targetError) return respond(500, { error: "Impossible de vérifier l'utilisateur ciblé." });
    if (!target) return respond(404, { error: "Aucune appartenance SIB trouvée pour cet utilisateur." });
    if (target.role === "Super Administrateur") return respond(403, { error: "Le compte Super Administrateur principal est protégé." });
    if (!target.active) return respond(409, { error: "Réactivez le compte avant de modifier son rôle." });
    const { data: changed, error: updateError } = await adminClient.from("organization_memberships").update({ role: nextRole }).eq("organization_id", ORG_ID).eq("user_id", targetUserId).eq("role", target.role).select("user_id").maybeSingle();
    if (updateError || !changed) return respond(500, { error: "La modification du rôle n'a pas pu être enregistrée." });
    return respond(200, { ok: true, user_id: targetUserId, role: nextRole, message: "Rôle mis à jour." });
  }

  // Reset sécurisé : seul un administrateur SIB actif peut changer le mot de passe Auth d'un membre.
  if (payload.action === "reset_password") {
    const targetUserId = typeof payload.user_id === "string" ? payload.user_id.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i.test(targetUserId)) return respond(400, { error: "Identifiant utilisateur invalide." });
    if (targetUserId === actor.id) return respond(400, { error: "Pour votre propre compte, utilisez la fonction de changement de mot de passe." });
    const { data: target, error: targetError } = await adminClient.from("organization_memberships").select("user_id, active, role").eq("organization_id", ORG_ID).eq("user_id", targetUserId).maybeSingle();
    if (targetError) return respond(500, { error: "Impossible de vérifier l'appartenance SIB de l'utilisateur." });
    if (!target) return respond(404, { error: "Aucune appartenance SIB trouvée pour cet utilisateur." });
    if (target.active !== true) return respond(409, { error: "Cet utilisateur est désactivé. Réactivez son accès avant de réinitialiser son mot de passe." });
    if (target.role === "Super Administrateur" && !actorIsSuperAdmin) return respond(403, { error: "Seul le Super Administrateur peut gérer ce compte." });
    const { data: targetAuth, error: targetAuthError } = await adminClient.auth.admin.getUserById(targetUserId);
    if (targetAuthError || !targetAuth.user) return respond(404, { error: "Le compte Auth Supabase de cet utilisateur est introuvable." });
    const recipient = String(targetAuth.user.email || "").trim();
    if (!recipient) return respond(409, { error: "Aucune adresse e-mail n'est associée à ce compte. Le mot de passe n'a pas été modifié." });
    const smtpHost = Deno.env.get("SMTP_HOST");
    const smtpPort = Number(Deno.env.get("SMTP_PORT") || "587");
    const smtpUser = Deno.env.get("SMTP_USER");
    const smtpPass = Deno.env.get("SMTP_PASS");
    const smtpFrom = Deno.env.get("SMTP_FROM");
    if (!smtpHost || !smtpUser || !smtpPass || !smtpFrom || !Number.isFinite(smtpPort)) {
      console.error("Configuration SMTP incomplète pour la réinitialisation.");
      return respond(500, { error: "L'envoi d'e-mail n'est pas configuré. Le mot de passe n'a pas été modifié." });
    }
    // Do not generate, store or transmit a temporary password.
    // The account's current password remains valid until the user follows this
    // single-use recovery link and chooses a replacement in the application.
    const { data: recoveryData, error: recoveryError } = await adminClient.auth.admin.generateLink({
      type: "recovery",
      email: recipient,
    });
    const recoveryLink = recoveryData?.properties?.action_link;
    if (recoveryError || !recoveryLink) {
      console.error("Génération du lien de récupération impossible:", recoveryError?.message || "lien absent");
      return respond(500, { error: "Supabase n'a pas pu générer le lien sécurisé. Le mot de passe actuel n'a pas été modifié." });
    }
    const safeRecoveryLink = String(recoveryLink).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
    })[ch] || ch);
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
        connectionTimeout: 12000,
        greetingTimeout: 12000,
        socketTimeout: 20000,
      });
      await transporter.sendMail({
        from: smtpFrom,
        to: recipient,
        subject: "Lien sécurisé de réinitialisation — SIB Gestion",
        text: [
          "Bonjour" + (String(targetAuth.user.user_metadata?.full_name || targetAuth.user.user_metadata?.name || "").trim() ? " " + String(targetAuth.user.user_metadata?.full_name || targetAuth.user.user_metadata?.name).trim() : "") + ",",
          "",
          "Un administrateur SIB a demandé la réinitialisation du mot de passe de votre compte.",
          "Ouvrez le lien sécurisé ci-dessous pour choisir un nouveau mot de passe :",
          "",
          recoveryLink,
          "",
          "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message et contactez l'administrateur SIB.",
          "",
          "Soritech Innov Business (SIB)",
          "INNOVER • DÉVELOPPER • CONNECTER",
        ].join("\n"),
        html: `<div style="font-family:Arial,sans-serif;color:#071A36;max-width:600px;margin:auto;padding:24px"><h2 style="color:#0057B9">SIB Gestion</h2><p>Bonjour ${String(targetAuth.user.user_metadata?.full_name || targetAuth.user.user_metadata?.name || "").trim().replace(/[&<>"]/g, "")},</p><p>Un administrateur SIB a demandé la réinitialisation du mot de passe de votre compte.</p><p>Utilisez ce lien sécurisé pour choisir votre nouveau mot de passe :</p><p style="margin:24px 0"><a href="${safeRecoveryLink}" style="display:inline-block;background:#0057B9;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Choisir un nouveau mot de passe</a></p><p>Si vous n'êtes pas à l'origine de cette demande, ignorez ce message et contactez l'administrateur SIB.</p><hr><p style="color:#0057B9;font-weight:bold">Soritech Innov Business (SIB)</p><small>INNOVER • DÉVELOPPER • CONNECTER</small></div>`,
      });
      await transporter.close();
    } catch (mailError) {
      console.error("Envoi du lien de récupération SMTP impossible:", mailError instanceof Error ? mailError.message : String(mailError));
      return respond(502, { error: "Le lien de récupération a été généré mais l'e-mail n'a pas pu être envoyé. Le mot de passe actuel n'a pas été modifié. Vérifiez la configuration SMTP puis recommencez." });
    }
    return respond(200, { ok: true, user_id: targetUserId, emailSent: true, message: "Un lien sécurisé de réinitialisation a été envoyé par e-mail." });
  }

  // Désactivation réversible : conserver le compte Auth et ses données.
  // La suppression définitive d'un compte n'est jamais déclenchée par cette action.
  if (payload.action === "deactivate") {
    const targetUserId = typeof payload.user_id === "string" ? payload.user_id.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetUserId)) {
      return respond(400, { error: "Identifiant utilisateur invalide." });
    }
    if (targetUserId === actor.id) {
      return respond(400, { error: "Vous ne pouvez pas désactiver votre propre compte administrateur." });
    }

    const { data: target, error: targetError } = await adminClient
      .from("organization_memberships")
      .select("user_id, role, active")
      .eq("organization_id", ORG_ID)
      .eq("user_id", targetUserId)
      .maybeSingle();
    if (targetError) return respond(500, { error: "Impossible de vérifier l'utilisateur ciblé." });
    if (!target) return respond(404, { error: "Aucune appartenance SIB trouvée pour cet utilisateur." });
    if (target.role === "Super Administrateur" && !actorIsSuperAdmin) return respond(403, { error: "Seul le Super Administrateur peut gérer ce compte." });
    // Une ancienne invitation ne doit jamais permettre une réactivation après désactivation.
    const { data: targetAuth, error: targetAuthError } = await adminClient.auth.admin.getUserById(targetUserId);
    if (targetAuthError) return respond(500, { error: "Impossible de vérifier les métadonnées sécurisées de l'utilisateur." });
    if (targetAuth.user?.app_metadata?.sib_invitation_pending === true) {
      const safeMetadata = { ...(targetAuth.user.app_metadata || {}) };
      delete safeMetadata.sib_invitation_pending;
      const { error: clearPendingError } = await adminClient.auth.admin.updateUserById(targetUserId, { app_metadata: safeMetadata });
      if (clearPendingError) return respond(500, { error: "Impossible de sécuriser le statut d'invitation. La désactivation n'a pas été poursuivie." });
    }
    if (target.active !== true) return respond(200, { ok: true, alreadyInactive: true, message: "L'utilisateur est déjà désactivé." });

    if (target.role === "Administrateur") {
      const { data: admins, error: adminsError } = await adminClient
        .from("organization_memberships")
        .select("user_id")
        .eq("organization_id", ORG_ID)
        .in("role", ["Administrateur", "Super Administrateur"])
        .eq("active", true);
      if (adminsError) return respond(500, { error: "Impossible de vérifier les administrateurs actifs." });
      if ((admins || []).filter((item: any) => item.user_id !== targetUserId).length === 0) {
        return respond(409, { error: "Impossible de désactiver le dernier administrateur actif de SIB." });
      }
    }

    const { data: changed, error: deactivateError } = await adminClient
      .from("organization_memberships")
      .update({ active: false, deactivated_at: new Date().toISOString() })
      .eq("organization_id", ORG_ID)
      .eq("user_id", targetUserId)
      .eq("active", true)
      .select("user_id")
      .maybeSingle();
    if (deactivateError || !changed) {
      console.error("Échec de la désactivation d'une appartenance SIB:", deactivateError?.message || "aucune ligne mise à jour");
      return respond(500, { error: "Désactivation impossible. Le compte Auth et les données n'ont pas été supprimés." });
    }
    return respond(200, { ok: true, message: "Accès SIB désactivé. Le compte Auth et ses données sont conservés." });
  }

  // Réactivation réservée à un administrateur SIB actif. Le compte Auth existant est réutilisé.
  if (payload.action === "reactivate") {
    const targetUserId = typeof payload.user_id === "string" ? payload.user_id.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetUserId)) {
      return respond(400, { error: "Identifiant utilisateur invalide." });
    }
    const { data: target, error: targetError } = await adminClient
      .from("organization_memberships")
      .select("user_id, active")
      .eq("organization_id", ORG_ID)
      .eq("user_id", targetUserId)
      .maybeSingle();
    if (targetError) return respond(500, { error: "Impossible de vérifier l'utilisateur ciblé." });
    if (!target) return respond(404, { error: "Aucune appartenance SIB trouvée pour cet utilisateur." });
    if (target.role === "Super Administrateur" && !actorIsSuperAdmin) return respond(403, { error: "Seul le Super Administrateur peut gérer ce compte." });
    if (target.active === true) return respond(200, { ok: true, alreadyActive: true, message: "L'utilisateur est déjà actif." });
    const { data: changed, error: reactivateError } = await adminClient
      .from("organization_memberships")
      .update({ active: true, deactivated_at: null })
      .eq("organization_id", ORG_ID)
      .eq("user_id", targetUserId)
      .eq("active", false)
      .select("user_id")
      .maybeSingle();
    if (reactivateError || !changed) {
      console.error("Échec de la réactivation d'une appartenance SIB:", reactivateError?.message || "aucune ligne mise à jour");
      return respond(500, { error: "Réactivation impossible. Le compte Auth et ses données sont conservés." });
    }
    return respond(200, { ok: true, message: "Accès SIB réactivé. Le compte Auth et ses données sont conservés." });
  }

  // Renvoyer une invitation uniquement à un compte SIB réellement en attente.
  if (payload.action === "resend_invitation") {
    const targetUserId = typeof payload.user_id === "string" ? payload.user_id.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetUserId)) return respond(400, { error: "Identifiant utilisateur invalide." });
    const { data: target, error: targetError } = await adminClient
      .from("organization_memberships").select("user_id, role, active")
      .eq("organization_id", ORG_ID).eq("user_id", targetUserId).maybeSingle();
    if (targetError) return respond(500, { error: "Impossible de vérifier l'invitation ciblée." });
    if (!target) return respond(404, { error: "Aucune appartenance SIB trouvée pour cet utilisateur." });
    if (target.active === true) return respond(409, { error: "Ce compte est déjà actif. Aucun nouvel e-mail n'est nécessaire." });
    const { data: authTarget, error: authTargetError } = await adminClient.auth.admin.getUserById(targetUserId);
    if (authTargetError || !authTarget.user) return respond(404, { error: "Compte Auth Supabase introuvable." });
    const pending = authTarget.user.app_metadata?.sib_invitation_pending === true &&
      !!authTarget.user.invited_at && !authTarget.user.email_confirmed_at && !authTarget.user.last_sign_in_at;
    if (!pending) return respond(409, { error: "Ce compte n'est plus une invitation en attente. Utilisez Activer pour un compte désactivé." });
    const email = String(authTarget.user.email || "").trim().toLowerCase();
    if (!email) return respond(400, { error: "Aucune adresse e-mail n'est associée à cette invitation." });
    const { data: org, error: orgError } = await adminClient.from("organizations").select("id, name").eq("id", ORG_ID).maybeSingle();
    if (orgError || !org) return respond(500, { error: "Organisation SIB introuvable." });
    const metadata = authTarget.user.user_metadata || {};
    const redirectTo = Deno.env.get("SIB_AUTH_REDIRECT_URL");
    const { data: resent, error: resendError } = await adminClient.auth.admin.inviteUserByEmail(email, {
      data: { ...metadata, organization_id: ORG_ID, organization_name: org.name, sib_invitation_pending: true },
      ...(redirectTo ? { redirectTo } : {}),
    });
    if (resendError || !resent.user) {
      console.error("Renvoi de l'invitation SIB impossible:", resendError?.message || "aucun compte retourné");
      return respond(400, { error: "Supabase n'a pas pu renvoyer l'invitation : " + (resendError?.message || "réponse invalide") });
    }
    const safeMetadata = { ...(resent.user.app_metadata || {}), organization_id: ORG_ID, sib_invitation_pending: true };
    const { error: metadataError } = await adminClient.auth.admin.updateUserById(targetUserId, { app_metadata: safeMetadata });
    if (metadataError) {
      console.error("Marqueur d'invitation non confirmé après renvoi:", metadataError.message);
      return respond(500, { error: "L'e-mail a été renvoyé, mais le statut sécurisé de l'invitation n'a pas pu être vérifié." });
    }
    return respond(200, { ok: true, message: "Nouvel e-mail d'invitation envoyé." });
  }

  if (payload.action === "list") {
    const { data: memberships, error: listError } = await adminClient.from("organization_memberships").select("user_id, role, active, created_at").eq("organization_id", ORG_ID).order("created_at", { ascending: true });
    if (listError) return respond(500, { error: "Impossible de charger les adhésions utilisateurs." });
    const authUsers: Record<string, any> = {};
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: 100 });
      if (error) return respond(500, { error: "Impossible de charger les comptes Auth Supabase." });
      for (const user of data.users || []) authUsers[user.id] = user;
      if (!data.users || data.users.length < 100) break;
    }
    const users = (memberships || []).map((m: any) => {
      const u = authUsers[m.user_id]; const meta = u?.user_metadata || {}; const email = String(u?.email || "").toLowerCase();
      const fullName = String(meta.full_name || meta.name || "").trim(); const parts = fullName.split(/\s+/).filter(Boolean);
      return { id: m.user_id, pn: meta.first_name || parts[0] || email.split("@")[0] || "Utilisateur", nm: meta.last_name || parts.slice(1).join(" "), nom: fullName || email.split("@")[0] || "Utilisateur", mail: email, login: email, role: m.role, actif: m.active === true, invitationPending: m.active !== true && !!u?.invited_at && !u?.last_sign_in_at, mc: false, cloudAuth: true, last: u?.last_sign_in_at || null, cr: m.created_at || u?.created_at || null };
    });
    return respond(200, { ok: true, users });
  }

  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const fullName = typeof payload.full_name === "string" ? payload.full_name.trim().slice(0, 160) : "";
  const role = typeof payload.role === "string" ? payload.role : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return respond(400, { error: "Une adresse e-mail valide est obligatoire." });
  if (!fullName) return respond(400, { error: "Le nom complet est obligatoire." });
  if (!ALLOWED_ROLES.has(role)) return respond(400, { error: "Rôle SIB invalide." });

  const { data: organization, error: orgError } = await adminClient
    .from("organizations").select("id, name").eq("id", ORG_ID).maybeSingle();
  if (orgError || !organization) return respond(500, { error: "Organisation SIB introuvable." });

  const redirectTo = Deno.env.get("SIB_AUTH_REDIRECT_URL");
  const { data: invited, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName, organization_id: ORG_ID, organization_name: organization.name, sib_invitation_pending: true },
    ...(redirectTo ? { redirectTo } : {}),
  });
  if (inviteError || !invited.user) {
    const msg = inviteError?.message || "Invitation non créée.";
    const isExistingAccount = /already\s+(?:been\s+)?registered|already\s+exists|user\s+already|already\s+has\s+an\s+account/i.test(msg);
    if (!isExistingAccount) {
      console.error("Invitation Supabase refusée:", msg);
      return respond(400, { error: "Invitation refusée par Supabase Auth : " + msg.slice(0, 240) });
    }

    // Compte Auth existant : le rattacher à SIB au lieu d'exiger une seconde invitation.
    // Recherche exacte par e-mail, en parcourant les pages Auth pour éviter un faux négatif.
    let existingUser: any = null;
    for (let page = 1; page <= 20; page++) {
      const { data: pageData, error: pageError } = await adminClient.auth.admin.listUsers({ page, perPage: 100 });
      if (pageError) {
        console.error("Recherche du compte Auth existant impossible:", pageError.message);
        return respond(500, { error: "Le compte existe déjà, mais sa recherche a échoué. Réessayez ou vérifiez Supabase Auth." });
      }
      existingUser = (pageData.users || []).find((u: any) => String(u.email || "").trim().toLowerCase() === email) || null;
      if (existingUser || !pageData.users || pageData.users.length < 100) break;
    }
    if (!existingUser) {
      return respond(409, { error: "Supabase signale un compte existant, mais il n'a pas été retrouvé par e-mail. Vérifiez l'adresse et les utilisateurs dans Supabase Auth." });
    }

    const { data: priorMembership, error: priorMembershipError } = await adminClient
      .from("organization_memberships")
      .select("user_id, role, active")
      .eq("organization_id", ORG_ID)
      .eq("user_id", existingUser.id)
      .maybeSingle();
    if (priorMembershipError) {
      console.error("Vérification du rattachement existant impossible:", priorMembershipError.message);
      return respond(500, { error: "Le compte existe, mais son appartenance SIB n'a pas pu être vérifiée." });
    }
    if (priorMembership) {
      return respond(409, { error: priorMembership.active === true
        ? "Ce compte est déjà rattaché à SIB Gestion. Il apparaît peut-être sous une autre adresse ou un autre filtre dans la liste des utilisateurs."
        : "Ce compte est déjà rattaché à SIB Gestion, mais son accès est désactivé. Utilisez l'action Réactiver dans la gestion des utilisateurs." });
    }

    // Nettoyer tout ancien marqueur d'invitation avant de créer une appartenance active.
    const existingAppMetadata = { ...(existingUser.app_metadata || {}), organization_id: ORG_ID };
    delete existingAppMetadata.sib_invitation_pending;
    const { error: metadataError } = await adminClient.auth.admin.updateUserById(existingUser.id, {
      app_metadata: existingAppMetadata,
    });
    if (metadataError) {
      console.error("Mise à jour des métadonnées du compte existant impossible:", metadataError.message);
      return respond(500, { error: "Le compte existe, mais sa préparation pour SIB a échoué. Aucun rattachement n'a été créé." });
    }

    const { error: attachError } = await adminClient
      .from("organization_memberships")
      .insert({ organization_id: ORG_ID, user_id: existingUser.id, role, active: true });
    if (attachError) {
      console.error("Rattachement du compte Auth existant impossible:", attachError.message);
      return respond(500, { error: "Le compte Supabase est conservé, mais le rattachement SIB a échoué. Vérifiez l'appartenance dans Supabase avant de réessayer." });
    }

    return respond(200, {
      ok: true,
      attachedExistingAccount: true,
      message: "Compte Supabase existant rattaché à SIB Gestion. Aucun nouvel e-mail d'invitation n'est nécessaire : l'utilisateur peut se connecter avec ses identifiants existants.",
      email,
      role,
    });
  }

  // Authorization markers belong in app_metadata, which the user cannot edit.
  // user_metadata is user-editable and must never authorize invitation activation.
  const { error: invitationMetadataError } = await adminClient.auth.admin.updateUserById(invited.user.id, {
    app_metadata: { ...(invited.user.app_metadata || {}), organization_id: ORG_ID, sib_invitation_pending: true },
  });
  if (invitationMetadataError) {
    console.error("Compte invité conservé, mais marqueur d’invitation sécurisé impossible à enregistrer:", invitationMetadataError.message);
    return respond(500, { error: "Invitation envoyée et compte conservé, mais son statut sécurisé n’a pas pu être initialisé. Corrigez le compte dans Supabase avant de poursuivre." });
  }

  const { error: addMembershipError } = await adminClient
    .from("organization_memberships")
    .insert({ organization_id: ORG_ID, user_id: invited.user.id, role, active: false });
  if (addMembershipError) {
    // Ne jamais supprimer automatiquement un compte Auth déjà créé :
    // la conservation du compte est indépendante de l'échec du rattachement.
    // Un administrateur peut corriger l'appartenance sans perdre le compte invité.
    console.error("Échec du rattachement après invitation; compte Auth conservé:", addMembershipError.message);
    return respond(500, {
      error: "Invitation créée, mais rattachement SIB impossible. Le compte Supabase est conservé. Corrigez l'appartenance dans Supabase avant de relancer l'invitation."
    });
  }

  return respond(200, {
    ok: true,
    message: "Invitation envoyée. L'utilisateur doit ouvrir le lien reçu par e-mail pour activer son compte.",
    email,
    role,
  });
});
