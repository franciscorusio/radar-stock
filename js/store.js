// =============================================================
// Pymio · Cuentas y almacenamiento
// Firebase (si está configurado) o modo local (navegador).
// Misma interfaz para ambos: el resto de la app no sabe cuál usa.
// =============================================================
import { firebaseConfig } from './config.js?v=202612261555';

const FB_VER = '10.14.1';
const CHUNK = 1500;
export const usernameRe = /^[a-z0-9_.]{3,20}$/;

let impl = null;
export const isFirebase = () => !!firebaseConfig.apiKey;

export async function store() {
  if (impl) return impl;
  impl = isFirebase() ? await firebaseImpl() : localImpl();
  return impl;
}

// ---------------- Firebase ----------------
async function firebaseImpl() {
  const base = `https://www.gstatic.com/firebasejs/${FB_VER}`;
  const { initializeApp } = await import(`${base}/firebase-app.js`);
  const A = await import(`${base}/firebase-auth.js`);
  const F = await import(`${base}/firebase-firestore.js`);
  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  const toUser = (u) => u && { uid: u.uid, email: u.email, name: u.displayName, photo: u.photoURL, provider: u.providerData[0]?.providerId };
  const errEs = (e) => {
    const m = {
      'auth/email-already-in-use': 'Ese correo ya tiene cuenta. Inicia sesión.',
      'auth/invalid-credential': 'Correo o contraseña incorrectos.',
      'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
      'auth/invalid-email': 'Correo inválido.',
      'auth/popup-closed-by-user': 'Se cerró la ventana de Google.',
      'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
    };
    return new Error(m[e.code] || e.message);
  };
  const wrap = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { throw errEs(e); } };

  return {
    mode: 'firebase',
    onUser: (cb) => A.onAuthStateChanged(auth, (u) => cb(toUser(u))),
    signInGoogle: wrap(() => A.signInWithPopup(auth, new A.GoogleAuthProvider())),
    signUpEmail: wrap((e, p) => A.createUserWithEmailAndPassword(auth, e, p)),
    signInEmail: wrap((e, p) => A.signInWithEmailAndPassword(auth, e, p)),
    resetPassword: wrap((e) => A.sendPasswordResetEmail(auth, e)),
    signOut: () => A.signOut(auth),
    getIdToken: async () => (auth.currentUser ? auth.currentUser.getIdToken() : null),
    async getProfile(uid) {
      const s = await F.getDoc(F.doc(db, 'users', uid));
      return s.exists() ? s.data() : null;
    },
    async claimUsername(uid, username, extra) {
      const u = username.toLowerCase();
      if (!usernameRe.test(u)) throw new Error('Usa 3–20 caracteres: letras, números, punto o guion bajo.');
      await F.runTransaction(db, async (tx) => {
        const ref = F.doc(db, 'usernames', u);
        const s = await tx.get(ref);
        if (s.exists() && s.data().uid !== uid) throw new Error('Ese nombre de usuario ya está en uso.');
        if (!s.exists()) tx.set(ref, { uid });
        tx.set(F.doc(db, 'users', uid), { username: u, createdAt: F.serverTimestamp(), ...extra }, { merge: true });
      });
    },
    async saveDataset(uid, kind, rows, meta) {
      const metaRef = F.doc(db, 'users', uid, 'datasets', kind);
      const prev = await F.getDoc(metaRef);
      const prevChunks = prev.exists() ? prev.data().chunks || 0 : 0;
      const chunks = Math.ceil(rows.length / CHUNK);
      let batch = F.writeBatch(db), ops = 0;
      const flush = async () => { if (ops) { await batch.commit(); batch = F.writeBatch(db); ops = 0; } };
      for (let i = 0; i < chunks; i++) {
        batch.set(F.doc(db, 'users', uid, 'datasets', kind, 'chunks', String(i)), { rows: rows.slice(i * CHUNK, (i + 1) * CHUNK) });
        if (++ops >= 20) await flush();
      }
      for (let i = chunks; i < prevChunks; i++) { batch.delete(F.doc(db, 'users', uid, 'datasets', kind, 'chunks', String(i))); ops++; }
      batch.set(metaRef, { ...meta, chunks, count: rows.length, updatedAt: new Date().toISOString() }); ops++;
      await flush();
    },
    async loadDataset(uid, kind) {
      const m = await F.getDoc(F.doc(db, 'users', uid, 'datasets', kind));
      if (!m.exists()) return null;
      const meta = m.data();
      const parts = await Promise.all(Array.from({ length: meta.chunks }, (_, i) =>
        F.getDoc(F.doc(db, 'users', uid, 'datasets', kind, 'chunks', String(i)))));
      return { meta, rows: parts.flatMap((p) => (p.exists() ? p.data().rows : [])) };
    },
    async logEvent(uid, type, text) {
      await F.addDoc(F.collection(db, 'users', uid, 'log'), { type, text, at: new Date().toISOString() });
    },
    async getLog(uid) {
      const q = F.query(F.collection(db, 'users', uid, 'log'), F.orderBy('at', 'desc'), F.limit(300));
      return (await F.getDocs(q)).docs.map((d) => d.data());
    },
    async saveSettings(uid, settings) { await F.setDoc(F.doc(db, 'users', uid), { settings }, { merge: true }); },
  };
}

