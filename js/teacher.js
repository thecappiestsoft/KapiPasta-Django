/* ===== Teacher panel ===== */
let T = Object.assign({ pin: null, students: {} }, lsGet(LST) || {});
const TV = { auth: false, sort: 'xp', dir: -1, filter: '', msg: '' };
const tsave = () => lsSet(LST, T);
function openTeacher() { V.view = 'teacher'; V.drawer = false; render(); scrollTop(); }
/* PIN: PBKDF2-SHA256 with a random salt (slow to guess offline) + a growing wait after wrong attempts.
   It only guards this device's teacher view; real access control needs a server (see README). */
function legacyHashPin(p) { return fnv(SALT + 'pin' + p) + fnv(p + SALT); }
const PIN_ITER = 250000;
const toHex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
async function pbkdf2(p, saltHex, iter) {
  if (!(window.crypto && crypto.subtle)) { let h = saltHex + p; for (let i = 0; i < iter / 50; i++) h = fnv(h + p) + fnv(p + h + i); return 'x' + h; } // non-secure origin fallback
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(p), 'PBKDF2', false, ['deriveBits']);
  const salt = new Uint8Array(saltHex.match(/../g).map(h => parseInt(h, 16)));
  return toHex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256));
}
async function makePin(p) { const salt = toHex((window.crypto && crypto.getRandomValues) ? crypto.getRandomValues(new Uint8Array(16)) : Uint8Array.from({ length: 16 }, () => Math.random() * 256 | 0)); return { v: 2, salt, iter: PIN_ITER, hash: await pbkdf2(p, salt, PIN_ITER) }; }
async function checkPin(p) {
  if (typeof T.pin === 'string') { if (legacyHashPin(p) !== T.pin) return false; T.pin = await makePin(p); tsave(); return true; }
  return !!(T.pin && T.pin.hash && await pbkdf2(p, T.pin.salt, T.pin.iter || PIN_ITER) === T.pin.hash);
}
function pinWait() { const f = T.fail || { n: 0, until: 0 }; return Math.max(0, Math.ceil((f.until - Date.now()) / 1000)); }
function pinFailed() { const f = T.fail || { n: 0, until: 0 }; f.n++; if (f.n >= 5) f.until = Date.now() + Math.min(3600, 30 * 2 ** (f.n - 5)) * 1000; T.fail = f; tsave(); }

