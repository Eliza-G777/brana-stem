/* Starts the site: menus, router, home page, notices, forms and the animation loop. Loaded last. */
(async () => {
const { $, readTheme } = STEM, ui = STEM.ui, { E } = ui;
STEM.configSource = await STEM.resolveConfig();
STEM.store = STEM.makeStore();
const store = STEM.store;
STEM.onLeave = STEM.onLeave || [];

/* ---------- Menus ---------- */
STEM.renderNav = () => {
  const u = STEM.state.user;
  // Admin-only links (site setup) are shown to admins only; the server checks again on every request
  document.querySelectorAll('.adminonly').forEach(a => { a.hidden = !(u && u.role === 'admin'); });
  const subs = STEM.state.subjects.filter(s => s.published !== false), pub = STEM.state.labs.filter(l => l.published !== false);
  const studios = STEM.STUDIOS.map(x => pub.find(l => l.id === x.id)).filter(Boolean);
  $('#nav').innerHTML = `<a href="#home">Home</a>
    <div class="navdd"><button type="button" class="ddbtn" aria-expanded="false" aria-haspopup="true">Simulations <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>
      <div class="ddmenu" hidden>
        <div class="ddcol"><p class="ddlabel">Subjects</p>${subs.map(s => { const n = pub.filter(l => l.subject_id === s.id).length; return `<a href="#${E(s.id)}" style="--c:${E(s.color)}"><i></i><span><b>${E(s.name)}</b><small>${n} lab${n === 1 ? '' : 's'}</small></span></a>`; }).join('')}</div>
        ${studios.length ? `<div class="ddcol"><p class="ddlabel">Project studios</p>${studios.map(l => { const sub = STEM.ui.subj(l.subject_id); return `<a href="#${E(l.id)}" style="--c:${E(sub.color)}"><i></i><span><b>${E(l.title)}</b><small>${E((STEM.STUDIOS.find(x => x.id === l.id) || {}).tag || sub.name)}</small></span></a>`; }).join('')}<a class="ddall" href="#home" data-to="q">Search all labs →</a><a class="ddall" href="#library">Simulation library (PhET and more) →</a></div>` : ''}
      </div></div>
    <a href="#blog">Blog</a><a href="#about">About</a>`;
  wireDropdown();
  requestAnimationFrame(STEM.fitNav);
  $('#acctBtn').innerHTML = u ? `<a class="btn y sm" href="#dashboard">${E((u.full_name || u.username).split(' ')[0])}</a>` : `<a class="btn y sm" href="#login">Log in</a>`;
  const links = !u ? [] : u.role === 'pending' ? [['dashboard', 'My account'], ['code', 'Python playground']] : u.role === 'student'
    ? [['dashboard', 'My progress'], ['classes', 'Classes'], ['learn', 'Courses'], ['exams', 'Exams'], ['ai', 'AI Studio'], ['certificates', 'Certificates'], ['reports', 'Lab reports'], ['profile', 'My profile']]
    : [['dashboard', 'Overview'], ['classes', 'Classes'], ['students', 'Students'], ['learn', 'Courses'], ['exams', 'Exam builder'], ['ai', 'AI Studio'], ['admin', u.role === 'admin' ? 'Admin' : 'Notices'], ['profile', 'Profile']];
  $('#acct').hidden = !u;
  $('#acct').innerHTML = u ? `<div class="wrap"><span class="who">${E(u.full_name || u.username)} <small>${E(u.role)}${u.grade ? ' · ' + E(u.grade) : ''}</small></span><nav>${links.map(([h, t]) => `<a href="#${h}">${t}</a>`).join('')}<button class="linkbtn out">Log out</button></nav></div>` : '';
  const out = $('#acct .out'); if (out) out.onclick = async () => { await store.signOut(); ui.toast('Logged out'); location.hash = 'home'; };
  if (STEM.renderTabbar) STEM.renderTabbar();
  STEM.renderDrawer(u, links);
  if (STEM.renderFooter) STEM.renderFooter();
  $('#heroCtas').innerHTML = (u ? `<a class="btn y" href="#dashboard">My dashboard</a>` : `<a class="btn y" href="#login">Log in</a>`) + STEM.state.subjects.filter(s => s.published !== false).slice(0, 4).map(s => `<a class="btn ghost" href="#${E(s.id)}">${E(s.name)}</a>`).join('');
};

/* ---------- Simulations drop-down ---------- */
function wireDropdown() {
  const dd = $('#nav .navdd'); if (!dd) return;
  const btn = dd.querySelector('.ddbtn'), menu = dd.querySelector('.ddmenu');
  const open = v => { menu.hidden = !v; btn.setAttribute('aria-expanded', String(v)); dd.classList.toggle('open', v); };
  btn.onclick = e => { e.stopPropagation(); open(menu.hidden); if (!menu.hidden) { const f = menu.querySelector('a'); if (f && e.detail === 0) f.focus(); } };
  let t; const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine) { dd.onmouseenter = () => { clearTimeout(t); open(true); }; dd.onmouseleave = () => { t = setTimeout(() => open(false), 180); }; }
  menu.onclick = e => { const a = e.target.closest('a'); if (!a) return; open(false);
    if (a.dataset.to) { e.preventDefault(); location.hash = 'home'; setTimeout(() => { const i = $('#q'); if (i) { i.closest('.band').scrollIntoView({ behavior: 'smooth' }); i.focus({ preventScroll: true }); } }, 350); } };
  STEM.closeDD = () => open(false);
}
document.addEventListener('click', e => { if (STEM.closeDD && !e.target.closest('.navdd')) STEM.closeDD(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && STEM.closeDD) STEM.closeDD(); });
STEM.markNav = r => {
  const dd = $('#nav .navdd'); if (!dd) return;
  const isSim = STEM.state.subjects.some(s => s.id === r) || STEM.state.labs.some(l => l.id === r);
  const sub = STEM.state.subjects.find(s => s.id === r) || STEM.ui.subj((STEM.state.labs.find(l => l.id === r) || {}).subject_id);
  dd.classList.toggle('cur', isSim); if (isSim && sub) dd.style.setProperty('--cur', sub.color);
  dd.querySelectorAll('.ddmenu a:not(.ddall)').forEach(a => a.getAttribute('href') === '#' + r ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (STEM.closeDD) STEM.closeDD();
};

/* ---------- Keep the top menu on one line: if the links still do not fit (long names, Amharic, many subjects), use the ☰ menu */
STEM.fitNav = () => {
  const root = document.documentElement, nav = $('#nav'); if (!nav) return;
  root.classList.remove('navtight');
  if (innerWidth < 1024) return;
  if (nav.scrollWidth > nav.clientWidth + 2) root.classList.add('navtight');
};
addEventListener('resize', () => { clearTimeout(STEM._fitT); STEM._fitT = setTimeout(STEM.fitNav, 80); });

/* ---------- Menu drawer (the ☰ button on smaller screens) ---------- */
const drawer = $('#drawer'), back = document.querySelector('.drawerback'), menuBtn = document.querySelector('.menubtn');
STEM.renderDrawer = (u, links) => {
  const subjects = STEM.state.subjects.filter(s => s.published !== false);
  drawer.innerHTML = `<div class="dhead"><b>Menu</b><button class="iconbtn dclose" aria-label="Close menu">✕</button></div>
    ${u ? `<div class="dwho"><span class="av">${E((u.full_name || u.username || '?')[0])}</span><div><b>${E(u.full_name || u.username)}</b><small>${E(u.role === 'pending' ? 'teacher (waiting for approval)' : u.role)}${u.grade ? ' · ' + E(u.grade) : ''}</small></div></div>`
      : `<div class="dauth"><a class="btn y" href="#login">Log in</a><a class="btn ghost" href="#signup">Sign up</a></div>`}
    ${u && links.length ? `<p class="dlabel">My space</p><nav class="dlinks">${links.map(([h, t]) => `<a href="#${h}">${t}</a>`).join('')}</nav>` : ''}
    <nav class="dlinks"><a href="#home"><i style="background:var(--blue)"></i>Home</a></nav>
    <p class="dlabel">Simulations</p><nav class="dlinks">
      ${subjects.map(s => `<a href="#${E(s.id)}"><i style="background:${E(s.color)}"></i>${E(s.name)}</a>`).join('')}
      <a href="#library"><i style="background:#64748b"></i>Simulation library</a></nav>
    <p class="dlabel">Community</p><nav class="dlinks">
      <a href="#blog"><i style="background:#5a3fa8"></i>Blog</a>
      <a href="#about"><i style="background:var(--gold)"></i>About us</a>
      <a href="#club"><i style="background:#e5483a"></i>Club notices</a></nav>
    <p class="dlabel">Settings</p>
    <div class="dset"><span>Language</span><button class="btn ghost sm langbtn" data-noi18n lang="am">${STEM.i18n && STEM.i18n.lang === 'am' ? 'English' : 'አማርኛ'}</button></div>
    <div class="dset"><span>Lab sounds</span><button class="btn ghost sm soundbtn" aria-pressed="${STEM.sound && STEM.sound.on}">${STEM.sound && STEM.sound.on ? '🔊' : '🔈'}</button></div>
    <div class="dset"><span>Day / night</span><button class="btn ghost sm themebtn" aria-label="Switch day or night mode">☾</button></div>
    <div class="dset"><span>App</span><a class="btn ghost sm" href="#app">Get the app</a></div>
    ${u ? '<button class="btn ghost dout">Log out</button>' : ''}`;
  if (STEM.theme) STEM.theme.apply();
  const out = drawer.querySelector('.dout'); if (out) out.onclick = async () => { STEM.closeMenu(); await store.signOut(); ui.toast('Logged out'); location.hash = 'home'; };
  drawer.querySelector('.dclose').onclick = () => STEM.closeMenu();
  STEM.markDrawer();
};
STEM.markDrawer = () => { const r = decodeURIComponent((location.hash || '#home').slice(1)) || 'home'; drawer.querySelectorAll('a[href^="#"]').forEach(a => a.getAttribute('href') === '#' + r ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); };
STEM.openMenu = () => { drawer.hidden = false; back.hidden = false; requestAnimationFrame(() => { drawer.classList.add('open'); back.classList.add('open'); }); menuBtn.setAttribute('aria-expanded', 'true'); document.body.classList.add('menuopen'); const f = drawer.querySelector('a,button'); if (f) f.focus(); };
STEM.closeMenu = () => { if (drawer.hidden) return; drawer.classList.remove('open'); back.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); document.body.classList.remove('menuopen'); setTimeout(() => { if (!drawer.classList.contains('open')) { drawer.hidden = true; back.hidden = true; } }, 220); };
menuBtn.onclick = () => drawer.hidden ? STEM.openMenu() : STEM.closeMenu();
back.onclick = () => STEM.closeMenu();
drawer.addEventListener('click', e => { if (e.target.closest('a[href]')) STEM.closeMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !drawer.hidden) { STEM.closeMenu(); menuBtn.focus(); } });
matchMedia('(min-width: 1280px)').addEventListener('change', e => { if (e.matches) STEM.closeMenu(); });

