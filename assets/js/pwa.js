/* Brana STEM as an app: offline support, "Install app", the phone bottom menu, offline and update notices, and the #app page. */
(() => {
const ui = STEM.ui, { E } = ui, $ = STEM.$;
const app = STEM.app = {
  prompt: null,
  standalone: () => matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay), (display-mode: minimal-ui)').matches || navigator.standalone === true,
  ios: () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  canRegister: () => { try { return !!navigator.serviceWorker && (location.protocol === 'https:' && !/claudeusercontent|claude\.ai/.test(location.host) || location.hostname === 'localhost'); } catch (e) { return false; } }
};

/* ---------- Offline support ---------- */
if (app.canRegister()) try {
  navigator.serviceWorker.addEventListener('message', e => { if (e.data === 'brana-updated') showUpdate(); });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const w = reg.installing; if (!w) return;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate();
        });
      });
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    }).catch(e => console.warn('Offline support is off:', e));
  });
} catch (e) { console.warn('Offline support is off:', e); }
const showUpdate = () => {
  if ($('#updbar')) return;
  const b = document.createElement('div'); b.id = 'updbar'; b.className = 'appbar';
  b.innerHTML = `<span>A new version of Brana STEM is ready.</span><button class="btn y sm">Update now</button><button class="linkbtn">Later</button>`;
  b.querySelector('.btn').onclick = () => location.reload();
  b.querySelector('.linkbtn').onclick = () => b.remove();
  document.body.appendChild(b);
};

/* ---------- Offline notice ----------
   Some phones and in-app viewers say "offline" when they are not, so the bar only shows after a real request to this site fails. */
const reallyOffline = async () => {
  if (navigator.onLine !== false) return false;
  if (!/^https?:$/.test(location.protocol) || /claudeusercontent|claude\.ai/.test(location.host)) return false;
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 5000);
    await fetch('/api/config?ping=' + Date.now(), { cache: 'no-store', signal: ctl.signal }); clearTimeout(t);
    return false; // any answer (even 404) means we are online
  } catch (e) { return true; }
};
let offClosed = false;
const net = async () => {
  const off = await reallyOffline();
  let b = $('#offbar');
  if (!off) { if (b) b.remove(); offClosed = false; return; }
  if (b || offClosed) return;
  b = document.createElement('div'); b.id = 'offbar'; b.className = 'offbar';
  b.innerHTML = `<span>No internet right now. The labs still work. Logins, classes, exams and the AI tutor come back when you reconnect.</span> <button class="linkbtn" aria-label="Close">✕</button>`;
  b.querySelector('button').onclick = () => { offClosed = true; b.remove(); };
  document.body.prepend(b);
};
window.addEventListener('online', net); window.addEventListener('offline', net);
document.addEventListener('DOMContentLoaded', net);

/* ---------- Install ---------- */
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); app.prompt = e; updateInstall(); });
window.addEventListener('appinstalled', () => { app.prompt = null; updateInstall(); ui.toast('Brana STEM is installed. Open it from your home screen or apps list.'); });
const updateInstall = () => document.querySelectorAll('.installbtn').forEach(b => { b.hidden = app.standalone() || !(app.prompt || app.ios()); });
app.install = async () => {
  if (app.prompt) {
    app.prompt.prompt();
    const r = await app.prompt.userChoice.catch(() => null);
    app.prompt = null; updateInstall();
    if (r && r.outcome === 'accepted') ui.toast('Installing Brana STEM…');
    else try { localStorage.setItem('branaInstallDismissed', String(Date.now())); } catch (e) {} // never asked again unless they click
    return;
  }
  const m = ui.modal(`<h3>Install Brana STEM</h3>${howTo()}<div class="row end"><a class="btn ghost" href="#app">More ways to install</a></div>`);
  m.el.querySelector('a').onclick = () => m.close();
};
const howTo = () => app.ios()
  ? `<ol class="howto"><li>Open this site in <b>Safari</b>.</li><li>Tap the <b>Share</b> button <span aria-hidden="true">⬆︎</span>.</li><li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>`
  : `<ol class="howto"><li>Open the browser menu <b>⋮</b> (Chrome or Edge).</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li><li>Open <b>Brana STEM</b> from your home screen or apps list.</li></ol>`;
document.addEventListener('click', e => { const b = e.target.closest('.installbtn'); if (b) { e.preventDefault(); app.install(); } });
document.addEventListener('DOMContentLoaded', updateInstall);
if (app.standalone()) document.documentElement.classList.add('is-app');

