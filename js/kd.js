/* ================= KapiDjango w przeglądarce =================
   Pyodide (Python 3.12 w WebAssembly) w Web Workerze + silnik KapiDjango (python/kapidjango, wbudowany w js/data/engine.js).
   API (wszystko asynchroniczne, wyniki to zwykłe obiekty):
     KD.manage(files, argv, stdin)            – python manage.py … / django-admin …
     KD.http(files, {method, path, data, …})  – żądanie z wbudowanej przeglądarki / Postmana
     KD.check(files, script, dbSetup)          – sprawdzenie zadania (asercje, client = django.test.Client())
     KD.script(code, stdin, files)             – zwykły skrypt Pythona
     KD.tpl(src, ctx)                          – Template(src).render(Context(ctx))
     KD.db() / KD.sql(q)                       – podgląd bazy SQLite                                         */
(function () {
  const PYO = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
  const TIMEOUT = 25000;
  let worker = null, ready = null, seq = 0, state = 'idle';
  const waiting = {};
  const listeners = new Set();
  const setState = s => { state = s; listeners.forEach(f => { try { f(s); } catch (e) { } }); };

  function workerSrc() {
    return `self.ENGINE=${JSON.stringify(window.KD_ENGINE || {})};
importScripts("${PYO}pyodide.js");
let py;
const R=(async()=>{
  py=await loadPyodide({indexURL:"${PYO}"});
  await py.loadPackage("sqlite3");
  const FS=py.FS, base="/home/pyodide/kapidjango";
  for(const [p,src] of Object.entries(self.ENGINE)){
    const full=base+"/"+p; const dir=full.slice(0,full.lastIndexOf("/"));
    FS.mkdirTree(dir); FS.writeFile(full,src);
  }
  py.runPython("import sys, json\\nsys.path.insert(0, '"+base+"')\\nimport kapi");
  postMessage({t:'ready'});
})().catch(e=>postMessage({t:'fail',m:String(e)}));
onmessage=async e=>{
  await R; const d=e.data;
  try{
    py.globals.set('KD_ARGS', JSON.stringify(d.args||{}));
    const r=py.runPython("kapi.J(getattr(kapi, '"+d.fn+"'), **json.loads(KD_ARGS))");
    postMessage({t:'res',id:d.id,r:JSON.parse(r)});
  }catch(err){ postMessage({t:'res',id:d.id,r:{internal:true,err:String(err)}}); }
};`;
  }

  function boot() {
    if (ready) return ready;
    setState('loading');
    ready = new Promise((res, rej) => {
      try {
        const url = URL.createObjectURL(new Blob([workerSrc()], { type: 'text/javascript' }));
        worker = new Worker(url);
      } catch (e) { setState('fail'); rej(e); return; }
      worker.onmessage = ev => {
        const m = ev.data;
        if (m.t === 'ready') { setState('ready'); res(); }
        else if (m.t === 'fail') { setState('fail'); rej(new Error(m.m)); }
        else if (m.t === 'res') { const w = waiting[m.id]; if (w) { clearTimeout(w.timer); delete waiting[m.id]; w.res(m.r); } }
      };
      worker.onerror = e => { setState('fail'); rej(e); };
    });
    return ready;
  }

  function restart() {
    try { worker && worker.terminate(); } catch (e) { }
    worker = null; ready = null;
    for (const id in waiting) { clearTimeout(waiting[id].timer); waiting[id].res({ timeout: true, err: 'TimeoutError: ' + (window.tr ? tr('timeout') : 'timeout') }); delete waiting[id]; }
    setState('idle');
  }

  // ?kd=local – silnik z tools/devserver.py (lokalny python3), do testów bez Pyodide
  const LOCAL = /[?&]kd=local\b/.test(location.search);
  async function call(fn, args) {
    if (LOCAL) { setState('busy'); const r = await fetch('/kd/' + fn, { method: 'POST', body: JSON.stringify(args) }).then(x => x.json()).catch(e => ({ internal: true, err: String(e) })); setState('ready'); return r; }
    await boot();
    return new Promise(res => {
      const id = ++seq;
      waiting[id] = { res, timer: setTimeout(() => { restart(); }, TIMEOUT) };
      setState('busy');
      worker.postMessage({ id, fn, args });
    }).then(r => { if (state === 'busy') setState('ready'); return r; });
  }

  window.KD = {
    get state() { return state; },
    onState(f) { listeners.add(f); return () => listeners.delete(f); },
    boot, restart,
    manage: (files, argv, stdin = '', keep_db = true) => call('manage', { files, argv, stdin, keep_db }),
    http: (files, o = {}) => call('http', Object.assign({ files }, o)),
    check: (files, script, db_setup = '', migrations = false, stdin = '') => call('check', { files, script, db_setup, migrations, stdin }),
    script: (code, stdin = '', files = null) => call('run_script', { code, stdin, files }),
    tpl: (src, context_code = '{}', settings_kw = null, files = null) => call('render_template', { src, context_code, settings_kw, files }),
    db: () => call('db_dump', {}),
    sql: sql => call('db_sql', { sql }),
  };
})();
