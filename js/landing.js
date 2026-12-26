// StockRadar · Landing + registro + nombre de usuario
import { store } from './store.js?v=202612260151';

const $ = (s) => document.querySelector(s);
const modal = $('#authModal');
let mode = 'signup';
let S, currentUser = null, profile = null;

document.getElementById('yr').textContent = new Date().getFullYear();

// Animación al hacer scroll
const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('in')), { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

function setTab(t) {
  mode = t;
  document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === t));
  $('#emailBtn').textContent = t === 'signup' ? 'Crear cuenta' : 'Iniciar sesión';
  $('#legalRow').classList.toggle('hidden', t !== 'signup');
  $('#pw').autocomplete = t === 'signup' ? 'new-password' : 'current-password';
  $('#forgot').classList.toggle('hidden', t !== 'login' || S?.mode !== 'firebase');
  $('#authErr').textContent = '';
}
// Recuerda el último correo usado en este navegador para ofrecer "Iniciar sesión" directo
const LAST = 'sr:lastEmail';
const lastEmail = () => { try { return localStorage.getItem(LAST) || ''; } catch { return ''; } };
function openModal(t = 'signup') {
  if (currentUser && profile?.username) { location.href = 'app.html'; return; }
  modal.classList.remove('hidden');
  if (currentUser) { showUserStep(); return; }
  showAuthStep();
  const known = lastEmail();
  if (known) { t = 'login'; if (!$('#email').value) $('#email').value = known; }
  setTab(t);
  setTimeout(() => (known ? $('#pw') : $('#email')).focus(), 50);
}
const closeModal = () => modal.classList.add('hidden');
function showAuthStep() { $('#stepAuth').classList.remove('hidden'); $('#stepUser').classList.add('hidden'); }
function showUserStep() {
  $('#stepAuth').classList.add('hidden'); $('#stepUser').classList.remove('hidden');
  $('#uName').textContent = currentUser.name || currentUser.email.split('@')[0];
  $('#uEmail').textContent = currentUser.email;
  const av = $('#uAvatar');
  av.innerHTML = '';
  if (currentUser.photo) { const i = new Image(); i.src = currentUser.photo; i.alt = ''; i.referrerPolicy = 'no-referrer'; av.append(i); }
  else av.textContent = (currentUser.email[0] || '?').toUpperCase();
  const suggestion = (currentUser.email.split('@')[0] || '').toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 20);
  if (!$('#username').value) $('#username').value = suggestion;
  setTimeout(() => $('#username').focus(), 50);
}

document.querySelectorAll('[data-auth]').forEach((b) => b.addEventListener('click', () => openModal(b.dataset.auth)));
document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
modal.addEventListener('click', (e) => { if (e.target === modal || e.target.hasAttribute('data-close')) closeModal(); });
document.addEventListener('keydown', (e) => e.key === 'Escape' && closeModal());

async function busy(btn, fn, errEl) {
  const txt = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="loader"></span>';
  errEl.textContent = '';
  try { await fn(); } catch (e) { errEl.textContent = e.message; } finally { btn.disabled = false; btn.innerHTML = txt; if (btn.id === 'emailBtn') btn.textContent = mode === 'signup' ? 'Crear cuenta' : 'Iniciar sesión'; }
}

(async function init() {
  S = await store();
  if (S.mode === 'local') $('#localBanner').classList.remove('hidden');
  setTab(mode);

  const LEGAL = 'v1-2026-12';
  const exigirLegal = () => { if (mode === 'signup' && !$('#legalOk').checked) throw new Error('Para crear tu cuenta debes aceptar los Términos de uso y la Política de privacidad.'); };
  $('#googleBtn').addEventListener('click', () => busy($('#googleBtn'), async () => { exigirLegal(); const r = await S.signInGoogle(); try { if (r?.user?.email) localStorage.setItem(LAST, r.user.email); } catch { /* */ } }, $('#authErr')));
  $('#emailForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = $('#email').value.trim(), pw = $('#pw').value;
    busy($('#emailBtn'), async () => {
      try {
        exigirLegal();
        await (mode === 'signup' ? S.signUpEmail(email, pw) : S.signInEmail(email, pw));
        try { localStorage.setItem(LAST, email); } catch { /* sin almacenamiento */ }
      } catch (er) {
        // Si el correo ya existe, pasar a "Iniciar sesión" con el correo escrito
        if (mode === 'signup' && /ya tiene cuenta/i.test(er.message)) { setTab('login'); $('#pw').value = ''; $('#pw').focus(); throw new Error('Ese correo ya tiene cuenta: ingresa tu contraseña para entrar.'); }
        throw er;
      }
    }, $('#authErr'));
  });
  $('#forgot').addEventListener('click', (e) => {
    e.preventDefault();
    const email = $('#email').value.trim();
    if (!email) { $('#authErr').textContent = 'Escribe tu correo primero.'; return; }
    S.resetPassword(email).then(() => { $('#authErr').textContent = 'Te enviamos un correo para restablecerla.'; }, (er) => { $('#authErr').textContent = er.message; });
  });
  $('#userForm').addEventListener('submit', (e) => {
    e.preventDefault();
    busy($('#userBtn'), async () => {
      await S.claimUsername(currentUser.uid, $('#username').value.trim(), { business: $('#bizname').value.trim(), email: currentUser.email, terminos: LEGAL, terminosAceptados: new Date().toISOString() });
      await S.logEvent(currentUser.uid, 'cuenta', `Cuenta creada con usuario @${$('#username').value.trim().toLowerCase()}`);
      location.href = 'app.html';
    }, $('#userErr'));
  });
  $('#switchAcct').addEventListener('click', async (e) => { e.preventDefault(); await S.signOut(); showAuthStep(); });

  S.onUser(async (u) => {
    currentUser = u;
    profile = u ? await S.getProfile(u.uid) : null;
    const ready = u && profile?.username;
    $('#navLogin').textContent = ready ? `@${profile.username}` : 'Iniciar sesión';
    $('#navCta').textContent = ready ? 'Ir a mi panel' : 'Crear cuenta';
    if (u && !profile?.username) { modal.classList.remove('hidden'); showUserStep(); }
    else if (ready && !modal.classList.contains('hidden')) location.href = 'app.html';
  });
  if (location.hash === '#entrar') openModal('login');
})();
