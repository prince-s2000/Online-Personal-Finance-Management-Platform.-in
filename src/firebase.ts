import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';

export const FIREBASE_PROJECT_ID = 'clearledger-667c5';

const firebaseConfig = {
  apiKey: 'AIzaSyBzupfyfh-LNiJKtRWxrrGyoC1F88SxTAo',
  authDomain: 'clearledger-667c5.firebaseapp.com',
  projectId: 'clearledger-667c5',
  storageBucket: 'clearledger-667c5.firebasestorage.app',
  messagingSenderId: '148930543240',
  appId: '1:148930543240:web:e9364ace0e2b329d03293d',
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function isPermissionDeniedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: string }).code;
  const message = (error as { message?: string }).message ?? '';
  return (
    code === 'permission-denied' ||
    message.includes('Missing or insufficient permissions') ||
    message.includes('PERMISSION_DENIED')
  );
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.warn('Firestore Error:', errInfo.error, `(${operationType} ${path ?? ''})`);
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreReachability(): Promise<'ok' | 'permission_denied' | 'offline'> {
  try {
    await getDocFromServer(doc(db, 'systemSettings', 'global'));
    return 'ok';
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return 'permission_denied';
    }
    return 'offline';
  }
}
