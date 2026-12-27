/**
 * Safe one-time administrator provisioning helper (run locally by project owner ONLY).
 *
 * Prerequisites:
 * 1. Create Sannidhi's user in Firebase Console -> Authentication -> Users -> Add user, and copy the UID.
 * 2. Generate a Service Account key locally (NEVER commit it or put it in VITE_* variables)
 *    and set GOOGLE_APPLICATION_CREDENTIALS=path\to\service-account.json
 * 3. Run: node scripts/bootstrapAdmin.mjs <ADMIN_UID> <ADMIN_EMAIL> "Sannidhi"
 *
 * Or create the `admins/<ADMIN_UID>` document directly in Firebase Console -> Firestore Data.
 */
import { readFileSync } from 'node:fs';

const [, , adminUid, adminEmail, displayName = 'Sannidhi'] = process.argv;

if (!adminUid || !adminEmail) {
  console.error('Usage: node scripts/bootstrapAdmin.mjs <ADMIN_UID> <ADMIN_EMAIL> [displayName]');
  process.exit(1);
}

console.log(`
To register Sannidhi safely as an administrator without client write access:
  1. Open Firebase Console -> Firestore Database -> Data
  2. Create document path: admins/${adminUid}
     Fields:
       email: "${adminEmail}"
       displayName: "${displayName}"
       createdAt: <Server Timestamp>
  3. Keep firestore.rules strict: admins/{uid} has "allow write: if false;" so NO browser client can elevate itself.
`);
