import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface VerifiedFirebaseUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
}

export interface VerifyTokenResult {
  ok: boolean;
  user: VerifiedFirebaseUser | null;
  reason?: string;
}

let cachedProjectId: string | null = null;
let cachedApp: App | null = null;

function resolveFirebaseProjectId(): string | null {
  if (cachedProjectId) return cachedProjectId;
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(__dirname, '../../firebase-applet-config.json'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const raw = JSON.parse(fs.readFileSync(p, 'utf8')) as { projectId?: string };
        if (raw.projectId && typeof raw.projectId === 'string') {
          cachedProjectId = raw.projectId;
          return cachedProjectId;
        }
      }
    } catch {
      // continue checking next path
    }
  }
  if (process.env.FIREBASE_PROJECT_ID) {
    cachedProjectId = process.env.FIREBASE_PROJECT_ID;
    return cachedProjectId;
  }
  return null;
}

function getFirebaseAdminApp(): App | null {
  if (cachedApp) return cachedApp;
  const projectId = resolveFirebaseProjectId();
  if (!projectId) return null;

  const existing = getApps().find((a) => a.name === 'jjk-auth-verify');
  if (existing) {
    cachedApp = existing;
    return existing;
  }
  cachedApp = initializeApp({ projectId }, 'jjk-auth-verify');
  return cachedApp;
}

/**
 * Cryptographically verifies a Firebase Auth ID token using Firebase Admin Auth
 * (`checkRevoked = false` requires no GCP IAM permissions and works on Starter Tier).
 */
export async function verifyFirebaseIdToken(idToken: string | undefined | null): Promise<VerifyTokenResult> {
  if (!idToken || typeof idToken !== 'string' || idToken.trim().length < 20) {
    return { ok: false, user: null, reason: 'Missing or malformed Firebase ID token.' };
  }

  const app = getFirebaseAdminApp();
  if (!app) {
    return { ok: false, user: null, reason: 'Firebase projectId is not configured on server.' };
  }

  try {
    // checkRevoked = false uses Google public JWKS certificates with zero IAM dependency
    const decoded: DecodedIdToken = await getAuth(app).verifyIdToken(idToken.trim(), false);
    if (!decoded.uid) {
      return { ok: false, user: null, reason: 'Token missing subject uid.' };
    }
    return {
      ok: true,
      user: {
        uid: decoded.uid,
        email: typeof decoded.email === 'string' ? decoded.email : null,
        emailVerified: Boolean(decoded.email_verified),
        name: typeof decoded.name === 'string' ? decoded.name : null,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Firebase token verification failed.';
    return { ok: false, user: null, reason: message };
  }
}