// ---------------- Modo local (navegador) ----------------
function localImpl() {
  const K = (k) => `sr:${k}`;
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(K(k))) ?? d; } catch { return d; } };
  const set = (k, v) => localStorage.setItem(K(k), JSON.stringify(v));
  const listeners = new Set();
  const current = () => { const uid = get('session', null); const a = uid && get(`acct:${uid}`, null); return a ? { uid, email: a.email, name: a.email.split('@')[0], provider: 'local' } : null; };
  const emit = () => listeners.forEach((cb) => cb(current()));
  async function hash(pw, salt) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pw));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  const uidFor = (email) => 'L' + btoa(unescape(encodeURIComponent(email.toLowerCase()))).replace(/[^a-zA-Z0-9]/g, '');

  // IndexedDB para datasets grandes
  const idb = new Promise((res, rej) => {
    // Nombre interno heredado de cuando la app se llamaba StockRadar: no cambiarlo,
    // ahí están las planillas ya guardadas en el navegador.
    const r = indexedDB.open('stockradar', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const idbOp = async (mode, fn) => { const d = await idb; return new Promise((res, rej) => { const t = d.transaction('kv', mode); const q = fn(t.objectStore('kv')); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); }); };

  return {
    mode: 'local',
    onUser(cb) { listeners.add(cb); setTimeout(() => cb(current()), 0); return () => listeners.delete(cb); },
    async signInGoogle() { throw new Error('El acceso con Google se activa al configurar Firebase (ver README). En modo local usa correo y contraseña.'); },
    async signUpEmail(email, pw) {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Correo inválido.');
      if (pw.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');
      const uid = uidFor(email);
      if (get(`acct:${uid}`, null)) throw new Error('Ese correo ya tiene cuenta. Inicia sesión.');
      const salt = crypto.getRandomValues(new Uint32Array(2)).join('-');
      set(`acct:${uid}`, { email, salt, hash: await hash(pw, salt) });
      set('session', uid); emit();
    },
    async signInEmail(email, pw) {
      const uid = uidFor(email); const a = get(`acct:${uid}`, null);
      if (!a || a.hash !== (await hash(pw, a.salt))) throw new Error('Correo o contraseña incorrectos.');
      set('session', uid); emit();
    },
    async resetPassword() { throw new Error('La recuperación de contraseña requiere Firebase.'); },
    async signOut() { localStorage.removeItem(K('session')); emit(); },
    async getIdToken() { return null; },
    async getProfile(uid) { return get(`profile:${uid}`, null); },
    async claimUsername(uid, username, extra) {
      const u = username.toLowerCase();
      if (!usernameRe.test(u)) throw new Error('Usa 3–20 caracteres: letras, números, punto o guion bajo.');
      const owner = get(`username:${u}`, null);
      if (owner && owner !== uid) throw new Error('Ese nombre de usuario ya está en uso.');
      set(`username:${u}`, uid);
      set(`profile:${uid}`, { ...get(`profile:${uid}`, {}), username: u, createdAt: new Date().toISOString(), ...extra });
    },
    async saveDataset(uid, kind, rows, meta) {
      await idbOp('readwrite', (s) => s.put({ meta: { ...meta, count: rows.length, updatedAt: new Date().toISOString() }, rows }, `${uid}:${kind}`));
    },
    async loadDataset(uid, kind) { return (await idbOp('readonly', (s) => s.get(`${uid}:${kind}`))) || null; },
    async logEvent(uid, type, text) {
      const l = get(`log:${uid}`, []); l.unshift({ type, text, at: new Date().toISOString() }); set(`log:${uid}`, l.slice(0, 300));
    },
    async getLog(uid) { return get(`log:${uid}`, []); },
    async saveSettings(uid, settings) { set(`profile:${uid}`, { ...get(`profile:${uid}`, {}), settings }); },
  };
}