const tMins = () => (Array.isArray(T.grades) && T.grades.length === 6 ? T.grades : GRADE_MIN);
const tGrade = p => (p > 0 ? gradeOf(p, tMins()) : 0);
function stuStats(o) {
  o.stage = normStage(o.stage);
  const C = course(); let n = 0, d = 0, first = 0, att = 0; const chs = [];
  C.forEach(ch => { let cn = 0, cd = 0; ch.lessons.forEach(L => L.tasks.forEach(t => { if (t.l > o.stage) return; cn++; const r = o.done[t.id]; if (r && r[0]) { cd++; if (r[1]) first++; } })); n += cn; d += cd; chs.push(cn ? cd / cn : 0); });
  let sec = 0, away = 0, awaySec = 0;
  for (const id in o.done) { const r = o.done[id]; if (r[2] > 0) att++; sec += r[3] || 0; away += r[4] || 0; awaySec += r[5] || 0; }
  const lv = levelOf(o.xp).lv;
  const app = o.appt || []; const appSec = app[0] || 0, leaves = app[1] || 0, leaveSec = app[2] || 0;
  return { n, d, p: n ? d / n : 0, acc: d ? first / d : 0, chs, lv, att, sec, away, awaySec, appSec, leaves, leaveSec, ...clipStats(o) };
}
/* ===== integrity: a progress file is made on the student's device, so the teacher re-checks what can be checked ===== */
function taskIndex() { const m = {}; for (const lg in COURSE_DATA) COURSE_DATA[lg].forEach(ch => ch.lessons.forEach(L => L.tasks.forEach(t => { if (!m[t.id] || lg === S.lang) m[t.id] = t; }))); return m; }
function integrity(o) {
  const ix = taskIndex(); let unknown = 0, max = 0, firsts = 0, codeDone = 0, noProof = 0;
  for (const id in o.done) { const r = o.done[id]; const t = ix[id]; if (!t) { unknown++; continue; } if (!r[0]) continue;
    max += BASE[t.t] + (t.l - 1) * 5 + 5; if (r[1]) firsts++;
    if (t.t === 'code') { codeDone++; if (!o.proof || !o.proof[id]) noProof++; } }
  max += Math.floor(firsts / 5) * 10;
  const issues = [];
  if (unknown) issues.push(tr('tUnknown', { n: unknown }));
  if ((o.xp || 0) > max) issues.push(tr('tXpOver', { xp: o.xp, max }));
  if (noProof) issues.push(tr('tVerMiss', { n: noProof }));
  if (o.ver && o.ver.bad) issues.push(tr('tVerBad', { n: o.ver.bad }));
  return { issues, codeDone, max };
}
function integrityCell(o) { const I = integrity(o); if (I.issues.length) return `<span title="${esc(I.issues.join(' · '))}" style="cursor:help">⚠️</span>`; return o.ver ? `<span title="${esc(tr('tVerOk', { n: o.ver.ok }))}">✔</span>` : `<span class="muted" title="${esc(tr('tNoVer'))}">–</span>`; }
function integrityBox(k, o) {
  const I = integrity(o);
  return `<h3 style="margin-top:14px">🛡️ ${tr('tIntegrity')}</h3><p class="muted" style="font-size:13px">${tr('tIntD')}</p>
<p>${I.issues.length ? I.issues.map(x => '⚠️ ' + esc(x)).join('<br>') : (o.ver ? '✔ ' + esc(tr('tVerOk', { n: o.ver.ok })) : esc(tr('tNoVer')))}</p>
${I.codeDone ? `<div class="row-btns"><button class="btn" data-act="tverify" data-a="${esc(k)}">🔍 ${tr('tVerify')}</button></div>` : ''}`;
}
/* re-run the student's code from the progress file with the same checks the app uses */
async function verifyCode(t, src) {
  if (!src) return false;
  const files = typeof src === 'string' ? fileMap(t, src) : Object.assign({}, src);
  try { const res = await runChecks(t, files, { stopOnFail: true }); return res.every(r => r.ok); } catch (e) { return false; }
}
async function verifyStudent(k) {
  const o = T.students[k]; if (!o) return; const ix = taskIndex(); let ok = 0, bad = 0;
  toast('🔍 ' + tr('tVerify') + '…', 4000);
  for (const id in (o.proof || {})) { const t = ix[id]; if (!t || t.t !== 'code' || !(o.done[id] && o.done[id][0])) continue; if (await verifyCode(t, o.proof[id])) ok++; else bad++; }
  o.ver = { ok, bad, at: Date.now() }; tsave(); closeModal(); studentDetails(k); renderMain();
}
function unlockBox() {
  const C = course(); const sel = TV.unlock || [];
  const code = makeUnlockCode(sel, T.grades);
  const link = code ? location.href.split('#')[0] + '#unlock-' + code.toLowerCase() : '';
  return `<details class="readme"${TV.unlockOpen ? ' open' : ''}><summary><b>🔓 ${tr('tUnlock')}</b></summary><p class="muted" style="font-size:13px">${tr('tUnlockD')}</p>
<div class="grades">${C.map((ch, i) => `<label style="cursor:pointer"><input type="checkbox" data-act="tunlockch" data-a="${i}" ${sel.includes(i) ? 'checked' : ''}> <span>${ch.icon[S.theme]} ${i + 1}. ${esc(chName(ch))}</span></label>`).join('')}</div>
${!sel.length ? `<p class="muted" style="font-size:13px">${tr('tUnlockPick')}</p>` : ''}${T.grades ? `<p class="muted" style="font-size:13px">📝 ${tr('tUnlockGrades')}</p>` : ''}${code ? `<p>${tr('tUnlockCode')}: <b id="tucode" style="font-family:var(--mono,monospace);font-size:18px;letter-spacing:1px">${code}</b> <button class="btn sm" data-act="copy" data-src="tucode">${tr('copyCode')}</button></p>
<p class="muted" style="font-size:13px">${tr('tUnlockLink')}: <span id="tulink" style="word-break:break-all">${esc(link)}</span> <button class="btn sm" data-act="copy" data-src="tulink">📋</button></p>` : ''}</details>`;
}
function gradesBox() {
  const m = tMins();
  return `<details class="readme"${T.grades ? ' open' : ''}><summary><b>📝 ${tr('tGrades')}</b> <span class="muted">(${[2, 3, 4, 5, 6].map(g => `${g}: ${Math.round(m[g - 1] * 100)}%`).join(' · ')})</span></summary><p class="muted" style="font-size:13px">${tr('tGradesD')}</p>
<div class="row-btns" style="align-items:flex-end">${[2, 3, 4, 5, 6].map(g => `<label style="display:flex;flex-direction:column;font-size:12px">${tr('tGrade')} ${g}<span style="display:flex;align-items:center;gap:3px"><input class="inp" id="tg${g}" type="number" min="1" max="100" value="${Math.round(m[g - 1] * 100)}" style="width:72px">%</span></label>`).join('')}
<button class="btn pri" data-act="tgrades">${tr('save')}</button><button class="btn ghost" data-act="tgradesreset">${tr('tGradesReset')}</button></div></details>`;
}
function heatColor(p) { if (p <= 0) return 'var(--line)'; const h = Math.round(p * 120); return `hsl(${h} 65% 45%)`; }
function teacherView() {
  if (!T.pin) return `<div class="doc"><div class="crumb">// teacher.py</div><div class="banner">${capy({ size: 120, mood: 'think' })}<div><h1>🧑‍🏫 ${tr('teacher')}</h1><p class="muted">${tr('tPinSet')}</p></div></div>
<div class="readme" style="max-width:360px"><input class="inp" id="tpin" type="password" inputmode="numeric" maxlength="12" placeholder="••••"><div class="row-btns"><button class="btn pri" data-act="tsetpin">${tr('save')}</button></div>${TV.msg ? `<div class="pybox e">${TV.msg}</div>` : ''}</div></div>`;
  if (!TV.auth) return `<div class="doc"><div class="crumb">// teacher.py</div><div class="banner">${capy({ size: 120, mood: 'think' })}<div><h1>🧑‍🏫 ${tr('teacher')}</h1><p class="muted">${tr('tPin')}</p></div></div>
<div class="readme" style="max-width:360px"><input class="inp" id="tpin" type="password" inputmode="numeric" maxlength="12" placeholder="••••"><div class="row-btns"><button class="btn pri" data-act="tlogin">${tr('tEnter')}</button></div>${TV.msg ? `<div class="pybox e">${TV.msg}</div>` : ''}</div></div>`;
  const C = course();
  let list = Object.entries(T.students).map(([k, o]) => ({ k, o, s: stuStats(o) }));
  const classes = [...new Set(list.map(x => x.o.cls || '—'))].sort();
  if (TV.filter) list = list.filter(x => (x.o.cls || '—') === TV.filter);
  const key = { name: x => (x.o.name || '').toLowerCase(), cls: x => x.o.cls || '', stage: x => x.o.stage, lv: x => x.o.xp, xp: x => x.o.xp, prog: x => x.s.p, acc: x => x.s.acc, time: x => x.s.sec, away: x => x.s.away, clip: x => x.s.clipAP * 1e4 + x.s.clipAC, rc: x => x.s.rcA, app: x => x.s.appSec, leaves: x => x.s.leaves, last: x => x.o.ts }[TV.sort] || (x => x.o.xp);
  list.sort((a, b) => (key(a) > key(b) ? 1 : key(a) < key(b) ? -1 : 0) * TV.dir);
  const avg = f => list.length ? list.reduce((a, x) => a + f(x), 0) / list.length : 0;
  const th = (k, n) => `<th data-act="tsort" data-a="${k}">${n}${TV.sort === k ? (TV.dir < 0 ? ' ▼' : ' ▲') : ''}</th>`;
  // hardest tasks
  const agg = {};
  list.forEach(({ o }) => { for (const id in o.done) { const r = o.done[id]; if (!r[2] && !r[0]) continue; const a = agg[id] || (agg[id] = { att: 0, fail: 0 }); a.att++; if (!r[1]) a.fail++; } });
  const tinfo = {}; C.forEach((ch, ci) => ch.lessons.forEach((L, li) => L.tasks.forEach(t => tinfo[t.id] = { t, L, ci, li })));
  const hard = Object.entries(agg).filter(([id, a]) => a.fail > 0 && tinfo[id]).sort((a, b) => b[1].fail / b[1].att - a[1].fail / a[1].att || b[1].fail - a[1].fail).slice(0, 10);
  const strip = s => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return `<div class="doc" style="max-width:1100px"><div class="crumb">// teacher.py</div>
<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><h1 style="flex:1">🧑‍🏫 ${tr('teacher')}</h1><button class="btn sm" data-act="tcsv">${tr('tCsv')}</button><button class="btn sm ghost" data-act="tclear" style="color:var(--bad)">🗑️ ${tr('tClear')}</button><button class="btn sm ghost" data-act="tlogout">🔒 ${tr('tLogout')}</button></div>
<div class="readme"><h3>📥 ${tr('tImport')}</h3><p class="muted">${tr('tImportD')}</p>
<div class="drop" id="tdrop"><input type="file" id="tfile" accept=".txt,.kapi,text/plain" multiple hidden><button class="btn pri" data-act="pickfile" data-a="tfile">${tr('pickFile')}</button></div>
<textarea class="inp" id="tpaste" placeholder="${tr('pasteCode')}" style="margin-top:8px"></textarea><div class="row-btns"><button class="btn" data-act="tpaste">${tr('load')}</button>${TV.msg ? `<span class="chip acc">${TV.msg}</span>` : ''}</div></div>
${gradesBox()}
${unlockBox()}
${Object.keys(T.students).length ? `
<div class="statgrid"><div class="stat"><div class="l">👩‍🎓 ${tr('tStudents')}</div><div class="v">${list.length}</div></div><div class="stat"><div class="l">💎 ${tr('tAvgXp')}</div><div class="v">${Math.round(avg(x => x.o.xp))}</div></div>
<div class="stat"><div class="l">📈 ${tr('tAvgProg')}</div><div class="v">${Math.round(avg(x => x.s.p) * 100)}%</div></div><div class="stat"><div class="l">🎯 ${tr('tAcc')}</div><div class="v">${Math.round(avg(x => x.s.acc) * 100)}%</div></div></div>
<div class="row-btns" style="align-items:center"><span class="muted">${tr('tFilter')}:</span><select class="inp" id="tfilter" style="width:auto">${['', ...classes].map(c => `<option value="${esc(c)}" ${TV.filter === c ? 'selected' : ''}>${c ? esc(c) : tr('tAll')}</option>`).join('')}</select></div>
<div class="tscroll"><table class="tbl"><thead><tr>${th('name', tr('tName'))}${th('cls', tr('tClass'))}${th('stage', tr('tStage'))}${th('lv', tr('tLevel'))}${th('xp', 'XP')}${th('prog', tr('tProg'))}${th('acc', tr('tAcc'))}${th('app', '🕒')}${th('time', '⏱ ' + tr('tTime'))}${th('leaves', '🚪')}${th('away', '👀')}${th('clip', '📋')}${th('rc', '🖱️')}<th>${tr('tChapters')}</th>${th('last', tr('tLast'))}<th title="${esc(tr('tIntegrity'))}">🛡️</th><th></th></tr></thead><tbody>
${list.map(({ k, o, s }) => `<tr><td><b>${esc(o.name)}</b></td><td>${esc(o.cls || '—')}</td><td>${['🌱', '🚀', '🏆'][o.stage - 1]}</td><td>${s.lv}</td><td>${o.xp}</td><td><div class="pbar" style="width:70px;display:inline-block;vertical-align:middle"><i style="width:${Math.round(s.p * 100)}%"></i></div> ${Math.round(s.p * 100)}%</td><td>${Math.round(s.acc * 100)}%</td>
<td title="${esc(tr('appTime'))}">${s.appSec ? fmtDur(s.appSec) : '—'}</td><td>${s.sec ? fmtDur(s.sec) : '—'}</td><td title="${esc(tr('appLeaves'))}${s.leaves ? ': ' + fmtDur(s.leaveSec) : ''}">${s.leaves ? `<b style="color:${s.leaves > 10 ? 'var(--bad)' : 'inherit'}">${s.leaves}</b>` : '0'}</td><td title="${esc(tr('tAway'))}${s.away ? ': ' + fmtDur(s.awaySec) : ''}">${s.away ? `<b style="color:${s.away > 5 ? 'var(--bad)' : 'inherit'}">${s.away}</b>` : '0'}</td>${clipCell(s)}${rcCell(s)}<td>${s.chs.map((p, i) => `<span class="heat" style="background:${heatColor(p)}" title="${i + 1}. ${esc(chName(C[i]))}: ${Math.round(p * 100)}% · ${esc(tr('tGrade'))} ${tGrade(p) || '—'}">${tGrade(p) || '·'}</span>`).join(' ')}</td><td>${new Date(o.ts).toLocaleDateString()}</td><td>${integrityCell(o)}</td><td><button class="btn sm" data-act="tdet" data-a="${esc(k)}">${tr('tDetails')}</button> <button class="btn sm ghost" data-act="tdel" data-a="${esc(k)}">✕</button></td></tr>`).join('')}
</tbody></table></div>
<h2 style="margin-top:20px">🔥 ${tr('tHard')}</h2><p class="muted">${tr('tHardD')}</p>
${hard.length ? `<div class="projlist">${hard.map(([id, a]) => { const I = tinfo[id]; return `<div class="proj" style="cursor:default"><span class="pi" style="background:${heatColor(1 - a.fail / a.att)}">${TICO(I.t)}</span><span style="flex:1;min-width:0"><span class="pn">${esc(strip(I.t.q)).slice(0, 110)}</span><br><span class="pp">${I.ci + 1}.${I.li + 1} ${esc(I.L.title)} · ${tr('tFails', { n: a.fail + '/' + a.att })}</span></span></div>`; }).join('')}</div>` : `<p class="muted">${tr('tNone')}</p>`}

<h2 style="margin-top:20px">🎓 ${tr('tSkills')}</h2><p class="muted">${tr('tSkillsD')}</p>
<div class="tscroll"><table class="tbl skills"><thead><tr><th>#</th><th>${W().ch}</th><th>${tr('tSkills')}</th><th>%</th></tr></thead><tbody>${C.map((ch, i) => { const p = list.length ? list.reduce((a, x) => a + x.s.chs[i], 0) / list.length : 0; return `<tr><td>${i + 1}</td><td>${ch.icon[S.theme]} ${esc(chName(ch))}</td><td class="wrap">${esc(ch.outcomes || ch.topic)}</td><td><span class="heat" style="background:${heatColor(p)}">${Math.round(p * 100)}</span></td></tr>`; }).join('')}</tbody></table></div>
` : `<div class="readme">${capy({ size: 90, mood: 'think' })}<p>${tr('tEmpty')}</p></div>`}</div>`;
}
function studentDetails(k) {
  const o = T.students[k]; if (!o) return; const C = course(); const s = stuStats(o);
  const rows = []; C.forEach((ch, ci) => ch.lessons.forEach((L, li) => { const ts = L.tasks.filter(t => t.l <= o.stage); const d = ts.filter(t => o.done[t.id] && o.done[t.id][0]).length; const f = ts.filter(t => o.done[t.id] && o.done[t.id][1]).length; const tries = ts.reduce((a, t) => a + (o.done[t.id] ? o.done[t.id][2] : 0), 0); const sec = ts.reduce((a, t) => a + ((o.done[t.id] || [])[3] || 0), 0); const aw = ts.reduce((a, t) => a + ((o.done[t.id] || [])[4] || 0), 0); const sf = starsFor(ts, Object.fromEntries(ts.filter(t => o.done[t.id]).map(t => [t.id, { ok: o.done[t.id][0], first: o.done[t.id][1] }]))); rows.push({ ci, li, L, n: ts.length, d, f, tries, sec, aw, grade: sf.grade, perfect: sf.perfect }); }));
  const weak = rows.filter(r => r.d > 0 && r.f / Math.max(r.d, 1) < .6).map(r => `${r.ci + 1}.${r.li + 1} ${esc(r.L.title)}`);
  modal(`<div class="mh">👩‍🎓 ${esc(o.name)} ${o.cls ? '· ' + esc(o.cls) : ''}<button class="btn sm ghost" data-act="close">✕</button></div><div class="mb">
<div class="statgrid">${clipTile(s)}${rcTile(s)}<div class="stat"><div class="l">⭐ ${tr('level')}</div><div class="v">${s.lv}</div></div><div class="stat"><div class="l">💎 XP</div><div class="v">${o.xp}</div></div><div class="stat"><div class="l">✅ ${tr('tasksDone')}</div><div class="v">${s.d}/${s.n}</div></div><div class="stat"><div class="l">🎯 ${tr('accuracy')}</div><div class="v">${Math.round(s.acc * 100)}%</div></div><div class="stat"><div class="l">🕒 ${tr('appTime')}</div><div class="v">${fmtDur(s.appSec)}</div></div><div class="stat"><div class="l">🚪 ${tr('appLeaves')}</div><div class="v">${s.leaves}${s.leaves ? ` <small class="muted">(${fmtDur(s.leaveSec)})</small>` : ''}</div></div><div class="stat"><div class="l">⏱ ${tr('tTime')}</div><div class="v">${fmtDur(s.sec)}</div></div><div class="stat"><div class="l">👀 ${tr('tAway')}</div><div class="v">${s.away}${s.away ? ` <small class="muted">(${fmtDur(s.awaySec)})</small>` : ''}</div></div><div class="stat"><div class="l">🔥 ${tr('streak')}</div><div class="v">${o.streak || 0}</div></div><div class="stat"><div class="l">🏅 ${tr('badges')}</div><div class="v">${(o.badges || []).length}</div></div></div>
<h3 style="margin-top:14px">📝 ${tr('chapGrades')}</h3><div class="grades">${s.chs.map((p, i) => `<div><span>${i + 1}. ${esc(chName(C[i]))}</span><span class="muted">${Math.round(p * 100)}%</span> <b class="gnum" style="font-size:15px">${tGrade(p) || '—'}</b></div>`).join('')}</div>${integrityBox(k, o)}<h3 style="margin-top:14px">📌 ${tr('tWeak')}</h3><p>${weak.length ? weak.join('<br>') : tr('tNone')}</p>
<div class="tscroll"><table class="tbl"><thead><tr><th>#</th><th>${W().les}</th><th>✅</th><th>🎯</th><th>↻</th><th>⏱</th><th title="${esc(tr('tAway'))}">👀</th><th title="${esc(tr('tClip'))}">📋</th><th>⭐</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.ci + 1}.${r.li + 1}</td><td>${esc(r.L.title)}</td><td>${r.d}/${r.n}</td><td>${r.d ? Math.round(r.f / r.d * 100) + '%' : '—'}</td><td>${r.tries}</td><td>${r.sec ? fmtDur(r.sec) : '—'}</td><td>${r.aw || ''}</td><td>${clipLes(o, r.L)}</td><td style="white-space:nowrap">${r.grade ? `<span class="stars" title="${esc(tr('grade'))}: ${r.grade}">${starRow(r.grade)}</span> <b>${r.grade}</b>${r.perfect ? perfectIco() : ''}` : ''}</td></tr>`).join('')}</tbody></table></div></div>`, 'wide');
}
async function addStudentCodes(texts) {
  let ok = 0, bad = 0;
  for (const tx of texts) {
    const parts = tx.match(/DJKAPI1\.[pz]\.[0-9a-f]{8}\.[A-Za-z0-9_\-\s]+?(?=DJKAPI1\.|$)/g) || [];
    if (!parts.length) { if (tx.trim()) bad++; continue; }
    for (const p of parts) {
      try { const o = await decodeProgress(p); o.stage = normStage(o.stage); const k = (o.name || '?') + '|' + (o.cls || '') + '|' + (o.created || 0); const old = T.students[k]; if (!old || old.ts <= o.ts) T.students[k] = o; ok++; } catch (e) { bad++; }
    }
  }
  tsave(); TV.msg = tr('tAdded', { n: ok }) + (bad ? ' · ' + tr('tErrors', { n: bad }) : ''); if (ok) beep('ok'); else if (bad) beep('bad');
  renderMain();
}
async function teacherFiles(files) { const texts = []; for (const f of files) texts.push(await f.text()); addStudentCodes(texts); }
function csvExport() {
  const C = course(); const rows = [['name', 'class', 'stage', 'level', 'xp', 'tasks_done', 'tasks_total', 'progress_%', 'first_try_%', 'app_min', 'left_app_total', 'left_app_total_min', 'time_min', 'left_app', 'away_min', 'copy_total', 'paste_total', 'copy_in_tasks', 'paste_in_tasks', 'right_click_total', 'right_click_in_tasks', 'streak', 'badges', 'last_export', ...C.flatMap((ch, i) => [`ch${i + 1}_%`, `ch${i + 1}_grade`])]];
  Object.values(T.students).forEach(o => { const s = stuStats(o); rows.push([o.name, o.cls || '', o.stage, s.lv, o.xp, s.d, s.n, Math.round(s.p * 100), Math.round(s.acc * 100), Math.round(s.appSec / 6) / 10, s.leaves, Math.round(s.leaveSec / 6) / 10, Math.round(s.sec / 6) / 10, s.away, Math.round(s.awaySec / 6) / 10, s.clipAC, s.clipAP, s.clipC, s.clipP, s.rcA, s.rcT, o.streak || 0, (o.badges || []).length, new Date(o.ts).toISOString().slice(0, 10), ...s.chs.flatMap(p => [Math.round(p * 100), tGrade(p) || ''])]); });
  return '﻿' + rows.map(r => r.map(v => /[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(';')).join('\n');
}
async function teacherAct(act, a, el) {
  switch (act) {
    case 'tsetpin': { const p = document.getElementById('tpin').value.trim(); if (!/^\d{6,12}$/.test(p)) { TV.msg = tr('tPinSet'); renderMain(); return; } T.pin = await makePin(p); T.fail = { n: 0, until: 0 }; tsave(); TV.auth = true; TV.msg = ''; render(); break; }
    case 'tlogin': { const w = pinWait(); if (w) { TV.msg = tr('tPinWait', { s: w }); renderMain(); break; } const p = document.getElementById('tpin').value.trim(); if (await checkPin(p)) { T.fail = { n: 0, until: 0 }; tsave(); TV.auth = true; TV.msg = ''; beep('ok'); } else { pinFailed(); TV.msg = pinWait() ? tr('tPinWait', { s: pinWait() }) : tr('tPinBad'); beep('bad'); } renderMain(); break; }
    case 'tlogout': TV.auth = false; TV.msg = ''; renderMain(); break;
    case 'tsort': if (TV.sort === a) TV.dir *= -1; else { TV.sort = a; TV.dir = -1; } renderMain(); break;
    case 'tdet': studentDetails(a); break;
    case 'tverify': verifyStudent(a); break;
    case 'tunlockch': { const i = +a; TV.unlock = TV.unlock || []; TV.unlock = TV.unlock.includes(i) ? TV.unlock.filter(x => x !== i) : TV.unlock.concat(i).sort((x, y) => x - y); TV.unlockOpen = true; renderMain(); break; }
    case 'tgrades': { const v = [0]; for (const g of [2, 3, 4, 5, 6]) { const x = +document.getElementById('tg' + g).value; v.push(Math.min(100, Math.max(1, x || 0)) / 100); }
      for (let i = 2; i < 6; i++) if (v[i] <= v[i - 1]) { TV.msg = tr('tGradesBad'); renderMain(); return; }
      T.grades = v; tsave(); TV.msg = '✔ ' + tr('tGrades'); TV.unlockOpen = true; renderMain(); break; }
    case 'tgradesreset': delete T.grades; tsave(); renderMain(); break;
    case 'tdel': delete T.students[a]; tsave(); renderMain(); break;
    case 'tclear': confirmBox(tr('tClearQ'), () => { T.students = {}; tsave(); renderMain(); }); break;
    case 'tpaste': addStudentCodes([document.getElementById('tpaste').value]); break;
    case 'tcsv': {
      const csv = csvExport();
      if (canSave()) { try { await saveFile(`kapipasta-django-klasa-${todayStr()}.csv`, csv, 'text/csv'); toast('✔ ' + tr('saved')); return; } catch (e) { if (e && e.code === 'declined') return; } }
      modal(`<div class="mh">${tr('tCsv')}<button class="btn sm ghost" data-act="close">✕</button></div><div class="mb"><p class="muted">${tr('dlNo')}</p><div class="codeout" id="csvout" style="white-space:pre;max-height:300px">${esc(csv)}</div><div class="row-btns"><button class="btn pri" data-act="copy" data-src="csvout">${tr('copyCode')}</button></div></div>`);
      break; }
  }
}
document.addEventListener('change', e => { if (e.target.id === 'tfilter') { TV.filter = e.target.value; renderMain(); } });
document.addEventListener('dragover', e => { const d = e.target.closest && e.target.closest('#tdrop'); if (d) { e.preventDefault(); d.classList.add('over'); } });
document.addEventListener('dragleave', e => { const d = e.target.closest && e.target.closest('#tdrop'); if (d) d.classList.remove('over'); });
document.addEventListener('drop', e => { const d = e.target.closest && e.target.closest('#tdrop'); if (d) { e.preventDefault(); d.classList.remove('over'); teacherFiles(e.dataTransfer.files); } });

/* copy / paste during tasks (o.clip: { taskId: [copies, pastes] }) */
function clipStats(o) { let clipC = 0, clipP = 0; for (const id in (o.clip || {})) { clipC += o.clip[id][0] || 0; clipP += o.clip[id][1] || 0; } const A = o.clipA || []; let rcT = 0; for (const id in (o.rc || {})) rcT += o.rc[id] || 0; return { clipC, clipP, clipAC: A[0] || 0, clipAP: A[1] || 0, rcA: o.rcA || 0, rcT }; }
const clipTxt = (c, p) => (c || p) ? `${c} / ${p ? `<b style="color:var(--bad)">${p}</b>` : 0}` : '0';
const clipBoth = s => clipTxt(s.clipAC, s.clipAP) + (s.clipC || s.clipP ? ` <small class="muted">(${clipTxt(s.clipC, s.clipP)})</small>` : '');
const clipCell = s => `<td title="${esc(tr('tClip'))}">${clipBoth(s)}</td>`;
const clipTile = s => `<div class="stat" title="${esc(tr('tClip'))}"><div class="l">📋 ${tr('clipCnt')}</div><div class="v">${clipBoth(s)}</div></div>`;
function clipLes(o, L) { let c = 0, p = 0; L.tasks.forEach(t => { const a = (o.clip || {})[t.id]; if (a) { c += a[0] || 0; p += a[1] || 0; } }); return (c || p) ? clipTxt(c, p) : ''; }
const rcBoth = s => `${s.rcA || 0}` + (s.rcT ? ` <small class="muted">(${s.rcT})</small>` : '');
const rcCell = s => `<td title="${esc(tr('tRc'))}">${rcBoth(s)}</td>`;
const rcTile = s => `<div class="stat" title="${esc(tr('tRc'))}"><div class="l">🖱️ ${tr('rcCnt')}</div><div class="v">${rcBoth(s)}</div></div>`;
