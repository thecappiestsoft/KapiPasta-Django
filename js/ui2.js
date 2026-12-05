/* ===== KapiPasta: wspólne usprawnienia interfejsu (ten sam plik we wszystkich KapiPastach) =====
   1) „Skrzydełko” – chowanie i pokazywanie panelu z tematami (Ctrl+B), zapamiętane na urządzeniu.
   2) Klikalne ikony paska narzędzi: ramka + podpis (na wąskich ekranach sam symbol w ramce).
   3) Zamiast atrapy menu IDE (File/Edit/View…) – pasek nawigacji KapiPasty z przyciskami w ramkach.
      Do porównania zostały warianty: ?ui=a (działające menu IDE), ?ui=c (wyszarzona atrapa).
   Działa na gotowym DOM-ie po każdym renderowaniu (afterRender), więc nie wymaga zmian w app.js poszczególnych KapiPast. */
(function () {
'use strict';
const LSK = 'kapipasta-ui';
const UI = (() => { try { return Object.assign({ side: true }, JSON.parse(localStorage.getItem(LSK)) || {}); } catch (e) { return { side: true }; } })();
const saveUI = () => { try { localStorage.setItem(LSK, JSON.stringify(UI)); } catch (e) { } };
const VARIANT = (/[?&]ui=([abc])/.exec(location.search) || [])[1] || 'b';
const VV = () => (typeof V !== 'undefined' ? V : null);
const L = () => (window.S && S.lang === 'en' ? 'en' : 'pl');
const T = (pl, en) => (L() === 'en' ? en : pl);
const act = (a, v) => { const x = document.createElement('button'); x.dataset.act = a; if (v != null) x.dataset.a = v; x.style.display = 'none'; document.body.appendChild(x); x.click(); x.remove(); };
const has = (sel) => !!document.querySelector(sel);

/* ---------- 1. skrzydełko panelu tematów ---------- */
function sidePanel() { return document.querySelector('.vs-right') || (document.querySelector('aside.project') && document.querySelector('aside.project').parentElement.classList.contains('workspace') ? document.querySelector('aside.project') : null); }
function applySide() {
  const p = sidePanel(); if (!p) return;
  p.classList.add('kp-side'); p.classList.toggle('kp-collapsed', !UI.side);
  const r = p.getBoundingClientRect(); const left = r.left + r.width / 2 < window.innerWidth / 2;
  p.classList.toggle('kp-left', left);
  let w = p.querySelector(':scope > .kp-wing');
  if (!w) { w = document.createElement('button'); w.className = 'kp-wing'; w.type = 'button'; p.prepend(w); w.addEventListener('click', e => { e.stopPropagation(); toggleSide(); }); }
  const arrow = left ? (UI.side ? '◀' : '▶') : (UI.side ? '▶' : '◀');
  w.innerHTML = `<span class="kw-ar">${arrow}</span><span class="kw-tx">${UI.side ? T('Schowaj', 'Hide') : '📚 ' + T('Tematy', 'Topics')}</span>`;
  w.title = (UI.side ? T('Schowaj panel z tematami', 'Hide the topics panel') : T('Pokaż panel z tematami', 'Show the topics panel')) + ' (Ctrl+B)';
}
function toggleSide() { UI.side = !UI.side; saveUI(); applySide(); window.dispatchEvent(new Event('resize')); }

/* ---------- 2. ikony z podpisami ---------- */
function labelIcons() {
  document.querySelectorAll('.vstool .tb-btn[title], .titlebar .tb-btn[data-act="settings"][title], .titlebar .tb-btn[data-act="mode"][title]').forEach(b => {
    if (b.classList.contains('menu-btn') || b.querySelector('.tb-lbl')) return;
    b.classList.add('kp-lab');
    const t = b.getAttribute('title'); const short = t.length > 18 ? t.split(/[ –(]/)[0] : t;
    b.insertAdjacentHTML('beforeend', `<span class="tb-lbl">${short.replace(/</g, '&lt;')}</span>`);
  });
  document.querySelectorAll('.vstool .vt-run').forEach(b => b.classList.add('kp-lab', 'kp-run'));
  // KapiPasta Python (układ PyCharm): pionowy pasek narzędzi i przycisk Uruchom – ramki bez podpisów
  document.querySelectorAll('.workspace > nav.stripe').forEach(n => n.classList.add('kp-stripe'));
  document.querySelectorAll('header.toolbar .tb-run').forEach(b => { if (b.querySelector('.tb-lbl')) return; b.classList.add('kp-run2'); b.insertAdjacentHTML('beforeend', `<span class="tb-lbl">${T('Uruchom', 'Run')}</span>`); });
  // elementy, które tylko udają IDE (lista rozwijana konfiguracji itp.) – wyraźnie nieaktywne
  document.querySelectorAll('.vstool .vt-dd, .titlebar .vs-search, .titlebar .vsc-cmd, .titlebar .tb-proj, header.toolbar .cmdcenter').forEach(x => { x.classList.add('kp-deco'); x.title = T('Tylko wygląd IDE – nieklikalne', 'IDE look only – not clickable'); });
}

/* ---------- 3. górne menu ---------- */
function menuDefs() {
  const ide = (typeof ideOf === 'function' ? ideOf() : 'jb');
  const pl = L() === 'pl', vs = ide === 'vs';
  const N = vs ? (pl ? ['Plik', 'Edycja', 'Widok', 'Debugowanie', 'Pomoc'] : ['File', 'Edit', 'View', 'Debug', 'Help']) : ['File', 'Edit', 'View', 'Run', 'Help'];
  const ob = window.S && S.onboarded;
  return [
    [N[0], [ob && ['💾', T('Zapisz / wczytaj postęp…', 'Save / load progress…'), () => act('progress')], ob && ['🏖️', T('Nowy projekt na placu zabaw', 'New playground project'), () => act('go', 'sandbox')], ['🏠', T('Strona startowa', 'Start page'), () => act('go', 'welcome')]]],
    [N[1], [ob && ['⚙️', T('Ustawienia…', 'Settings…'), () => act('settings')], ['🌐', T('Język: polski', 'Language: Polish'), () => act('lang', 'pl')], ['🌐', T('Język: angielski', 'Language: English'), () => act('lang', 'en')]]],
    [N[2], [ob && ['📚', UI.side ? T('Schowaj panel tematów', 'Hide the topics panel') : T('Pokaż panel tematów', 'Show the topics panel'), toggleSide, 'Ctrl+B'], ['🌙', T('Tryb jasny / ciemny', 'Light / dark mode'), () => act('mode')], ob && ['🏅', T('Odznaki i postęp', 'Badges and progress'), () => act('go', 'profile')]]],
    [N[3], [ob && ['▶', T('Uruchom', 'Run'), () => act('runcur'), vs ? 'F5' : 'Shift+F10'], ob && ['🏖️', T('Plac zabaw', 'Playground'), () => act('go', 'sandbox')]]],
    [N[4], [['❓', T('Jak korzystać z KapiPasty', 'How to use KapiPasta'), helpModal], ob && ['🧑‍🏫', T('Panel nauczyciela', 'Teacher panel'), () => act('go', 'teacher')], ['🐹', T('O KapiPaście', 'About KapiPasta'), () => window.open('https://cappysoft.pl', '_blank', 'noopener')]]],
  ].map(([n, it]) => [n, it.filter(Boolean)]).filter(m => m[1].length);
}
let openMenu = null;
function closeMenus() { document.querySelectorAll('.kp-dd').forEach(x => x.remove()); document.querySelectorAll('.menubar .kp-mi.on').forEach(x => x.classList.remove('on')); openMenu = null; }
function showMenu(btn, items) {
  closeMenus(); btn.classList.add('on'); openMenu = btn;
  const r = btn.getBoundingClientRect();
  const d = document.createElement('div'); d.className = 'kp-dd'; d.style.left = r.left + 'px'; d.style.top = r.bottom + 2 + 'px';
  items.forEach(([ic, tx, fn, key]) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<span class="ic">${ic}</span><span class="tx">${tx}</span>${key ? `<span class="key">${key}</span>` : ''}`; b.addEventListener('click', e => { e.stopPropagation(); closeMenus(); fn(); }); d.appendChild(b); });
  document.body.appendChild(d);
}
function buildMenu() {
  let mb = document.querySelector('.titlebar .menubar, header.toolbar .menubar');
  if (!mb && VARIANT === 'b') { const anchor = document.querySelector('header.toolbar .tb-proj'); if (anchor) { mb = document.createElement('div'); mb.className = 'menubar desk-only'; anchor.after(mb); } }
  if (!mb) return; const vw = VARIANT === 'b' && VV() ? VV().view : ''; if (mb.dataset.kp === VARIANT + L() + vw) return;
  mb.dataset.kp = VARIANT + L(); mb.classList.add('kp-menu', 'kp-v' + VARIANT);
  if (VARIANT === 'c') {
    mb.querySelectorAll('span').forEach(s => { s.classList.add('kp-dead'); s.addEventListener('click', () => { if (typeof kapiSay === 'function') kapiSay(T('To tylko wygląd prawdziwego IDE – ten napis nic nie robi. Używaj przycisków z ramkami na pasku poniżej: ▶ Uruchom, 🏖️ Plac zabaw, 🏅 Odznaki, 💾 Postęp.', 'This only imitates a real IDE – it does nothing. Use the framed buttons on the bar below: ▶ Run, 🏖️ Playground, 🏅 Badges, 💾 Progress.'), 'think'); }); });
    mb.title = T('Atrapa menu IDE – nieklikalna', 'IDE menu look-alike – not clickable');
    return;
  }
  if (VARIANT === 'b') {
    const ob = window.S && S.onboarded; const v = VV() ? VV().view : '';
    const items = [['welcome', '🏠', T('Start', 'Start')], ob && ['lesson', '📚', T('Kurs', 'Course')], ob && ['sandbox', '🏖️', T('Plac zabaw', 'Playground')], ob && ['profile', '🏅', T('Odznaki', 'Badges')], ob && ['progress', '💾', T('Postęp', 'Progress')], ob && ['teacher', '🧑‍🏫', T('Nauczyciel', 'Teacher')], ['help', '❓', T('Pomoc', 'Help')]].filter(Boolean);
    mb.innerHTML = items.map(([k, ic, tx]) => `<button type="button" class="kp-nav ${v === k ? 'on' : ''}" data-k="${k}" title="${tx}"><span class="kn-ic">${ic}</span><span class="kn-tx">${tx}</span></button>`).join('');
    mb.dataset.kp += v;
    mb.querySelectorAll('.kp-nav').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const k = b.dataset.k; if (k === 'progress') act('progress'); else if (k === 'help') helpModal(); else if (k === 'lesson') act('opench', VV() ? VV().ci || 0 : 0); else act('go', k); }));
    document.querySelectorAll('.titlebar .vs-search, .titlebar .vsc-cmd, header.toolbar .cmdcenter').forEach(x => x.classList.add('kp-hide')); // atrapa wyszukiwarki tylko zabiera miejsce
    document.querySelectorAll('.vstool .tb-btn[data-act="go"], .vstool .tb-btn[data-act="progress"]').forEach(x => x.classList.add('kp-hide'));
    return;
  }
  // wariant A: działające menu
  const defs = menuDefs();
  mb.innerHTML = defs.map(([n], i) => `<button type="button" class="kp-mi" data-i="${i}">${n}</button>`).join('');
  mb.querySelectorAll('.kp-mi').forEach(b => {
    const items = defs[+b.dataset.i][1];
    b.addEventListener('click', e => { e.stopPropagation(); if (openMenu === b) closeMenus(); else showMenu(b, items); });
    b.addEventListener('mouseenter', () => { if (openMenu && openMenu !== b) showMenu(b, items); });
  });
}
function helpModal() {
  const rows = [['▶', T('Uruchom', 'Run'), T('uruchamia przykład albo Twój kod', 'runs the example or your code')], ['🏖️', T('Plac zabaw', 'Playground'), T('własne programy bez oceniania', 'your own programs, no grading')], ['🏅', T('Odznaki', 'Badges'), T('poziom, XP i zdobyte odznaki', 'level, XP and badges')], ['💾', T('Postęp', 'Progress'), T('zapis i wczytanie postępu (plik dla nauczyciela)', 'save and load progress (a file for the teacher)')], ['🧑‍🏫', T('Nauczyciel', 'Teacher'), T('panel nauczyciela (PIN)', 'the teacher panel (PIN)')], ['📚', T('Skrzydełko', 'Wing'), T('chowa i pokazuje panel z tematami (Ctrl+B)', 'hides and shows the topics panel (Ctrl+B)')], ['🌙 ⚙️', T('Wygląd', 'Look'), T('tryb ciemny i ustawienia', 'dark mode and settings')]];
  const html = `<div class="mh">❓ ${T('Jak korzystać z KapiPasty', 'How to use KapiPasta')}<button class="btn sm ghost" data-act="close">✕</button></div><div class="mb"><p>${T('Wygląd przypomina prawdziwe IDE, ale klikalne są <b>przyciski w ramkach</b> – na górnym pasku i na pasku narzędzi.', 'It looks like a real IDE, but the clickable parts are the <b>framed buttons</b> on the top bar and the toolbar.')}</p><table class="tt">${rows.map(r => `<tr><td style="font-size:18px">${r[0]}</td><td><b>${r[1]}</b></td><td>${r[2]}</td></tr>`).join('')}</table></div>`;
  if (typeof modal === 'function') modal(html);
}

/* ---------- podpięcie ---------- */
function enhance() { try { applySide(); labelIcons(); buildMenu(); } catch (e) { console.warn('ui2', e); } }
if (typeof window.afterRender === 'function') { const _ar = window.afterRender; window.afterRender = function () { const r = _ar.apply(this, arguments); enhance(); return r; }; }
else document.addEventListener('DOMContentLoaded', enhance);
new MutationObserver(() => { if ((sidePanel() && !sidePanel().querySelector(':scope > .kp-wing')) || (has('.titlebar .menubar, header.toolbar .menubar') && !has('.menubar.kp-menu')) || (VARIANT === 'b' && has('header.toolbar .tb-proj') && !has('.menubar.kp-menu')) || (has('.vstool .tb-btn[title]') && !has('.vstool .kp-lab .tb-lbl'))) enhance(); }).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('click', closeMenus);
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B') && !(e.target && e.target.id === 'ed')) { e.preventDefault(); toggleSide(); } if (e.key === 'Escape') closeMenus(); });
window.addEventListener('resize', () => { const p = sidePanel(); if (p) { const r = p.getBoundingClientRect(); } });
window.KP_UI = { toggleSide, enhance, variant: VARIANT };
if (document.readyState !== 'loading') enhance(); else document.addEventListener('DOMContentLoaded', enhance);
})();