/* ---------- Notices ---------- */
const noticeHTML = n => `<article class="notice"><div class="nd"><b>${ui.fmtDate(n.date)}</b>${n.tag ? `<span>${E(n.tag)}</span>` : ''}</div><div><h3>${E(n.title)}</h3><p>${E(n.body)}</p>${n.link ? `<a href="${/^(https:\/\/|#)/.test(n.link) ? E(n.link) : '#'}">${E(n.link_text || 'Open')}</a>` : ''}</div></article>`;
const renderNews = async (sel, max) => {
  try { const n = await store.getNews(); $(sel).innerHTML = n.length ? n.slice(0, max).map(noticeHTML).join('') : '<p class="empty">No notices yet.</p>'; }
  catch (e) { $(sel).innerHTML = '<p class="empty">Notices could not be loaded.</p>'; }
};

/* ---------- Netlify forms (join club, suggest experiment) ---------- */
document.querySelectorAll('form[data-netlify]').forEach(form => form.addEventListener('submit', async e => {
  e.preventDefault();
  const msg = form.querySelector('.formmsg'), btn = form.querySelector('[type=submit]'); btn.disabled = true; msg.textContent = 'Sending…';
  try {
    const res = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(form)).toString() });
    if (!res.ok) throw new Error(res.status); form.reset(); msg.textContent = 'Thank you! The club leaders will see your message.';
  } catch (err) { msg.textContent = 'Could not send right now. Please try again, or tell a club leader in person.'; }
  btn.disabled = false;
}));

