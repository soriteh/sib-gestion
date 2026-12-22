import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const root = process.cwd();
const source = path.join(root, 'assets', 'sib-logo-complet.webp');
const output = path.join(root, 'build-resources');
fs.mkdirSync(output, { recursive: true });

// Use the complete official SIB logo asset. Never crop, stretch, recolor, or redraw it.
const logo = fs.readFileSync(source);
const contain = (size) => ({ width: size, height: size, fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } });
const basePng = path.join(output, 'sib-app-icon.png');
await sharp(logo).resize(contain(1024)).png().toFile(basePng);

const ico = await pngToIco([
  await sharp(logo).resize(contain(256)).png().toBuffer(),
  await sharp(logo).resize(contain(128)).png().toBuffer(),
  await sharp(logo).resize(contain(64)).png().toBuffer(),
  await sharp(logo).resize(contain(48)).png().toBuffer()
]);
fs.writeFileSync(path.join(output, 'sib-app-icon.ico'), ico);

const androidRes = path.join(root, 'android', 'app', 'src', 'main', 'res');
if (fs.existsSync(androidRes)) {
  const densities = {
    mdpi: 48,
    hdpi: 72,
    xhdpi: 96,
    xxhdpi: 144,
    xxxhdpi: 192
  };
  for (const [density, size] of Object.entries(densities)) {
    const dir = path.join(androidRes, `mipmap-${density}`);
    fs.mkdirSync(dir, { recursive: true });
    await sharp(logo).resize(contain(size)).png().toFile(path.join(dir, 'ic_launcher.png'));
    await sharp(logo).resize(contain(size)).png().toFile(path.join(dir, 'ic_launcher_round.png'));
  }
  const anydpi = path.join(androidRes, 'mipmap-anydpi-v26');
  fs.mkdirSync(anydpi, { recursive: true });
  fs.writeFileSync(path.join(anydpi, 'ic_launcher.xml'),
    '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/sib_launcher_background"/><foreground android:drawable="@mipmap/ic_launcher_foreground"/></adaptive-icon>\n');
  fs.writeFileSync(path.join(anydpi, 'ic_launcher_round.xml'),
    '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/sib_launcher_background"/><foreground android:drawable="@mipmap/ic_launcher_foreground"/></adaptive-icon>\n');
  const foregroundDir = path.join(androidRes, 'mipmap-xxxhdpi');
  await sharp(logo).resize(contain(432)).png().toFile(path.join(foregroundDir, 'ic_launcher_foreground.png'));
  const valuesDir = path.join(androidRes, 'values');
  fs.mkdirSync(valuesDir, { recursive: true });
  fs.writeFileSync(path.join(valuesDir, 'sib_launcher_colors.xml'),
    '<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="sib_launcher_background">#FFFFFF</color></resources>\n');
  const manifest = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
  if (fs.existsSync(manifest)) {
    let xml = fs.readFileSync(manifest, 'utf8');
    xml = xml.replace(/android:icon="@mipmap\/[^"]+"/, 'android:icon="@mipmap/ic_launcher"');
    xml = xml.replace(/android:roundIcon="@mipmap\/[^"]+"/, 'android:roundIcon="@mipmap/ic_launcher_round"');
    fs.writeFileSync(manifest, xml);
  }
}
console.log('SIB application icons generated (Windows ICO and Android launcher resources).');
