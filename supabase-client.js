/* SIB Gestion — shared Supabase client and organization context.
 * Include after supabase-config.js and before any code that uses window.SIBCloud.
 * Browser-safe values only: URL + publishable/anon key. Never use service_role.
 */
(function () {
  "use strict";
  const config = window.SIB_SUPABASE_CONFIG || {};
  const ready = !!(
    window.supabase &&
    typeof window.supabase.createClient === "function" &&
    /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.url || "") &&
    config.publishableKey &&
    !String(config.publishableKey).startsWith("REMPLACER_")
  );

  const SESSION_POLICY_KEY = "sib-session-policy-v1";
  const SESSION_IDLE_LIMIT_MS = 30 * 60 * 1000;
  const SESSION_MAX_LIMIT_MS = 12 * 60 * 60 * 1000;
  let sessionPolicyTimer = null;

  function readSessionPolicy() {
    try {
      const value = JSON.parse(localStorage.getItem(SESSION_POLICY_KEY) || "null");
      return value && Number.isFinite(value.startedAt) && Number.isFinite(value.lastActivityAt)
        ? value : null;
    } catch (_) { return null; }
  }

  function writeSessionPolicy(policy) {
    try { localStorage.setItem(SESSION_POLICY_KEY, JSON.stringify(policy)); } catch (_) {}
  }

  function clearSessionPolicy() {
    try { localStorage.removeItem(SESSION_POLICY_KEY); } catch (_) {}
    if (sessionPolicyTimer) window.clearTimeout(sessionPolicyTimer);
    sessionPolicyTimer = null;
  }

  function sessionPolicyExpired(policy, now) {
    return !policy || now - policy.startedAt >= SESSION_MAX_LIMIT_MS ||
      now - policy.lastActivityAt >= SESSION_IDLE_LIMIT_MS;
  }

  function initializeSessionPolicy(session, freshLogin) {
    if (!session?.user?.id) return false;
    const now = Date.now();
    let policy = readSessionPolicy();
    // A policy may only be created by an explicit successful password login.
    // Never recreate it during session restoration: doing so would let a page
    // refresh bypass the inactivity timeout after Supabase restores its token.
    if (freshLogin) {
      policy = { userId: session.user.id, startedAt: now, lastActivityAt: now };
      writeSessionPolicy(policy);
    } else if (!policy || policy.userId !== session.user.id) {
      // Compatibilité avec les sessions Supabase déjà ouvertes avant l'ajout
      // de cette politique, ou dont le stockage local a été nettoyé.
      // La session Supabase persistante reste l'autorité d'authentification :
      // on initialise une politique à la restauration au lieu de déconnecter
      // l'utilisateur au simple rechargement de la page.
      policy = { userId: session.user.id, startedAt: now, lastActivityAt: now };
      writeSessionPolicy(policy);
    }
    if (sessionPolicyExpired(policy, now)) {
      clearSessionPolicy();
      return false;
    }
    scheduleSessionExpiry(policy);
    return true;
  }

  function scheduleSessionExpiry(policy) {
    if (sessionPolicyTimer) window.clearTimeout(sessionPolicyTimer);
    const now = Date.now();
    const remainingIdle = SESSION_IDLE_LIMIT_MS - (now - policy.lastActivityAt);
    const remainingAbsolute = SESSION_MAX_LIMIT_MS - (now - policy.startedAt);
    const delay = Math.max(1, Math.min(remainingIdle, remainingAbsolute));
    sessionPolicyTimer = window.setTimeout(async () => {
      const current = readSessionPolicy();
      if (sessionPolicyExpired(current, Date.now())) {
        clearSessionPolicy();
        if (client) {
          try { await client.auth.signOut({ scope: "local" }); } catch (_) {}
        }
      } else if (current) {
        scheduleSessionExpiry(current);
      }
    }, delay);
  }

  let lastActivityWrite = 0;
  function recordSessionActivity() {
    const now = Date.now();
    if (now - lastActivityWrite < 15000) return;
    const policy = readSessionPolicy();
    if (!policy) return;
    if (sessionPolicyExpired(policy, now)) return;
    policy.lastActivityAt = now;
    lastActivityWrite = now;
    writeSessionPolicy(policy);
    scheduleSessionExpiry(policy);
  }

  // Garantir l'enregistrement de la dernière activité avant une actualisation ou un changement d'onglet.
  function persistActivityBeforeLeave() {
    const now = Date.now();
    const policy = readSessionPolicy();
    if (!policy || sessionPolicyExpired(policy, now)) return;
    policy.lastActivityAt = now;
    lastActivityWrite = now;
    writeSessionPolicy(policy);
  }
  window.addEventListener("pagehide", persistActivityBeforeLeave);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") recordSessionActivity();
    else persistActivityBeforeLeave();
  });

  ["pointerdown", "keydown", "touchstart", "scroll"].forEach(type => {
    window.addEventListener(type, recordSessionActivity, { passive: true });
  });

  // Borne les appels réseau Supabase : un appel Auth bloqué ne doit pas figer le démarrage.
  const SIB_SUPABASE_FETCH_TIMEOUT_MS = 20000;
  let verifiedMfaAccessToken = "";
  function sibSupabaseFetch(input, init = {}) {
    const controller = new AbortController();
    const sourceSignal = init.signal || (input && input.signal) || null;
    let abortFromSource = null;
    if (sourceSignal) {
      abortFromSource = () => controller.abort(sourceSignal.reason);
      if (sourceSignal.aborted) abortFromSource();
      else sourceSignal.addEventListener("abort", abortFromSource, { once: true });
    }
    const timer = window.setTimeout(() => {
      const timeoutError = new Error("La requête Supabase a dépassé 20 secondes. Vérifiez la connexion puis réessayez.");
      timeoutError.name = "TimeoutError";
      controller.abort(timeoutError);
    }, SIB_SUPABASE_FETCH_TIMEOUT_MS);
    return window.fetch(input, { ...init, signal: controller.signal }).finally(() => {
      window.clearTimeout(timer);
      if (sourceSignal && abortFromSource) sourceSignal.removeEventListener("abort", abortFromSource);
    });
  }

  let client = null;
  if (ready) {
    client = window.supabase.createClient(config.url, config.publishableKey, {
      global: { fetch: sibSupabaseFetch },
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "sib-supabase-auth"
      }
    });
  }

  function showPasswordRecoveryForm() {
    const render = () => {
      if (document.getElementById("sib-password-recovery-overlay")) return;
      const overlay = document.createElement("div");
      overlay.id = "sib-password-recovery-overlay";
      overlay.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:24px;background:rgba(7,26,54,.78)";
      const card = document.createElement("section");
      card.style.cssText = "width:min(460px,100%);box-sizing:border-box;background:#fff;color:#071A36;border-radius:18px;padding:28px;box-shadow:0 24px 80px rgba(0,0,0,.3);font:14px/1.5 system-ui,sans-serif";
      const title = document.createElement("h2");
      title.textContent = "Choisir un nouveau mot de passe";
      title.style.cssText = "margin:0 0 8px;font-size:22px";
      const description = document.createElement("p");
      description.textContent = "Votre demande de réinitialisation a été vérifiée. Définissez un nouveau mot de passe d'au moins 12 caractères.";
      description.style.cssText = "margin:0 0 20px;color:#526174";
      const form = document.createElement("form");
      const makeField = (caption, autocomplete) => {
        const label = document.createElement("label");
        label.style.cssText = "display:block;margin:0 0 14px;font-weight:600";
        const text = document.createElement("span");
        text.textContent = caption;
        text.style.display = "block";
        text.style.marginBottom = "6px";
        const input = document.createElement("input");
        input.type = "password";
        input.autocomplete = autocomplete;
        input.required = true;
        input.minLength = 12;
        input.style.cssText = "display:block;box-sizing:border-box;width:100%;padding:12px;border:1px solid #cbd5e1;border-radius:9px;font:inherit";
        label.append(text, input);
        return { label, input };
      };
      const first = makeField("Nouveau mot de passe", "new-password");
      const second = makeField("Confirmer le nouveau mot de passe", "new-password");
      const message = document.createElement("p");
      message.setAttribute("role", "status");
      message.style.cssText = "min-height:22px;margin:4px 0 14px;color:#b42318";
      const submit = document.createElement("button");
      submit.type = "submit";
      submit.textContent = "Enregistrer le nouveau mot de passe";
      submit.style.cssText = "width:100%;padding:12px 16px;border:0;border-radius:9px;background:#0057B9;color:#fff;font:600 14px system-ui,sans-serif;cursor:pointer";
      form.append(first.label, second.label, message, submit);
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (first.input.value.length < 12) {
          message.textContent = "Le mot de passe doit contenir au moins 12 caractères.";
          return;
        }
        if (first.input.value !== second.input.value) {
          message.textContent = "Les deux mots de passe ne correspondent pas.";
          return;
        }
        submit.disabled = true;
        submit.textContent = "Enregistrement…";
        message.style.color = "#526174";
        message.textContent = "Enregistrement sécurisé en cours…";
        try {
          const { error } = await client.auth.updateUser({ password: first.input.value });
          if (error) throw error;
          first.input.value = "";
          second.input.value = "";
          message.style.color = "#067647";
          message.textContent = "Mot de passe modifié. Retour à la connexion…";
          clearSessionPolicy();
          await client.auth.signOut({ scope: "local" });
          window.setTimeout(() => window.location.reload(), 800);
        } catch (error) {
          message.style.color = "#b42318";
          message.textContent = String(error?.message || "Impossible de modifier le mot de passe. Demandez un nouveau lien à l'administrateur.");
          submit.disabled = false;
          submit.textContent = "Enregistrer le nouveau mot de passe";
        }
      });
      card.append(title, description, form);
      overlay.append(card);
      document.body.append(overlay);
      first.input.focus();
    };
    if (document.body) render();
    else document.addEventListener("DOMContentLoaded", render, { once: true });
  }

  if (client) {
    client.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        if (session) initializeSessionPolicy(session, true);
        showPasswordRecoveryForm();
        return;
      }
      if (event === "SIGNED_OUT") {
        verifiedMfaAccessToken = "";
        lastSyncedCollectionsFingerprint = null;
        lastSavedProfileFingerprint = null;
        clearSessionPolicy();
        return;
      }
      // signInWithPassword emits SIGNED_IN before its promise resolves.
      // signIn() creates the fresh policy immediately after that resolution.
      // Do not validate (or sign out) that new session in this callback.
      if (event === "SIGNED_IN") {
        lastSyncedCollectionsFingerprint = null;
        lastSavedProfileFingerprint = null;
        return;
      }
      // Restored sessions and token refreshes must retain an existing policy.
      if (session && !initializeSessionPolicy(session, false)) {
        window.setTimeout(() => {
          client.auth.signOut({ scope: "local" }).catch(() => {});
          clearSessionPolicy();
        }, 0);
      }
    });
  }

  function requestMfaCode() {
    return new Promise((resolve) => {
      const overlay = document.createElement("div");
      overlay.id = "sib-mfa-challenge-overlay";
      overlay.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:24px;background:rgba(7,26,54,.82)";
      const card = document.createElement("section");
      card.style.cssText = "width:min(440px,100%);box-sizing:border-box;background:#fff;color:#071A36;border-radius:18px;padding:26px;box-shadow:0 24px 80px rgba(0,0,0,.3);font:14px/1.5 system-ui,sans-serif";
      const title = document.createElement("h2");
      title.textContent = "Vérification en deux étapes";
      title.style.cssText = "margin:0 0 8px;font-size:21px";
      const description = document.createElement("p");
      description.textContent = "Saisissez le code à 6 chiffres affiché dans votre application d’authentification.";
      description.style.cssText = "margin:0 0 18px;color:#526174";
      const form = document.createElement("form");
      const input = document.createElement("input");
      input.type = "text";
      input.inputMode = "numeric";
      input.autocomplete = "one-time-code";
      input.pattern = "[0-9]{6}";
      input.maxLength = 6;
      input.required = true;
      input.placeholder = "000000";
      input.setAttribute("aria-label", "Code à six chiffres");
      input.style.cssText = "display:block;box-sizing:border-box;width:100%;padding:13px;border:1px solid #cbd5e1;border-radius:9px;font:600 22px ui-monospace,monospace;letter-spacing:.3em;text-align:center";
      const message = document.createElement("p");
      message.setAttribute("role", "alert");
      message.style.cssText = "min-height:22px;margin:10px 0;color:#b42318";
      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;gap:10px;margin-top:12px";
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.textContent = "Annuler";
      cancel.style.cssText = "flex:1;padding:11px;border:1px solid #cbd5e1;border-radius:9px;background:#fff;color:#071A36;font:600 14px system-ui,sans-serif";
      const submit = document.createElement("button");
      submit.type = "submit";
      submit.textContent = "Vérifier";
      submit.style.cssText = "flex:1;padding:11px;border:0;border-radius:9px;background:#0057B9;color:#fff;font:600 14px system-ui,sans-serif";
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        overlay.remove();
        resolve(value);
      };
      cancel.addEventListener("click", () => finish(null));
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const code = input.value.replace(/\s+/g, "");
        if (!/^[0-9]{6}$/.test(code)) {
          message.textContent = "Le code doit contenir exactement 6 chiffres.";
          input.focus();
          return;
        }
        finish(code);
      });
      actions.append(cancel, submit);
      form.append(input, message, actions);
      card.append(title, description, form);
      overlay.append(card);
      document.body.append(overlay);
      input.focus();
    });
  }

  async function ensureMfaIfRequired(session) {
    const accessToken = String(session?.access_token || "");
    if (accessToken && accessToken === verifiedMfaAccessToken) return;
    if (!client?.auth?.mfa?.getAuthenticatorAssuranceLevel) {
      if (accessToken) verifiedMfaAccessToken = accessToken;
      return;
    }
    const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assurance.error) throw assurance.error;
    const current = assurance.data?.currentLevel || "aal1";
    const next = assurance.data?.nextLevel || current;
    if (next !== "aal2" || current === "aal2") { if (accessToken) verifiedMfaAccessToken = accessToken; return; }

    const listed = await client.auth.mfa.listFactors();
    if (listed.error) throw listed.error;
    const factors = (listed.data?.totp || []).filter(factor => factor.status === "verified");
    if (!factors.length) {
      throw new Error("Un second facteur est requis pour ce compte, mais aucun authentificateur TOTP vérifié n’est disponible. Contactez l’administrateur.");
    }
    const factor = factors[0];
    const challenge = await client.auth.mfa.challenge({ factorId: factor.id });
    if (challenge.error) throw challenge.error;
    const code = await requestMfaCode();
    if (!code) throw new Error("Vérification à deux facteurs annulée. La connexion n’a pas été finalisée.");
    const verified = await client.auth.mfa.verify({
      factorId: factor.id,
      challengeId: challenge.data.id,
      code
    });
    if (verified.error) throw verified.error;
    const confirmed = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (confirmed.error) throw confirmed.error;
    if (confirmed.data?.currentLevel !== "aal2") {
      throw new Error("La vérification à deux facteurs n’a pas atteint le niveau de sécurité attendu. Recommencez.");
    }
    if (accessToken) verifiedMfaAccessToken = accessToken;
  }

  async function manageMfa() {
    if (!client?.auth?.mfa) throw new Error("La double authentification n’est pas disponible sur cette connexion.");
    const listed = await client.auth.mfa.listFactors();
    if (listed.error) throw listed.error;
    const verified = (listed.data?.totp || []).filter(factor => factor.status === "verified");
    if (verified.length) {
      window.alert("La double authentification TOTP est déjà activée sur ce compte. Elle sera demandée lors des connexions nécessitant le niveau AAL2.");
      return { enabled: true };
    }

    const enrollment = await client.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "SIB Gestion - " + String((await client.auth.getUser()).data?.user?.email || "Compte SIB")
    });
    if (enrollment.error) throw enrollment.error;
    const factorId = enrollment.data.id;
    const qrCode = enrollment.data.totp?.qr_code || "";
    const secret = enrollment.data.totp?.secret || "";

    return new Promise((resolve, reject) => {
      const overlay = document.createElement("div");
      overlay.id = "sib-mfa-enroll-overlay";
      overlay.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:24px;background:rgba(7,26,54,.82);overflow:auto";
      const card = document.createElement("section");
      card.style.cssText = "width:min(500px,100%);max-height:calc(100vh - 48px);overflow:auto;box-sizing:border-box;background:#fff;color:#071A36;border-radius:18px;padding:26px;box-shadow:0 24px 80px rgba(0,0,0,.3);font:14px/1.5 system-ui,sans-serif";
      const title = document.createElement("h2");
      title.textContent = "Activer la double authentification";
      title.style.cssText = "margin:0 0 8px;font-size:21px";
      const description = document.createElement("p");
      description.textContent = "Scannez ce QR code avec Google Authenticator, Microsoft Authenticator, Authy ou une application TOTP compatible. L’activation ne sera confirmée qu’après validation du code.";
      description.style.cssText = "margin:0 0 16px;color:#526174";
      const qr = document.createElement("img");
      qr.alt = "QR code de configuration TOTP";
      qr.src = qrCode;
      qr.style.cssText = "display:block;width:210px;height:210px;max-width:100%;margin:12px auto;object-fit:contain";
      const secretLabel = document.createElement("p");
      secretLabel.textContent = "Clé de configuration manuelle (à conserver secrètement) :";
      secretLabel.style.cssText = "margin:14px 0 5px;font-weight:600";
      const secretValue = document.createElement("code");
      secretValue.textContent = secret;
      secretValue.style.cssText = "display:block;padding:10px;background:#f1f5f9;border-radius:8px;overflow-wrap:anywhere;user-select:all";
      const form = document.createElement("form");
      const label = document.createElement("label");
      label.textContent = "Code de vérification à 6 chiffres";
      label.style.cssText = "display:block;margin:16px 0 6px;font-weight:600";
      const input = document.createElement("input");
      input.type = "text";
      input.inputMode = "numeric";
      input.autocomplete = "one-time-code";
      input.pattern = "[0-9]{6}";
      input.maxLength = 6;
      input.required = true;
      input.placeholder = "000000";
      input.style.cssText = "display:block;box-sizing:border-box;width:100%;padding:12px;border:1px solid #cbd5e1;border-radius:9px;font:600 20px ui-monospace,monospace;letter-spacing:.3em;text-align:center";
      label.append(input);
      const message = document.createElement("p");
      message.setAttribute("role", "alert");
      message.style.cssText = "min-height:22px;margin:8px 0;color:#b42318";
      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;gap:10px;margin-top:12px";
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.textContent = "Annuler";
      cancel.style.cssText = "flex:1;padding:11px;border:1px solid #cbd5e1;border-radius:9px;background:#fff;color:#071A36;font:600 14px system-ui,sans-serif";
      const submit = document.createElement("button");
      submit.type = "submit";
      submit.textContent = "Activer";
      submit.style.cssText = "flex:1;padding:11px;border:0;border-radius:9px;background:#0057B9;color:#fff;font:600 14px system-ui,sans-serif";
      let settled = false;
      const close = async (success, error) => {
        if (settled) return;
        settled = true;
        overlay.remove();
        if (!success) {
          try { await client.auth.mfa.unenroll({ factorId }); } catch (_) {}
          if (error) reject(error);
          else resolve({ enabled: false });
        } else resolve({ enabled: true });
      };
      cancel.addEventListener("click", () => { close(false); });
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const code = input.value.replace(/\s+/g, "");
        if (!/^[0-9]{6}$/.test(code)) {
          message.textContent = "Le code doit contenir exactement 6 chiffres.";
          input.focus();
          return;
        }
        submit.disabled = true;
        submit.textContent = "Vérification…";
        message.textContent = "Validation du facteur auprès de Supabase…";
        try {
          const challenge = await client.auth.mfa.challenge({ factorId });
          if (challenge.error) throw challenge.error;
          const result = await client.auth.mfa.verify({
            factorId,
            challengeId: challenge.data.id,
            code
          });
          if (result.error) throw result.error;
          const refreshed = await client.auth.refreshSession();
          if (refreshed.error) throw refreshed.error;
          await close(true);
        } catch (error) {
          message.textContent = String(error?.message || "Code incorrect. Vérifiez l’heure de votre téléphone et recommencez.");
          submit.disabled = false;
          submit.textContent = "Activer";
        }
      });
      actions.append(cancel, submit);
      form.append(label, message, actions);
      card.append(title, description);
      if (qrCode) card.append(qr);
      card.append(secretLabel, secretValue, form);
      overlay.append(card);
      document.body.append(overlay);
      input.focus();
    });
  }

  function isTransientDataApiError(error) {
    const message = String(error?.message || "");
    const code = String(error?.code || "");
    const status = Number(error?.status || error?.statusCode || 0);
    return code === "PGRST002" || code === "PGRST003" ||
      (status >= 500 && status <= 599) ||
      /timed out acquiring connection|schema cache.*retry|failed to fetch|networkerror|fetch failed|cors|cross-origin/i.test(message);
  }

  async function requireSession() {
    if (!client) throw new Error("Supabase n'est pas configuré. Vérifiez supabase-config.js.");
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    if (!data.session) {
      clearSessionPolicy();
      throw new Error("Session absente. Connectez-vous avec votre compte SIB.");
    }
    await ensureMfaIfRequired(data.session);
    if (!initializeSessionPolicy(data.session, false)) {
      try { await client.auth.signOut({ scope: "local" }); } catch (_) {}
      clearSessionPolicy();
      throw new Error("Votre session SIB a expiré (30 minutes d'inactivité ou 12 heures maximum). Veuillez vous reconnecter.");
    }
    return data.session;
  }

  async function getMembership(userId) {
    if (!client) throw new Error("Supabase n'est pas configuré.");
    // The existing connection test confirms these table names. Do not silently
    // fall back to the new sib_* schema: reconcile the database schema first.
    const { data, error } = await client
      .from("organization_memberships")
      .select("role, active, organization_id, organizations(name, short_name)")
      .eq("user_id", userId);
    if (error) throw error;
    const memberships = (data || []).filter(row =>
      row.active === true &&
      row.organization_id === config.organizationId
    );
    if (memberships.length !== 1) {
      throw new Error(
        memberships.length === 0
          ? "Aucune appartenance active à Soritech Innov Business n'a été trouvée pour ce compte."
          : "Plusieurs appartenances actives correspondent à cette organisation. Vérifiez les adhésions."
      );
    }
    return memberships[0];
  }

  function isAdminRole(role) {
    return ["admin", "administrateur", "super_admin", "super admin", "super administrateur"]
      .includes(String(role || "").trim().toLocaleLowerCase("fr"));
  }

  async function signIn(email, password) {
    if (!client) throw new Error("Connexion centrale non configurée. Renseignez l'URL et la clé publique dans supabase-config.js.");
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    try {
      await ensureMfaIfRequired(data.session);
    } catch (mfaError) {
      try { await client.auth.signOut({ scope: "local" }); } catch (_) {}
      clearSessionPolicy();
      throw mfaError;
    }
    initializeSessionPolicy(data.session, true);
    // Query the database sequentially to avoid bursting PostgREST immediately
    // after authentication. Preserve the valid Auth session during transient
    // Data API outages (PGRST002/PGRST003/HTTP 503) so a retry can recover.
    let membership;
    try {
      membership = await getMembership(data.user.id);
    } catch (membershipError) {
      if (isTransientDataApiError(membershipError)) {
        throw new Error("Connexion acceptée par Supabase, mais son API de données est temporairement indisponible (erreur réseau ou serveur). La session est conservée : réessayez dans quelques instants. Aucun changement de mot de passe n'est nécessaire.");
      }
      try { await client.auth.signOut(); } catch (signOutError) {
        console.warn("SIB: sign-out after failed membership check did not complete:", signOutError);
      }
      const message = String(membershipError?.message || "");
      if (/membership|appartenance|organisation|organization/i.test(message)) {
        throw new Error("Mot de passe accepté, mais ce compte n'a pas d'appartenance active à Soritech Innov Business. Exécutez supabase/05_fix_admin_membership.sql dans le SQL Editor Supabase, puis reconnectez-vous.");
      }
      throw membershipError;
    }

    // The shared JSON contains cross-module finance and HR data without
    // module-level RLS. Only administrator roles may load it. Other active
    // members receive a restricted workspace and use their own profile plus
    // role-scoped communication features until their business modules are
    // backed by dedicated relational tables and policies.
    let appState = null;
    if (isAdminRole(membership.role)) {
      try {
        appState = await loadAppState();
      } catch (stateError) {
        if (isTransientDataApiError(stateError)) {
          throw new Error("Connexion acceptée par Supabase, mais le chargement des données centrales est temporairement indisponible (PGRST002/PGRST003). La session est conservée pour éviter une déconnexion automatique. Réessayez dans quelques instants.");
        }
        try { await client.auth.signOut(); } catch (signOutError) {
          console.warn("SIB: sign-out after failed state load did not complete:", signOutError);
        }
        throw stateError;
      }
      // Avoid bulk upserts during authentication. Relational mirrors are
      // synchronized on actual data saves, not on every login.
    }
    try {
      const savedProfile = await loadUserProfile();
      if (savedProfile) {
        appState = appState || { state: {}, version: null, updatedAt: null };
        appState.state = appState.state || {};
        appState.state.profile = {
          pn: savedProfile.first_name,
          nm: savedProfile.last_name,
          nom: savedProfile.full_name,
          tel: savedProfile.phone,
          ph: savedProfile.avatar_data_url || ""
        };
      }
    } catch (profileError) {
      console.warn("Profil dédié indisponible ; vérifiez la migration 08 :", profileError);
    }
    return { user: data.user, membership, appState };
  }

  async function signOut() {
    if (!client) return;
    clearSessionPolicy();
    const { error } = await client.auth.signOut();
    if (error) throw error;
  }

  async function currentUser() {
    const session = await requireSession();
    const membership = await getMembership(session.user.id);
    return { user: session.user, membership, session };
  }

  async function query(table) {
    await requireSession();
    if (!/^[a-z][a-z0-9_]*$/.test(table)) throw new Error("Nom de table invalide.");
    return client.from(table);
  }

  let appStateVersion = null;

  async function getPublicBranding() {
    if (!client) throw new Error("Supabase n'est pas configuré.");
    const { data, error } = await client.rpc("get_sib_public_branding");
    if (error) throw error;
    return data && typeof data === "object" ? data : null;
  }

  async function loadAppState() {
    await requireSession();
    const { data, error } = await client
      .from("sib_app_state")
      .select("state, version, updated_at")
      .eq("organization_id", config.organizationId)
      .maybeSingle();
    if (error) throw error;
    appStateVersion = data ? Number(data.version) : null;
    return data ? { state: data.state, version: appStateVersion, updatedAt: data.updated_at } : null;
  }


  let relationalSyncError = "";
  let lastSyncedCollectionsFingerprint = null;
  let lastSavedProfileFingerprint = null;
  async function syncCoreCollections(state) {
    await requireSession();
    if (!state || typeof state !== "object") return { clients: 0, services: 0 };
    const org = config.organizationId;
    const { data: authData, error: authError } = await client.auth.getUser();
    if (authError) throw authError;
    const userId = authData?.user?.id || null;
    const clients = (Array.isArray(state.c) ? state.c : []).filter(x => x && x.id != null && String(x.n || "").trim()).map(x => ({
      organization_id: org,
      legacy_id: String(x.id),
      client_code: String(x.code || x.no || "").trim() || null,
      name: String(x.n || "").trim(),
      client_type: (() => { const type = String(x.type || "").trim().toLocaleLowerCase("fr"); return type === "particulier" ? "Particulier" : type === "établissement scolaire" || type === "etablissement_scolaire" ? "Établissement scolaire" : type === "autre" ? "Autre" : "Entreprise"; })(),
      phone: String(x.t || x.tel || x.phone || ""),
      email: String(x.mail || x.email || ""),
      address: String(x.a || x.adr || x.address || ""),
      tax_id: String(x.nif || x.tax_id || ""),
      notes: String(x.notes || ""),
      active: x.active !== false && x.actif !== false,
      created_by: userId
    }));
    const services = (Array.isArray(state.sv) ? state.sv : []).filter(x => x && x.id != null && String(x.n || "").trim()).map(x => ({
      organization_id: org,
      legacy_id: String(x.id),
      service_code: String(x.code || x.no || "").trim() || null,
      name: String(x.n || "").trim(),
      description: String(x.description || x.desc || ""),
      category: String(x.category || x.cat || ""),
      unit: String(x.unit || "unité"),
      unit_price: Math.max(0, Number(x.p || x.price || 0) || 0),
      currency: "GNF",
      active: x.active !== false
    }));

    // service_code is unique per organization, but legacy IDs are the stable
    // upsert key. Preserve every service row while making optional codes safe:
    // keep the first incoming owner of a duplicated code and null out later
    // duplicates; also avoid claiming a code already owned by another legacy row.
    if (services.length) {
      const { data: existingServices, error: existingServicesError } = await client
        .from("sib_services")
        .select("legacy_id,service_code")
        .eq("organization_id", org);
      if (existingServicesError) throw existingServicesError;
      const existingCodeOwners = new Map();
      (existingServices || []).forEach(row => {
        const code = String(row.service_code || "").trim();
        if (code) existingCodeOwners.set(code, String(row.legacy_id || ""));
      });
      const incomingCodeOwners = new Set();
      services.forEach(row => {
        const code = String(row.service_code || "").trim();
        if (!code) { row.service_code = null; return; }
        const owner = existingCodeOwners.get(code);
        const alreadySeen = incomingCodeOwners.has(code);
        if (alreadySeen || (owner && owner !== row.legacy_id)) {
          row.service_code = null;
          return;
        }
        incomingCodeOwners.add(code);
      });
    }

    if (clients.length) {
      const { error } = await client.from("sib_clients").upsert(clients, { onConflict: "organization_id,legacy_id" });
      if (error) throw error;
    }
    if (services.length) {
      const { error } = await client.from("sib_services").upsert(services, { onConflict: "organization_id,legacy_id" });
      if (error) throw error;
    }
    relationalSyncError = "";
    return { clients: clients.length, services: services.length };
  }

  async function saveUserProfile(profile) {
    await requireSession();
    const session = await client.auth.getSession();
    if (session.error) throw session.error;
    const userId = session.data.session.user.id;
    const row = {
      user_id: userId,
      organization_id: config.organizationId,
      first_name: String(profile.pn || "").trim(),
      last_name: String(profile.nm || "").trim(),
      full_name: String(profile.nom || "").trim(),
      phone: String(profile.tel || "").trim(),
      avatar_data_url: String(profile.ph || "")
    };
    const result = await client.from("sib_user_profiles").upsert(row, { onConflict: "user_id" });
    if (result.error) throw result.error;
    return true;
  }

  async function loadUserProfile() {
    await requireSession();
    const session = await client.auth.getSession();
    if (session.error) throw session.error;
    const result = await client.from("sib_user_profiles")
      .select("first_name,last_name,full_name,phone,avatar_data_url")
      .eq("user_id", session.data.session.user.id)
      .eq("organization_id", config.organizationId)
      .maybeSingle();
    if (result.error) throw result.error;
    return result.data;
  }

  async function saveAppState(state) {
    await requireSession();
    if (!state || typeof state !== "object" || Array.isArray(state)) {
      throw new Error("État applicatif invalide.");
    }
    const profileFingerprint = state.profile && typeof state.profile === "object"
      ? JSON.stringify(state.profile) : null;
    if (profileFingerprint !== null && profileFingerprint !== lastSavedProfileFingerprint) {
      await saveUserProfile(state.profile);
      lastSavedProfileFingerprint = profileFingerprint;
    }
    const { data, error } = await client.rpc("sib_save_app_state", {
      p_organization_id: config.organizationId,
      p_state: state,
      p_expected_version: appStateVersion
    });
    if (error) throw error;
    appStateVersion = Number(data);
    // The canonical JSONB state is saved on every committed change. Relational
    // mirrors are only synchronized when their source collections actually change.
    const collectionsFingerprint = JSON.stringify({
      clients: Array.isArray(state.c) ? state.c : [],
      services: Array.isArray(state.sv) ? state.sv : []
    });
    if (collectionsFingerprint !== lastSyncedCollectionsFingerprint) {
      try {
        await syncCoreCollections(state);
        lastSyncedCollectionsFingerprint = collectionsFingerprint;
        relationalSyncError = "";
      } catch (syncError) {
        relationalSyncError = String(syncError?.message || syncError);
        console.error("SIB relational sync (clients/services) failed:", syncError);
      }
    }
    return appStateVersion;
  }

  function subscribeAppState(onChange) {
    if (!client) throw new Error("Supabase n'est pas configuré.");
    return client.channel("sib-app-state-" + config.organizationId)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "sib_app_state",
        filter: "organization_id=eq." + config.organizationId
      }, payload => {
        if (typeof onChange === "function") onChange(payload);
      })
      .subscribe();
  }

  async function inviteUser(email, fullName, role) {
    await requireSession();
    if (!client) throw new Error("Supabase n'est pas configuré.");
    const { data, error } = await client.functions.invoke("sib-invite-user", { body: { email, full_name: fullName, role } });
    if (error) {
      let detail = data?.error || "";
      if (!detail && error.context && typeof error.context.clone === "function") { try { const body = await error.context.clone().json(); detail = body?.error || body?.message || ""; } catch (_) {} }
      throw new Error("Invitation e-mail impossible : " + (detail || error.message || "Erreur inconnue"));
    }
    if (!data?.ok) throw new Error(data?.error || "Le service d'invitation n'a pas confirmé l'envoi.");
    return data;
  }

  async function resendUserInvitation(userId) {
    await requireSession();
    if (!client) throw new Error("Supabase n'est pas configuré.");
    const { data, error } = await client.functions.invoke("sib-invite-user", {
      body: { action: "resend_invitation", user_id: userId }
    });
    if (error) {
      let detail = data?.error || "";
      if (!detail && error.context && typeof error.context.clone === "function") {
        try { const body = await error.context.clone().json(); detail = body?.error || body?.message || ""; } catch (_) {}
      }
      throw new Error(detail || error.message || "Impossible de renvoyer l'invitation.");
    }
    if (!data?.ok) throw new Error(data?.error || "Le renvoi de l'invitation n'a pas été confirmé.");
    return data;
  }

  async function listUsers() {
    await requireSession();
    const { data, error } = await client.functions.invoke("sib-invite-user", { body: { action: "list" } });
    if (error) {
      let detail = data?.error || "";
      if (!detail && error.context && typeof error.context.clone === "function") { try { const body = await error.context.clone().json(); detail = body?.error || body?.message || ""; } catch (_) {} }
      throw new Error(detail || error.message || "Impossible de charger les utilisateurs.");
    }
    if (!data?.ok || !Array.isArray(data.users)) throw new Error(data?.error || "Réponse invalide du service utilisateurs.");
    return data.users;
  }

  async function updateUserRole(userId, role) {
    await requireSession();
    if (!client) throw new Error("Supabase n'est pas configuré.");
    const { data, error } = await client.functions.invoke("sib-invite-user", { body: { action: "update_role", user_id: userId, role } });
    if (error) {
      let detail = data?.error || "";
      if (!detail && error.context && typeof error.context.clone === "function") { try { const body = await error.context.clone().json(); detail = body?.error || body?.message || ""; } catch (_) {} }
      throw new Error(detail || error.message || "Impossible de modifier le rôle de l'utilisateur.");
    }
    if (!data?.ok) throw new Error(data?.error || "La modification du rôle n'a pas été confirmée.");
    return data;
  }

  async function resetUserPassword(userId) {
    await requireSession();
    if (!client) throw new Error("Supabase n'est pas configuré.");
    const { data, error } = await client.functions.invoke("sib-invite-user", { body: { action: "reset_password", user_id: userId } });
    if (error) {
      let detail = data?.error || "";
      if (!detail && error.context && typeof error.context.clone === "function") {
        try { const body = await error.context.clone().json(); detail = body?.error || body?.message || ""; } catch (_) {}
      }
      throw new Error(detail || error.message || "Impossible de réinitialiser le mot de passe dans Supabase.");
    }
    if (!data?.ok || data.emailSent !== true) {
      throw new Error(data?.error || "Supabase n'a pas confirmé l'envoi du mot de passe temporaire par e-mail.");
    }
    return data;
  }

  async function deactivateUser(userId) {
    await requireSession();
    if (!client) throw new Error("Supabase n'est pas configuré.");
    const { data, error } = await client.functions.invoke("sib-invite-user", {
      body: { action: "deactivate", user_id: userId }
    });
    if (error) {
      let detail = data?.error || "";
      if (!detail && error.context && typeof error.context.clone === "function") {
        try { const body = await error.context.clone().json(); detail = body?.error || body?.message || ""; } catch (_) {}
      }
      throw new Error(detail || error.message || "Impossible de désactiver l'utilisateur.");
    }
    if (!data?.ok) throw new Error(data?.error || "La désactivation n'a pas été confirmée.");
    return data;
  }

  async function removeUserFromOrganization(userId) {
    await requireSession();
    if (!client) throw new Error("Supabase n'est pas configuré.");
    const { data, error } = await client.functions.invoke("sib-invite-user", { body: { action: "remove_membership", user_id: userId } });
    if (error) {
      let detail = data?.error || "";
      if (!detail && error.context && typeof error.context.clone === "function") {
        try { const body = await error.context.clone().json(); detail = body?.error || body?.message || ""; } catch (_) {}
      }
      throw new Error(detail || error.message || "Impossible de supprimer l'utilisateur de l'organisation.");
    }
    if (!data?.ok) throw new Error(data?.error || "La suppression n'a pas été confirmée.");
    return data;
  }

  async function setUserActive(userId, active) {
    await requireSession();
    if (!client) throw new Error("Supabase n'est pas configuré.");
    const action = active ? "reactivate" : "deactivate";
    const { data, error } = await client.functions.invoke("sib-invite-user", {
      body: { action, user_id: userId }
    });
    if (error) {
      let detail = data?.error || "";
      if (!detail && error.context && typeof error.context.clone === "function") {
        try { const body = await error.context.clone().json(); detail = body?.error || body?.message || ""; } catch (_) {}
      }
      throw new Error(detail || error.message || (active ? "Impossible de réactiver l'utilisateur." : "Impossible de désactiver l'utilisateur."));
    }
    if (!data?.ok) throw new Error(data?.error || "Le changement d'accès n'a pas été confirmé.");
    return data;
  }

  async function signUpFirstAdmin(email, password, fullName) {
    if (!client) throw new Error("Supabase n'est pas configuré.");
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName || "" } }
    });
    if (error) throw error;
    if (!data.session || !data.user) {
      throw new Error("Compte créé, mais Supabase exige une confirmation par e-mail avant l'activation. Confirmez l'e-mail, puis revenez vous connecter.");
    }
    try {
      const { error: bootstrapError } = await client.rpc("sib_bootstrap_first_admin", {
        p_organization_id: config.organizationId,
        p_full_name: fullName || ""
      });
      if (bootstrapError) throw new Error(bootstrapError.message || "Impossible d'activer le premier administrateur.");
      const membership = await getMembership(data.user.id);
      return { user: data.user, membership };
    } catch (setupError) {
      // A partially completed bootstrap must not leave the browser authenticated
      // as a user who has no verified SIB organization membership.
      try { await client.auth.signOut(); } catch (signOutError) {
        console.warn("SIB: sign-out after failed first-admin setup did not complete:", signOutError);
      }
      throw setupError;
    }
  }

  window.SIBCloud = Object.freeze({
    ready,
    config: Object.freeze({
      organizationId: config.organizationId || "",
      organizationName: config.organizationName || "Soritech Innov Business"
    }),
    client: () => client,
    signIn,
    signUpFirstAdmin,
    inviteUser,
    resendUserInvitation,
    listUsers,
    updateUserRole,
    resetUserPassword,
    deactivateUser,
    removeUserFromOrganization,
    setUserActive,
    signOut,
    currentUser,
    getMembership,
    isAdminRole,
    requireSession,
    query,
    loadAppState,
    getPublicBranding,
    manageMfa,
    saveAppState,
    saveUserProfile,
    loadUserProfile,
    syncCoreCollections,
    get relationalSyncError() { return relationalSyncError; },
    subscribeAppState,
    get appStateVersion() { return appStateVersion; }
  });
})();