/* ---------- Router ---------- */
let routeNo = 0;
STEM.route = async (opts = {}) => {
  const no = ++routeNo;
  STEM.onLeave.forEach(f => { try { f(); } catch (e) {} });
  STEM.tracker.stop(); STEM.activeSims = []; STEM.themeDirty = true;
  if (STEM.tutor) STEM.tutor.hideAll();
  if (!opts.keepModal) document.querySelectorAll('.modal').forEach(m => m.remove());
  const r = decodeURIComponent((location.hash || '#home').slice(1)) || 'home';
  const u = STEM.state.user;
  document.querySelectorAll('.view').forEach(v => v.classList.remove('on'));
  document.querySelectorAll('#nav > a, #acct a').forEach(a => a.getAttribute('href') === '#' + r ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  STEM.markNav(r); if (r === 'library') { const dd = $('#nav .navdd'); if (dd) dd.classList.add('cur'); } if (/^(blog|post-|blog-|write)/.test(r)) { const b = $('#nav > a[href="#blog"]'); if (b) b.setAttribute('aria-current', 'page'); }
  const fixed = document.querySelector(`.view[data-view="${CSS.escape(r)}"]:not(#dyn)`);
  let title = '';
  if (fixed) {
    fixed.classList.add('on');
    if (r === 'home') { renderNews('#homeNews', 3); let prog = []; if (u) { try { prog = await store.myProgress(); } catch (e) {} } if (no === routeNo) STEM.renderHomeLabs(prog); }
    if (r === 'club') renderNews('#allNews', 50);
    title = r === 'home' ? '' : r[0].toUpperCase() + r.slice(1);
  } else {
    const dyn = $('#dyn'); dyn.classList.add('on');
    let page = null, params = null;
    for (const p of STEM.pages) { params = p.match(r); if (params) { page = p; break; } }
    const holder = document.createElement('div'); dyn.replaceChildren(holder);
    if (!page) { holder.innerHTML = ui.band('Page not found', 'That page does not exist.') + '<div class="band"><div class="wrap"><a class="btn" href="#home">Go home</a></div></div>'; }
    else if (page.roles && !u && !STEM.authReady.done) { holder.innerHTML = ui.loading; await STEM.authReady; if (no === routeNo) return STEM.route(opts); return; }
    else if (page.roles && !u) { try { sessionStorage.setItem('dscNext', r); } catch (e) {} location.hash = 'login'; return; }
    else if (page.roles && !page.roles.includes(u.role)) { holder.innerHTML = ui.band('Not available', 'Your account does not have access to this page.') + '<div class="band"><div class="wrap"><a class="btn" href="#dashboard">Go to my dashboard</a></div></div>'; }
    else {
      const slow = setTimeout(() => {
        if (no !== routeNo || !holder.isConnected) return;
        const w = document.createElement('div'); w.className = 'slowbar';
        w.innerHTML = `<span>This page is taking longer than usual. The internet may be slow.</span><button class="btn sm">Try again</button><a class="btn ghost sm" href="#home">Go home</a>`;
        w.querySelector('button').onclick = () => STEM.route(); holder.prepend(w);
      }, 10000);
      try { await page.render(holder, params); } catch (e) { console.error(e); holder.innerHTML = ui.band('Something went wrong', E(ui.err(e))) + '<div class="band"><div class="wrap"><button class="btn" onclick="STEM.route()">Try again</button> <a class="btn ghost" href="#home">Go home</a></div></div>'; }
      clearTimeout(slow); const sb = holder.querySelector('.slowbar'); if (sb) sb.remove();
      if (no !== routeNo) return;
      title = page.name === 'subject' ? params.s.name : (holder.querySelector('h2') || {}).textContent || '';
    }
  }
  document.title = (title ? title + ' · ' : '') + STEM.CONFIG.clubName;
  if (STEM.markTabbar) STEM.markTabbar();
  if (STEM.markDrawer) STEM.markDrawer(); if (STEM.closeMenu) STEM.closeMenu();
  if (!opts.keepScroll) window.scrollTo(0, 0);
};
window.addEventListener('hashchange', () => STEM.route());
// Clicking the link of the page you are already on reloads that page (no full reload needed if it got stuck).
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a || e.ctrlKey || e.metaKey) return;
  const h = a.getAttribute('href'); if (h.length > 1 && h === (location.hash || '#home')) { e.preventDefault(); STEM.route(); }
});
// Any unexpected error: tell the user and offer a way out instead of a frozen page.
let lastErr = 0;
const oops = () => { if (Date.now() - lastErr < 8000) return; lastErr = Date.now(); ui.toast('Something went wrong on this page. Click the menu link again, or go Home.', 'bad'); };
window.addEventListener('unhandledrejection', e => { console.error(e.reason); if (!/abort|timeout|Failed to fetch|NetworkError/i.test(String(e.reason && (e.reason.message || e.reason)))) oops(); });

