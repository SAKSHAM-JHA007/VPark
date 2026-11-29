import { initializeApp, getApps, getApp, cert, type App } from 'firebase-admin/app';
import { getDatabase, type Database as AdminDatabase } from 'firebase-admin/database';
import { getAuth, type Auth as AdminAuth } from 'firebase-admin/auth';

const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'vpark-2cc07';
const databaseURL =
  process.env.FIREBASE_DATABASE_URL ||
  process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL ||
  `https://${projectId}-default-rtdb.asia-southeast1.firebasedatabase.app`;

function getCredential() {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (serviceAccountJson) {
    try {
      const parsed = JSON.parse(
        serviceAccountJson.startsWith('{')
          ? serviceAccountJson
          : Buffer.from(serviceAccountJson, 'base64').toString('utf8')
      );
      return cert(parsed);
    } catch (e) {
      console.error('[firebase-admin] Invalid FIREBASE_SERVICE_ACCOUNT_KEY JSON:', e);
    }
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  if (clientEmail && privateKey) {
    return cert({
      projectId,
      clientEmail,
      privateKey,
    });
  }

  return undefined;
}

export function getAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }

  const credential = getCredential();
  return initializeApp({
    ...(credential ? { credential } : {}),
    projectId,
    databaseURL,
  });
}

export function getAdminDatabase(): AdminDatabase {
  const app = getAdminApp();
  return getDatabase(app);
}

export function getAdminAuth(): AdminAuth {
  const app = getAdminApp();
  return getAuth(app);
}
