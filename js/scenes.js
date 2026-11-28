/* ===== Kapibara + sceny ===== */
const HATS = {
  // mage: tall pointed hat with stars and a moon
  mage: '<g transform="translate(70,-5) rotate(6 26 34)"><path d="M2 34 Q24 26 50 34 Q44 38 26 38 Q8 38 2 34 Z" fill="#3d2a8a"/><path d="M10 33 L30 -4 Q34 -8 34 0 L42 33 Z" fill="#5b3fc4"/><path d="M30 -4 Q38 -10 44 -2" stroke="#5b3fc4" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M12 30 Q26 26 41 30" stroke="#f5c542" stroke-width="2.4" fill="none"/><path d="M24 12 l1.4 3 3.2 .3 -2.4 2.1 .8 3.1 -3 -1.7 -2.8 1.7 .7 -3.1 -2.4 -2.1 3.2 -.3z" fill="#f5c542"/><circle cx="34" cy="22" r="1.6" fill="#fff6c2"/><path d="M18 22 a3.2 3.2 0 1 0 2.6 -4.6 a2.6 2.6 0 1 1 -2.6 4.6z" fill="#fff6c2"/></g>',
  // rogue: dark green hood + a thin domino mask
  rogue: '<path d="M64 46 Q60 16 88 12 Q116 10 122 38 Q116 30 104 28 Q84 24 74 34 Q68 40 70 52 Z" fill="#2f4f3a"/><path d="M64 46 Q60 16 88 12 Q100 11 110 16 Q90 14 80 24 Q70 34 70 52 Z" fill="#23402d"/>',
  // cleric: golden halo
  cleric: '<ellipse cx="96" cy="14" rx="20" ry="5.5" fill="none" stroke="#f2c14e" stroke-width="3.2"/><ellipse cx="96" cy="14" rx="20" ry="5.5" fill="none" stroke="#fff3c4" stroke-width="1" opacity=".8"/>'
};
// klimaty KapiPasta - Django
HATS.informatyk = '<path d="M82 25 Q97 13 114 31" stroke="#2b2f36" stroke-width="4.5" fill="none" stroke-linecap="round"/>';
HATS.lekarz = '<path d="M76 34 Q94 10 113 30 L111 35 Q94 24 78 38 Z" fill="#ffffff" stroke="#b0bec5" stroke-width="1.2"/><rect x="91" y="24.9" width="6" height="2.2" fill="#e5534b"/><rect x="92.9" y="23" width="2.2" height="6" fill="#e5534b"/>';
HATS.sprzedawca = '<path d="M76 34 Q95 8 114 31 Z" fill="#e5534b"/><path d="M108 30 Q126 28 131 35 Q118 35 106 33 Z" fill="#a62a24"/><circle cx="95" cy="19" r="2.6" fill="#a62a24"/>';
const EXTRA = {
  informatyk: '<circle cx="82" cy="30" r="7.5" fill="#3574f0"/><circle cx="82" cy="30" r="3.8" fill="#2b2f36"/><path d="M80 37 Q84 60 103 60" stroke="#2b2f36" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="104" cy="60" r="3" fill="#2b2f36"/>',
  lekarz: '<path d="M82 62 Q90 82 104 76 Q113 72 111 63" stroke="#455a64" stroke-width="2.2" fill="none"/><circle cx="104" cy="78" r="3.8" fill="#90a4ae" stroke="#455a64" stroke-width="1"/>',
  sprzedawca: '<rect x="68" y="62" width="18" height="10" rx="2" fill="#fff" stroke="#e5534b" stroke-width="1.2"/><text x="70" y="69.5" font-size="5.5" font-family="Arial" font-weight="700" fill="#333">KAPI</text>',
};
const ROGUE_MASK = '<path d="M84 37 Q96 33 112 35 Q117 36 118 40 Q113 42 108 41 Q102 45 95 44 Q88 43 84 41 Z" fill="#1d2b22"/><ellipse cx="95.5" cy="39.5" rx="4" ry="3" fill="#b98258"/>';
const CLERIC_SYMBOL = '<path d="M73 50 Q76 64 88 68 Q98 70 104 64" stroke="#e0b23a" stroke-width="1.8" fill="none" stroke-dasharray="2.2 1.3" stroke-linecap="round"/><path d="M88 68 v3" stroke="#e0b23a" stroke-width="1.4"/><circle cx="88" cy="77" r="5.6" fill="#fff8dc" stroke="#e0b23a" stroke-width="1.4"/><path d="M88 73.4 v7.2 M84.4 77 h7.2" stroke="#e0b23a" stroke-width="1.6" stroke-linecap="round"/>';
const MAGE_WAND = '<path d="M112 64 L126 50" stroke="#7a4f31" stroke-width="3" stroke-linecap="round"/><path d="M126.5 46 l1 2.2 2.4 .3 -1.8 1.6 .5 2.4 -2.1 -1.2 -2.1 1.2 .5 -2.4 -1.8 -1.6 2.4 -.3z" fill="#f5c542"/>';
const EAR = '<ellipse cx="82" cy="27" rx="6.5" ry="5.5" fill="#7a4f31"/><ellipse cx="82" cy="28" rx="3.5" ry="3" fill="#5d3a22"/>';
function capy(o = {}) {
  const mood = o.mood || 'happy', hat = o.hat === undefined ? (window.S ? S.theme : 'informatyk') : o.hat;
  const eye = mood === 'happy' ? '<path d="M92 39 q3 -4 6 0" stroke="#2b1a10" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
    : mood === 'sad' ? '<circle cx="95" cy="40" r="2.8" fill="#2b1a10"/><path d="M95 45 q-1 4 0 6 q1 -2 0 -6" fill="#6cc4ff"/>'
    : mood === 'wow' ? '<circle cx="95" cy="40" r="3.6" fill="#2b1a10"/><circle cx="96" cy="39" r="1.2" fill="#fff"/>'
    : '<circle cx="95" cy="40" r="2.8" fill="#2b1a10"/><circle cx="96" cy="39" r="1" fill="#fff"/>';
  const mouth = mood === 'sad' ? '<path d="M108 58 q4 -3 8 0" stroke="#5a3a24" stroke-width="1.6" fill="none"/>'
    : '<path d="M108 56 q4 4 8 0" stroke="#5a3a24" stroke-width="1.6" fill="none"/>';
  const item = o.item ? `<text x="112" y="80" font-size="20">${o.item}</text>` : '';
  return `<svg class="capy ${o.cls || ''}" viewBox="0 -14 134 114" width="${o.size || 110}" aria-hidden="true">
<ellipse cx="62" cy="93" rx="44" ry="5" fill="rgba(0,0,0,.15)"/>
<rect x="30" y="68" width="11" height="24" rx="5" fill="#8a5c3b"/><rect x="47" y="70" width="11" height="22" rx="5" fill="#7a4f31"/>
<rect x="76" y="68" width="11" height="24" rx="5" fill="#8a5c3b"/><rect x="90" y="70" width="10" height="21" rx="5" fill="#7a4f31"/>
<ellipse cx="60" cy="58" rx="45" ry="28" fill="#b98258"/><ellipse cx="55" cy="50" rx="30" ry="12" fill="#c8946a" opacity=".55"/>
${hat === 'rogue' ? '<path d="M80 40 Q58 25 32 31 Q15 36 12 56 Q11 62 13 66 Q19 58 28 55 Q50 48 78 50 Z" fill="#2f4f3a"/><path d="M30 33 Q20 40 17 56 M48 30 Q36 38 32 52" stroke="#23402d" stroke-width="2" fill="none" stroke-linecap="round"/>' : ''}
<ellipse cx="92" cy="46" rx="24" ry="20" fill="#b98258"/>
<rect x="98" y="38" width="24" height="24" rx="11" fill="#a3714b"/>

${hat === 'rogue' ? HATS.rogue + ROGUE_MASK : ''}${hat === 'rogue' ? EAR : ''}${eye}<ellipse cx="117" cy="46" rx="1.8" ry="2.8" fill="#3b2414"/><ellipse cx="111" cy="46" rx="1.4" ry="2.4" fill="#3b2414"/>
${mouth}<circle cx="101" cy="54" r="4.5" fill="#ff8fa3" opacity=".45"/>${hat === 'cleric' ? CLERIC_SYMBOL : ''}${hat === 'mage' ? MAGE_WAND : ''}
${hat === 'rogue' ? '' : HATS[hat] || ''}${hat === 'rogue' ? '' : EAR}${EXTRA[hat] || ''}${item}</svg>`;
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* animated scene registry: id -> {n, step(k), reset()} */
const PLAYERS = {};
let PID = 0;
function player(n, step, reset) { const id = 'p' + (++PID); PLAYERS[id] = { n, step, reset, k: 0, timer: null }; return id; }
function ctrl(id) { return `<div class="pctrl"><button class="pbtn" data-play="${id}" aria-label="play">▶</button><button class="pbtn ghost" data-reset="${id}" aria-label="reset">↺</button><span class="pstep" id="${id}-st"></span></div>`; }
function playScene(id) {
  const P = PLAYERS[id]; if (!P) return;
  if (P.timer) { clearInterval(P.timer); P.timer = null; return; }
  if (P.k >= P.n) { P.reset(); P.k = 0; }
  const tick = () => { if (P.k >= P.n) { clearInterval(P.timer); P.timer = null; return; } try { P.step(P.k); } catch (e) { clearInterval(P.timer); P.timer = null; delete PLAYERS[id]; return; } P.k++; const st = document.getElementById(id + '-st'); if (st) st.textContent = P.k + ' / ' + P.n; };
  tick(); P.timer = setInterval(tick, 900);
}
function stopAllScenes() { for (const id in PLAYERS) { clearInterval(PLAYERS[id].timer); delete PLAYERS[id]; } }
function resetScene(id) { const P = PLAYERS[id]; if (!P) return; clearInterval(P.timer); P.timer = null; P.k = 0; try { P.reset(); } catch (e) { } const st = document.getElementById(id + '-st'); if (st) st.textContent = ''; }
const $id = i => document.getElementById(i);

/* scenes: say · cards · boxes · row · pipe · tree · flow · loop (event loop) · db · http · preview */
function renderScene(sc, ex) {
  if (!sc) return '';
  const L = t => tr(t);
  const outLines = (ex.out || '').split('\n').filter(x => x !== '');
  const wrap = (inner, mood, extra = '') => `<div class="scene sc-${sc.s}">${extra}<div class="scene-row"><div class="scene-capy">${capy({ mood: mood || 'happy' })}</div><div class="scene-main">${inner}</div></div><div class="scene-cap">🐾 ${sc.cap || ''}</div></div>`;
  switch (sc.s) {
    case 'say': {
      const txt = ex.err ? `<span class="bad">${esc(ex.err)}</span>` : esc(ex.out || '');
      return wrap(`<div class="sign"><div class="sign-board">${txt.replace(/\n/g, '<br>') || '&nbsp;'}</div><div class="sign-pole"></div></div>`, ex.err ? 'sad' : 'happy');
    }
    case 'cards':
      return wrap(`<div class="cards">${sc.items.map(c => `<div class="ccard"><code>${esc(c[0])}</code><span class="arrow">→</span><b>${esc(c[1])}</b>${c[2] ? `<small>${esc(c[2])}</small>` : ''}</div>`).join('')}</div>`);
    case 'boxes':
      return wrap(`<div class="boxes">${sc.vars.map(v => `<div class="vbox t-${v[2] || 'obj'}"><div class="vname">${esc(v[0])}</div><div class="vval">${esc(v[1])}</div>${v[2] ? `<div class="vtype">${esc(v[2])}</div>` : ''}</div>`).join('')}</div>`);
    case 'row': {
      const n = sc.items.length, hl = sc.hl || [-1, -1];
      return wrap(`<div class="rowlbl">${esc(sc.label || '')}</div><div class="row">${sc.items.map((x, i) => `<div class="cell ${i >= hl[0] && i < hl[1] ? 'hl' : ''}"><small>${i}</small><span>${esc(x)}</span></div>`).join('')}</div>`, 'wow');
    }
    case 'pipe': { // map / filter / reduce: stages of an array
      const st = sc.stages; // [[label, [items]], ...]
      const id = player(st.length, k => { st.forEach((_, i) => { const e = $id(`${id}-${i}`); e.classList.toggle('cur', i === k); if (i < k) e.classList.add('done'); }); }, () => st.forEach((_, i) => $id(`${id}-${i}`).classList.remove('cur', 'done')));
      return `<div class="scene sc-pipe"><div class="pipe">${st.map((s, i) => `<div class="pstage" id="${id}-${i}"><code>${esc(s[0])}</code><div class="pitems">${[].concat(s[1]).map(x => `<span>${esc(x)}</span>`).join('')}</div></div>`).join('<span class="parr">→</span>')}</div>${ctrl(id)}<div class="scene-cap">🐾 ${sc.cap}</div></div>`;
    }
    case 'tree': { // component tree: [name, props, [children]]
      const node = (n, d) => `<div class="tnode" style="--d:${d}"><div class="tbox"><b>&lt;${esc(n[0])}&gt;</b>${n[1] ? `<small>${esc(n[1])}</small>` : ''}</div>${n[2] && n[2].length ? `<div class="tkids">${n[2].map(c => node(c, d + 1)).join('')}</div>` : ''}</div>`;
      return `<div class="scene sc-tree"><div class="ctree">${node(sc.root, 0)}</div><div class="scene-row" style="justify-content:center">${capy({ size: 64, mood: 'wow' })}</div><div class="scene-cap">🐾 ${sc.cap}</div></div>`;
    }
    case 'flow': { // request through middleware: steps [[name, note]]
      const s = sc.steps;
      const id = player(s.length, k => { s.forEach((_, i) => { const e = $id(`${id}-${i}`); e.classList.toggle('cur', i === k); if (i < k) e.classList.add('done'); }); $id(id + '-cp').style.transform = `translateX(${k * 100}%)`; }, () => { s.forEach((_, i) => $id(`${id}-${i}`).classList.remove('cur', 'done')); $id(id + '-cp').style.transform = 'translateX(0)'; });
      return `<div class="scene sc-compile"><div class="pipe">${s.map((x, i) => `<div class="pstage" id="${id}-${i}">${esc(x[0])}${x[1] ? `<small>${esc(x[1])}</small>` : ''}</div>`).join('<span class="parr">→</span>')}</div><div class="pwalk"><div class="pwalker" id="${id}-cp" style="width:${100 / s.length}%">${capy({ size: 50 })}</div></div>${ctrl(id)}<div class="scene-cap">🐾 ${sc.cap}</div></div>`;
    }
    case 'loop': { // event loop: lines appear one by one, grouped by queue
      const groups = sc.groups || [['sync', outLines]];
      const all = []; groups.forEach(([g, ls], gi) => ls.forEach(l => all.push([gi, l])));
      const id = player(all.length, k => { const [gi, l] = all[k]; $id(`${id}-g${gi}`).insertAdjacentHTML('beforeend', `<div class="qi pop">${esc(l)}</div>`); $id(id + '-out').textContent += (k ? '\n' : '') + l; }, () => { groups.forEach((_, gi) => { $id(`${id}-g${gi}`).innerHTML = ''; }); $id(id + '-out').textContent = ''; });
      return wrap(`<div class="evloop">${groups.map(([g], gi) => `<div class="evq"><b>${esc(g)}</b><div id="${id}-g${gi}"></div></div>`).join('')}</div><pre class="console" id="${id}-out"></pre>${ctrl(id)}`, 'think');
    }
    case 'db': // documents of a collection
      return wrap(`<div class="dbcoll"><div class="dbh">🍃 ${esc(sc.name)}</div>${sc.docs.map(d => `<pre class="dbdoc">${esc(typeof d === 'string' ? d : JSON.stringify(d, null, 1).replace(/\n\s*/g, ' '))}</pre>`).join('')}</div>`, 'wow');
    case 'http': // request -> response
      return wrap(`<div class="httpx"><div class="hreq"><b>${esc(sc.req[0])}</b> <code>${esc(sc.req[1])}</code>${sc.req[2] ? `<pre>${esc(sc.req[2])}</pre>` : ''}</div><div class="harr">⇄</div><div class="hres"><b class="st${String(sc.res[0])[0]}">${esc(sc.res[0])}</b>${sc.res[1] ? `<pre>${esc(sc.res[1])}</pre>` : ''}</div></div>`);
    case 'preview':
      return `<div class="scene sc-wpf"><div class="scene-row"><div class="scene-capy">${capy({ mood: 'wow', size: 90 })}</div><div class="scene-main"><b>🌐 ${L('sc_preview')}</b><div class="muted" style="font-size:13px">${sc.cap || ''}</div></div></div></div>`;
  }
  return '';
}
