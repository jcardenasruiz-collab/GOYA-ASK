// Genera public/config.js a partir de las variables de entorno del proyecto en Vercel.
// Si faltan las variables de Firebase, la app muestra una pantalla indicando qué falta.
import { writeFileSync } from 'node:fs';

const env = process.env;
const required = ['GOYA_FIREBASE_API_KEY', 'GOYA_FIREBASE_AUTH_DOMAIN', 'GOYA_FIREBASE_PROJECT_ID', 'GOYA_FIREBASE_APP_ID'];
const missing = required.filter((k) => !env[k] || !env[k].trim());

const firebase = missing.length ? null : {
  apiKey: env.GOYA_FIREBASE_API_KEY.trim(),
  authDomain: env.GOYA_FIREBASE_AUTH_DOMAIN.trim(),
  projectId: env.GOYA_FIREBASE_PROJECT_ID.trim(),
  appId: env.GOYA_FIREBASE_APP_ID.trim(),
  storageBucket: env.GOYA_FIREBASE_STORAGE_BUCKET?.trim() || undefined,
  messagingSenderId: env.GOYA_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
};

const superAdmins = (env.GOYA_SUPER_ADMINS || '')
  .split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
const toEmail = (u) => (u.includes('@') ? u : `${u}@${(env.GOYA_FIREBASE_AUTH_DOMAIN || 'TU-PROYECTO.firebaseapp.com').trim().toLowerCase()}`);

let publicUrl = (env.GOYA_PUBLIC_URL || '').trim();
if (publicUrl && !publicUrl.endsWith('/')) publicUrl += '/';

const config = { firebase, publicUrl, superAdmins };
writeFileSync('public/config.js',
  `/* Generado automáticamente por scripts/build-config.mjs. No lo edites a mano. */\n` +
  `window.GOYA_CONFIG = ${JSON.stringify(config, null, 2)};\n`);

if (missing.length) {
  console.warn(`⚠️  Faltan variables: ${missing.join(', ')}. Goya Ask mostrará la pantalla «Falta la configuración» hasta que las definas.`);
} else {
  console.log(`✅ config.js generado para el proyecto Firebase "${firebase.projectId}".`);
  if (!superAdmins.length) console.warn('⚠️  GOYA_SUPER_ADMINS está vacío: define el usuario del administrador principal.');
  const domain = firebase.authDomain.toLowerCase();
  console.log('\n📋 Copia estas dos líneas en firestore.rules (Firebase → Firestore → Reglas):');
  console.log(`    function AUTH_DOMAIN()  { return '${domain}'; }`);
  console.log(`    function SUPER_ADMINS() { return [${superAdmins.map((u) => `'${toEmail(u)}'`).join(', ')}]; }`);
  superAdmins.filter((u) => !u.includes('@')).forEach((u) =>
    console.log(`\n👤 Crea al administrador en Firebase → Authentication → Agregar usuario con el correo ${toEmail(u)}`));
}