/* ---------- Phone bottom menu ---------- */
const ICON = {
  labs: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3M7.5 14h9',
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  classes: 'M3 7h18v12H3zM8 7V4h8v3M3 12h18',
  learn: 'M4 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4zM20 5h-4a2 2 0 0 0-2 2',
  exams: 'M6 3h9l4 4v14H6zM9 12l2 2 4-4',
  me: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  students: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20a7 7 0 0 1 14 0M16 4a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 4 6',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
  login: 'M10 4h9v16h-9M3 12h11M10 8l4 4-4 4',
  club: 'M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2l.9-5.5-4-3.9 5.5-.8z'
};
STEM.renderTabbar = () => {
  const u = STEM.state.user;
  const items = !u ? [['home', 'Home', 'home'], ['sims', 'Labs', 'labs'], ['club', 'Club', 'club'], ['login', 'Log in', 'login']]
    : u.role === 'pending' ? [['home', 'Home', 'home'], ['sims', 'Labs', 'labs'], ['code', 'Code', 'code'], ['dashboard', 'Me', 'me']]
    : u.role === 'student' ? [['home', 'Home', 'home'], ['sims', 'Labs', 'labs'], ['classes', 'Classes', 'classes'], ['exams', 'Exams', 'exams'], ['dashboard', 'Me', 'me']]
    : [['home', 'Home', 'home'], ['sims', 'Labs', 'labs'], ['classes', 'Classes', 'classes'], ['students', 'Students', 'students'], ['dashboard', 'Me', 'me']];
  let bar = $('#tabbar');
  if (!bar) { bar = document.createElement('nav'); bar.id = 'tabbar'; bar.className = 'tabbar'; bar.setAttribute('aria-label', 'Quick menu'); document.body.appendChild(bar); }
  bar.innerHTML = items.map(([h, t, i]) => `<a href="#${h}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[i]}"/></svg><span>${t}</span></a>`).join('');
  const sb = bar.querySelector('a[href="#sims"]'); if (sb) sb.onclick = e => { e.preventDefault(); simSheet(); };
  STEM.markTabbar();
};
// Phone "Labs" button: a sheet with every subject's simulations, the project studios and the library
const simSheet = () => {
  const subs = STEM.state.subjects.filter(x => x.published !== false), pub = STEM.state.labs.filter(l => l.published !== false);
  const studios = STEM.STUDIOS.map(x => pub.find(l => l.id === x.id)).filter(Boolean);
  const m = ui.modal(`<h3>Simulations</h3><nav class="sheetlist">${subs.map(x => { const n = pub.filter(l => l.subject_id === x.id).length; return `<a href="#${E(x.id)}" style="--c:${E(x.color)}"><i></i><b>${E(x.name)}</b><small>${n} lab${n === 1 ? '' : 's'}</small></a>`; }).join('')}</nav>
    ${studios.length ? `<p class="dlabel">Project studios</p><nav class="sheetlist">${studios.map(l => `<a href="#${E(l.id)}" style="--c:${E(ui.subj(l.subject_id).color)}"><i></i><b>${E(l.title)}</b></a>`).join('')}</nav>` : ''}
    <nav class="sheetlist"><a href="#library" style="--c:#64748b"><i></i><b>Simulation library (PhET and more)</b></a></nav>`);
  m.el.classList.add('sheet'); m.el.querySelectorAll('a').forEach(a => a.addEventListener('click', () => m.close()));
};
STEM.markTabbar = () => {
  const r = decodeURIComponent((location.hash || '#home').slice(1)) || 'home';
  const isSim = STEM.state.subjects.some(x => x.id === r) || STEM.state.labs.some(l => l.id === r) || r === 'library';
  const root = isSim ? 'sims' : r.startsWith('class-') ? 'classes' : /^(course|lesson|assignment)-/.test(r) ? 'learn' : /^(exam|results)-/.test(r) ? 'exams' : r.startsWith('student-') ? 'students' : r;
  document.querySelectorAll('#tabbar a').forEach(a => a.getAttribute('href') === '#' + root ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
};
window.addEventListener('hashchange', () => STEM.markTabbar && STEM.markTabbar());

/* ---------- #app page: install on phones and computers ---------- */
STEM.pages.push({
  name: 'app', match: r => r === 'app' ? {} : null,
  async render(el) {
    const ready = app.standalone();
    el.innerHTML = ui.band('Get the Brana STEM app', 'Install it once and open it like any other app, on phones, tablets and computers. The labs keep working without internet.') + `<div class="band"><div class="wrap">
      <div class="appintro">
        <img src="${window.BRANA_ICON || 'assets/icons/icon-192.png'}" alt="" width="96" height="96">
        <div>${ready ? '<p class="lead">✓ You are using the installed app.</p>' : `<p class="lead">Installing takes a few seconds and uses very little space.</p><button class="btn y installbtn big">Install Brana STEM</button>`}
          <p class="note">One app for everyone: students and teachers log in with the same account they use on the website.</p></div>
      </div>
      <div class="appgrid">
        <article class="card"><h3>Android phone or tablet</h3><ol class="howto"><li>Open this website in <b>Chrome</b>.</li><li>Tap <b>Install app</b> (or menu <b>⋮</b> → <b>Add to Home screen</b>).</li><li>Brana STEM appears with your other apps.</li></ol></article>
        <article class="card"><h3>iPhone or iPad</h3><ol class="howto"><li>Open this website in <b>Safari</b>.</li><li>Tap <b>Share</b> ⬆︎ → <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>.</li></ol></article>
        <article class="card"><h3>Windows, Mac, Linux or Chromebook</h3><ol class="howto"><li>Open this website in <b>Chrome</b> or <b>Edge</b>.</li><li>Click the install icon <b>⊕</b> at the right end of the address bar.</li><li>Brana STEM opens in its own window and gets a desktop icon.</li></ol></article>
        <article class="card"><h3>Computer lab with no internet</h3><p>Open each lab once while online. After that, the simulations and the Python editor work offline. Logins, classes, exams and the AI tutor need the internet.</p></article>
      </div>
      <p class="note">For teachers: the app can also be published on the Google Play Store and Microsoft Store. See APP.md in the project files.</p>
    </div></div>`;
    updateInstall();
  }
});
})();
