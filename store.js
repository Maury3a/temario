/* TecnoTech · almacén de datos.
   · En GitHub Pages (la web principal) los datos viven en el propio repositorio Maury3a/temario,
     en la rama «datos» (carpeta data/). Leer lo puede hacer cualquiera; escribir exige la clave de GitHub
     (un token) que cada navegador guarda una sola vez. Sin clave, la web se ve pero no sincroniza.
   · Dentro de Claude los datos viven en la base de datos del artefacto (capacidad «db»).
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

  const status = () => onStatus({ mode, pending: mode === 'github' ? pend.size + (flushing ? 1 : 0) : pending, failed, writable, token: !!token, tokenBad, offline });

  /* ---------- Modo GitHub ---------- */
  const GH = { owner: 'Maury3a', repo: 'temario', branch: 'datos', dir: 'data' };
  const API = `https://api.github.com/repos/${GH.owner}/${GH.repo}`;
  let loaded = false, token = lsGet('tt.gh.token') || '', tokenBad = false, offline = false, flushing = false, pulling = false, branchOk = false, pollT = 0, flushT = 0, baseT = 0;
  const cache = new Map(), pend = new Map(), fileSha = new Map();
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const hashOf = o => { const s = JSON.stringify(o); let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
  const readBase = () => { try { return JSON.parse(lsGet('tt.gh.base') || '{}'); } catch (e) { return {}; } };
  let base = readBase();
  const saveBase = () => { clearTimeout(baseT); baseT = setTimeout(() => lsSet('tt.gh.base', JSON.stringify(base)), 400); };
  const utf8b64 = str => { const bytes = new TextEncoder().encode(str); let bin = ''; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); return btoa(bin); };
  const b64utf8 = b64 => { const bin = atob(b64.replace(/\s/g, '')), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return new TextDecoder().decode(bytes); };
  const ghStatus = () => status();
  async function ghFetch(path, opt = {}, anon = false) {
    const headers = { Accept: 'application/vnd.github+json', ...(opt.headers || {}) };
    if (token && !anon) headers.Authorization = 'Bearer ' + token;
    let res = await fetch(API + path, { cache: 'no-cache', ...opt, headers });
    if (res.status === 401 && token && !anon && !opt.method) {   // clave rota: seguimos leyendo como anónimo
      tokenBad = true; ghStatus();
      const h2 = { ...headers }; delete h2.Authorization;
      res = await fetch(API + path, { cache: 'no-cache', ...opt, headers: h2 });
    }
    return res;
  }
  const normOf = (path, o) => {
    const col = path.split('/')[0];
    if (col === 'courses' && !o._del) return migrate({ courses: [o] }).courses[0];
    if (path === 'meta/app') { const m = migrate({ profile: o.profile, settings: o.settings }); return { v: o.v || 1, profile: m.profile, settings: m.settings }; }
    return o;
  };
  const fileFor = (path, obj) => {
    const col = path.split('/')[0];
    if (col === 'masters' || col === 'courses' || col === 'events' || col === 'meta') return 'core.json';
    if (col === 'log') return 'log.json';
    if (col === 'incidencias') return 'inc-' + String((obj && obj.aid) || (cache.get(path) && cache.get(path).aid) || 'sin').replace(/[^\w-]/g, '') + '.json';
    return col.replace(/[^\w-]/g, '') + '.json';
  };
  async function listFiles() {
    const r = await ghFetch(`/contents/${GH.dir}?ref=${GH.branch}`);
    if (r.status === 404) return [];
    if (!r.ok) throw Object.assign(new Error('list ' + r.status), { status: r.status });
    return (await r.json()).filter(f => f.type === 'file' && /\.json$/.test(f.name) && f.name[0] !== '_');
  }
  async function readBlob(sha) {
    const r = await ghFetch(`/git/blobs/${sha}`);
    if (!r.ok) throw Object.assign(new Error('blob ' + r.status), { status: r.status });
    const j = await r.json();
    return JSON.parse(b64utf8(j.content));
  }
  async function ensureBranch() {
    if (branchOk) return;
    const r = await ghFetch(`/git/ref/heads/${GH.branch}`);
    if (r.status === 404) {
      const repo = await (await ghFetch('')).json();
      const def = await (await ghFetch(`/git/ref/heads/${repo.default_branch || 'main'}`)).json();
      const c = await ghFetch('/git/refs', { method: 'POST', body: JSON.stringify({ ref: 'refs/heads/' + GH.branch, sha: def.object.sha }) });
      if (!c.ok && c.status !== 422) throw Object.assign(new Error('branch ' + c.status), { status: c.status });
    } else if (!r.ok) throw Object.assign(new Error('branch ' + r.status), { status: r.status });
    branchOk = true;
  }
  async function putFile(name, docs, sha) {
    const body = { message: 'TecnoTech: ' + name, content: utf8b64(JSON.stringify({ docs })), branch: GH.branch };
    if (sha) body.sha = sha;
    const r = await ghFetch(`/contents/${GH.dir}/${name}`, { method: 'PUT', body: JSON.stringify(body) });
    if (r.ok) return { ok: true, sha: (await r.json()).content.sha };
    return { ok: false, status: r.status };
  }
  const unionLog = (a = [], b = []) => { const m = new Map(); [...a, ...b].forEach(l => m.set(l.t + '|' + l.k + '|' + l.c, l)); return [...m.values()].sort((x, y) => x.t - y.t); };
  const ghDocs = col => { const out = []; for (const [p, o] of cache) if (p.startsWith(col + '/') && !o._del) out.push({ ...clone(o), id: p.slice(col.length + 1) }); return out; };
  const notify = col => watchers.filter(w => w.col === col).forEach(w => w.cb(ghDocs(col)));

  function ghWrite(path, obj, merge = false, extra = {}) {
    const col = path.split('/')[0], cur = pend.get(path);
    if (merge) { if (cur) { cur.obj = { ...cur.obj, ...obj }; cur.v++; } else pend.set(path, { obj: { ...obj }, merge: true, v: 1, ...extra }); }
    else pend.set(path, { obj, merge: false, v: (cur ? cur.v : 0) + 1, ...extra });
    cache.set(path, merge ? { ...(cache.get(path) || {}), ...obj } : obj);
    notify(col);
    clearTimeout(flushT); flushT = setTimeout(flush, 1600);
    ghStatus();
  }
  async function pushFile(file, ops) {
    for (let a = 0; a < 6; a++) {
      const ent = (await listFiles()).find(x => x.name === file);
      const docs = ent ? ((await readBlob(ent.sha)).docs || {}) : {};
      for (const [p, e] of ops) {
        if (e.seed && ent) continue;
        const old = docs[p];
        let nv = e.merge ? { ...(old || {}), ...e.obj } : e.obj;
        if (p.startsWith('log/') && old) nv = { ...nv, entries: unionLog(old.entries, nv.entries) };
        docs[p] = nv;
      }
      const r = await putFile(file, docs, ent && ent.sha);
      if (r.ok) { fileSha.delete(file); ops.forEach(([p]) => { const o = docs[p]; if (o) { base[p] = hashOf(normOf(p, o)); } }); saveBase(); return; }
      if (r.status === 409 || r.status === 422) { await sleep(300 + Math.random() * 600); continue; }
      throw Object.assign(new Error('put ' + r.status), { status: r.status });
    }
    throw new Error('conflicto');
  }
  async function flush() {
    clearTimeout(flushT);
    if (flushing) return;
    if (!token || tokenBad || !pend.size) { ghStatus(); return; }
    flushing = true; failed = false; ghStatus();
    try {
      await ensureBranch();
      while (pend.size) {
        const snap = [...pend], byFile = new Map();
        for (const [p, e] of snap) { const f = fileFor(p, e.obj); (byFile.get(f) || byFile.set(f, []).get(f)).push([p, e]); }
        for (const [file, ops] of byFile) await pushFile(file, ops);
        for (const [p, e] of snap) if (pend.get(p) && pend.get(p).v === e.v) pend.delete(p);
      }
      offline = false;
      setTimeout(() => pull(), 1200);
    } catch (e) {
      console.warn('[TecnoTech] GitHub', e && e.message);
      if (e && (e.status === 401 || e.status === 403 || e.status === 404)) tokenBad = true; else { failed = true; offline = !navigator.onLine; clearTimeout(flushT); flushT = setTimeout(flush, 20000); }
    } finally { flushing = false; ghStatus(); }
  }
  async function pull(initial = false) {
    if (pulling) return;
    pulling = true;
    try {
      const list = await listFiles(), changed = [], cols = new Set();
      for (const f of list) {
        if (fileSha.get(f.name) === f.sha) continue;
        const docs = (await readBlob(f.sha)).docs || {};
        fileSha.set(f.name, f.sha);
        for (const [p, o] of Object.entries(docs)) {
          if (pend.has(p)) continue;
          const js = JSON.stringify(o), col = p.split('/')[0];
          cache.set(p, o);
          if (initial || last.get(p) === js) continue;
          last.set(p, js); base[p] = hashOf(normOf(p, o)); cols.add(col);
          if (o._del) gone.add(p); else gone.delete(p);
          if (col === 'masters' || col === 'courses' || col === 'events' || col === 'meta' || col === 'log') changed.push({ col: col === 'meta' ? 'meta' : col, id: p.split('/')[1], data: clone(o) });
        }
      }
      offline = false; failed = false;
      if (!initial) { saveBase(); if (changed.length) onRemote(changed); cols.forEach(notify); }
    } catch (e) {
      if (!initial) console.warn('[TecnoTech] lectura GitHub', e && e.message);
      offline = true; if (initial) throw e;
    } finally { pulling = false; ghStatus(); }
  }
  function stateFromDocs(map) {
    const S0 = { masters: [], courses: [], events: [], log: [] }, meta = map.get('meta/app') || {};
    Object.assign(S0, { v: meta.v || 1, profile: meta.profile, settings: meta.settings });
    for (const [p, o] of map) {
      const col = p.split('/')[0];
      if (S_COLS.includes(col)) { if (!o._del) S0[col].push(o); }
      else if (col === 'log') S0.log.push(...(o.entries || []));
    }
    S0.log.sort((a, b) => a.t - b.t);
    return S0;
  }
  /* Primera lectura: junta lo que hay en GitHub con lo que este navegador tenía sin subir */
  async function ghLoad(local) {
    await pull(true);
    if (!cache.has('meta/app')) return null;
    const remoteNorm = docsOf(migrate(stateFromDocs(cache)));
    for (const [p, o] of cache) if (!remoteNorm.has(p)) remoteNorm.set(p, o);        // lápidas y colecciones sueltas
    const haveBase = Object.keys(base).length > 0;
    const localNorm = local && haveBase ? docsOf(migrate(clone(local))) : new Map();
    const out = new Map(), dirty = new Map();
    for (const [p, r] of remoteNorm) {
      const l = localNorm.get(p);
      if (haveBase && l !== undefined && hashOf(l) !== base[p]) {
        const v = p.startsWith('log/') ? { entries: unionLog(r.entries, l.entries) } : l;
        out.set(p, v); dirty.set(p, v);
      } else if (haveBase && l === undefined && base[p] != null && S_COLS.includes(p.split('/')[0]) && !r._del) {
        const t = { ...r, _del: Date.now() }; out.set(p, t); dirty.set(p, t);
      } else out.set(p, r);
    }
    if (haveBase) for (const [p, l] of localNorm) if (!remoteNorm.has(p) && S_COLS.includes(p.split('/')[0])) { out.set(p, l); dirty.set(p, l); }
    const S = migrate(stateFromDocs(out)), norm = docsOf(S);
    for (const [p, o] of out) {
      const j = JSON.stringify(dirty.has(p) ? o : (norm.get(p) || o));
      last.set(p, j);
      if (o._del) gone.add(p);
      if (!dirty.has(p)) base[p] = hashOf(norm.get(p) || o);
    }
    saveBase();
    loaded = true;
    for (const [p, o] of dirty) ghWrite(p, clone(o));
    return S;
  }
  async function ghSeed(S) {
    loaded = true;
    const docs = docsOf(S);
    for (const [p, o] of docs) { last.set(p, JSON.stringify(o)); ghWrite(p, clone(o), false, { seed: true }); }
    await flush();
    return !tokenBad;
  }
  async function connect(t) {
    t = String(t || '').trim();
    if (!/^(github_pat_|ghp_|gho_|ghu_)[\w]+$/.test(t)) return { ok: false, why: 'formato' };
    const old = token, oldBad = tokenBad;
    token = t; tokenBad = false; branchOk = false;
    try {
      const r = await ghFetch('');
      if (r.status === 401) throw Object.assign(new Error('401'), { status: 401 });
      if (r.status === 404) throw Object.assign(new Error('404'), { status: 404 });
      await ensureBranch();
      const ping = await putFileRaw('_conexion.json', { docs: { conexion: { at: new Date().toISOString(), host: location.hostname || 'local' } } });
      if (!ping.ok) throw Object.assign(new Error('put ' + ping.status), { status: ping.status });
      lsSet('tt.gh.token', t); offline = false; ghStatus();
      if (pend.size) flush();
      return { ok: true };
    } catch (e) {
      token = old; tokenBad = oldBad; branchOk = false; ghStatus();
      return { ok: false, why: e && (e.status === 401 || e.status === 403 || e.status === 404) ? 'permiso' : 'red' };
    }
  }
  async function putFileRaw(name, payload) {
    let sha;
    const r0 = await ghFetch(`/contents/${GH.dir}/${name}?ref=${GH.branch}`);
    if (r0.ok) sha = (await r0.json()).sha;
    const body = { message: 'TecnoTech: conexión de un dispositivo', content: utf8b64(JSON.stringify(payload)), branch: GH.branch };
    if (sha) body.sha = sha;
    const r = await ghFetch(`/contents/${GH.dir}/${name}`, { method: 'PUT', body: JSON.stringify(body) });
    return { ok: r.ok, status: r.status };
  }
  function disconnect() { token = ''; tokenBad = false; try { localStorage.removeItem('tt.gh.token'); } catch (e) { /* nada */ } ghStatus(); }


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
    if (mode === 'github') { ghWrite(path, obj, merge); return Promise.resolve(true); }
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
    if (mode !== 'db' && mode !== 'github') return;
    if (mode === 'github' && !loaded) return;   // hasta leer GitHub no sabemos qué cambió de verdad
    if (mode === 'db' && !writable) return;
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

  async function loadAll(local) {
    if (mode === 'github') return ghLoad(local);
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
    if (mode === 'github') return ghSeed(S);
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
    if (mode === 'github') {
      clearInterval(pollT); pollT = setInterval(() => { if (!document.hidden) pull(); }, 45000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });
      addEventListener('online', () => { flush(); pull(); });
      return;
    }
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
    if (mode === 'github') { watchers.push({ col, cb }); setTimeout(() => cb(ghDocs(col)), 0); return () => {}; }
    if (mode === 'db') {
      return db.collection(col).onSnapshot(s => cb(s.docs.map(d => ({ ...clone(d.data()), id: d.id }))), e => { console.warn('[TecnoTech] escucha', col, e && e.code); cb(null, e); });
    }
    watchers.push({ col, cb });
    const all = lsCol(col);
    setTimeout(() => cb(Object.entries(all).map(([k, d]) => ({ ...d, id: k }))), 0);
    return () => {};
  }
  async function list(col) {
    if (mode === 'github') return ghDocs(col);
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
    if (!cl || typeof cl.use !== 'function') { mode = 'github'; writable = true; status(); return { mode }; }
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
    init, save, loadLocal, loadAll, seed, subscribe, watch, list, put, patch, lock, upload, names, connect, disconnect, flush, pull: () => pull(),
    get mode() { return mode; }, get writable() { return writable; }, get sample() { return sample; },
    get me() { return me; }, get hasAssets() { return !!assets; }, get token() { return !!token; }, get tokenBad() { return tokenBad; }, tab, GH
  };
})();
