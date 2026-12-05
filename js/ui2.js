/* ===== KapiPasta: wspólne usprawnienia interfejsu (ten sam plik we wszystkich KapiPastach) =====
   1) „Skrzydełko” – chowanie i pokazywanie panelu z tematami (Ctrl+B), zapamiętane na urządzeniu.
   2) Klikalne ikony paska narzędzi: ramka + podpis (na wąskich ekranach sam symbol w ramce).
   3) Zamiast atrapy menu IDE (File/Edit/View…) – pasek nawigacji KapiPasty z przyciskami w ramkach.
   Działa na gotowym DOM-ie po każdym renderowaniu (afterRender), więc nie wymaga zmian w app.js poszczególnych KapiPast. */
(function () {
'use strict';
const LSK = 'kapipasta-ui';
const UI = (() => { try { return Object.assign({ side: true }, JSON.parse(localStorage.getItem(LSK)) || {}); } catch (e) { return { side: true }; } })();
const saveUI = () => { try { localStorage.setItem(LSK, JSON.stringify(UI)); } catch (e) { } };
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
  const r = p.getBoundingClientRect(); const left = !r.width ? !p.parentElement.querySelector('.main-col') || p.compareDocumentPosition(p.parentElement.querySelector('.main-col')) & 4 : r.left + r.width / 2 < window.innerWidth / 2;
  p.classList.toggle('kp-left', !!left);
  // szyna ze skrzydełkiem stoi OBOK panelu (nie w środku), żeby nie wpływać na jego przewijanie
  let rail = left ? p.nextElementSibling : p.previousElementSibling;
  if (!rail || !rail.classList.contains('kp-rail')) {
    document.querySelectorAll('.kp-rail').forEach(x => x.remove());
    rail = document.createElement('div'); rail.className = 'kp-rail';
    rail.innerHTML = '<button type="button" class="kp-wing"></button>';
    rail.firstChild.addEventListener('click', e => { e.stopPropagation(); toggleSide(); });
    rail.firstChild.addEventListener('mousedown', e => e.preventDefault()); // bez zaznaczania tekstu przy szybkim klikaniu
    if (left) p.after(rail); else p.before(rail);
  }
  rail.classList.toggle('kp-left', !!left); rail.classList.toggle('kp-collapsed', !UI.side);
  const w = rail.firstChild;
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

/* ---------- 3. górny pasek nawigacji (zamiast atrapy menu IDE) ---------- */
function buildMenu() {
  let mb = document.querySelector('.titlebar .menubar, header.toolbar .menubar');
  if (!mb) { const anchor = document.querySelector('header.toolbar .tb-proj'); if (anchor) { mb = document.createElement('div'); mb.className = 'menubar desk-only'; anchor.after(mb); } }
  if (!mb) return; const vw = VV() ? VV().view : ''; if (mb.dataset.kp === L() + vw) return;
  mb.dataset.kp = L() + vw; mb.classList.add('kp-menu', 'kp-vb');
    const ob = window.S && S.onboarded; const v = VV() ? VV().view : '';
    const items = [['welcome', '🏠', T('Start', 'Start')], ob && ['lesson', '📚', T('Kurs', 'Course')], ob && ['sandbox', '🏖️', T('Plac zabaw', 'Playground')], ob && ['profile', '🏅', T('Odznaki', 'Badges')], ob && ['progress', '💾', T('Postęp', 'Progress')], ob && ['teacher', '🧑‍🏫', T('Nauczyciel', 'Teacher')], ['help', '❓', T('Pomoc', 'Help')]].filter(Boolean);
    mb.innerHTML = items.map(([k, ic, tx]) => `<button type="button" class="kp-nav ${v === k ? 'on' : ''}" data-k="${k}" title="${tx}"><span class="kn-ic">${ic}</span><span class="kn-tx">${tx}</span></button>`).join('');
    mb.querySelectorAll('.kp-nav').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const k = b.dataset.k; if (k === 'progress') act('progress'); else if (k === 'help') helpModal(); else if (k === 'lesson') act('opench', VV() ? VV().ci || 0 : 0); else act('go', k); }));
    document.querySelectorAll('.titlebar .vs-search, .titlebar .vsc-cmd, header.toolbar .cmdcenter').forEach(x => x.classList.add('kp-hide')); // atrapa wyszukiwarki tylko zabiera miejsce
    document.querySelectorAll('.vstool .tb-btn[data-act="go"], .vstool .tb-btn[data-act="progress"]').forEach(x => x.classList.add('kp-hide'));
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
new MutationObserver(() => { if ((sidePanel() && !has('.kp-rail')) || (has('.titlebar .menubar, header.toolbar .menubar') && !has('.menubar.kp-menu')) || (has('header.toolbar .tb-proj') && !has('.menubar.kp-menu')) || (has('.vstool .tb-btn[title]') && !has('.vstool .kp-lab .tb-lbl'))) enhance(); }).observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B') && !(e.target && e.target.id === 'ed')) { e.preventDefault(); toggleSide(); } });
window.KP_UI = { toggleSide, enhance };
if (document.readyState !== 'loading') enhance(); else document.addEventListener('DOMContentLoaded', enhance);
})();
