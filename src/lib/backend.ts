import type { Backend } from '../data/backend';
import { createDemoBackend } from '../data/demoBackend';

const env = import.meta.env;
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const isDemo = !firebaseConfig.apiKey || !firebaseConfig.projectId || new URLSearchParams(location.search).has('demo');

let backend: Backend | null = null;

export async function getBackend(): Promise<Backend> {
  if (backend) return backend;
  if (isDemo) backend = createDemoBackend();
  else {
    const { createFirebaseBackend } = await import('../data/firebaseBackend');
    backend = createFirebaseBackend(firebaseConfig);
  }
  return backend;
}
