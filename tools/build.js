#!/usr/bin/env node
/* Build & verify KapiPasta - Django course content.
   Reads content/*.js (bilingual: T('polski', 'English') and «polski|English»), RUNS every example, quiz, fill-in,
   bug and solution with the same engine the browser uses (KapiDjango: python/kapidjango, here through local python3),
   writes js/data/course.js (sealed answers) and js/data/engine.js (engine files for Pyodide).
   Usage:  node tools/build.js            # verify + build
           node tools/build.js --check    # verify only (exit 1 on problems; CI)
           node tools/build.js --only=05,06  # verify only these chapters (faster while writing)
           node tools/build.js --pl       # verify only the Polish version                                      */
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const CHECK = process.argv.includes('--check');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const PL_ONLY = process.argv.includes('--pl');
const problems = []; let lang = 'pl';
const P = (w, m) => problems.push(`[${lang}] ${w}: ${m}`);
const norm = s => String(s === undefined || s === null ? '' : s).replace(/\r/g, '').split('\n').map(l => l.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '');
const nws = s => String(s || '').replace(/\s+/g, ' ').trim();
const plain = html => nws(String(html || '').replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/ /g, ' '));
const ansi = s => String(s || '').replace(/\x1b\[[0-9;]*m/g, '');
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- Python engine server ---------- */
const PY = process.env.PYTHON || 'python3';
const srv = cp.spawn(PY, [path.join(__dirname, 'kdserver.py')], { stdio: ['pipe', 'pipe', 'inherit'] });
let buf = '', seq = 0; const waiting = {};
srv.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); if (!line.trim()) continue; const m = JSON.parse(line); const w = waiting[m.id]; if (w) { delete waiting[m.id]; w(m.r); } } });
srv.on('exit', code => { if (Object.keys(waiting).length) { console.error('python engine exited with code ' + code); process.exit(2); } });
const py = (fn, args) => new Promise(res => { const id = ++seq; waiting[id] = res; srv.stdin.write(JSON.stringify({ id, fn, args }) + '\n'); });
let runs = 0;
const KD = {
  script: (code, stdin = '', files = null) => (runs++, py('run_script', { code, stdin, files })),
  check: (files, script, db_setup = '', stdin = '') => (runs++, py('check', { files, script, db_setup, stdin })),
  http: (files, o) => (runs++, py('http', Object.assign({ files, fresh: true }, o))),
  tpl: (src, context_code, settings_kw, files) => (runs++, py('render_template', { src, context_code, settings_kw: settings_kw || null, files: files || null })),
  manage: (files, argv, stdin = '', keep_db = true) => (runs++, py('manage', { files, argv, stdin, keep_db })),
};

