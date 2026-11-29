import { initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  sendEmailVerification,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  signOut,
  setPersistence,
  connectAuthEmulator,
  browserLocalPersistence,
  type User,
} from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  onSnapshot,
  getDoc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  arrayUnion,
  arrayRemove,
  increment,
  deleteField,
  connectFirestoreEmulator,
  type QueryConstraint,
} from 'firebase/firestore';
import type { Backend, AuthUser, Query } from './backend';
import { isOp } from './backend';

function toUser(u: User | null): AuthUser | null {
  if (!u) return null;
  const google = u.providerData.some((p) => p.providerId === 'google.com');
  return { uid: u.uid, email: (u.email ?? '').toLowerCase(), emailVerified: u.emailVerified, provider: google ? 'google' : 'password' };
}

function convert(patch: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (isOp(v)) {
      if (v.__op === 'union') out[k] = arrayUnion(...v.values);
      else if (v.__op === 'remove') out[k] = arrayRemove(...v.values);
      else if (v.__op === 'inc') out[k] = increment(v.n);
      else out[k] = deleteField();
    } else out[k] = v;
  }
  return out;
}

/** Firestore는 undefined 값을 거부하므로 제거 */
function clean<T extends object>(o: T): T {
  return JSON.parse(JSON.stringify(o));
}

export function createFirebaseBackend(config: FirebaseOptions): Backend {
  const app = initializeApp(config);
  const auth = getAuth(app);
  auth.languageCode = 'ko';
  setPersistence(auth, browserLocalPersistence).catch(() => {});
  const emulator = import.meta.env.VITE_USE_EMULATOR === 'true';
  const db = initializeFirestore(app, emulator ? {} : {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  if (emulator) {
    // 개발용: 로컬 Firebase 에뮬레이터에 연결
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8089);
  }

  const ref = (path: string) => {
    const [c, id] = path.split('/');
    return doc(db, c, id);
  };

  return {
    mode: 'firebase',
    auth: {
      onChange: (cb) => onAuthStateChanged(auth, (u) => cb(toUser(u))),
      signIn: async (email, pw) => {
        await signInWithEmailAndPassword(auth, email.trim(), pw);
      },
      signUp: async (email, pw) => {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), pw);
        await sendEmailVerification(cred.user, { url: location.origin });
      },
      google: async () => {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        try {
          await signInWithPopup(auth, provider);
        } catch (e) {
          const code = (e as { code?: string }).code;
          if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
            await signInWithRedirect(auth, provider);
          } else throw e;
        }
      },
      reset: (email) => sendPasswordResetEmail(auth, email.trim(), { url: location.origin }),
      sendVerify: async () => {
        if (auth.currentUser) await sendEmailVerification(auth.currentUser, { url: location.origin });
      },
      reload: async () => {
        if (!auth.currentUser) return null;
        await auth.currentUser.reload();
        await auth.currentUser.getIdToken(true);
        return toUser(auth.currentUser);
      },
      changePassword: async (current, next) => {
        const u = auth.currentUser;
        if (!u || !u.email) throw new Error('로그인이 필요해요.');
        await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, current));
        await updatePassword(u, next);
      },
      signOut: () => signOut(auth),
    },
    subscribe(col, q: Query | undefined, cb, onError) {
      const cs: QueryConstraint[] = [];
      if (q?.where) cs.push(where(q.where[0], q.where[1], q.where[2]));
      if (q?.orderBy) cs.push(orderBy(q.orderBy[0], q.orderBy[1]));
      if (q?.limit) cs.push(limit(q.limit));
      return onSnapshot(
        query(collection(db, col), ...cs),
        (snap) => cb(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as never)),
        (e) => onError?.(e),
      );
    },
    subscribeDoc(path, cb, onError) {
      return onSnapshot(
        ref(path),
        (d) => cb(d.exists() ? ({ ...d.data(), id: d.id } as never) : null),
        (e) => onError?.(e),
      );
    },
    async getDoc(path) {
      const d = await getDoc(ref(path));
      return d.exists() ? ({ ...d.data(), id: d.id } as never) : null;
    },
    async add(col, data) {
      const r = await addDoc(collection(db, col), clean(data));
      return r.id;
    },
    set: (path, data) => setDoc(ref(path), clean(data)),
    update: (path, patch) => updateDoc(ref(path), convert(clean(patch as object) as Record<string, unknown>) as never),
    remove: (path) => deleteDoc(ref(path)),
  };
}
