/* TecnoTech · almacén de datos.
   Dentro de Claude los datos viven en la base de datos del artefacto (capacidad «db»):
   los ve y los edita todo el que abre la web con permiso de Colaborador o superior.
   Fuera de Claude (GitHub Pages, sin sesión) se guardan solo en este navegador.
   Nada se borra nunca: lo eliminado se marca con «_del» y pasa a la papelera, de donde se restaura. */
const Store = (() => {
  const LKEY = 'temario.v1';
  const S_COLS = ['masters', 'courses', 'events'];
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const clone = o => JSON.parse(JSON.stringify(o));
  const tab = 't' + Math.random().toString(36).slice(2, 10);

  let db = null, user = null, assets = null, sample = null, me = '';
  let mode = 'local', writable = true, failed = false, pending = 0, active = 0;
  const last = new Map(), gone = new Set(), chains = new Map(), inflight = new Map(), waiters = [];
  let onRemote = () => {}, onStatus = () => {};
  const watchers = [];

  const status = () => onStatus({ mode, pending, failed, writable });

  /* Colecciones emuladas en este navegador (modo local) */
  const lsCol = col => { try { return JSON.parse(lsGet('tt.' + col) || '{}'); } catch (e) { return {}; } };
  function lsWrite(col, id, obj, merge) {
    const all = lsCol(col);
    all[id] = merge ? { ...(all[id] || {}), ...obj } : obj;
    lsSet('tt.' + col, JSON.stringify(all));
    const docs = Object.entries(all).map(([k, d]) => ({ ...d, id: k }));
    watchers.filter(w => w.col === col).forEach(w => w.cb(docs));
  }

  /* Escrituras: una a la vez por documento y como mucho 4 a la vez en total */
  const slot = () => active < 4 ? (active++, Promise.resolve()) : new Promise(r => waiters.push(r));
  const free = () => { const n = waiters.shift(); if (n) n(); else active--; };
  function write(path, obj, merge = false) {
    const [col, id] = path.split('/');
    if (mode !== 'db') { lsWrite(col, id, obj, merge); return Promise.resolve(true); }
    pending++; inflight.set(path, (inflight.get(path) || 0) + 1); status();
    const ref = db.doc(path);
    const run = async () => {
      await slot();
      try {
        for (let i = 0; ; i++) {
          try { await (merge ? ref.update(obj) : ref.set(obj)); failed = false; return true; }
          catch (e) {
            if (e && (e.code === 'unavailable' || e.code === 'resource_exhausted') && i < 2) { await new Promise(r => setTimeout(r, 600 + Math.random() * 900)); continue; }
            throw e;
          }
        }
      } finally { free(); }
    };
    const p = (chains.get(path) || Promise.resolve()).then(run).catch(e => {
      failed = true;
      if (e && e.code === 'invalid_argument') writable = false;
      console.warn('[TecnoTech] No se ha podido guardar', path, e && e.code);
      return false;
    }).finally(() => { pending--; inflight.set(path, inflight.get(path) - 1); status(); });
    chains.set(path, p);
    return p;
  }

  /* Estado de la app (S) partido en documentos */
  function docsOf(S) {
    const m = new Map();
    m.set('meta/app', { v: S.v || 1, profile: S.profile, settings: S.settings });
    for (const col of S_COLS) for (const o of S[col]) m.set(col + '/' + o.id, o);
    const byMonth = {};
    for (const l of S.log) (byMonth[String(l.d).slice(0, 7)] ||= []).push(l);
    for (const k in byMonth) m.set('log/' + k, { entries: byMonth[k] });
    for (const [p] of last) if (p.startsWith('log/') && !m.has(p)) m.set(p, { entries: [] });
    return m;
  }
  function save(S) {
    lsSet(LKEY, JSON.stringify(S));
    if (mode !== 'db' || !writable) return;
    const docs = docsOf(S);
    for (const [path, obj] of docs) {
      const j = JSON.stringify(obj);
      if (last.get(path) !== j) { last.set(path, j); gone.delete(path); write(path, JSON.parse(j)); }
    }
    for (const [path, j] of last) {
      if (docs.has(path) || gone.has(path) || !/^(masters|courses|events)\//.test(path)) continue;
      const o = { ...JSON.parse(j), _del: Date.now() }, nj = JSON.stringify(o);
      last.set(path, nj); gone.add(path); write(path, o);
    }
  }
  function loadLocal() {
    const raw = lsGet(LKEY);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }

  async function loadAll() {
    const meta = await db.doc('meta/app').get();
    if (!meta.exists) return null;
    const snaps = await Promise.all([...S_COLS, 'log'].map(c => db.collection(c).get()));
    const mj = JSON.stringify(meta.data());
    last.set('meta/app', mj);
    const S = { ...JSON.parse(mj), masters: [], courses: [], events: [], log: [] };
    S_COLS.forEach((c, i) => snaps[i].docs.forEach(d => {
      const j = JSON.stringify(d.data()), o = JSON.parse(j), path = c + '/' + d.id;
      last.set(path, j);
      if (o._del) gone.add(path); else S[c].push(o);
    }));
    snaps[3].docs.forEach(d => { const j = JSON.stringify(d.data()); last.set('log/' + d.id, j); S.log.push(...(JSON.parse(j).entries || [])); });
    S.log.sort((a, b) => a.t - b.t);
    return S;
  }

  /* Primera vez: sube lo que haya en este navegador (o los cursos de seed.js) */
  async function seed(S) {
    const lease = await db.doc('locks/seed').acquire({ holder: tab, ttlMs: 180000 }).catch(() => ({ acquired: false }));
    if (!lease.acquired) return false;
    const again = await db.doc('meta/app').get();
    if (again.exists) return false;
    const docs = docsOf(S), meta = docs.get('meta/app');
    docs.delete('meta/app');
    await Promise.all([...docs].map(([p, o]) => { const j = JSON.stringify(o); last.set(p, j); return write(p, JSON.parse(j)); }));
    last.set('meta/app', JSON.stringify(meta));
    await write('meta/app', clone(meta));
    return true;
  }

  function subscribe() {
    const handle = col => snap => {
      const ch = [];
      for (const d of snap.docs) {
        const path = col + '/' + d.id;
        if (inflight.get(path) > 0) continue;
        const j = JSON.stringify(d.data());
        if (last.get(path) === j) continue;
        last.set(path, j);
        const o = JSON.parse(j);
        if (o._del) gone.add(path); else gone.delete(path);
        ch.push({ col, id: d.id, data: o });
      }
      if (ch.length) onRemote(ch);
    };
    for (const c of [...S_COLS, 'log']) db.collection(c).onSnapshot(handle(c), e => console.warn('[TecnoTech] escucha', c, e && e.code));
    db.doc('meta/app').onSnapshot(d => {
      if (!d.exists || inflight.get('meta/app') > 0) return;
      const j = JSON.stringify(d.data());
      if (last.get('meta/app') === j) return;
      last.set('meta/app', j);
      onRemote([{ col: 'meta', id: 'app', data: JSON.parse(j) }]);
    }, e => console.warn('[TecnoTech] escucha meta', e && e.code));
  }

  /* Colecciones sueltas: auditorías, incidencias, papelera */
  function watch(col, cb) {
    if (mode === 'db') {
      return db.collection(col).onSnapshot(s => cb(s.docs.map(d => ({ ...clone(d.data()), id: d.id }))), e => { console.warn('[TecnoTech] escucha', col, e && e.code); cb(null, e); });
    }
    watchers.push({ col, cb });
    const all = lsCol(col);
    setTimeout(() => cb(Object.entries(all).map(([k, d]) => ({ ...d, id: k }))), 0);
    return () => {};
  }
  async function list(col) {
    if (mode === 'db') { const s = await db.collection(col).get(); return s.docs.map(d => ({ ...clone(d.data()), id: d.id })); }
    return Object.entries(lsCol(col)).map(([k, d]) => ({ ...d, id: k }));
  }
  const put = (path, obj) => write(path, clone(obj));
  const patch = (path, fields) => write(path, clone(fields), true);
  async function lock(name, ttlMs = 180000) {
    if (mode !== 'db') return true;
    try { return (await db.doc('locks/' + name).acquire({ holder: tab, ttlMs })).acquired; } catch (e) { return false; }
  }
  async function upload(blob) {
    if (!assets) return null;
    try { return await assets.upload(blob); } catch (e) { console.warn('[TecnoTech] subida', e && e.code); return null; }
  }
  async function names(ids) {
    if (!user || !ids.length) return {};
    try { const ps = await user.profiles(ids); const out = {}; for (const id of ids) out[id] = (ps[id] && ps[id].name) || ''; return out; } catch (e) { return {}; }
  }

  async function init(opts) {
    onRemote = opts.onRemote || onRemote; onStatus = opts.onStatus || onStatus;
    const cl = window.claude;
    if (!cl || typeof cl.use !== 'function') { mode = 'local'; status(); return { mode }; }
    mode = 'connecting'; status();
    const [d, u, a, s] = await Promise.all(['db', 'user', 'assets', 'sample'].map(n => cl.use(n).catch(() => null)));
    db = d; user = u; assets = a; sample = s;
    if (user) {
      try { me = (await user.id()) || ''; } catch (e) { me = ''; }
      try { const w = await user.can('data.write'); if (w === false) writable = false; } catch (e) { /* sin datos */ }
    }
    mode = db ? 'db' : 'local';
    status();
    return { mode };
  }

  return {
    init, save, loadLocal, loadAll, seed, subscribe, watch, list, put, patch, lock, upload, names,
    get mode() { return mode; }, get writable() { return writable; }, get sample() { return sample; },
    get me() { return me; }, get hasAssets() { return !!assets; }, tab
  };
})();