/* ---------- load content ---------- */
const T = (pl, en) => ({ __t: 1, pl, en: en === undefined ? pl : en });
const CHS = [];
const sandbox = { CH: ch => CHS.push(ch), T, SET_SAMPLE: f => { sandbox.SAMPLE = f; }, c: (s, ...v) => String.raw(s, ...v).replace(/\\`/g, '`').replace(/\\\$\{/g, '${'), console };
const dir = path.join(ROOT, 'content');
const src = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort().map(f => fs.readFileSync(path.join(dir, f), 'utf8') + '\n').join('\n');
vm.runInNewContext(src, sandbox, { filename: 'content/*.js' });
function resolveLang(v, lg) {
  if (v && typeof v === 'object' && v.__t) return resolveLang(v[lg], lg);
  if (typeof v === 'string') return v.replace(/«([^|»]*)\|([^»]*)»/g, (m, a, b) => (lg === 'pl' ? a : b));
  if (Array.isArray(v)) return v.map(x => resolveLang(x, lg));
  if (v && typeof v === 'object') { const o = {}; for (const k in v) o[k] = resolveLang(v[k], lg); return o; }
  return v;
}

/* ---------- helpers ---------- */
const errText = r => r.err ? `${r.err}${r.file ? ` (${r.file}${r.line ? ':' + r.line : ''})` : ''}` : '';
const full = (t, visible) => Object.assign({}, t.base || {}, visible || {});
const reqOf = r => typeof r === 'string' ? { method: 'GET', path: r } : Object.assign({ method: 'GET', path: '/' }, r);
async function respText(files, req, db) {
  const r = await KD.http(files, Object.assign({}, reqOf(req), { db_setup: db || '' }));
  if (r.boot) return { err: errText(r.boot) || r.body };
  // żółta strona DEBUG (404/500) – w opcjach quizu wystarczy sam status
  if (/You’re seeing this error because you have|CSRF verification failed\. Request aborted\./.test(r.body || '')) return { text: String(r.status), r };
  return { text: `${r.status} ${plain(r.body)}`.trim(), r };
}
async function runPyTests(t, code) { // '' = ok
  const tests = t.tests && t.tests.length ? t.tests : [{}];
  for (const tc of tests) {
    const r = await KD.script(code, tc.in || '');
    if (r.err) return 'error: ' + errText(r);
    if (tc.out !== undefined) { const got = norm(echoless(r.out, tc.in)); if (got !== norm(tc.out)) return `output ${JSON.stringify(got)} != ${JSON.stringify(norm(tc.out))}`; }
    if (t.check) { const m = await KD.script(code + '\n' + t.check, tc.in || ''); if (m.err) return 'check: ' + errText(m); }
  }
  return '';
}
// input() echo: the engine prints prompt+value like a terminal; tests compare only what print() wrote
function echoless(out) { return out; }
async function runDjCheck(t, files) {
  const r = await KD.check(files, t.check || '', t.db || '');
  if (r.ok) return '';
  return r.msg ? 'check: ' + r.msg : 'error: ' + errText(r) + (r.phase ? ` [${r.phase}]` : '');
}

/* ---------- verify ---------- */
let ntask = 0;
async function verify(C) {
  const ids = new Set();
  for (const ch of C) for (const L of ch.lessons) {
    if (ids.has(L.id)) P(L.id, 'duplicate lesson id'); ids.add(L.id);
    for (let i = 0; i < (L.ex || []).length; i++) {
      const ex = L.ex[i]; const w = `${L.id} ex${i}`;
      try { await verifyEx(ex, w); } catch (e) { P(w, 'example crashed: ' + (e.stack || e)); }
    }
    for (let j = 0; j < L.tasks.length; j++) {
      const t = L.tasks[j]; ntask++;
      const w = `${L.id} t${j} (${t.t})`;
      t.id = `${L.id}-${j}`;
      if (![1, 2, 3].includes(t.l)) P(w, 'bad level');
      if (!t.q) P(w, 'missing q');
      if (t.why === undefined && t.t !== 'code') P(w, 'missing why');
      try { await verifyTask(t, w); } catch (e) { P(w, 'verify crashed: ' + (e.stack || e)); }
    }
  }
}
async function verifyEx(ex, w) {
  if (ex.kind === 'py') {
    const r = await KD.script(ex.code, ex.stdin || '');
    if (r.err && !ex.allowErr) P(w, 'example error ' + errText(r));
    ex.out = norm(r.out); if (r.err) ex.err = r.tb || r.err;
    return;
  }
  let files = full(ex, ex.files || {});
  ex.term = [];
  for (const cmd of ex.cmd || []) {
    const argv = cmd.split(/\s+/);
    const r = await KD.manage(files, argv, ex.stdin || '', ex.term.length > 0);
    if ((r.err || r.exit) && !ex.allowErr) P(w, `example command "${cmd}" failed: ${errText(r) || ansi(r.out)}`);
    ex.term.push({ cmd, out: ansi(r.out) + (r.tb ? r.tb + '\n' : '') });
    if (r.files) files = Object.fromEntries(Object.entries(r.files).filter(([k, v]) => typeof v === 'string'));
  }
  if (ex.cmd) ex.files = files;
  ex.pages = [];
  for (const rq of [].concat(ex.req || (ex.cmd ? [] : ['/']))) {
    const r = await KD.http(files, Object.assign({}, reqOf(rq), { db_setup: ex.db || '' }));
    if (r.boot) { if (!ex.allowErr) P(w, 'example boot error ' + errText(r.boot)); continue; }
    if (r.status >= 500 && !ex.allowErr) P(w, `example ${reqOf(rq).path} -> ${r.status} ${r.err || ''}`);
    let html = r.binary ? '' : r.body;
    for (const m of [...html.matchAll(/<link\b[^>]*href="(\/static\/[^"]+)"[^>]*>/gi)]) { const c = await KD.http(files, { method: 'GET', path: m[1], fresh: false }); html = html.replace(m[0], c.status === 200 ? `<style>${c.body}</style>` : ''); }
    for (const m of [...html.matchAll(/(<img\b[^>]*\ssrc=")(\/static\/[^"]+)"/gi)]) { const c = await KD.http(files, { method: 'GET', path: m[2], fresh: false }); if (c.status === 200) html = html.replace(m[0], `${m[1]}data:${(c.ctype || 'image/png').split(';')[0]};base64,${c.binary ? c.body : Buffer.from(c.body, 'utf8').toString('base64')}"`); }
    ex.pages.push({ req: reqOf(rq), status: r.status, html, log: r.log });
  }
}
async function verifyTask(t, w) {
  switch (t.t) {
    case 'quiz': {
      if (!(t.a >= 0 && t.a < t.opts.length)) P(w, 'bad answer index');
      if (new Set(t.opts.map(String)).size !== t.opts.length) P(w, 'duplicate opts');
      if (t.opts.some(o => !String(o).trim())) P(w, 'empty option');
      let got = null, cmp = norm;
      if (t.kind === 'shell') { const r = await KD.check(full(t, t.files), t.code, t.db || ''); if (r.err || !r.ok) { P(w, 'shell error ' + (r.err ? errText(r) : r.msg)); break; } got = norm(r.out); }
      else if (t.out) { const r = await KD.script(t.code, t.stdin || ''); if (r.err) { P(w, 'quiz code error ' + errText(r)); break; } got = norm(r.out); }
      else if (t.kind === 'tpl') { const r = await KD.tpl(t.tpl, t.ctx || '{}', null, t.tplfiles || null); if (r.err) { P(w, 'template error ' + errText(r)); break; } got = nws(r.html); cmp = nws; }
      else if (t.kind === 'dj' && t.req) { const r = await respText(full(t, t.files), t.req, t.db); if (r.err) { P(w, 'project error ' + r.err); break; } got = r.text; cmp = nws; }
      if (got !== null) {
        if (got !== cmp(t.opts[t.a])) P(w, `answer mismatch: got ${JSON.stringify(got)} vs ${JSON.stringify(cmp(t.opts[t.a]))}`);
        t.opts.forEach((op, k) => { if (k !== t.a && cmp(op) === got) P(w, 'another option also correct'); });
      }
      break;
    }
    case 'fill': {
      const blanks = (JSON.stringify(t.code).match(/___/g) || []).length;
      if (blanks !== t.ans.length) P(w, `blank count mismatch (${blanks} vs ${t.ans.length})`);
      if (t.run === false) break;
      let k = 0; const fillIn = s => s.replace(/___/g, () => t.ans[k++][0]);
      if (t.kind === 'py') {
        const r = await KD.script(fillIn(t.code), t.stdin || '');
        if (r.err) { P(w, 'filled code error ' + errText(r)); break; }
        if (t.expect !== undefined && norm(r.out) !== norm(t.expect)) P(w, `filled output ${JSON.stringify(norm(r.out))} != ${JSON.stringify(t.expect)}`);
      } else {
        const vis = Object.fromEntries(Object.entries(t.code).map(([f, s]) => [f, fillIn(s)]));
        const m = await runDjCheck(t, full(t, vis)); if (m) P(w, 'filled project fails: ' + m);
      }
      break;
    }
    case 'bug': {
      const bugFile = t.kind === 'py' ? '<kod>' : (t.file || Object.keys(t.code)[0]);
      const srcCode = t.kind === 'py' ? t.code : t.code[bugFile];
      if (srcCode === undefined) { P(w, 'bug file not found: ' + bugFile); break; }
      const lines = srcCode.split('\n'); if (t.line < 0 || t.line >= lines.length) { P(w, 'bad line'); break; }
      const act = t.act || (t.check && t.noerr ? t.check : `client.get(${JSON.stringify(t.path || '/')})`);
      const run = async (vis) => t.kind === 'py' ? KD.script(vis, t.stdin || '') : KD.check(full(t, vis), t.noerr ? (t.check || '') : act, t.db || '');
      const r = await run(t.code);
      if (t.noerr) {
        if (t.kind === 'py') {
          if (r.err) P(w, 'logic bug program errors: ' + errText(r));
          t.got = norm(r.out);
          if (t.expect !== undefined && t.got === norm(t.expect)) P(w, 'logic bug: buggy program already prints the expected output');
        } else {
          if (r.ok) P(w, 'logic bug: buggy project already passes the check');
          else if (!r.msg) P(w, 'logic bug: project errors instead of failing the check: ' + errText(r));
          else t.got = r.msg;
        }
      } else {
        if (!r.err) { P(w, 'bug program does not error' + (r.msg ? ' (check: ' + r.msg + ')' : '')); break; }
        if (r.file !== bugFile && !t.cause) P(w, `error in file ${r.file}, expected ${bugFile}: ${errText(r)}`);
        else if (r.line !== t.line + 1 && !t.cause) P(w, `error on line ${r.line}, expected ${t.line + 1}: ${errText(r)}`);
        t.err = r.err;
      }
      if (t.fixcheck === false) break;
      const fixed = lines.slice(); fixed[t.line] = /^\s/.test(t.fix) ? t.fix : lines[t.line].replace(/^(\s*).*$/, '$1') + t.fix.trim();
      const vis = t.kind === 'py' ? fixed.join('\n') : Object.assign({}, t.code, { [bugFile]: fixed.join('\n') });
      const r2 = t.kind === 'py' ? await KD.script(vis, t.stdin || '') : await KD.check(full(t, vis), t.check || act, t.db || '');
      if (r2.err) { P(w, 'fix does not work: ' + errText(r2)); break; }
      if (t.kind === 'dj' && !r2.ok) { P(w, 'fixed project fails: ' + r2.msg); break; }
      if (t.kind === 'py' && t.expect !== undefined && norm(r2.out) !== norm(t.expect)) P(w, `fixed output ${JSON.stringify(norm(r2.out))} != ${JSON.stringify(t.expect)}`);
      break;
    }
    case 'code': {
      if (t.kind === 'py') {
        const m = await runPyTests(t, t.sol); if (m) P(w, 'solution fails: ' + m);
        if (!(await runPyTests(t, t.start))) P(w, 'start code already passes');
      } else {
        if (!t.check) P(w, 'missing check');
        const m = await runDjCheck(t, full(t, Object.assign({}, t.start, t.sol))); if (m) P(w, 'solution fails: ' + m);
        if (!(await runDjCheck(t, full(t, t.start)))) P(w, 'start project already passes');
      }
      break;
    }
    default: P(w, 'unknown type ' + t.t);
  }
}

/* ---------- engine bundle for Pyodide ---------- */
function engineFiles() {
  const base = path.join(ROOT, 'python', 'kapidjango'); const out = {};
  (function walk(d) { for (const f of fs.readdirSync(d).sort()) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { if (f !== '__pycache__') walk(p); } else if (f.endsWith('.py')) out[path.relative(base, p).split(path.sep).join('/')] = fs.readFileSync(p, 'utf8'); } })(base);
  return out;
}

/* ---------- assemble + seal ---------- */
(async () => {
  const t0 = Date.now();
  let base = CHS; if (ONLY.length) base = CHS.filter(c => ONLY.includes(c.id));
  const PER_LEVEL = [15, 15, 10];
  const isOrm = t => [t.base, t.files, t.start, t.sol, t.code].some(f => f && typeof f === 'object' && Object.entries(f).some(([n, v]) => /models\.py$/.test(n) && /models\.Model/.test(v)));
  for (const ch of base) { if (typeof ch.icon === 'string') ch.icon = { informatyk: ch.icon, lekarz: ch.icon, sprzedawca: ch.icon }; for (const L of ch.lessons) { L.ex = L.ex || []; for (const t of L.tasks) if (isOrm(t)) t.orm = 1; } }
  for (const ch of base) { const c = [0, 0, 0]; ch.lessons.forEach(L => L.tasks.forEach(t => c[t.l - 1]++)); if (c.join() !== PER_LEVEL.join()) problems.push(`[pl] ${ch.id}: tasks per level ${c.join('/')} (expected ${PER_LEVEL.join('/')})`); }
  const out = {};
  for (const lg of ['pl', 'en']) {
    lang = lg; const C = resolveLang(clone(base), lg);
    await verify(C); out[lg] = C;
    if (PL_ONLY) { out.en = resolveLang(clone(base), 'en'); break; }
  }
  srv.stdin.end();
  const Seal = require('../js/seal.js');
  function shuffleSeeded(arr, seed) { const a = arr.slice(); let x = 0; for (const ch of seed) x = (Math.imul(x ^ ch.charCodeAt(0), 16777619) + 0x9e3779b9) >>> 0; for (let i = a.length - 1; i > 0; i--) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const SECRET = ['a', 'ans', 'line', 'sol', 'fix', 'why', 'expect'];
  function sealCourse(C, lg) {
    const o = clone(C);
    for (const ch of o) for (const L of ch.lessons) for (const t of L.tasks) {
      const sec = {}; for (const k of SECRET) if (t[k] !== undefined) sec[k] = t[k];
      if (t.t === 'quiz') { t.ah = Seal.h(t.id, t.opts[t.a]); delete sec.a; t.opts = shuffleSeeded(t.opts, t.id); }
      if (t.t === 'fill') { t.ansh = t.ans.map((v, i) => v.map(x => Seal.h(t.id + '#' + i, Seal.nrm(x)))); t.answ = t.ans.map(v => Math.max(...v.map(x => x.length))); }
      if (t.t === 'bug') t.lh = Seal.h(t.id, t.line);
      for (const k of SECRET) delete t[k];
      t.lg = lg; t.x = Seal.seal(t.id + '/' + lg, sec);
    }
    return o;
  }
  const PLs = sealCourse(out.pl, 'pl'), ENs = sealCourse(out.en, 'en');
  [[out.pl, PLs], [out.en, ENs]].forEach(([C, S]) => C.forEach((ch, ci) => ch.lessons.forEach((L, li) => L.tasks.forEach((t, ti) => { const st = S[ci].lessons[li].tasks[ti]; const o = Seal.open(st); for (const k of SECRET) if (k !== 'a' && JSON.stringify(o[k]) !== JSON.stringify(t[k])) problems.push(`${t.id}: seal round-trip failed for ${k}`); for (const k of SECRET) if (k in st) problems.push(`${t.id}: answer field left in output: ${k}`); }))));
  const nL = base.reduce((a, c) => a + c.lessons.length, 0), nT = base.reduce((a, c) => a + c.lessons.reduce((b, L) => b + L.tasks.length, 0), 0);
  console.log(`chapters: ${base.length}, lessons: ${nL}, tasks: ${nT} (checked ${ntask} incl. EN; engine runs: ${runs}; ${Math.round((Date.now() - t0) / 1000)} s)`);
  if (problems.length) { console.log(`\n${problems.length} problem(s):`); problems.forEach(p => console.log(' - ' + p)); process.exit(1); }
  const eng = engineFiles();
  const engJs = '// GENERATED by tools/build.js from python/kapidjango – do not edit by hand\nwindow.KD_ENGINE = ' + JSON.stringify(eng) + ';\n';
  // wspólne długie teksty (pliki projektów powtarzane w wielu zadaniach) trafiają raz do tablicy P
  const pooled = (data) => {
    const cnt = new Map();
    const walk = v => { if (typeof v === 'string') { if (v.length >= 120) cnt.set(v, (cnt.get(v) || 0) + 1); } else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
    walk(data);
    const pool = [...cnt].filter(([, n]) => n > 1).map(([v]) => v).sort();
    const idx = new Map(pool.map((v, i) => [v, i]));
    const body = JSON.stringify(data, (k, v) => (typeof v === 'string' && idx.has(v) ? '\u0000P' + idx.get(v) + '\u0000' : v)).replace(/"\\u0000P(\d+)\\u0000"/g, 'P[$1]');
    return { pool, body };
  };
  // ścieżki katalogu budowania (z numerem procesu) zamieniamy na ścieżkę z przeglądarki (Pyodide), żeby wynik był powtarzalny
  const pc = pooled(JSON.parse(JSON.stringify({ course: { pl: PLs, en: ENs }, sample: sandbox.SAMPLE || null }).replace(/[^"'\s]*kapidjango-build-\d+\/projekt/g, '/home/pyodide/projekt').replace(/(Ran \d+ tests? in )\d+\.\d+s/g, '$10.004s')));
  const js = '// GENERATED by tools/build.js – do not edit by hand. Edit content/*.js and run: node tools/build.js\n(function () {\nconst P = ' + JSON.stringify(pc.pool) + ';\nconst D = ' + pc.body + ';\nwindow.COURSE = D.course;\nwindow.COURSE_SAMPLE = D.sample;\n})();\n';
  if (CHECK) {
    const cur = p => { try { return fs.readFileSync(path.join(ROOT, 'js', 'data', p), 'utf8'); } catch (e) { return ''; } };
    if (!ONLY.length && (cur('course.js') !== js || cur('engine.js') !== engJs)) { console.log('js/data/*.js is not up to date – run: node tools/build.js'); process.exit(1); }
    console.log('OK');
  } else if (!ONLY.length) {
    fs.mkdirSync(path.join(ROOT, 'js', 'data'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'js', 'data', 'course.js'), js);
    fs.writeFileSync(path.join(ROOT, 'js', 'data', 'engine.js'), engJs);
    console.log('written js/data/course.js', Math.round(js.length / 1024) + ' KB, js/data/engine.js', Math.round(engJs.length / 1024) + ' KB');
  } else console.log('OK (--only: nothing written)');
  process.exit(0);
})();