/* ---------- Start ---------- */
if (store.mode === 'unavailable') setTimeout(() => ui.toast('The server cannot be reached right now: the labs work, but logging in is paused.', 'bad'), 800);
if (store.mode === 'demo') {
  $('#demoBar').hidden = false;
  $('#demoBar .reset').onclick = async () => { if (await ui.confirm('Reset all demo data (accounts, results, labs) to the starting example?', 'Reset', true)) { store.resetDemo(); await ui.loadSiteData(); STEM.state.user = null; STEM.renderNav(); location.hash = 'home'; STEM.route(); } };
}
// Fast start: show the page at once with the subjects and labs saved last time (or the built-in ones),
// then connect to the database in the background and refresh what changed.
// Coming back from Google sign-in with an error: say it in plain words and clean the address bar
(() => { try {
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#/, ''));
  const err = q.get('error_description') || h.get('error_description') || q.get('error') || '';
  if (err) {
    const msg = /not enabled|unsupported provider/i.test(err) ? 'Sign in with Google is not switched on for this site yet. Log in with your username and password.'
      : /access_denied|cancel/i.test(err) ? 'Google sign-in was cancelled.' : 'Google sign-in did not work. Please try again, or log in with your username and password.';
    setTimeout(() => ui.toast(msg, 'bad'), 600);
    history.replaceState(null, '', location.pathname + '#login');
  }
} catch (e) {} })();
let authDone; STEM.authReady = new Promise(r => { authDone = r; });
if (store.mode === 'demo') { // demo data lives in this browser: instant, so load it before the first page
  try { STEM.state.user = await store.init(); } catch (e) { console.error(e); }
  await STEM.brand.load();
  STEM.authReady.done = true; authDone(); await ui.loadSiteData();
} else ui.loadCachedSiteData();
STEM.renderNav();
STEM.theme.apply();
STEM.route().then(() => STEM.i18n.set(STEM.i18n.lang));
(async () => {
  if (store.mode === 'demo') { store.onChange(async u => { STEM.state.user = u; await ui.loadSiteData(); STEM.renderNav(); if (u) { let next = null; try { next = sessionStorage.getItem('dscNext'); if (next) sessionStorage.removeItem('dscNext'); } catch (e) {} if (next) location.hash = next; } }); return; }
  try { STEM.state.user = await Promise.race([store.init(), new Promise((_, rej) => setTimeout(() => rej(new Error('The database took too long to answer')), 9000))]); }
  catch (e) { console.error(e); ui.toast(navigator.onLine === false ? 'No internet. The labs work; log in again when you are back online.' : 'Could not reach the database. The labs still work.', 'bad'); }
  STEM.authReady.done = true; authDone();
  STEM.brand.load();
  const before = JSON.stringify([STEM.state.subjects, STEM.state.labs]);
  await ui.loadSiteData();
  const changed = before !== JSON.stringify([STEM.state.subjects, STEM.state.labs]);
  STEM.renderNav();
  const r = (location.hash || '#home').slice(1) || 'home';
  // Re-draw the page only if it changed and has no lab running, so a student's experiment is never restarted.
  const hasLab = !!document.querySelector('.view.on canvas');
  if (r === 'home' || (!hasLab && (changed || STEM.state.user))) await STEM.route({ keepScroll: true, keepModal: true });
  STEM.i18n.set(STEM.i18n.lang);
  store.onChange(async u => {
    STEM.state.user = u; await ui.loadSiteData(); STEM.renderNav(); if (u && STEM.offline) STEM.offline.flush();
    if (u) { let next = null; try { next = sessionStorage.getItem('dscNext'); if (next) sessionStorage.removeItem('dscNext'); } catch (e) {} if (next) location.hash = next; }
  });
})();

/* ---------- Animation loop for the simulations ---------- */
// Only labs that are on the screen are drawn, so a page with many labs stays smooth on school computers and phones.
let last = 0, themeTick = 0;
STEM.themeDirty = true;
const loop = t => {
  const dt = Math.min(.05, last ? (t - last) / 1000 : 0); last = t;
  const sims = STEM.activeSims;
  if (sims && sims.length) {
    if (STEM.themeDirty || ++themeTick > 90) { readTheme(); STEM.themeDirty = false; themeTick = 0; }
    for (const s of sims) if (s.frame && s.__vis !== false) { try { s.frame(dt); } catch (e) { if (!s.__err) { s.__err = 1; console.error(e); } } }
  }
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
})();
