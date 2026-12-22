/* TecnoTech · interfaz: vistas, animaciones, formularios, acciones e incidencias. */
{
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const icon = (n, c = '') => `<svg class="ic ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const fmt = (d, o) => new Intl.DateTimeFormat('es-ES', o).format(d);
const fDate = d => fmt(d, { day: 'numeric', month: 'long', year: 'numeric' });
const fShort = d => fmt(d, { day: 'numeric', month: 'short' }).replace('.', '');
const fTime = t => fmt(new Date(t), { hour: '2-digit', minute: '2-digit' });
const fWhen = t => { const diff = dayDiff(new Date(), new Date(t)); return diff === 0 ? fTime(t) : diff === 1 ? 'ayer, ' + fTime(t) : fShort(new Date(t)) + ', ' + fTime(t); };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const HH = 54, H0 = 8, H1 = 20;

const stored = (() => { const raw = Store.loadLocal(); return raw ? migrate(raw) : null; })();
const seed = window.TEMARIO_SEED ? migrate(JSON.parse(JSON.stringify(window.TEMARIO_SEED))) : null;
let S = stored && !(stored.demo && seed) ? stored : (seed || stored || demoState());
const fresh = S !== stored;
const saveFold = () => { try { localStorage.setItem('tt.fold', JSON.stringify([...ui.fold])); localStorage.setItem('tt.open', JSON.stringify([...ui.open])); } catch (e) { /* sin almacenamiento */ } };
const secFolded = (cid, k) => ui.fold.has(cid + ':' + k);
const ui = { open: (() => { try { return new Set(JSON.parse(localStorage.getItem('tt.open') || '[]')); } catch (e) { return new Set(); } })(), fold: (() => { try { return new Set(JSON.parse(localStorage.getItem('tt.fold') || '[]')); } catch (e) { return new Set(); } })(), mvOpen: new Set(), route: 'panel', param: null, tab: 'indice', keepTab: false, week: 0, cm: 0, calView: (() => { try { const v = localStorage.getItem('tt.calview'); return ['mes', 'bisemana', 'semana'].includes(v) ? v : 'mes'; } catch (e) { return 'mes'; } })(), act: 0, mini: null, shut: new Set(), vf: 'todos', vc: '', vq: '', nq: '', nc: '', upMore: false, flash: null, lastUnit: '', af: 'all', acat: '', aq: '', auFile: null, auIns: '', auTier: 'complex', incMode: 'pegar', pzText: '', pzTitle: '', pzTitleTouched: false, pendingWhere: false };

const getC = id => S.courses.find(c => c.id === id);
const getM = id => S.masters.find(m => m.id === id);
const tone = id => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 't' + (h % 4); };
const initials = s => String(s || '').split(/\s+/).filter(w => w.length > 2).slice(0, 2).map(w => w[0]).join('').toUpperCase() || String(s || '·').charAt(0).toUpperCase();
const shortName = c => (c.prefix || '').replace(/[_\-.\s]+$/, '') || initials(c.name);
const recent = () => [...S.courses].sort((a, b) => b.updatedAt - a.updatedAt);
const ordered = () => { const r = recent(); return [...r.filter(c => c.status !== 'terminado'), ...r.filter(c => c.status === 'terminado')]; };
const touch = c => { c.updatedAt = Date.now(); };

/* ---------- Persistencia, registro y deshacer ---------- */
let saveT = 0, laterT = 0, undoSnap = null, dlCap = null;
function persist() { clearTimeout(saveT); saveT = setTimeout(() => Store.save(S), 250); }
function flushSave() { clearTimeout(saveT); Store.save(S); }
function commit(anim = false) { persist(); draw(anim); }
function later(ms = 350) { clearTimeout(laterT); laterT = setTimeout(() => draw(false), ms); }
function snap() { undoSnap = JSON.stringify(S); }
function undo() { if (!undoSnap) return; S = migrate(JSON.parse(undoSnap)); undoSnap = null; if (ui.route === 'curso' && !getC(ui.param)) location.hash = 'masteres'; commit(); toast('Cambio deshecho'); }
function logAct(k, cid, on = true) {
  const now = new Date(), d = ymd(now);
  if (on) { S.log.push({ k, c: cid, d, t: now.getTime() }); if (S.log.length > 4000) S.log.splice(0, S.log.length - 4000); return; }
  for (let i = S.log.length - 1; i >= 0; i--) { const l = S.log[i]; if (l.k === k && l.c === cid && l.d === d) { S.log.splice(i, 1); break; } }
}
function logVideo(c, from, to) { const a = from !== 'pendiente', b = to !== 'pendiente'; if (a !== b) logAct('v', c.id, b); }
function toast(msg, withUndo = false) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span>${esc(msg)}</span>${withUndo ? '<button data-act="undo">Deshacer</button>' : ''}`;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, withUndo ? 6500 : 2600);
}
function findItem(id) { for (const c of S.courses) for (const u of c.units) { const it = u.items.find(i => i.id === id); if (it) return { c, u, it }; } return null; }
function findUnit(id) { for (const c of S.courses) { const u = c.units.find(x => x.id === id); if (u) return { c, u }; } return null; }
function findIn(key, id) { for (const c of S.courses) { const x = c[key].find(o => o.id === id); if (x) return { c, x }; } return null; }
/* Papelera: nada se borra; lo eliminado se guarda aquí y se puede restaurar */
const BIN_LABEL = { master: 'Máster', curso: 'Curso', tema: 'Tema', epigrafe: 'Epígrafe', tarea: 'Tarea', video: 'Vídeo', nota: 'Nota', evento: 'Evento', indice: 'Índice' };
function toBin(kind, label, data, c) {
  const id = uid('b');
  Store.put('papelera/' + id, { kind, label: String(label || '').slice(0, 160), courseId: c?.id || '', courseName: c?.name || '', data: JSON.parse(JSON.stringify(data)), at: Date.now(), by: Store.me });
}
const suggestCode = () => '';

/* ---------- Ilustraciones ---------- */
const ART = `<svg class="art" viewBox="0 0 460 260" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e2f3ed"/></linearGradient><linearGradient id="gb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4de2cf"/><stop offset="1" stop-color="#0f5a44"/></linearGradient><radialGradient id="gc"><stop offset="0" stop-color="#7fe9d9" stop-opacity=".55"/><stop offset="1" stop-color="#7fe9d9" stop-opacity="0"/></radialGradient></defs><circle cx="320" cy="120" r="170" fill="url(#gc)"/><g transform="rotate(-8 265 135)"><rect x="198" y="38" width="150" height="196" rx="18" fill="#03140f" opacity=".35" transform="translate(10 12)"/><rect x="198" y="38" width="150" height="196" rx="18" fill="url(#ga)"/><path d="M216 38h114a18 18 0 0 1 18 18v20H198V56a18 18 0 0 1 18-18z" fill="#0b3b2d"/><rect x="214" y="52" width="64" height="9" rx="4.5" fill="#fff"/><rect x="286" y="52" width="24" height="9" rx="4.5" fill="#fff" opacity=".45"/>${[0, 1, 2, 3, 4].map(i => `<circle cx="219" cy="${100 + i * 26}" r="7.5" fill="${i < 3 ? '#0f7a57' : 'none'}" stroke="${i < 3 ? '#0f7a57' : '#b5d8cc'}" stroke-width="2"/>${i < 3 ? `<path d="M215.5 ${100 + i * 26}l2.6 2.6 5-5.2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` : ''}<rect x="234" y="${96 + i * 26}" width="${[92, 74, 98, 66, 84][i]}" height="8" rx="4" fill="${i < 3 ? '#b7e9dd' : '#e4f1ec'}"/>`).join('')}</g><g transform="rotate(7 378 168)"><rect x="304" y="118" width="150" height="100" rx="18" fill="#03140f" opacity=".4" transform="translate(8 12)"/><rect x="304" y="118" width="150" height="100" rx="18" fill="url(#gb)"/><rect x="304.5" y="118.5" width="149" height="99" rx="17.5" fill="none" stroke="#fff" stroke-opacity=".35"/><circle cx="379" cy="162" r="23" fill="#fff"/><path d="M372 151.5v21l18-10.5z" fill="#0b3b2d"/><rect x="320" y="198" width="118" height="5" rx="2.5" fill="#fff" opacity=".3"/><rect x="320" y="198" width="64" height="5" rx="2.5" fill="#fff"/></g><g transform="translate(150 190) rotate(-4)"><rect width="104" height="40" rx="13" fill="#03140f" opacity=".3" transform="translate(5 7)"/><rect width="104" height="40" rx="13" fill="#fff"/><circle cx="21" cy="20" r="10" fill="#0b3b2d"/><path d="M16.5 20l3 3 5.5-6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><rect x="38" y="15" width="50" height="9" rx="4.5" fill="#b7e9dd"/></g><path d="M430 34c1.2 8 4.3 11.2 12 12.4-7.7 1.2-10.8 4.4-12 12.4-1.2-8-4.3-11.2-12-12.4 7.7-1.2 10.8-4.4 12-12.4z" fill="#fff"/><path d="M176 40c.8 5 2.7 7 7.5 7.8-4.8.8-6.7 2.8-7.5 7.8-.8-5-2.7-7-7.5-7.8 4.8-.8 6.7-2.8 7.5-7.8z" fill="#8fe9dc"/></svg>`;
const VART = `<svg class="art" viewBox="0 0 240 210" aria-hidden="true"><defs><radialGradient id="vg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cdf5ec"/></radialGradient></defs><path d="M0 160C70 120 120 200 240 128V210H0z" fill="#4de2cf" opacity=".45"/><path d="M40 210C90 168 160 196 240 160V210z" fill="#a6efe3" opacity=".45"/><circle cx="164" cy="108" r="54" fill="#03140f" opacity=".35" transform="translate(7 12)"/><circle cx="164" cy="108" r="54" fill="url(#vg)"/><path d="M149 83v50l42-25z" fill="#0b3b2d"/><path d="M128 78a44 44 0 0 1 30-22" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".9"/></svg>`;

/* ---------- Piezas comunes ---------- */
function words(t) { let i = 0; return String(t).split('\n').map(l => l.split(/\s+/).filter(Boolean).map(w => `<span class="w" style="--i:${i++}">${esc(w)}</span>`).join(' ')).join('<br>'); }
function ring(p, size, sw, cls = '') {
  const r = (size - sw) / 2, L = 2 * Math.PI * r, h = size / 2;
  return `<svg class="ring ${cls}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle class="ring-bg" cx="${h}" cy="${h}" r="${r}" stroke-width="${sw}"/><circle class="ring-fg" cx="${h}" cy="${h}" r="${r}" stroke-width="${sw}" stroke-dasharray="${L.toFixed(2)}" style="stroke-dashoffset:${L.toFixed(2)}" data-c="${L}" data-t="${p}" transform="rotate(-90 ${h} ${h})"/></svg>`;
}
const pctOf = (a, b) => b ? Math.round(a / b * 100) : 0;
function progressText(s) {
  if (s.fin) return 'Terminado';
  const parts = [s.k ? `${s.kd}/${s.k} checklist` : '', s.e ? `${s.ed}/${s.e} epígrafes` : '', s.v || s.ai ? `${plural(s.v, 'vídeo', 'vídeos')}${s.ai ? ` + ${s.ai} IA` : ''}` : ''].filter(Boolean);
  return parts.length ? parts.join(' · ') + (s.k || s.e ? ` · ${s.pct}%` : '') : 'Sin checklist ni índice todavía';
}
function ringsRow(list) {
  return `<div class="rings">${list.map((r, i) => { const big = i === 1, sz = big ? 66 : 52; return `<div class="rg ${big ? 'big' : ''}"><div class="rw">${ring(r.p, sz, big ? 5 : 4, r.cls || '')}<em data-count="${r.p}" data-suf="%">${r.p}%</em></div><b>${esc(r.label)}</b><small>${esc(r.sub)}</small></div>`; }).join('')}</div>`;
}
function ringsAll() {
  const t = totals(S.courses);
  return ringsRow([
    { label: 'Epígrafes', sub: `${t.ed}/${t.e}`, p: pctOf(t.ed, t.e), cls: 'b' },
    { label: 'Global', sub: plural(S.courses.length, 'curso', 'cursos'), p: t.pct },
    { label: 'Vídeos', sub: `${t.vd}/${t.v} insertados`, p: pctOf(t.vd, t.v), cls: 'k' }
  ]);
}
function ringsCourse(c) {
  const s = courseStats(c);
  return ringsRow([
    { label: 'Epígrafes', sub: `${s.ed}/${s.e}`, p: pctOf(s.ed, s.e), cls: 'b' },
    { label: 'Curso', sub: `checklist ${s.kd}/${s.k}`, p: s.pct },
    { label: 'Vídeos', sub: `${s.vd}/${s.v}`, p: pctOf(s.vd, s.v), cls: 'k' }
  ]);
}
function profile(rings = '') {
  const p = S.profile;
  const av = p.photo ? `<img src="${esc(p.photo)}" alt="">` : `<span>${esc(initials(p.name))}</span>`;
  return `<section class="prof rv" style="--i:0"><div class="avatar">${av}</div><b>${esc(p.name)}</b><small>${esc(p.role)}</small>${rings}</section>`;
}
const demoBar = () => S.demo ? `<div class="demo rv" style="--i:0">${icon('spark')}<span><b>Datos de ejemplo.</b> Pruébalo todo; lo que elimines irá a la papelera.</span></div>` : '';
function emptyStart() {
  return `<div class="empty rv" style="--i:1"><h3>Aún no hay cursos</h3><p>Crea un máster y añade sus cursos, o pega el índice de un curso y lo monto por temas y epígrafes.</p><div class="bar-tools"><button class="btn pri" data-act="new-master">${icon('plus')} Nuevo máster</button><button class="btn" data-act="import">${icon('upload')} Importar índice</button></div></div>`;
}
function upcoming() {
  const today = ymd();
  const ev = S.events.filter(e => e.date && e.date >= today && !e.done).map(e => ({ kind: 'ev', id: e.id, date: e.date, time: evTime(e), title: e.title, cid: e.courseId, sort: e.date + (e.start || '00:00') }));
  const dl = S.courses.filter(c => c.deadline && c.deadline >= today).map(c => ({ kind: 'dl', id: c.id, date: c.deadline, time: 'entrega', title: c.name, cid: c.id, sort: c.deadline + '99' }));
  return [...ev, ...dl].sort((a, b) => a.sort < b.sort ? -1 : 1);
}
function upItem(u, i) {
  const c = getC(u.cid), d = parseYmd(u.date), diff = dayDiff(d, new Date());
  const when = diff === 0 ? 'Hoy' : diff === 1 ? 'Mañana' : cap(fmt(d, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, ''));
  const act = u.kind === 'ev' ? `data-act="open-task" data-id="${u.id}"` : `data-go="curso-${u.id}"`;
  return `<button class="up-i li ${tone(u.cid || u.id)}" style="--i:${i}" ${act}><span class="badge">${esc((c ? shortName(c) : initials(u.title)).slice(0, 3).toUpperCase())}</span><span><b>${u.kind === 'dl' ? 'Entrega · ' : ''}${esc(u.title)}</b><small>${esc(when)} · ${esc(u.time)}</small></span></button>`;
}
function upcomingSec(n, title) {
  const list = upcoming(), shown = ui.upMore ? list : list.slice(0, n);
  return `<section class="rsec rv" style="--i:2"><div class="sec-h"><h2>${title}</h2></div><p class="sub2">${list.length ? plural(list.length, 'cita próxima', 'citas próximas') : 'Nada programado'}</p><div class="up">${shown.map(upItem).join('')}</div>${list.length > n ? `<button class="btn ghost sm" data-act="up-more" style="align-self:center;margin-top:8px">${ui.upMore ? 'Ver menos' : 'Ver más'} ${icon('chev-d')}</button>` : ''}</section>`;
}
function todaySec() {
  const k = ymd(), all = S.events.filter(e => e.date === k).sort((a, b) => evMin(a) - evMin(b)), evs = all.filter(e => e.start), free = all.filter(e => !e.start);
  let h0 = 9, h1 = 19;
  evs.forEach(e => { h0 = Math.min(h0, Math.floor(toMin(e.start) / 60)); h1 = Math.max(h1, Math.ceil(toMin(e.end || e.start) / 60)); });
  const span = (h1 - h0) * 60;
  const hours = Array.from({ length: h1 - h0 + 1 }, (_, i) => `<div class="tl-h" style="top:${(i / (h1 - h0) * 100).toFixed(2)}%"><span>${pad(h0 + i)}:00</span></div>`).join('');
  const blocks = evs.map((e, i) => { const a = toMin(e.start) - h0 * 60, b = toMin(e.end || e.start) - h0 * 60; return `<button class="tl-ev ${ecol(e)} ${e.done ? 'done' : ''}" style="${tv(e)}top:${(a / span * 100).toFixed(2)}%;height:max(44px, ${((b - a) / span * 100).toFixed(2)}%);--i:${i}" data-act="open-task" data-id="${e.id}"><b>${esc(e.title)}</b><small>${esc(evTime(e))}</small></button>`; }).join('');
  const freeL = free.length ? `<div class="tl-free">${free.map(e => taskChip(e)).join('')}</div>` : '';
  const n = new Date(), nowM = n.getHours() * 60 + n.getMinutes() - h0 * 60;
  const now = nowM >= 0 && nowM <= span ? `<div class="tl-now" style="top:${(nowM / span * 100).toFixed(2)}%"></div>` : '';
  return `<section class="rsec rv" style="--i:1"><div class="sec-h"><h2>Hoy</h2><span class="end"><button class="rb" data-go="calendario" aria-label="Abrir calendario">${icon('cal')}</button></span></div><p class="sub2">${cap(fmt(n, { weekday: 'long', day: 'numeric', month: 'long' }))}${all.length ? ' · ' + plural(all.length, 'tarea', 'tareas') : ' · sin tareas'} <button class="btn ghost sm" data-act="new-task" data-date="${k}">${icon('plus')} Añadir</button></p>${freeL}<div class="tl">${hours}${blocks}${now}</div></section>`;
}
const rightHome = () => miniCal({ home: true }) + profile(ringsAll()) + upcomingSec(3, 'Próximas citas');
const rightDefault = (today = false) => profile(ringsAll()) + (today ? todaySec() : upcomingSec(5, 'Próximas citas'));


/* ---------- Vista: Inicio (home tipo gestor de proyectos con widgets) ---------- */
Object.assign(ui, { hw: 'todo', hmm: 0, hmd: null, hr: 14 });
const agoText = ts => { if (!ts) return 'sin cambios'; const n = dayDiff(new Date(), new Date(ts)); return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`; };
const leftText = d => { if (!d) return 'Sin entrega'; const n = dayDiff(parseYmd(d), new Date()); return n < 0 ? `Vencido (${-n} d)` : n === 0 ? 'Entrega hoy' : n === 1 ? 'Mañana' : `${n} días`; };
const fmtN2 = n => Number(n).toLocaleString('es-ES');
const hmColor = c => { if (!c.color) c.color = nextTaskColor(S.settings); return c.color; };
const hmWho = c => c.propietario || S.profile.name || '';
function hmCourseCard(c, solid) {
  const s = courseStats(c), m = getM(c.masterId), who = hmWho(c);
  return `<a class="hm-c ${solid ? 'solid' : ''}" style="--tc:${hmColor(c)}" href="#curso-${c.id}"><small>${esc(m ? m.name : 'Sin máster')}</small><div class="hm-c-r"><b>${esc(c.name)}</b><em>${s.pct}%</em></div><div class="hm-c-f">${who ? avatar(who) : '<span></span>'}<span class="hm-pill">${icon('clock')} ${esc(leftText(c.deadline))}</span></div></a>`;
}
function hmArc(cx, cy, r, a0, a1) {
  const p = a => [cx + r * Math.cos(a * Math.PI / 180), cy - r * Math.sin(a * Math.PI / 180)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${Math.abs(a0 - a1) > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}
function hmTicks(pct, n, r1, r2, cx) {
  return Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI - Math.PI / 2, on = i < Math.round(pct / 100 * n); return `<line class="${on ? 'on' : ''}" x1="${(cx + r1 * Math.cos(a)).toFixed(1)}" y1="${(cx + r1 * Math.sin(a)).toFixed(1)}" x2="${(cx + r2 * Math.cos(a)).toFixed(1)}" y2="${(cx + r2 * Math.sin(a)).toFixed(1)}"/>`; }).join('');
}
function hmWave(vals, w, h) {
  const max = Math.max(1, ...vals), st = w / (vals.length - 1), y = v => h - 4 - v / max * (h - 8);
  let d = `M0 ${y(vals[0]).toFixed(1)}`;
  vals.slice(1).forEach((v, i) => { const x0 = i * st, x1 = (i + 1) * st, mx = (x0 + x1) / 2; d += `C${mx.toFixed(1)} ${y(vals[i]).toFixed(1)} ${mx.toFixed(1)} ${y(v).toFixed(1)} ${x1.toFixed(1)} ${y(v).toFixed(1)}`; });
  return d;
}
const logByDay = () => { const o = {}; for (const l of S.log) o[l.d] = (o[l.d] || 0) + 1; return o; };
function hmRows(tab) {
  const m = c => (getM(c.masterId) || {}).name || 'Sin máster';
  if (tab === 'todo' || tab === 'done') {
    const list = S.events.filter(e => tab === 'done' ? e.done : !e.done).sort((a, b) => tab === 'done' ? (b.doneAt || 0) - (a.doneAt || 0) : (a.date || '9').localeCompare(b.date || '9') || (a.created || 0) - (b.created || 0));
    return { n: list.length, all: '#calendario', rows: list.slice(0, 6).map(e => { const c = getC(e.courseId), nd = e.subs.filter(x => x.done).length; return `<button class="hm-row" data-act="open-task" data-id="${e.id}"><span class="hm-r1"><small>${esc(c ? `${m(c)} / ${c.name}` : 'Sin proyecto')}</small><b>${esc(e.title)}</b></span><span class="hm-r2">${e.subs.length ? `${icon('list')} ${nd}/${e.subs.length}` : ''}</span><span class="hm-r3">${e.assignee ? avatar(e.assignee) : ''}</span><span class="hm-r4">${e.date ? esc(cap(fShort(parseYmd(e.date)))) : 'Sin fecha'}</span><span class="hm-r5">${icon('more')}</span></button>`; }).join('') };
  }
  if (tab === 'inc') {
    const list = AU.incs.filter(i => !i.done && !i.superseded && AU.list.some(a => a.id === i.aid && !a._del));
    return { n: list.length, all: '#incidencias', rows: list.slice(0, 6).map(i => { const a = AU.list.find(x => x.id === i.aid); return `<button class="hm-row" data-go="auditoria-${i.aid}"><span class="hm-r1"><small>${esc(a ? a.title : 'Auditoría')} / ${esc(i.categoria || 'Incidencia')}</small><b>${esc(incTitle(i))}</b></span><span class="hm-r2">${i.code ? esc(i.code) : ''}</span><span class="hm-r3"></span><span class="hm-r4">${esc(i.ud || i.parte || '')}</span><span class="hm-r5">${icon('arrow')}</span></button>`; }).join('') };
  }
  const list = S.courses.filter(c => c.checklist.some(k => !k.done));
  return { n: list.length, all: '#pendientes', rows: list.slice(0, 6).map(c => { const k = c.checklist.length, kd = c.checklist.filter(x => x.done).length; return `<button class="hm-row" data-go="curso-${c.id}"><span class="hm-r1"><small>${esc(m(c))}</small><b>${esc(c.name)}</b></span><span class="hm-r2">${icon('list')} ${kd}/${k}</span><span class="hm-r3">${hmWho(c) ? avatar(hmWho(c)) : ''}</span><span class="hm-r4">${c.deadline ? esc(cap(fShort(parseYmd(c.deadline)))) : 'Sin entrega'}</span><span class="hm-r5">${icon('arrow')}</span></button>`; }).join('') };
}
function vHome() {
  const now = new Date(), first = (S.profile.name || '').split(' ')[0] || '', hr = now.getHours(), tk = ymd();
  const hello = hr < 13 ? 'Buenos días' : hr < 20 ? 'Buenas tardes' : 'Buenas noches';
  const openT = S.events.filter(e => !e.done).length;
  const top = `<div class="hm-top rv" style="--i:0"><div class="hm-hello"><h1>${hello}${first ? ', ' + esc(first) : ''}</h1><small>${esc(cap(fmt(now, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })))}</small></div><div class="hm-big"><a href="#masteres"><i>${icon('arrow')}</i><span><b>Cursos</b><sup>${S.courses.length}</sup></span></a><a href="#calendario"><i>${icon('arrow')}</i><span><b>Tareas</b><sup>${openT}</sup></span></a></div></div>`;
  if (!S.courses.length) return { title: '', bare: true, body: `<div class="hm">${top}${demoBar()}${emptyStart()}</div>` };

  const act = S.courses.filter(c => !courseStats(c).done).sort((a, b) => (a.deadline || '9') < (b.deadline || '9') ? -1 : (a.deadline || '9') > (b.deadline || '9') ? 1 : b.updatedAt - a.updatedAt);
  const adv = [...S.courses].filter(c => !courseStats(c).done).sort((a, b) => courseStats(b).pct - courseStats(a).pct || b.updatedAt - a.updatedAt);
  const lineUp = act.slice(0, 2).map((c, i) => hmCourseCard(c, i === 0)).join('') + `<button class="hm-c hm-add" data-act="new-course">${icon('plus')}<span>Añadir curso</span></button>`;
  const trend = adv.slice(0, 3).map((c, i) => { const s = courseStats(c), m = getM(c.masterId), who = hmWho(c); return `<a class="hm-c ${i === 0 ? 'solid' : ''}" style="--tc:${hmColor(c)}" href="#curso-${c.id}"><small>${esc(m ? m.name : 'Sin máster')}</small><div class="hm-c-r"><b>${esc(c.name)}</b><em>${s.pct}%</em></div><div class="hm-c-f">${who ? avatar(who) : '<span></span>'}<span class="hm-pill">${icon('clock')} ${esc(agoText(c.updatedAt))}</span></div></a>`; }).join('');
  const tabs = [['todo', 'Por hacer'], ['inc', 'Incidencias'], ['pend', 'Checklists'], ['done', 'Hechas']];
  const data = Object.fromEntries(tabs.map(([k]) => [k, hmRows(k)]));
  const cur = data[ui.hw] || data.todo;
  const work = `<div class="hm-sec rv" style="--i:3"><div class="hm-h"><h2>Mi trabajo <sup>${data.todo.n}</sup></h2><a class="hm-more" href="${cur.all}">Ver todo ${icon('arrow')}</a></div><div class="hm-tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${ui.hw === k}" class="${ui.hw === k ? 'on' : ''}" data-act="hw-tab" data-id="${k}">${l}<em>${data[k].n}</em></button>`).join('')}</div><div class="hm-rows">${cur.rows || ''}${cur.n ? '' : '<p class="hm-empty">Nada por aquí. ¡Buen trabajo!</p>'}</div></div>`;

  /* ---- widgets estilo iOS ---- */
  let wi = 0;
  const wg = (cls, size, ico, label, inner, tag = 'div', attr = '') => `<${tag} class="wg ${size} ${cls} rv" style="--i:${++wi}" ${attr}><div class="wg-t">${ico ? icon(ico) : ''}<span>${label}</span></div>${inner}</${tag}>`;
  const byDay = logByDay();
  const wk = Array.from({ length: 7 }, (_, i) => byDay[ymd(addDays(now, i - 6))] || 0);
  const prev = Array.from({ length: 7 }, (_, i) => byDay[ymd(addDays(now, i - 13))] || 0);
  const sw = wk.reduce((x, y) => x + y, 0), sp = prev.reduce((x, y) => x + y, 0), dl = sp ? Math.round((sw - sp) / sp * 100) : sw;
  const weekly = wg('lime', 's', 'spark', 'Actividad', `<svg viewBox="0 0 90 56" class="wg-wave" aria-hidden="true"><path d="${hmWave(wk, 90, 56)}"/></svg><span class="wg-chip">${dl >= 0 ? '+' : ''}${dl}${sp ? '%' : ''}</span><div class="wg-foot"><b>${sw}</b><small>acciones esta semana</small></div>`);
  const ts = S.courses.map(c => courseStats(c).pct), avg = Math.round(ts.reduce((x, y) => x + y, 0) / ts.length), tv2 = totals(S.courses);
  const epW = S.log.filter(l => l.k === 'e' && l.d >= ymd(addDays(now, -6))).length;
  const prog = wg('pink', 's', 'tick', 'Progreso', `<svg viewBox="0 0 110 110" class="wg-ticks" aria-hidden="true">${hmTicks(avg, 60, 38, 52, 55)}<text x="55" y="62" text-anchor="middle">${avg}%</text></svg><div class="wg-foot"><small>${plural(S.courses.length, 'curso', 'cursos')} · ${epW ? '+' + epW + ' epíg.' : 'sin epíg. nuevos'}</small></div>`);

  /* agenda mensual */
  const mBase = new Date(now.getFullYear(), now.getMonth() + ui.hmm, 1), mKey = ymd(mBase).slice(0, 7), off0 = (mBase.getDay() + 6) % 7;
  const nWk = Math.ceil((off0 + new Date(mBase.getFullYear(), mBase.getMonth() + 1, 0).getDate()) / 7), start0 = addDays(mBase, -off0);
  const evBy = {}, dlBy = {};
  S.events.forEach(e => { if (e.date) (evBy[e.date] = evBy[e.date] || []).push(e); });
  S.courses.forEach(c => { if (c.deadline) (dlBy[c.deadline] = dlBy[c.deadline] || []).push(c); });
  const selK = ui.hmd && ui.hmd.slice(0, 7) === mKey ? ui.hmd : (tk.slice(0, 7) === mKey ? tk : ymd(mBase));
  const cells = Array.from({ length: nWk * 7 }, (_, i) => {
    const d = addDays(start0, i), k = ymd(d), dots = [...(dlBy[k] || []).map(c => hmColor(c)), ...(evBy[k] || []).map(x => x.color || '#7C9A82')].slice(0, 3);
    return `<button class="wg-d ${d.getMonth() === mBase.getMonth() ? '' : 'out'} ${k === tk ? 'today' : ''} ${k === selK ? 'sel' : ''}" data-act="hmday" data-id="${k}" aria-label="${esc(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}"><span>${d.getDate()}</span><i>${dots.map(c => `<u style="background:${c}"></u>`).join('')}</i></button>`;
  }).join('');
  const dayItems = [...(dlBy[selK] || []).map(c => `<button class="wg-it" style="--tc:${hmColor(c)}" data-act="open-course" data-id="${c.id}"><i></i><span><b>${esc(c.name)}</b><small>Entrega del curso</small></span></button>`), ...(evBy[selK] || []).slice().sort((x, y) => evMin(x) - evMin(y)).map(x => `<button class="wg-it ${x.done ? 'done' : ''}" style="--tc:${x.color || '#7C9A82'}" data-act="open-task" data-id="${x.id}"><i></i><span><b>${esc(x.title)}</b><small>${esc(evTime(x))}</small></span></button>`)];
  const agenda = `<div class="wg l cal rv" style="--i:${++wi}"><div class="wg-t">${icon('cal')}<span>${esc(cap(fmt(mBase, { month: 'long', year: 'numeric' })))}</span><span class="wg-nav"><button data-act="hmm" data-id="-1" aria-label="Mes anterior">${icon('chev-l')}</button><button data-act="hmm" data-id="0" class="today-b">Hoy</button><button data-act="hmm" data-id="1" aria-label="Mes siguiente">${icon('chev-r')}</button></span></div><div class="wg-dow">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(x => `<span>${x}</span>`).join('')}</div><div class="wg-cal">${cells}</div><div class="wg-day"><b>${esc(cap(fmt(parseYmd(selK), { weekday: 'long', day: 'numeric', month: 'long' })))}</b>${dayItems.slice(0, 3).join('')}${dayItems.length > 3 ? `<small class="wg-more">+${dayItems.length - 3} más · <a href="#calendario">abrir calendario</a></small>` : ''}${dayItems.length ? '' : '<p class="wg-none">Nada programado este día</p>'}<button class="wg-add" data-act="new-task" data-date="${selK}">${icon('plus')} Añadir tarea</button></div></div>`;

  /* resumen: widgets */
  const pe = pctOf(tv2.ed, tv2.e), pk = pctOf(tv2.kd, tv2.k), pv = pctOf(tv2.vd, tv2.v);
  const tItems = [...S.courses.filter(c => c.deadline === tk).map(c => ({ t: c.name, s: 'Entrega', col: hmColor(c) })), ...S.events.filter(x => x.date === tk && !x.done).sort((x, y) => evMin(x) - evMin(y)).map(x => ({ t: x.title, s: evTime(x), col: x.color || '#7C9A82' }))];
  const today = wg('cal-w', 's', 'cal', esc(cap(fmt(now, { weekday: 'long' }))), `<div class="wg-big">${now.getDate()}</div>${tItems.slice(0, 2).map(x => `<div class="wg-ev" style="--tc:${x.col}"><i></i><span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span></div>`).join('') || '<small class="wg-none">Nada para hoy</small>'}`);
  const rg = (r, p, col) => { const L = 2 * Math.PI * r; return `<circle cx="60" cy="60" r="${r}" stroke="${col}" class="wg-rt"/>${p > 0 ? `<circle cx="60" cy="60" r="${r}" stroke="${col}" class="wg-rf" stroke-dasharray="${(L * Math.min(p, 100) / 100).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 60 60)"/>` : ''}`; };
  const rings = wg('dark', 'm', 'orbit', 'Anillos', `<div class="wg-rings"><svg viewBox="0 0 120 120" aria-hidden="true">${rg(50, pe, '#ff375f')}${rg(36, pk, '#a4e635')}${rg(22, pv, '#32d2ff')}</svg><div class="wg-leg3"><div style="--c:#ff375f"><small>Epígrafes</small><b>${fmtN2(tv2.ed)}<em>/${fmtN2(tv2.e)}</em></b></div><div style="--c:#a4e635"><small>Checklist</small><b>${fmtN2(tv2.kd)}<em>/${fmtN2(tv2.k)}</em></b></div><div style="--c:#32d2ff"><small>Vídeos</small><b>${fmtN2(tv2.vd)}<em>/${fmtN2(tv2.v)}</em></b></div></div></div>`);
  const nx = S.courses.filter(c => c.deadline && !courseStats(c).done).sort((x, y) => x.deadline < y.deadline ? -1 : 1)[0];
  let nextW;
  if (nx) { const n = dayDiff(parseYmd(nx.deadline), now), st = courseStats(nx), late = n < 0, urg = n >= 0 && n <= 3; nextW = wg('dark click', 'm', 'clock', 'Próxima entrega', `<div class="wg-nx"><b>${esc(nx.name)}</b><small>${esc(cap(fmt(parseYmd(nx.deadline), { weekday: 'long', day: 'numeric', month: 'long' })))}</small></div><div class="wg-fl ${late ? 'late' : urg ? 'urg' : ''}"><i style="width:${st.pct}%"></i><b style="left:${st.pct}%">${icon('tick')}</b></div><div class="wg-row"><span class="wg-st ${late ? 'late' : urg ? 'urg' : ''}">${late ? 'VENCIDA' : urg ? 'URGENTE' : 'EN PLAZO'} · ${esc(leftText(nx.deadline))}</span><small>Progreso ${st.pct}%</small></div>`, 'button', `data-act="open-course" data-id="${nx.id}"`); }
  else nextW = wg('dark', 'm', 'clock', 'Próxima entrega', '<p class="wg-none">Pon una fecha de entrega en la portada de un curso.</p>');
  const vids = wg('light', 's', 'video', 'Vídeos', `<div class="wg-vr">${ring(pv, 92, 11, 'hm-ring')}<b>${pv}%</b></div><div class="wg-foot"><small>${fmtN2(tv2.vd)} de ${fmtN2(tv2.v)} insertados</small></div>`);
  const N = ui.hr, series = Array.from({ length: N }, (_, i) => byDay[ymd(addDays(now, i - N + 1))] || 0), tot = series.reduce((x, y) => x + y, 0);
  const prevT = Array.from({ length: N }, (_, i) => byDay[ymd(addDays(now, i - 2 * N + 1))] || 0).reduce((x, y) => x + y, 0), dd = prevT ? Math.round((tot - prevT) / prevT * 100) : tot;
  const mx = Math.max(1, ...series), pts = series.map((v, i) => [i / (N - 1) * 300, 100 - v / mx * 84]), line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
  const chart = wg('dark', 'm', 'spark', 'Actividad', `<div class="wg-ch"><div><b class="wg-n">${fmtN2(tot)}</b><span class="wg-up ${dd < 0 ? 'neg' : ''}">${dd >= 0 ? '+' : ''}${dd}${prevT ? '%' : ''}</span></div><div class="wg-rg">${[[7, '7D'], [14, '14D'], [30, '1M']].map(([n, l]) => `<button class="${N === n ? 'on' : ''}" data-act="hr" data-id="${n}">${l}</button>`).join('')}</div></div><svg viewBox="0 0 300 108" preserveAspectRatio="none" class="wg-line" aria-hidden="true"><defs><linearGradient id="hmg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#30d158" stop-opacity=".45"/><stop offset="1" stop-color="#30d158" stop-opacity="0"/></linearGradient></defs><path class="a" d="${line}L300 108L0 108Z"/><path class="l" d="${line}"/></svg>`);
  const byM = S.masters.map((m, i) => ({ m, n: S.courses.filter(c => c.masterId === m.id).length, col: TASK_COLORS[(i * 7 + 3) % TASK_COLORS.length] })).filter(x => x.n), noM = S.courses.filter(c => !getM(c.masterId)).length;
  if (noM) byM.push({ m: { name: 'Sin máster' }, n: noM, col: '#8E9299' });
  byM.sort((x, y) => y.n - x.n);
  if (byM.length > 4) { const rest = byM.splice(3); byM.push({ m: { name: 'Otros' }, n: rest.reduce((q, x) => q + x.n, 0), col: '#B8BCB6' }); }
  const masters = wg('light', 'm', 'grid', 'Cursos por máster', `<div class="wg-n s">${S.courses.length}<small>cursos · ${plural(S.masters.length, 'máster', 'másteres')}</small></div><div class="wg-seg">${byM.map(x => `<i style="flex:${x.n};background:${x.col}" title="${esc(x.m.name)}: ${x.n}"></i>`).join('')}</div><div class="wg-leg">${byM.map(x => `<span><i style="background:${x.col}"></i><em>${esc(x.m.name.replace(/^Máster (en |de |universitario en )?/i, ''))}</em><b>${x.n}</b></span>`).join('')}</div>`);
  const incAll = AU.incs.filter(i => !i.superseded && AU.list.some(q => q.id === i.aid && !q._del)), incOpen = incAll.filter(i => !i.done).length, incPct = pctOf(incAll.length - incOpen, incAll.length);
  const incs = wg('dark red click', 's', 'alert', 'Incidencias', `<div class="wg-n">${fmtN2(incOpen)}</div><small class="wg-sub">abiertas</small><div class="wg-foot"><div class="wg-bar"><i style="width:${incPct}%"></i></div><small>${incPct}% resueltas</small></div>`, 'a', 'href="#incidencias"');
  const ang = 180 - pe / 100 * 180;
  const gauge = wg('light', 's', 'list', 'Epígrafes', `<svg viewBox="0 0 120 74" class="wg-semi" aria-hidden="true"><path class="t" d="${hmArc(60, 64, 46, 180, 0)}"/>${pe > 0 ? `<path class="f" d="${hmArc(60, 64, 46, 180, pe >= 100 ? 0.01 : ang)}"/>` : ''}<text x="60" y="62" text-anchor="middle">${pe}%</text></svg><div class="wg-foot"><small>${fmtN2(tv2.ed)} de ${fmtN2(tv2.e)}</small></div>`);

  const body = `<div class="hm">${top}${demoBar()}<div class="hm-grid"><div class="hm-main"><div class="hm-sec rv" style="--i:1"><div class="hm-h"><h2>En marcha <sup>${act.length}</sup></h2></div><div class="hm-cards">${lineUp}</div></div><div class="hm-sec rv" style="--i:2"><div class="hm-h"><h2>Más avanzados <sup>${Math.min(3, adv.length)}</sup></h2></div><div class="hm-cards">${trend}</div></div>${work}</div><aside class="hm-side"><div class="wg-pair">${weekly}${prog}</div>${agenda}</aside></div><div class="hm-sec rv" style="--i:4"><div class="hm-h"><h2>Resumen</h2></div><div class="wg-wrap"><div class="wg-grid">${today}${rings}${nextW}${vids}${chart}${masters}${incs}${gauge}</div></div></div></div>`;
  return { title: '', bare: true, body };
}

/* ---------- Vista: Panel ---------- */
function vPanel() {
  const rc = recent(), first = (S.profile.name || '').split(' ')[0];
  if (!S.courses.length) return { title: `Hola, ${first}.\nEmpecemos`, sub: 'Crea un máster, pega el índice de un curso o audita un PDF.', body: demoBar() + emptyStart(), right: rightDefault(true) };
  const bars = ordered().slice(0, 5), ps = bars.map(c => courseStats(c).pct), hi = ps.indexOf(Math.max(...ps));
  const nDone = S.courses.filter(c => courseStats(c).done).length;
  const barsH = bars.map((c, i) => `<button class="bar ${i === hi ? 'hi' : ''}" style="--h:${Math.max(ps[i], 7)}%;--i:${i}" data-go="curso-${c.id}" aria-label="${esc(c.name)}: ${ps[i]}%"><span class="tip">${ps[i]}%</span><b></b><i>${esc(shortName(c))}</i></button>`).join('');

  const end = addDays(new Date(), -ui.act * 14), days = Array.from({ length: 14 }, (_, i) => addDays(end, i - 13));
  const byDay = {};
  for (const l of S.log) { const o = byDay[l.d] || (byDay[l.d] = { e: 0, c: 0, v: 0 }); if (l.k in o) o[l.k]++; }
  const rows = days.map(d => byDay[ymd(d)] || { e: 0, c: 0, v: 0 });
  const max = Math.max(4, ...rows.map(r => r.e + r.c + r.v)), sum = { e: 0, c: 0, v: 0 }, tk = ymd();
  rows.forEach(r => { sum.e += r.e; sum.c += r.c; sum.v += r.v; });
  let si = 0;
  const cols = rows.map((r, i) => {
    const d = days[i], segs = ['e', 'c', 'v'].filter(k => r[k]).map(k => `<i class="seg ${k}" style="height:${(r[k] / max * 88).toFixed(1)}%;--i:${si++}"></i>`).join('');
    return `<div class="col ${ymd(d) === tk ? 'today' : ''}" title="${fShort(d)}: ${r.e} epígrafes, ${r.c} tareas, ${r.v} vídeos">${segs}${i % 2 === 1 ? `<span>${d.getDate()}</span>` : ''}</div>`;
  }).join('');
  const legend = `<div class="legend"><div><i style="background:var(--navy)"></i>Epígrafes<b>${sum.e}</b></div><div><i style="background:var(--mint-d)"></i>Checklist<b>${sum.c}</b></div><div><i style="background:var(--tone-k)"></i>Vídeos<b>${sum.v}</b></div></div>`;
  const foot = `<div class="foot"><div><b>Actividad</b><small>${fShort(days[0])} – ${fShort(days[13])}</small></div><div class="end">${cap(fmt(end, { month: 'long' }))}<button class="ib" data-act="act-nav" data-id="1" aria-label="Periodo anterior">${icon('chev-l')}</button><button class="ib" data-act="act-nav" data-id="-1" aria-label="Periodo siguiente" ${ui.act ? '' : 'disabled style="opacity:.35"'}>${icon('chev-r')}</button></div></div>`;

  const list = ordered().slice(0, 3).map((c, i) => { const s = courseStats(c); return `<button class="lrow li" style="--i:${i}" data-go="curso-${c.id}"><span class="tx"><b>${esc(c.name)}</b><small>${esc(progressText(s))}</small></span>${icon('arrow', 'go')}</button>`; }).join('');
  const vt = totals(S.courses), pend = vt.v - vt.vd;
  const vcard = `<div class="vcard rv" style="--i:3"><small>Vídeos</small><h3>${pend ? `${pend} por<br>insertar` : 'Todo<br>insertado'}</h3><p>${plural(vt.v, 'vídeo de la videoteca', 'vídeos de la videoteca')} y ${plural(vt.ai, 'dado', 'dados')} por la IA.</p><button class="btn" data-go="videos">Ver vídeos</button>${VART}</div>`;

  const body = `${demoBar()}<div class="sec-h rv" style="--i:2"><h2>Tus cursos</h2><small>${plural(S.courses.length, 'curso', 'cursos')}</small><span class="end"><a class="link" href="#masteres">Ver todos</a></span></div><div class="row2 b"><div class="list rv" style="--i:2">${list}</div>${vcard}</div><div class="row2 perfrow"><section class="card perf rv" style="--i:0"><div class="bars">${barsH}</div><div class="foot"><div><b>Progreso por curso</b><small>${plural(nDone, 'curso completado', 'cursos completados')}</small></div><span class="end">${icon('orbit', 'orbit')}</span></div></section><section class="card rv" style="--i:1"><div class="act"><div class="cols">${cols}</div>${legend}</div>${foot}</section></div>`;
  return { title: 'Sigamos con\ntus cursos', sub: `${plural(S.courses.filter(c => c.status !== 'terminado').length, 'curso en marcha', 'cursos en marcha')} · ${plural(S.masters.length, 'máster', 'másteres')} · ${cap(fDate(new Date()))}`, cta: `<button class="btn mint" data-act="new-course">${icon('plus')} Crear curso</button><button class="btn line" data-act="import">${icon('upload')} Importar índice</button><a class="btn line" href="#incidencias">Auditar un PDF</a>`, body: courseStrip() + body, right: rightHome() };
}

/* Ventana con todos los datos del curso al pasar el ratón por un círculo de la portada */
function courseCard(c) {
  const s = courseStats(c), m = getM(c.masterId), dl = c.deadline ? parseYmd(c.deadline) : null, dd = dl ? dayDiff(dl, new Date()) : null;
  const state = s.fin ? 'Terminado' : s.done ? 'Todo marcado' : 'En curso';
  const when = dd === null ? 'Sin fecha de entrega' : dd < 0 ? `Entregado el ${fShort(dl)}` : dd === 0 ? 'Entrega hoy' : `Entrega ${fShort(dl)} · ${dd === 1 ? 'mañana' : 'en ' + dd + ' días'}`;
  const row = (l, a, b, extra = '') => `<div class="cp-r"><span>${l}</span><b>${a}${b != null ? '/' + b : ''}${extra}</b><i style="--p:${b ? pctOf(a, b) : 0}%"></i></div>`;
  const pend = c.checklist.filter(k => !k.done), left = s.v - s.vd;
  const facts = [['Máster', m ? m.name : 'Sin máster'], ['Temas', String(c.units.length)], ['Notas', String(s.n)], c.prefix ? ['Prefijo', c.prefix] : null, c.code ? ['Innotutor', c.code] : null, c.proyecto ? ['Proyecto', c.proyecto] : null, c.words ? ['Palabras', String(c.words)] : null].filter(Boolean);
  return `<div class="cp-h"><span class="cp-pct" style="--p:${s.pct}%"><b>${s.pct}%</b></span><div><strong>${esc(c.name)}</strong><span class="cp-tags"><em class="${s.fin ? 'fin' : ''}">${state}</em><em>${esc(when)}</em></span></div></div>
  <div class="cp-bars">${row('Checklist', s.kd, s.k)}${row('Epígrafes', s.ed, s.e)}${row('Vídeos insertados', s.vd, s.v, s.ai ? ` + ${s.ai} IA` : '')}</div>
  <dl class="cp-f">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
  ${pend.length ? `<div class="cp-t"><small>${plural(pend.length, 'tarea pendiente', 'tareas pendientes')}</small>${pend.slice(0, 3).map(k => `<span>${esc(k.text.length > 64 ? k.text.slice(0, 62) + '…' : k.text)}</span>`).join('')}</div>` : ''}
  ${left > 0 ? `<p class="cp-n">${plural(left, 'vídeo por insertar', 'vídeos por insertar')}</p>` : ''}`;
}
/* Vista previa del súper prompt al pasar el ratón por «Copiar prompt» */
let ppopT = 0;
function ppopShow(el) {
  clearTimeout(ppopT);
  let pop = $('#ppop');
  if (!pop) {
    pop = document.createElement('div'); pop.id = 'ppop'; pop.setAttribute('role', 'tooltip');
    pop.innerHTML = '<div class="pp-h"><strong>Súper prompt de auditoría</strong><span>Clic en el botón para copiarlo</span></div><pre class="pp-b"></pre>';
    pop.querySelector('pre').textContent = AUDIT_PROMPT;
    pop.addEventListener('mouseenter', () => clearTimeout(ppopT));
    pop.addEventListener('mouseleave', ppopHide);
    document.body.appendChild(pop);
  }
  const r = el.getBoundingClientRect(), w = Math.min(560, innerWidth - 24);
  pop.style.width = w + 'px';
  const left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2));
  const room = innerHeight - r.bottom - 26, up = room < 260 && r.top > room;
  pop.querySelector('pre').style.maxHeight = Math.max(180, Math.min(460, (up ? r.top : room) - 80)) + 'px';
  pop.style.left = left + 'px';
  if (up) { pop.style.top = 'auto'; pop.style.bottom = (innerHeight - r.top + 10) + 'px'; } else { pop.style.bottom = 'auto'; pop.style.top = (r.bottom + 10) + 'px'; }
  pop.style.setProperty('--ax', Math.max(18, Math.min(w - 18, r.left + r.width / 2 - left)) + 'px');
  pop.classList.toggle('up', up); pop.classList.add('on');
}
function ppopHide() { clearTimeout(ppopT); ppopT = setTimeout(() => { const p = $('#ppop'); if (p) p.classList.remove('on'); }, 180); }
function cpopHide() { const p = $('#cpop'); if (p) p.classList.remove('on'); }
function cpopShow(el) {
  const c = getC(el.dataset.cid);
  let pop = $('#cpop');
  if (!pop) { pop = document.createElement('div'); pop.id = 'cpop'; pop.setAttribute('role', 'tooltip'); document.body.appendChild(pop); }
  pop.innerHTML = c ? courseCard(c) : '<div class="cp-h"><div><strong>Todos los cursos</strong><span class="cp-tags"><em>Ver el resto</em></span></div></div>';
  const r = el.getBoundingClientRect(), w = Math.min(340, innerWidth - 24);
  pop.style.width = w + 'px';
  const h = pop.offsetHeight, left = Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2));
  let top = r.bottom + 14, up = false;
  if (top + h > innerHeight - 12 && r.top - h - 14 > 8) { top = r.top - h - 14; up = true; }
  pop.style.left = left + 'px'; pop.style.top = top + 'px';
  pop.style.setProperty('--ax', Math.max(18, Math.min(w - 18, r.left + r.width / 2 - left)) + 'px');
  pop.classList.toggle('up', up);
  pop.classList.add('on');
}
function courseStrip() {
  const cs = ordered();
  if (!cs.length) return '';
  const max = 14, shown = cs.slice(0, max), rest = cs.length - shown.length;
  const lab = c => (shortName(c).replace(/[^0-9A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '') || initials(c.name)).slice(0, 3).toUpperCase();
  return `<div class="mstrip rv" style="--i:0" aria-label="Cursos">${shown.map((c, i) => { const p = courseStats(c).pct; return `<button class="mdot" data-go="curso-${c.id}" data-cid="${c.id}" aria-label="${esc(c.name)} · ${p}%" style="--p:${p}%;--i:${i}"><span>${esc(lab(c))}</span></button>`; }).join('')}${rest > 0 ? `<button class="mdot more" data-go="masteres" aria-label="Ver todos los cursos" style="--p:0%;--i:${shown.length}"><span>+${rest}</span></button>` : ''}</div>`;
}

/* ---------- Vista: Másteres ---------- */
function courseTile(c, i) {
  const s = courseStats(c), dl = c.deadline ? parseYmd(c.deadline) : null, dd = dl ? dayDiff(dl, new Date()) : null;
  return `<button class="tile li" style="--i:${i}" data-go="curso-${c.id}"><b>${esc(c.name)}</b><span class="meta">${s.fin ? '<span class="tag b">Terminado</span>' : '<span class="tag">En curso</span>'}${c.prefix ? `<span class="tag">${esc(c.prefix)}</span>` : ''}${c.code ? `<span class="tag">${esc(c.code)}</span>` : ''}${dl ? `<span class="tag">${dd < 0 ? 'Entregado' : 'Entrega'} ${fShort(dl)}</span>` : ''}</span><span class="bot"><span class="row"><span>${[s.e ? `${s.ed}/${s.e} epígrafes` : '', s.k && !s.fin ? `${s.kd}/${s.k} checklist` : '', `${plural(s.v, 'vídeo', 'vídeos')}${s.ai ? ` + ${s.ai} IA` : ''}`].filter(Boolean).join(' · ')}</span><strong>${s.pct}%</strong></span><span class="meter"><i style="--p:${s.pct}%"></i></span></span></button>`;
}
/* Todos los vídeos de los cursos de un máster, con su código y su nombre */
function masterVideos(m, cs) {
  const key = m ? m.id : 'none', rows = cs.flatMap(c => c.videos.map(v => ({ c, v }))), ai = cs.reduce((a, c) => a + (+c.aiVideos || 0), 0);
  const pend = rows.filter(x => x.v.status === 'pendiente').length, open = ui.mvOpen.has(key);
  const list = rows.map(({ c, v }) => `<div class="mvr"><button class="vcode" data-act="copy-code" data-id="${v.id}" title="Copiar código">${esc(v.code || '—')}</button><span class="mvt">${esc(v.title)}</span><a class="mvc" href="#curso-${c.id}" data-go="curso-${c.id}" data-tab="videos" title="Abrir el curso">${esc(c.name)}</a><button class="st ${v.status}" data-act="cycle-video" data-id="${v.id}" title="Cambiar estado">${VIDEO_LABEL[v.status]}</button></div>`).join('');
  return `<div class="mv ${open ? 'open' : ''}"><button class="mv-h" data-act="mv-toggle" data-id="${key}" aria-expanded="${open}">${icon('video')}<b>Vídeos del máster</b><span class="tiny">${plural(rows.length, 'vídeo', 'vídeos')}${ai ? ` + ${ai} de la IA` : ''}${rows.length ? ` · ${pend ? plural(pend, 'por insertar', 'por insertar') : 'todos insertados'}` : ''}</span><span class="end">${icon('chev-d', 'chv')}</span></button><div class="mv-b">${rows.length ? `<div class="mvr mvhead"><span>Código</span><span>Nombre</span><span>Curso</span><span>Estado</span></div>${list}<div class="mv-f"><button class="btn sm" data-act="mv-copy" data-id="${key}">${icon('copy')} Copiar lista</button></div>` : '<p class="tiny" style="padding:6px 4px">Los cursos de este máster todavía no tienen vídeos. Se añaden desde la sección «Vídeos» de cada curso.</p>'}</div></div>`;
}
function vMasters() {
  const title = 'Mis másteres', sub = cap(fDate(new Date()));
  if (!S.masters.length && !S.courses.length) return { title, sub, body: demoBar() + emptyStart(), right: profile(ringsAll()) + rightNotes() };
  const rc = ordered(), cur = rc[0];
  let hero = '';
  if (cur) {
    const s = courseStats(cur), m = getM(cur.masterId);
    hero = `<div class="hero-w rv" style="--i:0"><div class="hero"><div class="hero-art">${ART}</div><h2>${esc(cur.name)}</h2><p>${esc(progressText(s))}</p><div class="chips">${m ? `<span class="chip">${esc(m.name)}</span>` : ''}<span class="chip">${icon('video')} ${s.v}${s.ai ? ` + ${s.ai} IA` : ''}</span><span class="chip">${icon('note')} ${s.n}</span><span class="chip">${s.pct}%</span></div><button class="play" data-go="curso-${cur.id}" aria-label="Abrir ${esc(cur.name)}">${icon('play')}</button></div></div>`;
  }
  const nDone = S.courses.filter(c => courseStats(c).done).length;
  const cont = rc.slice(0, 3).map((c, i) => {
    const s = courseStats(c), dd = c.deadline ? dayDiff(parseYmd(c.deadline), new Date()) : null;
    let cls = '', st;
    if (s.done) { cls = 'ok'; st = 'Completado'; }
    else if (dd !== null && dd >= 0 && dd <= 7) { cls = 'due'; st = dd === 0 ? 'Se entrega hoy' : `Entrega en ${plural(dd, 'día', 'días')}`; }
    else st = `${s.pct}% · ${dd !== null && dd >= 0 ? 'entrega ' + fShort(parseYmd(c.deadline)) : 'sin fecha de entrega'}`;
    return `<button class="lrow li ${cls}" style="--i:${i}" data-go="curso-${c.id}"><span class="num">${i + 1}</span><span class="tx"><b>${esc(c.name)}</b><small>${esc(st)}</small></span><span class="pb">${icon('play')}</span></button>`;
  }).join('');
  const t = totals(S.courses);
  const arcs = [{ p: pctOf(t.kd, t.k), r: 78, c: 'var(--mint-d)' }, { p: pctOf(t.ed, t.e), r: 62, c: 'var(--navy)' }, { p: pctOf(t.vd, t.v), r: 46, c: 'var(--tone-k)' }];
  const donut = `<svg viewBox="0 0 180 180" aria-hidden="true">${arcs.map(a => { const L = 2 * Math.PI * a.r; return `<circle cx="90" cy="90" r="${a.r}" fill="none" stroke="var(--soft-2)" stroke-width="10"/><circle class="ring-fg" cx="90" cy="90" r="${a.r}" fill="none" style="stroke:${a.c};stroke-dashoffset:${L}" stroke-width="10" stroke-dasharray="${L}" data-c="${L}" data-t="${a.p}" transform="rotate(-90 90 90)"/>`; }).join('')}<text x="90" y="97" text-anchor="middle" font-size="21" font-weight="600" fill="currentColor">${t.pct}%</text></svg>`;
  const donutCard = `<section class="card donut rv" style="--i:2"><h3>Progreso de tareas</h3>${donut}<div class="lg"><span><i style="background:var(--mint-d)"></i>Checklist ${t.kd}/${t.k}</span><span><i style="background:var(--navy)"></i>Epígrafes ${t.ed}/${t.e}</span><span><i style="background:var(--tone-k)"></i>Vídeos ${t.vd}/${t.v}</span></div></section>`;
  const block = (m, cs, i) => {
    const mt = totals(cs);
    const head = m ? `<h3>${esc(m.name)}</h3>${m.code ? `<span class="code">${esc(m.code)}</span>` : ''}` : '<h3>Sin máster</h3>';
    const tools = m ? `<button class="ib" data-act="edit-master" data-id="${m.id}" aria-label="Editar máster">${icon('edit')}</button><button class="ib" data-act="del-master" data-id="${m.id}" aria-label="Eliminar máster">${icon('trash')}</button>` : '';
    return `<section class="mblock rv" id="${m ? 'mb-' + m.id : 'mb-none'}" style="--i:${i + 3}"><div class="mb-h">${head}<span class="tiny">${plural(cs.length, 'curso', 'cursos')}</span><span class="end"><span class="mb-meter"><span class="meter"><i style="--p:${mt.pct}%"></i></span>${mt.pct}%</span>${tools}</span></div><div class="tiles">${cs.map(courseTile).join('')}${m ? `<button class="tile add" data-act="new-course" data-id="${m.id}">${icon('plus')}<span>Añadir curso</span></button>` : ''}</div>${masterVideos(m, cs)}</section>`;
  };
  const byName = (a, b) => (a.createdAt - b.createdAt) || a.name.localeCompare(b.name, 'es');
  const blocks = S.masters.map((m, i) => block(m, S.courses.filter(c => c.masterId === m.id).sort(byName), i)).join('');
  const orphans = S.courses.filter(c => !getM(c.masterId));
  const body = `${demoBar()}${hero}${cur ? `<div class="sec-h rv" style="--i:1"><h2>Continuar cursos</h2><small>${plural(nDone, 'completado', 'completados')}</small><span class="end"><button class="link" data-act="scroll-masters">Ver todos</button></span></div><div class="row2 b"><div class="list rv" style="--i:1">${cont}</div>${donutCard}</div>` : ''}<div class="sec-h rv" style="--i:2" id="all-masters"><h2>Másteres</h2><small>${plural(S.masters.length, 'máster', 'másteres')}</small><span class="end"><button class="btn sm" data-act="import">${icon('upload')} Importar índice</button><button class="btn pri sm" data-act="new-master">${icon('plus')} Nuevo máster</button></span></div>${blocks}${orphans.length ? block(null, orphans.sort(byName), S.masters.length) : ''}`;
  return { title, sub, cta: `<button class="btn mint" data-act="new-course">${icon('plus')} Crear curso</button><button class="btn line" data-act="new-master">${icon('plus')} Nuevo máster</button><button class="btn line" data-act="import">Importar índice</button>`, body, right: profile(ringsAll()) + rightNotes() };
}

/* ---------- Notas tipo chat (panel derecho) ---------- */
function rightNotes(courseId, inMain = false) {
  const course = courseId ? getC(courseId) : null;
  const notes = course ? course.notes.map(n => ({ ...n, cid: course.id })) : S.courses.flatMap(c => c.notes.map(n => ({ ...n, cid: c.id })));
  const pins = notes.filter(n => n.pin).sort((a, b) => a.at - b.at);
  const rest = notes.filter(n => !n.pin).sort((a, b) => a.at - b.at).slice(course ? -60 : -8);
  const bub = (n, i) => `<div class="bub ${n.pin ? 'pin' : ''} ${ui.flash === n.id ? 'pop' : 'li'}" style="--i:${i}" id="row-${n.id}">${course ? '' : `<a class="who" href="#curso-${n.cid}">${esc(getC(n.cid)?.name || '')}</a>`}${esc(n.text)}<time>${esc(fWhen(n.at))}</time><span class="acts"><button data-act="pin-note" data-id="${n.id}" aria-label="${n.pin ? 'Desfijar nota' : 'Fijar nota'}">${icon('pin')}</button><button data-act="del-note" data-id="${n.id}" aria-label="Eliminar nota">${icon('trash')}</button></span></div>`;
  const target = course || recent()[0];
  const say = target ? `<div class="say"><textarea id="note-in" rows="1" placeholder="${course ? 'Escribe una anotación…' : `Nota rápida para ${esc(target.name)}…`}" data-cid="${target.id}" aria-label="Nueva nota"></textarea><button class="ib" data-act="add-note" aria-label="Guardar nota">${icon('send')}</button></div>` : '';
  if (inMain) return `<div class="rsec notes-main">${pins.length ? `<p class="sub2">${plural(pins.length, 'fijada', 'fijadas')}</p>` : ''}<div class="chat">${pins.map(bub).join('')}${pins.length && rest.length ? '<div class="sep">Recientes</div>' : ''}${rest.map((n, i) => bub(n, i + pins.length)).join('')}${notes.length ? '' : '<p class="tiny">Todavía no hay anotaciones en este curso.</p>'}</div>${say}</div>`;
  return `<section class="rsec rv" style="--i:1"><div class="sec-h"><h2>${course ? 'Anotaciones' : 'Notas recientes'}</h2>${course ? '' : '<span class="end"><a class="link" href="#notas">Ver todas</a></span>'}</div><p class="sub2">${plural(notes.length, 'nota', 'notas')}${pins.length ? ' · ' + plural(pins.length, 'fijada', 'fijadas') : ''}</p><div class="chat">${pins.map(bub).join('')}${pins.length && rest.length ? '<div class="sep">Recientes</div>' : ''}${rest.map((n, i) => bub(n, i + pins.length)).join('')}${notes.length ? '' : '<p class="tiny">Todavía no hay notas.</p>'}</div>${say}</section>`;
}

/* ---------- Vista: Curso ---------- */
function vCourse() {
  const c = getC(ui.param), m = getM(c.masterId), s = courseStats(c);
  const bits = [m?.name || 'Sin máster', s.fin ? 'terminado' : 'en curso', c.code, c.prefix ? 'prefijo ' + c.prefix : '', c.words ? Number(c.words).toLocaleString('es-ES') + ' palabras' : '', c.deadline ? 'entrega ' + fDate(parseYmd(c.deadline)) : ''].filter(Boolean);
  const cover = `<section class="cover rv" style="--i:0">${ART}<div class="big">${ring(s.pct, 104, 8)}<em data-count="${s.pct}" data-suf="%">${s.pct}%</em></div><div class="stats"><div><b>${s.ed}/${s.e}</b><small>Epígrafes</small></div><div><b>${s.kd}/${s.k}</b><small>Checklist</small></div><div><b>${s.vd}/${s.v}</b><small>Vídeos insertados${s.ai ? ` · ${s.ai} de la IA` : ''}</small></div><div><b>${s.n}</b><small>Notas</small></div></div><div class="acts"><label class="dl-in">Entrega<input type="date" id="c-dl" data-id="${c.id}" value="${esc(c.deadline || '')}" aria-label="Fecha de entrega del curso"></label><button class="btn sm" data-act="edit-course" data-id="${c.id}">${icon('edit')} Editar curso</button><button class="btn sm danger" data-act="del-course" data-id="${c.id}">${icon('trash')} Eliminar curso</button><button class="btn sm" data-act="import" data-id="${c.id}">${icon('upload')} Importar índice</button><button class="btn sm" data-act="toggle-status" data-id="${c.id}">${icon('check')} ${s.fin ? 'Reabrir curso' : 'Marcar terminado'}</button><button class="btn sm" data-act="new-task" data-cid="${c.id}">${icon('cal')} Tarea</button><button class="btn sm" data-act="scorm" data-id="${c.id}">${icon('copy')} Tarea Scormizar</button><button class="btn sm" data-act="claude-prompt" data-id="${c.id}">${icon('spark')} Generar prompt para Claude</button></div></section>`;
  const secs = [['checklist', 'Checklist', `${s.kd}/${s.k}`], ['videos', 'Vídeos', s.ai ? `${s.v}+${s.ai}` : s.v], ['indice', 'Índice', `${s.ed}/${s.e}`], ['notas', 'Anotaciones', s.n]];
  const cur = secs.some(x => x[0] === ui.tab) ? ui.tab : 'checklist';
  const nav = `<nav class="cnav rv" style="--i:1" role="tablist" aria-label="Secciones del curso">${secs.map(([k, l, n]) => `<button role="tab" class="${k === cur ? 'on' : ''}" aria-selected="${k === cur}" data-act="tab" data-id="${k}">${l}<span>${n}</span></button>`).join('')}</nav>`;
  const sec = (k, l, extra, html, i) => k !== cur ? '' : `<section class="csec rv" style="--i:${i}" id="sec-${k}" role="tabpanel"><div class="sec-h"><h2>${l}</h2>${extra}</div><div class="csec-b"><div>${html}</div></div></section>`;
  const body = cover + nav
    + sec('checklist', 'Checklist', `<small>${s.k ? `${s.kd} de ${s.k} hechas` : 'sin tareas'}</small>`, paneCheck(c), 2)
    + sec('videos', 'Vídeos', `<small>${plural(s.v, 'vídeo', 'vídeos')}${s.ai ? ` + ${s.ai} de la IA` : ''}</small>`, paneVideos(c), 3)
    + sec('indice', 'Índice', `<small>${s.e ? `${s.ed} de ${s.e} epígrafes` : 'sin índice'}</small>`, paneIndex(c), 4)
    + sec('notas', 'Anotaciones', `<small>${plural(s.n, 'nota', 'notas')}</small>`, rightNotes(c.id, true), 5);
  return { title: c.name, long: c.name.length > 32, sub: bits.join(' · '), link: eduUrl(c.educallm), body, right: profile(ringsCourse(c)) + upcomingSec(4, 'Próximas citas') };
}
const previewHTML = units => units.length ? units.map(u => `<div class="pu">Unidad ${esc(u.num)}. ${esc(u.title)}</div>${u.items.map(i => `<div class="pe ${i.level === 3 ? 'l3' : ''}">${esc(i.num)} ${esc(i.title)}</div>`).join('')}`).join('') : '<p class="tiny">Aquí verás los temas y epígrafes detectados.</p>';
const countText = units => units.length ? `${plural(units.length, 'tema', 'temas')} · ${plural(units.reduce((a, u) => a + u.items.length, 0), 'epígrafe', 'epígrafes')}` : '';
const indexText = c => c.units.map(u => [`Unidad ${u.num}. ${u.title}`, ...u.items.map(i => `${i.level === 3 ? '   ' : ''}${i.num} ${i.title}`)].join('\n')).join('\n\n');
function claudePrompt(c) {
  const pl = coursePlan(c), n = pl.ok ? fmtN(pl.words / pl.eps) : '[nº de palabras de media]';
  return `De la misma manera que hasta ahora, realiza un curso con este índice:\n\n${indexText(c)}\n\ncon ${n} palabras de media por epígrafe. Dámelos en archivos como hasta ahora.`;
}
function promptForm(c) {
  if (!c.units.length) { toast('Importa primero el índice del curso'); return; }
  const pl = coursePlan(c);
  modal(`${xBtn}<h2>Prompt para Claude</h2><p class="lead">${pl.ok ? `Con el índice de «${esc(c.name)}» y ${fmtN(pl.words / pl.eps)} palabras de media por epígrafe.` : 'Falta el número total de horas para calcular las palabras de media: edita el curso y se rellena solo. Mientras tanto queda un hueco entre corchetes.'}</p><label class="field full"><textarea id="cp-out" class="sc-out" readonly style="min-height:340px">${esc(claudePrompt(c))}</textarea></label><div class="md-acts"><button type="button" class="btn ghost" data-close>Cerrar</button><button type="button" class="btn pri" data-act="copy-field" data-id="cp-out">${icon('copy')} Copiar prompt</button></div>`, true);
}
function paneIndex(c) {
  if (!c.units.length) return `<div class="paste li" style="--i:0"><h3>Pega aquí el índice del curso</h3><p class="muted">Reconozco «Tema 1.», «UD 1:», «1.1.», viñetas y líneas sin numerar, y el índice tal cual sale de la plataforma (unidades con «12/12 · 9h 23min» y epígrafes con «words»). Después puedes editar cada línea.</p><textarea class="big" id="paste-in" aria-label="Índice del curso" placeholder="Tema 1. Introducción&#10;1.1. Primer epígrafe&#10;1.2. Segundo epígrafe&#10;Tema 2. …"></textarea><div class="prev" id="paste-prev"></div><div class="bar-tools"><span class="tiny" id="paste-count"></span><button class="btn" data-act="add-unit">${icon('plus')} Tema vacío</button><button class="btn pri" data-act="paste-apply">Montar índice</button></div></div>`;
  const nE = c.units.reduce((a, u) => a + u.items.length, 0), vBy = {};
  c.videos.forEach(v => { if (v.unitId) vBy[v.unitId] = (vBy[v.unitId] || 0) + 1; });
  const allShut = c.units.every(u => ui.shut.has(u.id));
  const mm = getM(c.masterId);
  const pl = coursePlan(c);
  const planLine = pl.ok ? `<span class="idx-plan"><b>${fmtN(pl.horas)} h</b> · el 40 % (${fmtH(pl.target)} h) a ${fmtN(WORDS_PER_HOUR)} palabras/hora = <b>${fmtN(pl.words)} palabras</b> · ${plural(c.units.length, 'unidad', 'unidades')} y ${plural(pl.eps, 'epígrafe', 'epígrafes')}</span>` : (+c.horas > 0 ? '' : `<span class="idx-plan">Añade las horas totales para calcular las palabras de cada epígrafe. <button class="lnk" data-act="edit-course" data-id="${c.id}">Editar curso</button></span>`);
  const avg = pl.ok ? `<div class="avg-c" title="Palabras de media por epígrafe"><b>${fmtN(pl.words / pl.eps)}</b><small>palabras de media<br>por epígrafe</small></div>` : '';
  const head = `<div class="idx-head li" style="--i:0"><div class="ih-t"><small>${esc(mm ? mm.name : 'Sin máster')}</small><b>${c.modulo ? `Módulo ${esc(c.modulo)}. ` : ''}${esc(c.name)}</b>${planLine}</div>${avg}</div>`;
  const tools = head + `<div class="bar-tools li" style="--i:0"><span class="tiny">${plural(c.units.length, 'tema', 'temas')} · ${plural(nE, 'epígrafe', 'epígrafes')}</span><button class="btn sm ghost" data-act="copy-index" data-id="${c.id}">${icon('copy')} Copiar índice</button><button class="btn sm ghost" data-act="fold-all" id="fold-btn">${allShut ? 'Expandir todo' : 'Contraer todo'}</button><button class="btn sm" data-act="import" data-id="${c.id}">${icon('upload')} Importar</button><button class="btn sm pri" data-act="add-unit">${icon('plus')} Tema</button></div>`;
  const units = c.units.map((u, k) => {
    const d = u.items.filter(i => i.done).length, shut = ui.shut.has(u.id);
    const items = u.items.map(it => `<div class="it ${it.done ? 'done on' : ''} ${it.level === 3 ? 'l3' : ''}" id="row-${it.id}"><button class="ck" data-act="toggle-item" data-id="${it.id}" aria-label="Marcar epígrafe" aria-pressed="${it.done}">${icon('tick')}</button><span class="n">${esc(it.num)}</span><span class="ed" contenteditable="true" spellcheck="false" data-edit="item" data-id="${it.id}">${esc(it.title)}</span><button class="ib x" data-act="del-item" data-id="${it.id}" aria-label="Eliminar epígrafe">${icon('x')}</button></div>`).join('');
    return `<section class="unit li ${shut ? 'shut' : ''}" style="--i:${k + 1}" id="row-${u.id}"><div class="u-h"><span class="u-n">Unidad ${esc(u.num)}.</span><span class="ed" contenteditable="true" spellcheck="false" data-edit="unit" data-id="${u.id}">${esc(u.title)}</span>${vBy[u.id] ? `<span class="vc" title="Vídeos de este tema">${icon('video')}${vBy[u.id]}</span>` : ''}<span class="cnt">${d}/${u.items.length}</span><button class="ib x" data-act="del-unit" data-id="${u.id}" aria-label="Eliminar tema">${icon('trash')}</button><button class="ib tg" data-act="toggle-unit" data-id="${u.id}" aria-label="Contraer o expandir tema" aria-expanded="${!shut}">${icon('chev-d')}</button></div><div class="u-b"><div>${items}<label class="addline">${icon('plus')}<input id="add-e-${u.id}" data-enter="add-item" data-id="${u.id}" placeholder="Añadir epígrafe (Intro para guardar)" aria-label="Nuevo epígrafe"></label></div></div></section>`;
  }).join('');
  return tools + units;
}
const GRIP = `<button class="gr" data-grip type="button" aria-label="Arrastrar para reordenar (o Alt + flechas)" title="Arrastra para reordenar"><svg viewBox="0 0 10 16" aria-hidden="true"><circle cx="2.5" cy="3" r="1.4"/><circle cx="7.5" cy="3" r="1.4"/><circle cx="2.5" cy="8" r="1.4"/><circle cx="7.5" cy="8" r="1.4"/><circle cx="2.5" cy="13" r="1.4"/><circle cx="7.5" cy="13" r="1.4"/></svg></button>`;
function paneCheck(c) {
  const d = c.checklist.filter(i => i.done).length, n = c.checklist.length, p = pctOf(d, n);
  const rows = c.checklist.map((k, i) => `<div class="it li ${k.done ? 'done on' : ''}" style="--i:${i}" id="row-${k.id}" data-sk="${k.id}">${GRIP}<button class="ck" data-act="toggle-check" data-id="${k.id}" aria-pressed="${k.done}" aria-label="Marcar tarea">${icon('tick')}</button><span class="ed" contenteditable="true" spellcheck="false" data-edit="check" data-id="${k.id}">${esc(k.text)}</span>${k.url && /^https:\/\//i.test(k.url) ? `<a class="ib" href="${esc(k.url)}" target="_blank" rel="noopener" aria-label="Abrir enlace de la tarea" title="Abrir enlace">${icon('link')}</a>` : ''}${k.done && k.doneAt ? `<time>${fShort(new Date(k.doneAt))}</time>` : ''}<button class="ib x" data-act="del-check" data-id="${k.id}" aria-label="Eliminar tarea">${icon('x')}</button></div>`).join('');
  if (!n) return `<div class="ckl"><div class="empty-in"><b>Este curso aún no tiene checklist</b><span>Cada curso lleva la suya: lo que marques aquí solo cuenta para este curso.</span><button class="btn mint" data-act="apply-template">${icon('plus')} Poner la plantilla (${plural(S.settings.checklist.length, 'tarea', 'tareas')})</button></div><label class="addline">${icon('plus')}<input id="add-k" data-enter="add-check" placeholder="…o escribe una tarea y pulsa Intro" aria-label="Nueva tarea"></label></div>`;
  return `<div class="ckl"><div class="prog"><span class="meter"><i style="--p:${p}%"></i></span><span>${d}/${n} · ${p}%</span><button class="btn sm ghost" data-act="apply-template">Completar con plantilla</button></div><div data-sort="${c.id}">${rows}</div><label class="addline">${icon('plus')}<input id="add-k" data-enter="add-check" placeholder="Añadir tarea (Intro para guardar)" aria-label="Nueva tarea"></label></div>`;
}
const unitOptions = (c, sel) => `<option value="">Sin tema</option>` + c.units.map(u => `<option value="${u.id}" ${u.id === sel ? 'selected' : ''}>${esc(u.num)}. ${esc(u.title)}</option>`).join('');
function videoRow(c, v, i) {
  const u = c.units.find(x => x.id === v.unitId);
  const link = v.url && /^https:\/\//i.test(v.url) ? `<a class="ib" href="${esc(v.url)}" target="_blank" rel="noopener" aria-label="Abrir enlace del vídeo">${icon('link')}</a>` : '';
  return `<div class="vr li" style="--i:${i}" id="row-${v.id}"><button class="vcode" data-act="copy-code" data-id="${v.id}" title="Copiar código">${esc(v.code || '—')}</button><span class="ed" contenteditable="true" spellcheck="false" data-edit="video" data-id="${v.id}">${esc(v.title)}</span><button class="st ${v.status}" data-act="cycle-video" data-id="${v.id}" title="Cambiar estado">${VIDEO_LABEL[v.status]}</button><span class="ra">${link}<button class="ib" data-act="edit-video" data-id="${v.id}" aria-label="Editar vídeo">${icon('edit')}</button><button class="ib" data-act="del-video" data-id="${v.id}" aria-label="Eliminar vídeo">${icon('trash')}</button></span></div>`;
}
function paneVideos(c) {
  const add = `<div class="vadd"><input id="vc-${c.id}" placeholder="VID" aria-label="Código del vídeo"><input id="vt-${c.id}" data-enter="add-video" placeholder="Nombre del vídeo" aria-label="Nombre del vídeo"><button class="btn pri" data-act="add-video">${icon('plus')} Añadir</button></div>`;
  const rows = c.videos.map((v, i) => videoRow(c, v, i)).join('');
  const ai = `<div class="ai-row"><span>${icon('spark')} Vídeos dados por la IA</span><button class="ib" data-act="ai-step" data-id="-1" aria-label="Uno menos" ${c.aiVideos ? '' : 'disabled'}>${icon('minus')}</button><b>${+c.aiVideos || 0}</b><button class="ib" data-act="ai-step" data-id="1" aria-label="Uno más">${icon('plus')}</button></div>`;
  return `<div class="vt">${ai}${add}${c.videos.length ? '<div class="vr vhead"><span>Código</span><span>Nombre</span><span>Estado</span><span></span></div>' : ''}${rows || '<p class="tiny" style="padding:10px 12px">Sin vídeos de la videoteca todavía. Escribe el código VID y el nombre, y pulsa Intro.</p>'}</div>`;
}

/* ---------- Vista: Calendario ---------- */
function weekStart(off) { const t = new Date(); t.setHours(0, 0, 0, 0); return addDays(t, -((t.getDay() + 6) % 7) + off * 7); }
const CAL_VIEWS = [['mes', 'Mes'], ['bisemana', 'Quincena'], ['semana', 'Semana']];
const SECTIONS = ['Tareas nuevas', 'En curso', 'En revisión', 'Hecho'];
const evMin = e => e.start ? toMin(e.start) : -1;
const evTime = e => e.start ? `${e.start}–${e.end || e.start}` : 'todo el día';
const calOpt = (() => { const d = { showDone: true, showDl: true, color: 'tarea' }; try { return { ...d, ...JSON.parse(localStorage.getItem('tt.calopt') || '{}') }; } catch (e) { return d; } })();
const saveOpt = () => { try { localStorage.setItem('tt.calopt', JSON.stringify(calOpt)); } catch (e) { /* sin almacenamiento */ } };
Object.assign(ui, { cf: { course: '', status: 'all', who: '' }, cq: '', pop: null, tpId: null, tpDraft: null, tpMore: false });
const taskVis = e => {
  const f = ui.cf;
  if (!calOpt.showDone && e.done) return false;
  if (f.course && e.courseId !== f.course) return false;
  if (f.status === 'open' && e.done) return false;
  if (f.status === 'done' && !e.done) return false;
  if (f.who && (e.assignee || '') !== f.who) return false;
  if (ui.cq && !`${e.title} ${e.desc || ''}`.toLowerCase().includes(ui.cq.toLowerCase())) return false;
  return true;
};
const tasksOn = k => S.events.filter(e => e.date === k && taskVis(e)).sort((a, b) => evMin(a) - evMin(b) || a.title.localeCompare(b.title, 'es'));
const undated = () => S.events.filter(e => !e.date && taskVis(e));
const ecol = e => calOpt.color === 'tarea' && e.color ? 'tcol' : tone(calOpt.color === 'seccion' ? e.section : (e.courseId || e.id));
const tv = e => e.color ? `--tc:${e.color};` : '';
const ck = e => `<span class="mck" data-act="toggle-task" data-id="${e.id}" role="checkbox" aria-checked="${!!e.done}" aria-label="Marcar tarea como finalizada">${icon('tick')}</span>`;
const taskChip = (e, cls = 'mev') => `<div class="${cls} ${ecol(e)} ${e.done ? 'done' : ''}" style="${tv(e)}" role="button" tabindex="0" draggable="true" data-drag="ev:${e.id}" data-act="open-task" data-id="${e.id}" title="${esc(e.title)} · ${esc(evTime(e))}">${ck(e)}${e.start ? `<i>${esc(e.start)}</i>` : ''}<span class="mt">${esc(e.title)}</span></div>`;
const firstName = n => (n || '').trim().split(/\s+/)[0];
const taskCard = e => { const c = getC(e.courseId); return `<div class="tk ${ecol(e)} ${e.done ? 'done' : ''}" style="${tv(e)}" role="button" tabindex="0" draggable="true" data-drag="ev:${e.id}" data-act="open-task" data-id="${e.id}" title="${esc(e.title)} · ${esc(evTime(e))}">${ck(e)}${c ? `<small class="tk-k">${esc(shortName(c))}</small>` : ''}<b class="tk-t">${esc(e.title)}</b><span class="tk-m">${esc(e.start ? evTime(e) : 'Todo el día')}</span>${e.assignee ? `<span class="tk-f">${avatar(e.assignee)}<em>${esc(firstName(e.assignee))}</em></span>` : ''}</div>`; };
const courseVis = c => {
  const f = ui.cf, st = courseStats(c);
  if (!calOpt.showDl) return false;
  if (!calOpt.showDone && st.done) return false;
  if (f.course && c.id !== f.course) return false;
  if (f.status === 'open' && st.done) return false;
  if (f.status === 'done' && !st.done) return false;
  if (f.who && (c.propietario || S.profile.name || '') !== f.who) return false;
  if (ui.cq && !c.name.toLowerCase().includes(ui.cq.toLowerCase())) return false;
  return true;
};
const coursesOn = k => S.courses.filter(c => c.deadline === k && courseVis(c));
const dlCard = c => {
  if (!c.color) c.color = nextTaskColor(S.settings);
  const st = courseStats(c), m = getM(c.masterId), done = st.done, who = c.propietario || S.profile.name || '';
  return `<div class="tk tcol ${done ? 'done' : ''}" style="--tc:${c.color};" role="button" tabindex="0" draggable="true" data-drag="dl:${c.id}" data-act="open-course" data-id="${c.id}" title="Entrega: ${esc(c.name)} · ${st.pct}% (arrastra para cambiar la fecha)"><span class="mck" data-act="toggle-status" data-id="${c.id}" role="checkbox" aria-checked="${done}" aria-label="Marcar curso como terminado">${icon('tick')}</span><small class="tk-k">${esc(m ? (m.code || m.name) : 'Curso')}</small><b class="tk-t">${esc(c.name)}</b><span class="tk-m">Entrega · ${st.pct}%</span><span class="tk-bar"><i style="width:${st.pct}%"></i></span>${who ? `<span class="tk-f">${avatar(who)}<em>${esc(firstName(who))}</em></span>` : ''}</div>`;
};
const courseChip = c => { if (!c.color) c.color = nextTaskColor(S.settings); return `<a class="mev tcol ${courseStats(c).done ? 'done' : ''}" style="--tc:${c.color};" href="#curso-${c.id}" data-act="open-course" data-id="${c.id}" draggable="true" data-drag="dl:${c.id}" title="Entrega: ${esc(c.name)} (arrastra para cambiar la fecha)"><span class="mt">${esc(c.name)}</span></a>`; };
const monthBase = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth() + ui.cm, 1); };
const weeksFrom = d => Math.round((addDays(d, -((d.getDay() + 6) % 7)) - weekStart(0)) / 6048e5);
function calFocus(d) { const t = new Date(); ui.cm = (d.getFullYear() - t.getFullYear()) * 12 + d.getMonth() - t.getMonth(); ui.week = weeksFrom(d); ui.mini = null; }
function monthLike(start, nWeeks, month, maxEv) {
  const tk = ymd();
  const head = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map(x => `<span>${x}</span>`).join('');
  const cells = Array.from({ length: nWeeks * 7 }, (_, i) => {
    const d = addDays(start, i), k = ymd(d);
    const evs = tasksOn(k);
    const all = [...coursesOn(k).map(dlCard), ...evs.map(taskCard)];
    const chips = all.length ? `<div class="mcards">${all.slice(0, maxEv).join('')}</div>` : '';
    const more = all.length > maxEv ? `<button class="mmore" data-act="mc-day" data-id="${k}">+${all.length - maxEv} más</button>` : '';
    const dl = '';
    const out = month != null && d.getMonth() !== month;
    const mn = d.getDate() === 1 ? `${d.getDate()} ${fmt(d, { month: 'short' }).replace('.', '')}` : d.getDate();
    return `<div class="mc ${out ? 'out' : ''} ${k === tk ? 'today' : ''}" data-act="new-task" data-date="${k}"><span class="mn">${mn}</span>${dl}${chips}${more}</div>`;
  }).join('');
  return `<div class="mg rv" style="--i:1"><div class="mg-h">${head}</div><div class="mg-b" style="--rows:${nWeeks}">${cells}</div></div>`;
}
function vCal() {
  const v = ui.calView, tk = ymd();
  let label, grid, k0, k1, per;
  if (v === 'semana') {
    const ws = weekStart(ui.week), days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
    label = `${fShort(days[0])} – ${fShort(days[6])} ${days[6].getFullYear()}`; k0 = ymd(days[0]); k1 = ymd(days[6]); per = 'esta semana';
    const head = days.map(d => { const k = ymd(d), dls = coursesOn(k), free = tasksOn(k).filter(e => !e.start); return `<div class="${k === tk ? 'today' : ''}" data-date="${k}"><small>${fmt(d, { weekday: 'short' }).replace('.', '')}</small><b>${d.getDate()}</b>${dls.length || free.length ? `<span class="ad">${dls.map(courseChip).join('')}${free.map(e => taskChip(e)).join('')}</span>` : ''}</div>`; }).join('');
    const hours = Array.from({ length: H1 - H0 }, (_, i) => `<div>${pad(H0 + i)}:00</div>`).join('');
    let ei = 0;
    const n = new Date(), nowM = n.getHours() * 60 + n.getMinutes();
    const cols = days.map(d => {
      const k = ymd(d), evs = tasksOn(k).filter(e => e.start);
      const lanes = [], lane = new Map();
      evs.forEach(e => { let l = lanes.findIndex(end => end <= toMin(e.start)); if (l < 0) { l = lanes.length; lanes.push(0); } lanes[l] = toMin(e.end || e.start); lane.set(e.id, l); });
      const w = Math.max(1, lanes.length);
      const blocks = evs.map(e => {
        const a = Math.min(Math.max(toMin(e.start), H0 * 60), H1 * 60 - 30), b = Math.min(Math.max(toMin(e.end || e.start), a + 30), H1 * 60);
        const top = (a - H0 * 60) / 60 * HH, h = Math.max((b - a) / 60 * HH - 4, 30), c = getC(e.courseId);
        return `<div class="ev ${ecol(e)} ${e.done ? 'done' : ''}" role="button" tabindex="0" draggable="true" data-drag="ev:${e.id}" style="${tv(e)}top:${top + 2}px;height:${h}px;left:calc(${(lane.get(e.id) / w * 100).toFixed(2)}% + 4px);width:calc(${(100 / w).toFixed(2)}% - 8px);--i:${ei++}" data-act="open-task" data-id="${e.id}">${ck(e)}${c ? `<small class="tk-k">${esc(shortName(c))}</small>` : ''}<b class="tk-t">${esc(e.title)}</b><small class="tk-m">${esc(evTime(e))}</small>${e.assignee ? `<span class="tk-f">${avatar(e.assignee)}<em>${esc(firstName(e.assignee))}</em></span>` : ''}</div>`;
      }).join('');
      const now = k === tk && nowM >= H0 * 60 && nowM <= H1 * 60 ? `<div class="now-line" style="top:${(nowM - H0 * 60) / 60 * HH}px"></div>` : '';
      return `<div class="dcol ${k === tk ? 'today' : ''}" data-date="${k}">${blocks}${now}</div>`;
    }).join('');
    grid = `<div class="wk rv" style="--i:1"><div class="wk-scroll"><div class="wk-in" style="--hh:${HH}px"><div class="wk-days"><div></div>${head}</div><div class="wk-body" style="height:${(H1 - H0) * HH}px"><div class="wk-hours">${hours}</div>${cols}<div class="slot-ghost" id="ghost">${icon('plus')}</div></div></div></div></div>`;
  } else if (v === 'bisemana') {
    const ws = weekStart(ui.week), we = addDays(ws, 13);
    label = `${fShort(ws)} – ${fShort(we)} ${we.getFullYear()}`; k0 = ymd(ws); k1 = ymd(we); per = 'en estas dos semanas';
    grid = monthLike(ws, 2, null, 4);
  } else {
    const b = monthBase(), first = b, last = new Date(b.getFullYear(), b.getMonth() + 1, 0), start = addDays(first, -((first.getDay() + 6) % 7));
    const weeks = Math.ceil(((first.getDay() + 6) % 7 + last.getDate()) / 7);
    label = cap(fmt(b, { month: 'long', year: 'numeric' })); k0 = ymd(first); k1 = ymd(last); per = 'este mes';
    grid = monthLike(start, weeks, b.getMonth(), 4);
  }
  const prevL = v === 'mes' ? 'Mes anterior' : v === 'bisemana' ? 'Quincena anterior' : 'Semana anterior', nextL = v === 'mes' ? 'Mes siguiente' : v === 'bisemana' ? 'Quincena siguiente' : 'Semana siguiente';
  const seg = `<span class="seg-mini" role="group" aria-label="Vista del calendario">${CAL_VIEWS.map(([id, t]) => `<button class="${v === id ? 'on' : ''}" data-act="cal-view" data-id="${id}" aria-pressed="${v === id}">${t}</button>`).join('')}</span>`;
  const nUnd = undated().length, fOn = ui.cf.course || ui.cf.who || ui.cf.status !== 'all';
  const nav = `<button class="ib" data-act="week" data-id="-1" aria-label="${prevL}">${icon('chev-l')}</button><button class="btn sm ghost" data-act="week" data-id="0">Hoy</button><button class="ib" data-act="week" data-id="1" aria-label="${nextL}">${icon('chev-r')}</button>`;
  const pU = `<div class="wk-pop" id="pop-und" ${ui.pop === 'und' ? '' : 'hidden'}><h4>Tareas sin fecha</h4>${nUnd ? `<p class="tiny">Arrastra una tarea a un día del calendario.</p>${undated().map(e => `<div class="pi ${ecol(e)} ${e.done ? 'done' : ''}" style="${tv(e)}" draggable="true" data-drag="ev:${e.id}" data-act="open-task" data-id="${e.id}">${ck(e)}<span class="mt">${esc(e.title)}</span>${getC(e.courseId) ? `<small>${esc(shortName(getC(e.courseId)))}</small>` : ''}</div>`).join('')}` : '<p class="tiny">Todas las tareas tienen fecha.</p>'}</div>`;
  const whoOpts = whoList().map(n => `<option value="${esc(n)}" ${ui.cf.who === n ? 'selected' : ''}>${esc(n)}</option>`).join('');
  const pF = `<div class="wk-pop" id="pop-fil" ${ui.pop === 'fil' ? '' : 'hidden'}><h4>Filtrar tareas</h4><label class="field">Curso<select id="cf-course"><option value="">Todos los cursos</option>${ordered().map(c => `<option value="${c.id}" ${ui.cf.course === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><label class="field">Estado<select id="cf-status">${[['all', 'Todas'], ['open', 'Pendientes'], ['done', 'Finalizadas']].map(([v2, t2]) => `<option value="${v2}" ${ui.cf.status === v2 ? 'selected' : ''}>${t2}</option>`).join('')}</select></label><label class="field">Responsable<select id="cf-who"><option value="">Cualquiera</option>${whoOpts}</select></label><button class="btn sm ghost" data-act="cf-clear">Quitar filtros</button></div>`;
  const pO = `<div class="wk-pop" id="pop-opt" ${ui.pop === 'opt' ? '' : 'hidden'}><h4>Opciones del calendario</h4><label class="chk"><input type="checkbox" id="co-done" ${calOpt.showDone ? 'checked' : ''}> Mostrar tareas finalizadas</label><label class="chk"><input type="checkbox" id="co-dl" ${calOpt.showDl ? 'checked' : ''}> Mostrar los cursos (fecha de entrega)</label><label class="field">Colorear por<select id="co-color"><option value="tarea" ${calOpt.color === 'tarea' ? 'selected' : ''}>Tarea (color propio)</option><option value="curso" ${calOpt.color === 'curso' ? 'selected' : ''}>Curso (proyecto)</option><option value="seccion" ${calOpt.color === 'seccion' ? 'selected' : ''}>Sección</option></select></label></div>`;
  const bar = `<div class="wk-bar rv" style="--i:0"><button class="btn sm pri" data-act="new-task">${icon('plus')} Agregar tarea</button>${nav}<b>${label}</b><span class="end"><span class="pwrap"><button class="btn sm ghost ${ui.pop === 'und' ? 'on' : ''}" data-act="cal-pop" data-id="und">Sin fecha (${nUnd})</button>${pU}</span>${seg}<span class="pwrap"><button class="btn sm ghost ${fOn || ui.pop === 'fil' ? 'on' : ''}" data-act="cal-pop" data-id="fil">${icon('filter')} Filtrar</button>${pF}</span><span class="pwrap"><button class="btn sm ghost ${ui.pop === 'opt' ? 'on' : ''}" data-act="cal-pop" data-id="opt">${icon('sliders')} Opciones</button>${pO}</span><label class="cal-q">${icon('search')}<input id="cal-q" value="${esc(ui.cq)}" placeholder="Buscar tarea" aria-label="Buscar tarea"></label></span></div>`;
  const nEv = S.events.filter(e => e.date >= k0 && e.date <= k1 && taskVis(e)).length;
  return { title: 'Mi calendario', cta: `<button class="btn mint" data-act="new-task">${icon('plus')} Nueva tarea</button>`, sub: `${cap(fDate(new Date()))} · ${plural(nEv, 'tarea', 'tareas')} ${per}`, body: demoBar() + bar + grid, right: profile() + (v === 'mes' ? '' : miniCal()) + upcomingSec(4, 'Próximas citas') };
}
function miniBase() { const t = new Date(); return ui.mini || (ui.route === 'calendario' ? (() => { const w = weekStart(ui.week); return new Date(w.getFullYear(), w.getMonth(), 1); })() : new Date(t.getFullYear(), t.getMonth(), 1)); }
function miniCal(o = {}) {
  const ws0 = weekStart(ui.week), base = miniBase();
  const y = base.getFullYear(), mo = base.getMonth(), first = new Date(y, mo, 1), start = addDays(first, -((first.getDay() + 6) % 7));
  const showWk = !o.home, ws = ymd(ws0), we = ymd(addDays(ws0, ui.calView === 'bisemana' ? 13 : 6)), tk = ymd();
  const has = new Set([...S.events.filter(e => !e.done).map(e => e.date), ...S.courses.map(c => c.deadline).filter(Boolean)]);
  const cells = Array.from({ length: 42 }, (_, i) => { const d = addDays(start, i), k = ymd(d); const cls = [d.getMonth() !== mo ? 'out' : '', k === tk ? 'now' : '', showWk && k >= ws && k <= we ? 'wk' : '', has.has(k) ? 'has' : ''].join(' '); return `<button class="${cls}" data-act="mini-day" data-id="${k}" data-date="${k}" aria-label="${fDate(d)}">${d.getDate()}</button>`; }).join('');
  return `<section class="mini rv" style="--i:1"><div class="mini-h"><button class="ib" data-act="mini" data-id="-1" aria-label="Mes anterior">${icon('chev-l')}</button><b>${cap(fmt(base, { month: 'long', year: 'numeric' }))}</b><button class="ib" data-act="mini" data-id="1" aria-label="Mes siguiente">${icon('chev-r')}</button></div><div class="mini-g">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(x => `<span>${x}</span>`).join('')}${cells}</div>${o.home ? `<div class="mini-f"><button class="btn ghost sm" data-go="calendario">Abrir calendario</button><button class="btn ghost sm" data-act="new-task" data-date="${tk}">${icon('plus')} Tarea</button></div>` : ''}</section>`;
}

/* ---------- Vista: Vídeos ---------- */
function vVideos() {
  const all = S.courses.flatMap(c => c.videos.map(v => ({ c, v })));
  const counts = { todos: all.length };
  VIDEO_STATES.forEach(s => { counts[s] = all.filter(x => x.v.status === s).length; });
  const q = norm(ui.vq);
  const list = all.filter(x => (ui.vf === 'todos' || x.v.status === ui.vf) && (!ui.vc || x.c.id === ui.vc) && (!q || norm(`${x.v.code} ${x.v.title} ${x.c.name}`).includes(q)));
  const filt = `<div class="filters rv" style="--i:0"><div class="seg-btns">${['todos', ...VIDEO_STATES].map(s => `<button class="${ui.vf === s ? 'on' : ''}" data-act="vfilter" data-id="${s}">${s === 'todos' ? 'Todos' : VIDEO_LABEL[s]}<span>${counts[s]}</span></button>`).join('')}</div><select class="fsel" id="vf-course" aria-label="Filtrar por curso"><option value="">Todos los cursos</option>${S.courses.map(c => `<option value="${c.id}" ${ui.vc === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select><input class="search-in" id="vf-q" type="search" placeholder="Buscar código o nombre" value="${esc(ui.vq)}" aria-label="Buscar vídeos"></div>`;
  const showAi = ui.vf === 'todos' && !q;
  const groups = S.courses.filter(c => list.some(x => x.c === c) || (showAi && c.aiVideos && (!ui.vc || ui.vc === c.id))).map((c, gi) => `<section class="vt rv" style="--i:${Math.min(gi + 1, 14)}"><div class="grp-h"><b>${esc(c.name)}</b><span class="tiny">${esc(getM(c.masterId)?.name || 'Sin máster')}</span>${c.aiVideos ? `<span class="tag b">${plural(+c.aiVideos, 'vídeo dado', 'vídeos dados')} por la IA</span>` : ''}<span style="margin-left:auto"></span><button class="btn sm" data-act="new-video" data-id="${c.id}">${icon('plus')} Vídeo</button><a class="ib" href="#curso-${c.id}" aria-label="Abrir curso">${icon('arrow')}</a></div>${list.filter(x => x.c === c).map((x, i) => videoRow(c, x.v, i)).join('')}</section>`).join('');
  const empty = !all.length && !S.courses.some(c => c.aiVideos) ? `<div class="empty rv" style="--i:1"><h3>Aún no hay vídeos</h3><p>Añádelos desde la pestaña «Vídeos» de cada curso, con su nombre y su código.</p>${S.courses.length ? `<button class="btn pri" data-act="new-video">${icon('plus')} Añadir vídeo</button>` : ''}</div>` : !groups ? '<div class="empty rv" style="--i:1"><h3>Sin resultados</h3><p>Ningún vídeo coincide con el filtro.</p></div>' : '';
  return { title: 'Vídeos', sub: `${plural(all.length, 'vídeo', 'vídeos')} de la videoteca y ${S.courses.reduce((a, c) => a + (+c.aiVideos || 0), 0)} dados por la IA · ${counts.pendiente} por insertar · pulsa el código para copiarlo`, body: demoBar() + filt + groups + empty, right: rightDefault() };
}

/* ---------- Vista: Pendientes ---------- */
function vPend() {
  const cs = recent().filter(c => { const s = courseStats(c); return !s.fin && (s.kd < s.k || s.ed < s.e || s.vd < s.v); });
  const total = cs.reduce((a, c) => a + c.checklist.filter(k => !k.done).length, 0);
  const cards = cs.map((c, ci) => {
    const s = courseStats(c), ks = c.checklist.filter(k => !k.done), pv = s.v - s.vd;
    const rows = ks.map((k, i) => `<div class="it li" style="--i:${i}" id="row-${k.id}" data-sk="${k.id}">${GRIP}<button class="ck" data-act="toggle-check" data-id="${k.id}" aria-label="Marcar tarea">${icon('tick')}</button><span class="ed" contenteditable="true" spellcheck="false" data-edit="check" data-id="${k.id}">${esc(k.text)}</span>${k.url && /^https:\/\//i.test(k.url) ? `<a class="ib" href="${esc(k.url)}" target="_blank" rel="noopener" aria-label="Abrir enlace de la tarea" title="Abrir enlace">${icon('link')}</a>` : ''}</div>`).join('');
    return `<section class="pcard rv" style="--i:${ci}"><div class="grp-h"><b>${esc(c.name)}</b><span class="tiny">${esc(getM(c.masterId)?.name || '')}</span><a class="link" style="margin-left:auto" href="#curso-${c.id}">Abrir</a></div><div data-sort="${c.id}">${rows}</div>${rows ? '' : '<p class="tiny" style="padding:0 4px">Checklist completa.</p>'}<div class="tags">${s.e - s.ed ? `<span class="tag b">${plural(s.e - s.ed, 'epígrafe sin marcar', 'epígrafes sin marcar')}</span>` : ''}${pv ? `<span class="tag">${plural(pv, 'vídeo por insertar', 'vídeos por insertar')}</span>` : ''}${c.deadline ? `<span class="tag">Entrega ${fShort(parseYmd(c.deadline))}</span>` : ''}</div></section>`;
  }).join('');
  const body = demoBar() + (cards ? `<div class="pgrid">${cards}</div>` : `<div class="empty rv" style="--i:0"><h3>${S.courses.length ? 'Todo al día' : 'Nada pendiente'}</h3><p>${S.courses.length ? 'No quedan tareas, epígrafes ni vídeos pendientes.' : 'Cuando tengas cursos, aquí verás lo que falta en cada uno.'}</p></div>`);
  return { title: 'Pendientes', sub: `${plural(total, 'tarea abierta', 'tareas abiertas')} en la checklist de ${plural(cs.length, 'curso', 'cursos')}`, body, right: rightDefault() };
}

/* ---------- Vista: Notas ---------- */
function vNotes() {
  const all = S.courses.flatMap(c => c.notes.map(n => ({ n, c }))), q = norm(ui.nq);
  const list = all.filter(x => !q || norm(x.n.text + ' ' + x.c.name).includes(q)).sort((a, b) => (b.n.pin - a.n.pin) || b.n.at - a.n.at);
  const target = getC(ui.nc) ? ui.nc : recent()[0]?.id || '';
  const compose = S.courses.length ? `<div class="compose rv" style="--i:0"><textarea id="nn-text" placeholder="Escribe una anotación…" aria-label="Nueva nota"></textarea><div class="bar-tools"><select class="fsel" id="nn-course" aria-label="Curso de la nota">${S.courses.map(c => `<option value="${c.id}" ${c.id === target ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select><input class="search-in" id="nq" type="search" placeholder="Buscar en notas" value="${esc(ui.nq)}" aria-label="Buscar en notas"><button class="btn pri" data-act="add-note2">${icon('plus')} Guardar nota</button></div></div>` : '';
  const cards = list.map(({ n, c }, i) => `<article class="ncard ${n.pin ? 'pin' : ''} ${ui.flash === n.id ? 'pop' : 'li'}" style="--i:${Math.min(i, 12)}" id="row-${n.id}"><p>${esc(n.text)}</p><footer><a href="#curso-${c.id}">${esc(c.name)}</a><span>${esc(fWhen(n.at))}</span><button class="ib ${n.pin ? 'on' : ''}" data-act="pin-note" data-id="${n.id}" aria-label="${n.pin ? 'Desfijar' : 'Fijar'}">${icon('pin')}</button><button class="ib" data-act="del-note" data-id="${n.id}" aria-label="Eliminar nota">${icon('trash')}</button></footer></article>`).join('');
  const body = demoBar() + compose + (cards ? `<div class="notes-g">${cards}</div>` : `<div class="empty rv" style="--i:1"><h3>${all.length ? 'Sin resultados' : 'Sin notas todavía'}</h3><p>${S.courses.length ? 'Apunta decisiones, dudas o cambios pendientes de cada curso.' : 'Crea un curso para empezar a anotar.'}</p></div>`);
  return { title: 'Anotaciones', sub: `${plural(all.length, 'nota', 'notas')} · ${plural(all.filter(x => x.n.pin).length, 'fijada', 'fijadas')}`, body, right: rightDefault() };
}

const VIEWS = { inicio: vHome, panel: vPanel, masteres: vMasters, curso: vCourse, calendario: vCal, videos: vVideos, pendientes: vPend, notas: vNotes, incidencias: vInc, auditoria: vAudit };

/* ---------- Dibujo y animación ---------- */
let booted = false, navPlaced = false;
/* ---------- Tema claro / oscuro ---------- */
const curTheme = () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
function paintThemeBtn() {
  const b = $('#theme-btn'), d = curTheme() === 'dark';
  if (!b) return;
  b.innerHTML = icon(d ? 'sun' : 'moon');
  b.setAttribute('aria-label', d ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
  b.title = d ? 'Modo claro' : 'Modo oscuro';
  b.setAttribute('aria-pressed', String(d));
}
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('tt.theme', t); } catch (e) { /* sin almacenamiento */ }
  const m = document.querySelector('meta[name=color-scheme]'); if (m) m.content = t;
  paintThemeBtn();
}
function draw(anim) {
  const fe = document.activeElement, fid = fe && fe.id && fe.matches('input,textarea,select') ? fe.id : null;
  const sel = fid && typeof fe.selectionStart === 'number' ? [fe.selectionStart, fe.selectionEnd] : null;
  const prevTab = $('.tab-ind')?.style.cssText || '';
  const out = VIEWS[ui.route]();
  document.body.classList.toggle('still', !anim);
  const t = $('#title');
  t.innerHTML = words(out.title);
  t.classList.toggle('long', !!out.long);
  $('#sub').textContent = out.sub || '';
  $('#sub-link')?.remove();
  if (out.link) $('#sub').insertAdjacentHTML('afterend', `<a id="sub-link" class="sub-link" href="${esc(out.link)}" target="_blank" rel="noopener">${icon('link')} Abrir el curso en EducaLLM <small>${esc(out.link.replace(/^https?:\/\/(www\.)?/, ''))}</small></a>`);
  $('#cta').innerHTML = out.cta || '';
  $('#view').innerHTML = out.body;
  $('#right').innerHTML = out.right || '';
  $('#wrap').classList.toggle('solo', !out.right);
  document.body.classList.toggle('bare', !!out.bare);
  $('#wrap').classList.toggle('calw', !!$('#view .mg, #view .wk'));
  cpopHide(); { const p = $('#ppop'); if (p) p.classList.remove('on'); }
  setNav(); badges(); renderBell();
  afterDraw(anim, prevTab);
  if (fid) { const el = document.getElementById(fid); if (el) { el.focus({ preventScroll: true }); if (sel && el.setSelectionRange) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* sin selección */ } } }
  doFlash();
  if (ui.route === 'auditoria' && ui.pendingWhere && $('.inc')) { ui.pendingWhere = false; setTimeout(autoWhere, reduce ? 50 : 700); }
}
function afterDraw(anim, prevTab) {
  const rings = $$('.ring-fg');
  rings.forEach(c => { const to = (+c.dataset.c * (1 - +c.dataset.t / 100)).toFixed(2); if (!anim || reduce) { c.style.transition = 'none'; c.style.strokeDashoffset = to; } else c.dataset.to = to; });
  if (anim && !reduce) requestAnimationFrame(() => requestAnimationFrame(() => rings.forEach(c => { if (c.dataset.to) c.style.strokeDashoffset = c.dataset.to; })));
  $$('[data-count]').forEach(el => countUp(el, anim && !reduce));
  placeTab(prevTab);
}
function countUp(el, anim) {
  const to = +el.dataset.count, suf = el.dataset.suf || '';
  if (!anim) { el.textContent = to + suf; return; }
  const base = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--base')) || 0;
  const t0 = performance.now() + base * 1000 + 350, dur = 1200;
  el.textContent = '0' + suf;
  const step = now => { const k = Math.min(Math.max((now - t0) / dur, 0), 1); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))) + suf; if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function setNav() {
  const r = ui.route === 'curso' ? 'masteres' : ui.route === 'auditoria' ? 'incidencias' : ui.route;
  $$('#nav a').forEach(a => { a.classList.toggle('on', a.dataset.r === r); if (a.dataset.r === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const on = $('#nav a.on'), ind = $('.nav-ind'), nav = $('#nav');
  if (!on) { ind.style.opacity = 0; return; }
  if (!navPlaced) ind.style.transition = 'none';
  ind.style.transform = `translateX(${on.offsetLeft}px)`;
  ind.style.width = on.offsetWidth + 'px';
  ind.style.opacity = 1;
  if (!navPlaced) { ind.offsetWidth; ind.style.transition = ''; navPlaced = true; }
  if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
}
function placeTab(prev) {
  const ind = $('.tab-ind'), on = $('.tabs button.on');
  if (!ind || !on) return;
  const target = `width:${on.offsetWidth}px;transform:translateX(${on.offsetLeft - 5}px);left:5px`;
  if (prev && !reduce) { ind.style.cssText = prev + ';transition:none'; ind.offsetWidth; }
  ind.style.cssText = target;
}
function doFlash() {
  if (!ui.flash) return;
  const id = ui.flash;
  ui.flash = null;
  const el = document.getElementById('row-' + id) || document.getElementById(id);
  if (!el) return;
  const fs = el.closest('.csec.fold');
  if (fs) { const k = fs.id.replace('sec-', ''); ui.fold.delete(ui.param + ':' + k); saveFold(); fs.classList.remove('fold'); fs.querySelector('.sec-tg')?.setAttribute('aria-expanded', 'true'); }
  setTimeout(() => { el.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); if (el.matches('.bub, .ncard')) return; el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1700); }, 380);
}
function replay(sel) { $$(sel).forEach(e => e.classList.add('again')); }
function badges() {
  const pend = S.courses.reduce((a, c) => a + c.checklist.filter(k => !k.done).length, 0), notes = S.courses.reduce((a, c) => a + c.notes.length, 0);
  const ip = AU.incs.filter(i => !i.done && !i.superseded && AU.list.some(a => a.id === i.aid && !a._del)).length;
  const bp = $('#b-pend'), bn = $('#b-notes'), bi = $('#b-inc');
  bp.textContent = pend; bn.textContent = notes; bi.textContent = ip; bp.hidden = !pend; bn.hidden = !notes; bi.hidden = !ip;
  const app = S.profile.app || 'TecnoTech';
  $$('.app-name').forEach(e => { e.textContent = app; });
  document.title = app;
}
const bellItems = () => { const lim = ymd(addDays(new Date(), 7)); return upcoming().filter(u => u.date <= lim); };
function renderBell() { $('#bell-dot').classList.toggle('on', bellItems().length > 0); }
function toggleBell() {
  const p = $('#bell-pop');
  if (!p.hidden) { p.hidden = true; return; }
  const items = bellItems();
  p.innerHTML = `<h4>Próximos 7 días</h4><div class="up">${items.length ? items.map(upItem).join('') : '<p class="tiny" style="padding:6px">Nada en los próximos 7 días.</p>'}</div>`;
  p.hidden = false;
}

/* ---------- Rutas ---------- */
function readHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('curso-')) return ['curso', h.slice(6)];
  if (h.startsWith('master-')) return ['masteres', h.slice(7)];
  if (h.startsWith('auditoria-')) return ['auditoria', h.slice(10)];
  if (h.startsWith('tarea-')) return ['calendario', 'tarea:' + h.slice(6)];
  return [VIEWS[h] && h !== 'curso' && h !== 'auditoria' ? h : 'inicio', null];
}
function go(hash) { if (location.hash.slice(1) === hash) route(); else location.hash = hash; }
function route() {
  let [r, p] = readHash();
  if (r === 'curso' && !getC(p)) { r = 'masteres'; p = null; }
  if (r === 'masteres' && p) { ui.flash = 'mb-' + p; p = null; }
  if (r === 'calendario' && p && String(p).startsWith('tarea:')) { const tid = p.slice(6); p = null; setTimeout(() => openTask(tid), 600); }
  if (r === 'curso' && p !== ui.param && !ui.keepTab) ui.tab = 'checklist';
  if (r === 'auditoria' && (p !== ui.param || ui.route !== 'auditoria')) ui.pendingWhere = true;
  ui.keepTab = false;
  if (r !== 'calendario') { ui.mini = null; }
  ui.route = r; ui.param = p; ui.upMore = false;
  document.body.classList.remove('menu-open');
  $('#bell-pop').hidden = true;
  if ($('#modal-root').classList.contains('open')) closeModal();
  if (!booted || reduce) { booted = true; draw(true); return; }
  const els = [$('#view'), $('.head-t'), $('#right')];
  els.forEach(e => e.classList.add('leaving'));
  setTimeout(() => {
    els.forEach(e => e.classList.remove('leaving'));
    window.scrollTo(0, 0);
    draw(true);
  }, 190);
}

/* ---------- Modales ---------- */
function modal(html, wide = false) {
  const root = $('#modal-root');
  root.classList.remove('closing');
  root.innerHTML = `<div class="mb" data-close></div><div class="md ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  root.classList.add('open');
  const f = $('.md [autofocus]', root) || $('.md input:not([type=hidden]):not([type=file]), .md textarea', root);
  if (f) setTimeout(() => f.focus(), 60);
}
function closeModal() {
  const root = $('#modal-root');
  if (!root.classList.contains('open')) return;
  root.classList.remove('open'); root.classList.add('closing');
  setTimeout(() => { if (root.classList.contains('closing')) { root.classList.remove('closing'); root.innerHTML = ''; } }, 200);
}
const xBtn = `<button type="button" class="ib x-btn" data-close aria-label="Cerrar">${icon('x')}</button>`;
function ask(title, text, okLabel, fn) {
  modal(`<h2>${esc(title)}</h2><p class="lead">${esc(text)}</p><div class="md-acts"><button class="btn ghost" data-close>Cancelar</button><button class="btn pri" id="ask-ok">${esc(okLabel)}</button></div>`);
  $('#ask-ok').onclick = () => { closeModal(); fn(); };
  setTimeout(() => $('#ask-ok')?.focus(), 70);
}
function masterForm(m) {
  modal(`${xBtn}<h2>${m ? 'Editar máster' : 'Nuevo máster'}</h2><p class="lead">Agrupa los cursos que pertenecen al mismo programa.</p><form class="form" data-form="master" data-id="${m?.id || ''}"><label class="field">Nombre<input id="f-mname" name="name" required value="${esc(m?.name || '')}" placeholder="Máster en …" autofocus></label><label class="field">Código o siglas (opcional)<input id="f-mcode" name="code" value="${esc(m?.code || '')}" placeholder="MIA"></label><div class="md-acts"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn pri">${m ? 'Guardar' : 'Crear máster'}</button></div></form>`);
}
const masterOptions = (sel, none = false) => (none ? `<option value="" ${sel ? '' : 'selected'}>Sin máster</option>` : '') + S.masters.map(m => `<option value="${m.id}" ${m.id === sel ? 'selected' : ''}>${esc(m.name)}</option>`).join('') + `<option value="__new" ${sel === '__new' || !(S.masters.length || none) ? 'selected' : ''}>＋ Nuevo máster…</option>`;
function courseForm(c, masterId, pre) {
  const v = c || pre || null;
  const mid = c ? (getM(c.masterId) ? c.masterId : '') : (pre?.masterId || masterId || S.masters[0]?.id || '');
  const idx = c ? '' : `<div class="imp"><label class="field">Índice del curso (opcional)<textarea id="f-itext" name="text" placeholder="Tema 1. Introducción&#10;1.1. Primer epígrafe&#10;1.2. Segundo epígrafe&#10;Tema 2. …"></textarea></label><div class="field">Vista previa<div class="prev" id="f-iprev">${previewHTML([])}</div></div></div><label class="switch"><input type="checkbox" name="tpl" checked> Poner la checklist de plantilla (${plural(S.settings.checklist.length, 'tarea', 'tareas')})</label>`;
  modal(`${xBtn}<h2>${c ? 'Editar curso' : 'Crear curso'}</h2><p class="lead">${c ? 'Cambia los datos del curso.' : 'Elige el máster al que pertenece, pega el índice si ya lo tienes y listo. Lo demás se puede completar después.'}</p><form class="form" data-form="course" data-id="${c?.id || ''}"><div class="fgrid"><label class="field full">Nombre del curso<input id="f-cname" name="name" required value="${esc(v?.name || '')}" autofocus></label><label class="field full">Máster<select id="f-cmaster" name="master">${masterOptions(mid, true)}</select></label><label class="field full" id="f-newm-w" ${mid === '__new' ? '' : 'hidden'}>Nombre del nuevo máster<input id="f-newm" name="newMaster" value="${esc(pre?.newMaster || '')}" placeholder="Máster en …"></label>${pre ? '<input type="hidden" name="gen" value="1">' : ''}<label class="field">Código de Innotutor<input id="f-ccode" name="code" value="${esc(v?.code || v?.innotutor || '')}"></label><label class="field">Número total de horas<input id="f-chor" name="horas" type="number" min="0" step="1" inputmode="numeric" value="${esc(v?.horas || '')}"></label><label class="field">Palabras objetivo<input id="f-cwords" name="words" type="number" min="0" step="50" inputmode="numeric" value="${esc(v?.words || '')}"></label><p class="tiny" id="f-chint">${esc(planHint(v?.horas))}</p><label class="field">Fecha de entrega<input id="f-cdl" name="deadline" type="date" value="${esc(v?.deadline || '')}"></label><label class="field">Estado<select id="f-cstatus" name="status"><option value="curso">En curso</option><option value="terminado" ${v?.status === 'terminado' ? 'selected' : ''}>Terminado</option></select></label><label class="field">Vídeos dados por la IA<input id="f-cai" name="aiVideos" type="number" min="0" step="1" inputmode="numeric" value="${esc(v?.aiVideos || 0)}"></label><h3 class="fg-h">Datos para la tarea de scormizar</h3><label class="field">Nº de módulo<input id="f-cmod" name="modulo" inputmode="numeric" value="${esc(v?.modulo || '')}" placeholder="11"></label><label class="field">Alcance<select id="f-calc" name="alcance"><option value="">Elige…</option>${SCORM_ALC.map(a => `<option value="${a}" ${v?.alcance === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label><label class="switch field full"><input type="checkbox" name="top50" ${v?.top50 ? 'checked' : ''}> Proyecto TOP 50</label><label class="field full">Empresa vinculada (opcional)<select id="f-cemp" name="empresa">${scormOpts(SCORM_EMP, v?.empresa, 'Sin empresa vinculada')}</select></label><label class="field">Área<select id="f-carea" name="area">${scormOpts(SCORM_AREAS, v?.area, 'Elige…')}</select></label><label class="field">Facultad<select id="f-cfac" name="facultad">${scormOpts(SCORM_FAC, v?.facultad, 'Elige…')}</select></label><label class="field full">Ruta<input id="f-cruta" name="ruta" value="${esc(v?.ruta || '')}"></label><label class="field full">Enlace de EducaLLM<input id="f-cedu" name="educallm" value="${esc(v?.educallm || '')}" placeholder="https://www.educallm.com/program/16074 (o solo el número)"></label><label class="field full">Proyecto formativo<select id="f-cproj" name="proyecto">${projOpts(v?.proyecto)}</select></label><label class="field full" id="f-newp-w" hidden>Nombre del nuevo proyecto<input id="f-newp" name="newProyecto" placeholder="(SIGLA) NOMBRE DEL PROYECTO"></label><label class="field full">Propietario<input id="f-cprop" name="propietario" value="${esc(v?.propietario || '')}"></label></div>${idx}<div class="md-acts">${c ? `<button type="button" class="btn ghost danger left" data-act="del-course" data-id="${c.id}">${icon('trash')} Eliminar</button>` : `<span class="tiny left" id="f-icount"></span>`}<button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn pri">${c ? 'Guardar' : 'Crear curso'}</button></div></form>`, !c);
}

/* ---------- Generador de cursos (texto de la herramienta de trabajo → curso) ---------- */
const genOpts = () => ({ projects: proyectos(), masters: S.masters.map(m => ({ id: m.id, name: m.name })), emps: SCORM_EMP, areas: SCORM_AREAS, facs: SCORM_FAC });
function taskNoteText(res) {
  const x = res.extra, u = x.udis, L = [];
  if (x.tipo) L.push(`Tipo: ${x.tipo}`);
  const ud = [['nueva redacción', u.nueva], ['revisión', u.revision], ['contextualización', u.ctx]].filter(p => p[1] !== '').map(p => `${p[0]} ${p[1]}`);
  if (ud.length) L.push(`Nº de UDIS: ${ud.join(' · ')}`);
  if (x.fechaCliente) L.push(`Fecha cliente: ${fDate ? fDate(parseYmd(x.fechaCliente)) : x.fechaCliente}`);
  if (x.codigoProducto) L.push(`Código de producto: ${x.codigoProducto}`);
  if (x.indicaciones) L.push(`Indicaciones: ${x.indicaciones}`);
  if (x.afo) L.push(`Código AFO: ${x.afo}`);
  if (x.scormId) L.push(`ID tarea Scormizar material: ${x.scormId}`);
  if (x.horasEjecucion !== '') L.push(`Tiempo de ejecución: ${x.horasEjecucion} h`);
  if (x.observaciones) L.push('', 'Observaciones de la tarea:', x.observaciones);
  return L.length ? ['Datos de la tarea (generador de cursos)', ...L].join('\n') : '';
}
function applyTaskExtras(c, res) {
  c.tarea = { tipo: res.extra.tipo, udis: res.extra.udis, fechaCliente: res.extra.fechaCliente, codigoProducto: res.extra.codigoProducto, indicaciones: res.extra.indicaciones, scormId: res.extra.scormId, afo: res.extra.afo };
  const t = taskNoteText(res);
  if (t) c.notes.push({ id: uid('n'), text: t, at: Date.now(), pin: false });
}
const genOwner = () => (ui.genOwn === 'si' && ($('#gen-own-in')?.value || '').trim()) || 'Pendiente';
function courseFromTask(res, defMid, owner) {
  const v = res.vals;
  let masterId = res.masterId;
  if (!masterId && res.masterName) masterId = resolveMaster('__new', res.masterName);
  if (!masterId) masterId = defMid || '';
  const horas = v.horas === '' ? '' : v.horas;
  const c = newCourse({ name: v.name || 'Curso sin nombre', masterId, code: v.code, horas, words: horas ? planTotal(+horas).words : '', deadline: v.deadline, aiVideos: v.aiVideos, empresa: v.empresa, area: v.area, facultad: v.facultad, ruta: v.ruta, educallm: eduUrl(v.educallm), proyecto: addProyecto(v.proyecto), propietario: owner || 'Pendiente', modulo: v.modulo, alcance: v.alcance, top50: !!v.top50 });
  c.status = v.status;
  applyTaskExtras(c, res);
  return c;
}
function genPrevHTML(res, defMid) {
  const v = res.vals, ex = res.extra;
  const mTxt = res.masterId ? esc(getM(res.masterId).name) : res.masterName ? `${esc(res.masterName)} <i class="gen-tag">máster nuevo</i>` : (defMid && getM(defMid) ? esc(getM(defMid).name) : '');
  const tg = k => v[k] && res.src[k] === 'sugerido' ? ' <i class="gen-tag">sugerido por el nombre</i>' : '';
  const rows = [
    ['Nombre del curso', esc(v.name)], ['Máster', mTxt], ['Código de Innotutor', esc(v.code)],
    ['Horas', v.horas !== '' ? `${fmtN(v.horas)} h · ${fmtN(planTotal(+v.horas).words)} palabras objetivo` : ''],
    ['Proyecto formativo', v.proyecto ? esc(v.proyecto) + (res.src.proyecto === 'nuevo' ? ' <i class="gen-tag">proyecto nuevo</i>' : '') : ''],
    ['Nº de módulo', esc(v.modulo)], ['Alcance', esc(v.alcance)], ['Proyecto TOP 50', v.top50 ? 'Sí' : ''],
    ['Ruta', v.ruta ? `<span class="gen-url">${esc(v.ruta)}</span>` : ''], ['Enlace de EducaLLM', v.educallm ? `<span class="gen-url">${esc(v.educallm)}</span>` : ''], ['Fecha de entrega', v.deadline ? esc(fDate(parseYmd(v.deadline))) : ''],
    ['Área', esc(v.area) + tg('area')], ['Facultad', esc(v.facultad) + tg('facultad')], ['Estado', v.status === 'terminado' ? 'Terminado' : 'En curso'],
    ['Vídeos dados por la IA', v.aiVideos ? String(v.aiVideos) : '']
  ];
  const filled = rows.filter(r => r[1]).length;
  const more = [ex.tipo && 'tipo', (ex.udis.nueva !== '' || ex.udis.revision !== '' || ex.udis.ctx !== '') && 'nº de UDIS', ex.fechaCliente && 'fecha cliente', ex.codigoProducto && 'código de producto', ex.indicaciones && 'indicaciones', ex.scormId && 'ID de scormizar', ex.observaciones && 'observaciones'].filter(Boolean);
  return `<div class="gen-sum"><b>${filled} de ${rows.length}</b> datos rellenados</div><dl class="gen-dl">${rows.map(r => `<div class="${r[1] ? '' : 'no'}"><dt>${r[0]}</dt><dd>${r[1] || '—'}</dd></div>`).join('')}</dl>${more.length ? `<p class="tiny gen-more">Guardaré también en una nota del curso: ${more.join(', ')}.</p>` : ''}`;
}
function genForm(masterId) {
  ui.genMid = masterId || ''; ui.genOwn = 'si';
  modal(`${xBtn}<h2>¿Quieres usar el generador de cursos?</h2><p class="lead">Copia el texto de la tarea en la herramienta de trabajo y pégalo aquí. Relleno el nombre, el código de Innotutor, las horas, el proyecto, el módulo, el máster y el resto de datos por ti.</p><label class="field full">Texto de la tarea<textarea id="gen-text" class="gen-ta" placeholder="Solicitada&#10;01/10/2026 09:47:39&#10;Roberto Bustos Dotor&#10;Datos Requeridos&#10;Tipo (Obligatorio)&#10;Nuevo&#10;…" autofocus></textarea></label><div class="gen-prev" id="gen-prev"><p class="tiny">Cuando pegues el texto verás aquí lo que he entendido, antes de crear nada.</p></div><div class="gen-own"><div class="gen-own-q"><span>¿Sabes qué «propietario» es?</span><span class="gen-yn" role="group" aria-label="¿Sabes qué propietario es?"><button type="button" id="gen-own-no" data-act="gen-own" data-id="no">No</button><button type="button" class="on" id="gen-own-si" data-act="gen-own" data-id="si">Sí</button></span></div><label class="field full" id="gen-own-w">Propietario del curso (la empresa)<input id="gen-own-in" placeholder="Euroinnova, Inesem, Structuralia…" autocomplete="off"></label><p class="tiny" id="gen-own-h" hidden>Si no lo sabes, el curso se crea con «Pendiente» y lo rellenas después.</p></div><div class="md-acts"><button type="button" class="btn ghost left" data-act="gen-manual">No, crearlo a mano</button><button type="button" class="btn ghost" id="gen-rev" data-act="gen-review" disabled>Revisar antes</button><button type="button" class="btn pri" id="gen-go" data-act="gen-create" disabled>Crear curso</button></div>`, true);
}
function genUpdate() {
  const t = $('#gen-text'); if (!t) return;
  const box = $('#gen-prev'), txt = t.value;
  if (!txt.trim()) { ui.genRes = null; box.innerHTML = '<p class="tiny">Cuando pegues el texto verás aquí lo que he entendido, antes de crear nada.</p>'; $('#gen-go').disabled = $('#gen-rev').disabled = true; return; }
  const res = parseTaskText(txt, genOpts()); ui.genRes = res;
  box.innerHTML = res.ok ? genPrevHTML(res, ui.genMid) : '<p class="tiny gen-bad">No he encontrado datos de tarea en ese texto. Pega el texto completo de la tarea (con «Nombre AAFF», «Código Innotutor», «Nº de Horas»…).</p>';
  $('#gen-rev').disabled = !res.ok; $('#gen-go').disabled = !(res.ok && res.vals.name);
}
/* ---------- Tarea «Scormizar material» para el equipo de IT ---------- */
const SCORM_ALC = ['Nacional', 'Internacional', 'LATAM'];
const SCORM_EMP = ['Euroinnova Editorial', 'Euroinnova Formación', 'iEditorial Elearning SL', 'Instituto Europeo Asesoría Fiscal', 'Instituto Europeo de Estudios Empresariales', 'STRUC'];
const SCORM_AREAS = ['ART AND ARCHITECTURE', 'BUSINESS', 'EDUCATION', 'HEALTH', 'IT', 'JOBS AND PROFESSIONS', 'SCIENCE AND ENGINEERING'];
const SCORM_FAC = ['ARQUITECTURA Y DISEÑO', 'ARTE Y PRODUCCIÓN AUDIOVISUAL', 'BUSINESS MANAGEMENT', 'CIBERSEGURIDAD Y CLOUD COMPUTING', 'CIENCIA DE DATOS E INTELIGENCIA ARTIFICIAL', 'CIENCIAS', 'DEPORTE Y ACTIVIDAD FÍSICA', 'DERECHO', 'DOCENCIA Y FORMACIÓN PARA EL PROFESORADO', 'ENFERMERÍA', 'FARMACIA', 'FISIOTERAPIA', 'IDIOMAS', 'INGENIERÍA', 'INVERSIONES Y FINANZAS', 'MARKETING DIGITAL', 'MEDICINA', 'NUEVAS TECNOLOGÍAS', 'NUTRICIÓN', 'PEDAGOGÍA TERAPÉUTICA', 'PROFESIONES Y OFICIOS', 'PROGRAMACIÓN Y DESARROLLO DE SOFTWARE', 'PSICOLOGÍA', 'RECURSOS HUMANOS', 'SEGURIDAD Y PRL', 'TRABAJO SOCIAL, SERVICIOS SOCIALES E IGUALDAD', 'TURISMO', 'VETERINARIA'];
const scormOpts = (list, sel, first) => `<option value="">${first}</option>` + list.map(o => `<option value="${esc(o)}" ${o === sel ? 'selected' : ''}>${esc(o)}</option>`).join('');
const SCORM_IND = '- Sacar cada epígrafe de la unidad de "Para finalizar" como UDIS independientes al final del módulo.';
const SCORM_EST = ['- Nombre del curso', '- Módulo con el Nombre del curso', '   - Unidad didáctica. Contenido Teórico', '   - Aplicaciones prácticas', '   - Glosario', '   - Bibliografía', '   - Legislación de referencia', '   - Actividades prácticas', '   - Examen'].join('\n\n');
const PROYECTOS_BASE = ['(INES) INESEM PRIVADOS', '(EURO) EUROINNOVA PRIVADO', '(STRU) STRUCTURALIA'];
const proyectos = () => [...new Set([...PROYECTOS_BASE, ...(S.settings.proyectos || [])])];
const projOpts = sel => `<option value="">Elige…</option>` + proyectos().map(o => `<option value="${esc(o)}" ${o === sel ? 'selected' : ''}>${esc(o)}</option>`).join('') + (sel && !proyectos().includes(sel) ? `<option value="${esc(sel)}" selected>${esc(sel)}</option>` : '') + `<option value="__new">＋ Crear nuevo proyecto…</option>`;
function addProyecto(name) { name = (name || '').trim(); if (!name) return ''; const ex = proyectos().find(p => p.toLowerCase() === name.toLowerCase()); if (ex) return ex; S.settings.proyectos = [...(S.settings.proyectos || []), name]; return name; }
const SCORM_RED = 'PRODUCCIÓN EN EDUCALLM, NO SE SIGUE PROCEDIMIENTO AENOR, NO CLICAR DISEÑO INSTRUCCIONAL';
const SCORM_SEP = '-'.repeat(40), SCORM_NOITEMS = 'No solicitar tarea de rellenar items';
function scormData(c) {
  const v = x => (x || '').trim() || '[pendiente]';
  return [`Empresa vinculada: ${c.empresa || 'Sin empresa vinculada'}`, `Área: ${v(c.area)}`, `Facultad: ${v(c.facultad)}`, `Código Innotutor: ${v(c.code)}`, `Nombre de la AF: ${v(c.name)}`, `Ruta: ${v(c.ruta)}`, `Proyecto formativo: ${v(c.proyecto)}`, `Propietario: ${v(c.propietario)}`].join('\n');
}
function scormVideos(c) {
  const ord = new Map(c.units.map((u, i) => [u.id, i]));
  return c.videos.map((v, i) => ({ v, i })).filter(({ v }) => !c.scormSoloPend || v.status !== 'insertado').sort((a, b) => (ord.has(a.v.unitId) ? ord.get(a.v.unitId) : 1e6) - (ord.has(b.v.unitId) ? ord.get(b.v.unitId) : 1e6) || a.i - b.i).map(({ v }) => v);
}
function scormText(c) {
  const m = getM(c.masterId), ia = Math.max(0, +c.aiVideos || 0), alc = c.alcance;
  const l1 = `MOD ${c.modulo || '[nº de módulo]'} de ${m ? m.name : '[máster]'}.`;
  const l2 = `${c.top50 ? 'PROYECTO TOP 50 ' : ''}MÁSTER ${alc ? alc.toUpperCase() : '[alcance]'} - Contenido ${alc === 'LATAM' ? 'LATAM' : alc ? alc.toLowerCase() : '[alcance]'}.`;
  const l3 = ia ? (ia === 1 ? 'Viene 1 vídeo introducido por la IA' : `Vienen ${ia} vídeos introducidos por la IA`) : '';
  const ind = (S.settings.scormInd ?? SCORM_IND).trim(), est = (S.settings.scormEst ?? SCORM_EST).trim();
  const vids = c.scormVideos ? [SCORM_NOITEMS, SCORM_SEP, 'Vídeos introducidos en el contenido:', ...scormVideos(c).map(v => `${v.title} —- ${v.code || '—'}`), SCORM_SEP] : [];
  return [[l1, l2, l3, ...vids].filter(Boolean).join('\n'), 'INDICACIONES A LA HORA DE SOLICITAR TAREA DE SCORMIZAR MATERIAL:\n\n' + ind, 'ESTRUCTURA FINAL DEL REPOSITORIO:\n\n' + est].join('\n\n');
}
const cpy = (id, inner) => `<span class="cpy">${inner}<button type="button" class="ib" data-act="copy-field" data-id="${id}" aria-label="Copiar" title="Copiar">${icon('copy')}</button></span>`;
function scormForm(c) {
  if (!c) return;
  const m = getM(c.masterId), ind = S.settings.scormInd ?? SCORM_IND, est = S.settings.scormEst ?? SCORM_EST;
  modal(`${xBtn}<h2>Tarea de scormizar material</h2><p class="lead">Rellena los datos de «${esc(c.name)}»: abajo tienes las observaciones y, debajo, todos los datos de la tarea juntos. Todo se guarda en el curso.</p><h3 class="fg-h">Campos de la tarea (con botón para copiar cada uno)</h3><div class="fgrid sc-top"><label class="field full">Empresa vinculada (opcional)${cpy('sc-emp', `<select id="sc-emp">${scormOpts(SCORM_EMP, c.empresa, 'Sin empresa vinculada')}</select>`)}</label><label class="field">Área${cpy('sc-area', `<select id="sc-area">${scormOpts(SCORM_AREAS, c.area, 'Elige…')}</select>`)}</label><label class="field">Facultad${cpy('sc-fac', `<select id="sc-fac">${scormOpts(SCORM_FAC, c.facultad, 'Elige…')}</select>`)}</label><label class="field">Código de Innotutor${cpy('sc-inno', `<input id="sc-inno" value="${esc(c.code || c.innotutor || '')}">`)}</label><label class="field">Ruta${cpy('sc-ruta', `<input id="sc-ruta" value="${esc(c.ruta || '')}">`)}</label><label class="field">Proyecto formativo${cpy('sc-proj', `<select id="sc-proj">${projOpts(c.proyecto)}</select>`)}</label><label class="field" id="sc-newp-w" hidden>Nuevo proyecto<input id="sc-newp" placeholder="(SIGLA) NOMBRE"></label><label class="field">Propietario${cpy('sc-prop', `<input id="sc-prop" value="${esc(c.propietario || '')}">`)}</label><label class="field full">Nombre de la acción formativa (el del curso)${cpy('sc-acc', `<input id="sc-acc" value="${esc(c.name)}" readonly>`)}</label></div><h3 class="fg-h">Observaciones</h3><div class="sc-grid"><div class="fgrid sc-f"><label class="field full">Máster<input value="${esc(m ? m.name : 'Sin máster')}" disabled></label><label class="field">Nº de módulo<input id="sc-mod" inputmode="numeric" value="${esc(c.modulo || '')}" placeholder="11" autofocus></label><label class="field">Alcance<select id="sc-alc"><option value="">Elige…</option>${SCORM_ALC.map(a => `<option ${c.alcance === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label><label class="switch field full"><input type="checkbox" id="sc-top" ${c.top50 ? 'checked' : ''}> Proyecto TOP 50</label><label class="field full">Vídeos introducidos por la IA (0 si no vienen)<input id="sc-ia" type="number" min="0" step="1" inputmode="numeric" value="${+c.aiVideos || 0}"></label><label class="switch field full"><input type="checkbox" id="sc-vid" ${c.scormVideos ? 'checked' : ''}> Los vídeos los meto yo en la tarea</label><label class="switch field full" id="sc-solo-w" ${c.scormVideos ? '' : 'hidden'}><input type="checkbox" id="sc-solo" ${c.scormSoloPend ? 'checked' : ''}> Solo los pendientes de insertar</label><p class="tiny full" id="sc-vcount"></p></div><div class="field sc-o"><label for="sc-out">Observaciones (se copian tal cual)</label><textarea id="sc-out" class="sc-out" readonly></textarea><button type="button" class="btn sm" data-act="copy-field" data-id="sc-out">${icon('copy')} Copiar observaciones</button></div></div><h3 class="fg-h">Datos de la tarea, todos juntos</h3><label class="field full"><textarea id="sc-data" class="sc-out" readonly style="min-height:190px"></textarea></label><details class="sc-t"><summary>Indicaciones y estructura del repositorio (iguales para todos los cursos)</summary><div class="fgrid"><label class="field full">Indicaciones<textarea id="sc-ind" style="min-height:90px">${esc(ind)}</textarea></label><label class="field full">Estructura final del repositorio<textarea id="sc-est" style="min-height:230px">${esc(est)}</textarea></label></div><button type="button" class="btn ghost sm" id="sc-reset">Restaurar las de siempre</button></details><h3 class="fg-h">Tarea de redacción</h3><div class="field full"><textarea id="sc-red" class="sc-out" readonly style="min-height:70px">${esc(SCORM_RED)}</textarea><button type="button" class="btn sm" data-act="copy-field" data-id="sc-red">${icon('copy')} Copiar texto</button></div><div class="md-acts"><button type="button" class="btn ghost" id="sc-name">Copiar nombre del curso</button><button type="button" class="btn ghost" id="sc-copy-data">${icon('copy')} Copiar datos</button><button type="button" class="btn pri" id="sc-copy">${icon('copy')} Copiar observaciones</button></div>`, true);
  const out = $('#sc-out'), upd = () => { out.value = scormText(c); $('#sc-data').value = scormData(c); };
  const sync = save => {
    c.modulo = $('#sc-mod').value.trim(); c.alcance = $('#sc-alc').value; c.top50 = $('#sc-top').checked; c.aiVideos = Math.max(0, Math.round(+$('#sc-ia').value || 0));
    c.empresa = $('#sc-emp').value; c.area = $('#sc-area').value; c.facultad = $('#sc-fac').value; c.code = $('#sc-inno').value.trim(); c.ruta = $('#sc-ruta').value.trim(); c.propietario = $('#sc-prop').value.trim();
    const pv = $('#sc-proj').value; $('#sc-newp-w').hidden = pv !== '__new'; if (pv !== '__new') c.proyecto = pv;
    c.scormVideos = $('#sc-vid').checked; c.scormSoloPend = $('#sc-solo').checked; $('#sc-solo-w').hidden = !c.scormVideos;
    const n = scormVideos(c).length; $('#sc-vcount').textContent = c.scormVideos ? (n ? `${plural(n, 'vídeo', 'vídeos')} del apartado Vídeos de este curso, bajo «${SCORM_NOITEMS}».` : 'Este curso aún no tiene vídeos en su apartado Vídeos.') : '';
    if (save !== false) { touch(c); persist(); }
    upd();
  };
  ['sc-mod', 'sc-alc', 'sc-top', 'sc-ia', 'sc-vid', 'sc-solo', 'sc-emp', 'sc-area', 'sc-fac', 'sc-inno', 'sc-ruta', 'sc-proj', 'sc-prop'].forEach(id => $('#' + id).addEventListener('input', sync));
  const tpl = () => { S.settings.scormInd = $('#sc-ind').value; S.settings.scormEst = $('#sc-est').value; persist(); upd(); };
  $('#sc-ind').addEventListener('input', tpl); $('#sc-est').addEventListener('input', tpl);
  $('#sc-reset').onclick = () => { delete S.settings.scormInd; delete S.settings.scormEst; $('#sc-ind').value = SCORM_IND; $('#sc-est').value = SCORM_EST; persist(); upd(); };
  $('#sc-newp').addEventListener('change', () => { const n = addProyecto($('#sc-newp').value); if (!n) return; c.proyecto = n; $('#sc-proj').innerHTML = projOpts(n); $('#sc-newp').value = ''; $('#sc-newp-w').hidden = true; touch(c); persist(); upd(); toast('Proyecto añadido a la lista'); });
  $('#sc-copy-data').onclick = () => copyText(scormData(c), 'Datos copiados');
  $('#sc-name').onclick = () => copyText(c.name, 'Nombre del curso copiado');
  $('#sc-copy').onclick = () => {
    if (!c.modulo) { toast('Falta el nº de módulo'); $('#sc-mod').focus(); return; }
    if (!c.alcance) { toast('Elige el alcance: Nacional, Internacional o LATAM'); $('#sc-alc').focus(); return; }
    copyText(scormText(c), 'Observaciones copiadas: pégalas en la tarea');
  };
  sync(false);
}
function importForm(courseId) {
  modal(`${xBtn}<h2>Importar índice</h2><p class="lead">Pega el índice tal cual venga (Word, PDF o correo). Lo separo en temas y epígrafes; luego puedes editar cada línea. Si el curso ya tenía índice, conservo los epígrafes marcados que coincidan.</p><form class="form" data-form="import"><div class="fgrid"><label class="field full">Curso<select id="f-icourse" name="course"><option value="__new" ${courseId ? '' : 'selected'}>＋ Curso nuevo…</option>${S.courses.map(c => `<option value="${c.id}" ${c.id === courseId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><label class="field" data-new>Nombre del curso<input id="f-iname" name="name" placeholder="Nombre del curso"></label><label class="field" data-new>Máster<select id="f-imaster" name="master">${masterOptions(S.masters[0]?.id)}</select></label><label class="field" data-newm>Nombre del nuevo máster<input id="f-inewm" name="newMaster" placeholder="Máster en …"></label><label class="switch field full" data-old><input type="checkbox" id="f-iappend" name="append"> Añadir al final del índice actual en lugar de reemplazarlo</label></div><div class="imp"><label class="field">Índice<textarea id="f-itext" name="text" required placeholder="Tema 1. Introducción&#10;1.1. Primer epígrafe&#10;1.2. Segundo epígrafe"></textarea></label><div class="field">Vista previa<div class="prev" id="f-iprev">${previewHTML([])}</div></div></div><div class="md-acts"><span class="tiny left" id="f-icount"></span><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn pri">Montar índice</button></div></form>`, true);
  syncImport();
}
function syncImport() {
  const cv = $('#f-icourse')?.value; if (!cv) return;
  const isNew = cv === '__new', c = getC(cv);
  $$('[data-new]').forEach(e => { e.hidden = !isNew; });
  $$('[data-newm]').forEach(e => { e.hidden = !(isNew && $('#f-imaster').value === '__new'); });
  $$('[data-old]').forEach(e => { e.hidden = isNew || !c?.units.length; });
}
function videoForm(v, cid) {
  const r = v ? findIn('videos', v.id) : null;
  const c = r ? r.c : (getC(cid) || (ui.route === 'curso' ? getC(ui.param) : null) || recent()[0]);
  if (!c) { toast('Crea primero un curso'); return; }
  const x = v || { code: suggestCode(c), title: '', unitId: '', status: 'pendiente', url: '', duration: '', notes: '' };
  modal(`${xBtn}<h2>${v ? 'Editar vídeo' : 'Nuevo vídeo'}</h2><form class="form" data-form="video" data-id="${v?.id || ''}"><div class="fgrid">${v ? `<input type="hidden" name="course" value="${c.id}">` : `<label class="field full">Curso<select id="f-vcourse" name="course">${S.courses.map(o => `<option value="${o.id}" ${o.id === c.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>`}<label class="field">Código<input id="f-vcode2" name="code" placeholder="VID" value="${esc(x.code)}"></label><label class="field">Estado<select id="f-vstatus" name="status">${VIDEO_STATES.map(s => `<option value="${s}" ${s === x.status ? 'selected' : ''}>${VIDEO_LABEL[s]}</option>`).join('')}</select></label><label class="field full">Nombre<input id="f-vtitle" name="title" required value="${esc(x.title)}" autofocus></label><label class="field">Enlace<input id="f-vurl" name="url" type="url" placeholder="https://" value="${esc(x.url)}"></label><label class="field">Duración<input id="f-vdur" name="duration" placeholder="08:30" value="${esc(x.duration)}"></label><label class="field full">Notas del vídeo<textarea id="f-vnotes" name="notes" style="min-height:80px">${esc(x.notes)}</textarea></label></div><div class="md-acts">${v ? `<button type="button" class="btn ghost danger left" data-act="del-video" data-id="${v.id}">${icon('trash')} Eliminar</button>` : ''}<button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn pri">${v ? 'Guardar' : 'Añadir vídeo'}</button></div></form>`);
}
function syncVideoForm() { const c = getC($('#f-vcourse').value); if (!c) return; $('#f-vcode2').value = ''; }
function settingsForm() {
  const p = S.profile, st = S.settings;
  modal(`${xBtn}<h2>Ajustes</h2><p class="lead">Tu perfil, la plantilla de checklist y la animación de entrada.</p><form class="form" data-form="settings"><div class="ph"><span class="avatar-sm" id="f-ph">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(initials(p.name))}</span><label class="btn sm">${icon('upload')} Subir foto<input type="file" id="f-photo" accept="image/*" hidden></label>${p.photo ? '<button type="button" class="btn sm ghost" data-act="rm-photo">Quitar</button>' : ''}</div><div class="fgrid"><label class="field">Nombre<input id="f-pname" name="name" value="${esc(p.name)}"></label><label class="field">Rol<input id="f-prole" name="role" value="${esc(p.role)}"></label><label class="field">Nombre de la app<input id="f-papp" name="app" value="${esc(p.app)}"></label><label class="field full">Plantilla de checklist para cursos nuevos<textarea id="f-ckl" name="checklist">${esc(st.checklist.join('\n'))}</textarea><span class="hint">Una tarea por línea.</span></label></div><label class="switch"><input type="checkbox" id="f-intro" name="intro" ${st.intro ? 'checked' : ''}> Animación de entrada al abrir la web</label><div class="md-acts"><button type="button" class="btn ghost left" data-act="bin">${icon('bin')} Papelera</button><button class="btn pri">Guardar</button></div></form>`);
}
function syncForm() {
  const on = Store.mode === 'github' && Store.token && !Store.tokenBad;
  const lead = Store.mode === 'github'
    ? 'TecnoTech guarda tus datos en tu repositorio de GitHub (Maury3a/temario, rama «datos»). Para escribir ahí, cada navegador o dispositivo necesita una clave de GitHub. Se pone una sola vez en cada uno.'
    : 'Esta es la versión dentro de Claude, que guarda sus datos en Claude. La sincronización con GitHub funciona en la web maury3a.github.io/temario.';
  const form = Store.mode === 'github' ? `<form class="form" data-form="token" autocomplete="off"><label class="field">Pega aquí la clave<input id="f-token" name="token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…" required></label><p class="hint" id="f-token-msg" role="status"></p><div class="md-acts">${on ? `<button type="button" class="btn ghost danger left" data-act="sync-off">Quitar la clave de este navegador</button>` : ''}<button type="button" class="btn ghost" data-close>Ahora no</button><button class="btn pri" id="f-token-go">${on ? 'Cambiar clave' : 'Conectar'}</button></div></form>` : '';
  modal(`${xBtn}<h2>Sincronizar este navegador</h2><p class="lead">${lead}</p>${on ? `<div class="okbox">${icon('tick')}<span><b>Este navegador ya está sincronizado.</b> Lo que marques o cambies se guarda en GitHub y lo verás igual en el resto de dispositivos con la clave puesta.</span></div>` : ''}<ol class="steps"><li><b>Entra en GitHub con la cuenta Maury3a</b> (no con mauri3a) y abre <a href="${TOKEN_URL}" target="_blank" rel="noopener">este enlace para crear la clave</a>. Ya viene con el nombre «TecnoTech» y el permiso de escritura puestos.</li><li>Comprueba que arriba, en <b>Resource owner</b>, pone <b>Maury3a</b>.</li><li>En <b>Repository access</b> elige <b>Only select repositories</b> y marca solo <b>Maury3a/temario</b>.</li><li>En <b>Permissions → Repository permissions</b> comprueba que <b>Contents</b> está en <b>Read and write</b> (Metadata aparece sola en lectura).</li><li>Pulsa <b>Generate token</b> y copia la clave que empieza por <code>github_pat_</code>. GitHub solo la enseña una vez.</li><li>Pégala aquí abajo y pulsa <b>Conectar</b>.</li></ol><p class="hint">La clave se queda solo en este navegador y solo sirve para este repositorio. Si la pierdes o caduca, repites estos pasos. Ojo: el repositorio es público, así que cualquiera que lo abra en GitHub podría leer los datos, aunque no cambiarlos.</p>${form}`, true);
  setTimeout(() => $('#f-token')?.focus(), 80);
}
function backupForm() {
  const kb = Math.max(1, Math.round(new Blob([JSON.stringify(S)]).size / 1024));
  const where = Store.mode === 'db' ? `Los datos se guardan en Claude y los ve todo el que abre TecnoTech (${kb} KB). La copia sirve para tener un respaldo propio.` : Store.mode === 'github' ? (Store.token ? `Los datos se guardan en GitHub (${kb} KB) y se ven igual en todos tus dispositivos. La copia sirve para tener un respaldo propio.` : `Este navegador no tiene la clave de GitHub: lo que cambies aquí se queda aquí (${kb} KB). Conecta la clave para sincronizar, o exporta una copia.`) : `Los datos se guardan solo en este navegador (${kb} KB). Exporta una copia de vez en cuando, o para llevarlos a otro equipo.`;
  modal(`${xBtn}<h2>Copia de seguridad</h2><p class="lead">${where} Importar una copia nunca borra nada: añade lo que falte y actualiza lo que coincida.</p><div class="form"><div class="bar-tools"><button class="btn pri" data-act="export">${icon('backup')} Descargar .json</button><button class="btn" data-act="copy-json">${icon('copy')} Copiar JSON</button></div><label class="field">Importar una copia (.json)<input type="file" id="f-impfile" accept=".json,application/json"></label><label class="field">…o pega el JSON<textarea id="f-impjson" placeholder='{"v":1, …}' style="min-height:110px"></textarea></label><div class="md-acts"><button type="button" class="btn ghost left" data-act="bin">${icon('bin')} Papelera</button><button class="btn" data-act="import-json">Importar y combinar</button></div></div>`);
}

/* ---------- Búsqueda (Ctrl+K) ---------- */
let palSel = 0;
function openSearch() {
  modal(`<div class="pal"><div class="pal-in">${icon('search')}<input id="pal-q" placeholder="Busca cursos, epígrafes, vídeos o notas" autocomplete="off" aria-label="Buscar" autofocus><button class="ib" data-close aria-label="Cerrar">${icon('x')}</button></div><div class="pal-res" id="pal-res"></div></div>`);
  renderPal('');
}
function renderPal(q) {
  const n = norm(q).trim(), out = [];
  const add = (grp, ic, title, sub, go, extra = '') => out.push({ grp, html: `<button data-go="${go}" ${extra}>${icon(ic)}<span><b>${esc(title)}</b><small>${esc(sub)}</small></span></button>` });
  if (!n) recent().slice(0, 6).forEach(c => add('Cursos recientes', 'grid', c.name, getM(c.masterId)?.name || '', 'curso-' + c.id));
  else {
    S.masters.forEach(m => { if (norm(m.name + ' ' + m.code).includes(n)) add('Másteres', 'grid', m.name, plural(S.courses.filter(c => c.masterId === m.id).length, 'curso', 'cursos'), 'master-' + m.id); });
    S.courses.forEach(c => {
      if (norm(`${c.name} ${c.code} ${c.prefix}`).includes(n)) add('Cursos', 'list', c.name, getM(c.masterId)?.name || '', 'curso-' + c.id);
      c.units.forEach(u => {
        if (norm(u.title).includes(n)) add('Índice', 'list', `${u.num}. ${u.title}`, c.name, 'curso-' + c.id, `data-tab="indice" data-flash="${u.id}"`);
        u.items.forEach(it => { if (norm(it.num + ' ' + it.title).includes(n)) add('Índice', 'tick', `${it.num} ${it.title}`, c.name, 'curso-' + c.id, `data-tab="indice" data-flash="${it.id}"`); });
      });
      c.videos.forEach(v => { if (norm(v.code + ' ' + v.title).includes(n)) add('Vídeos', 'video', `${v.code} · ${v.title}`, c.name, 'curso-' + c.id, `data-tab="videos" data-flash="${v.id}"`); });
      c.notes.forEach(no => { if (norm(no.text).includes(n)) add('Notas', 'note', no.text.slice(0, 90), c.name, 'curso-' + c.id, `data-flash="${no.id}"`); });
    });
    audits().forEach(a => { if (norm(a.title + ' ' + (a.file || '')).includes(n)) add('Auditorías', 'check', a.title, plural(incsOf(a.id).length, 'incidencia', 'incidencias'), 'auditoria-' + a.id); });
  }
  const order = ['Cursos recientes', 'Másteres', 'Cursos', 'Auditorías', 'Índice', 'Vídeos', 'Notas'];
  out.sort((a, b) => order.indexOf(a.grp) - order.indexOf(b.grp));
  const res = $('#pal-res');
  if (!res) return;
  let last = '';
  res.innerHTML = out.slice(0, 40).map(o => { const h = o.grp !== last ? `<h5>${o.grp}</h5>` : ''; last = o.grp; return h + o.html; }).join('') || '<p class="tiny" style="padding:12px">Sin resultados.</p>';
  palSel = 0; markPal();
}
function markPal() { const b = $$('#pal-res button'); b.forEach((x, i) => x.classList.toggle('sel', i === palSel)); b[palSel]?.scrollIntoView({ block: 'nearest' }); }

/* ---------- Importar índice en un curso ---------- */
function importInto(c, text, append) {
  const units = parseIndex(text);
  if (!units.length) { toast('No he encontrado temas en el texto'); return null; }
  if (append) c.units.push(...units);
  else {
    if (c.units.length) { snap(); toBin('indice', `Índice anterior de ${c.name} (${plural(c.units.length, 'tema', 'temas')})`, { units: c.units }, c); }
    const doneBy = new Set(c.units.flatMap(u => u.items.filter(i => i.done).map(i => norm(i.title))));
    const oldNum = Object.fromEntries(c.units.map(u => [u.id, u.num]));
    units.forEach(u => u.items.forEach(i => { if (doneBy.has(norm(i.title))) i.done = true; }));
    c.videos.forEach(v => { if (v.unitId && oldNum[v.unitId]) v.unitId = units.find(u => u.num === oldNum[v.unitId])?.id || ''; });
    c.units = units;
  }
  touch(c); persist(); ui.tab = 'indice'; ui.flash = 'sec-indice';
  return units;
}
const eduUrl = s => { s = String(s || '').trim(); if (/^\d{3,}$/.test(s)) return 'https://www.educallm.com/program/' + s; return /^https:\/\//i.test(s) ? s : ''; };
function newCourse(vals) {
  const c = { id: uid('c'), color: nextTaskColor(S.settings), code: '', words: '', deadline: '', modulo: '', top50: false, alcance: '', empresa: '', area: '', facultad: '', ruta: '', educallm: '', horas: '', aiVideos: 0, ...vals, units: [], status: 'curso', checklist: checklistFrom(S.settings.checklist), videos: [], notes: [], createdAt: Date.now(), updatedAt: Date.now() };
  S.courses.push(c);
  return c;
}
function resolveMaster(mid, newName) {
  if (!mid) return '';
  if (mid !== '__new' && getM(mid)) return mid;
  const m = { id: uid('m'), name: (newName || '').trim() || 'Máster sin nombre', code: '' };
  S.masters.push(m);
  return m.id;
}
const openCourse = c => { ui.keepTab = true; if (ui.route === 'curso' && ui.param === c.id) draw(true); else go('curso-' + c.id); };

/* ---------- Formularios ---------- */
const FORMS = {
  master(f, d) {
    const name = d.get('name').trim(); if (!name) return;
    const id = f.dataset.id, code = d.get('code').trim();
    if (id) { Object.assign(getM(id), { name, code }); toast('Máster actualizado'); }
    else { S.masters.push({ id: uid('m'), name, code }); toast('Máster creado'); }
    closeModal(); commit();
  },
  course(f, d) {
    const name = d.get('name').trim(); if (!name) return;
    const vals = { name, masterId: resolveMaster(d.get('master'), d.get('newMaster')), code: d.get('code').trim(), horas: d.get('horas') ? Math.max(0, +d.get('horas')) : '', words: d.get('horas') ? planTotal(+d.get('horas')).words : (d.get('words') ? +d.get('words') : ''), deadline: d.get('deadline') || '', status: d.get('status') === 'terminado' ? 'terminado' : 'curso', aiVideos: Math.max(0, Math.round(+d.get('aiVideos') || 0)), empresa: SCORM_EMP.includes(d.get('empresa')) ? d.get('empresa') : '', area: SCORM_AREAS.includes(d.get('area')) ? d.get('area') : '', facultad: SCORM_FAC.includes(d.get('facultad')) ? d.get('facultad') : '', ruta: d.get('ruta').trim(), educallm: eduUrl(d.get('educallm')), proyecto: addProyecto(d.get('proyecto') === '__new' ? d.get('newProyecto') : (d.get('proyecto') || '')), propietario: (d.get('propietario') || '').trim(), modulo: d.get('modulo').trim(), alcance: SCORM_ALC.includes(d.get('alcance')) ? d.get('alcance') : '', top50: !!d.get('top50') };
    const id = f.dataset.id;
    closeModal();
    if (id) { const c = getC(id); Object.assign(c, vals); touch(c); commit(); toast('Curso actualizado'); }
    else {
      const c = newCourse(vals), text = d.get('text') || '';
      c.status = vals.status;
      if (d.get('gen') && ui.genRes) { applyTaskExtras(c, ui.genRes); ui.genRes = null; }
      if (!d.get('tpl')) c.checklist = [];
      const units = text.trim() && parseIndex(text).length ? importInto(c, text, false) : [];
      persist(); ui.tab = 'indice'; openCourse(c);
      toast(units.length ? `Curso creado con el índice: ${countText(units)}` : 'Curso creado');
    }
  },
  import(f, d) {
    const text = d.get('text');
    if (!parseIndex(text).length) { toast('No he encontrado temas en el texto'); return; }
    let c = getC(d.get('course'));
    if (!c) {
      const name = (d.get('name') || '').trim();
      if (!name) { toast('Pon un nombre al curso'); $('#f-iname')?.focus(); return; }
      c = newCourse({ name, masterId: resolveMaster(d.get('master'), d.get('newMaster')) });
    }
    const hadUnits = c.units.length > 0, append = !!d.get('append');
    const units = importInto(c, text, append);
    closeModal();
    toast(`Índice montado: ${countText(units)}`, hadUnits && !append);
    openCourse(c);
  },
  video(f, d) {
    const id = f.dataset.id;
    const vals = { code: d.get('code').trim(), title: d.get('title').trim(), unitId: d.get('unit') || '', status: d.get('status'), url: d.get('url').trim(), duration: d.get('duration').trim(), notes: d.get('notes').trim() };
    if (!vals.title) return;
    if (id) { const r = findIn('videos', id); logVideo(r.c, r.x.status, vals.status); Object.assign(r.x, vals); touch(r.c); }
    else { const c = getC(d.get('course')); c.videos.push({ id: uid('v'), ...vals }); if (vals.status !== 'pendiente') logAct('v', c.id); touch(c); }
    closeModal(); commit(); toast(id ? 'Vídeo actualizado' : 'Vídeo añadido');
  },
  async token(f, d) {
    const btn = $('#f-token-go'), msg = $('#f-token-msg');
    const say = (t, bad) => { if (msg) { msg.textContent = t; msg.classList.toggle('bad', !!bad); } };
    if (btn) btn.disabled = true;
    say('Comprobando la clave con GitHub…');
    const r = await Store.connect(d.get('token'));
    if (btn) btn.disabled = false;
    if (!r.ok) {
      say(r.why === 'formato' ? 'Eso no parece una clave de GitHub: tiene que empezar por github_pat_.' : r.why === 'permiso' ? 'GitHub no deja escribir con esa clave. Revisa que sea de la cuenta Maury3a, que hayas elegido el repositorio temario y que Contents esté en «Read and write».' : 'No he podido hablar con GitHub. Comprueba la conexión y vuelve a intentarlo.', true);
      return;
    }
    closeModal();
    toast('Clave conectada: este navegador ya se sincroniza');
    await ghSync();
  },
  settings(f, d) {
    Object.assign(S.profile, { name: d.get('name').trim() || 'Sin nombre', role: d.get('role').trim(), app: d.get('app').trim() || 'Temario' });
    S.settings.checklist = d.get('checklist').split('\n').map(s => s.trim()).filter(Boolean);
    S.settings.intro = !!d.get('intro');
    closeModal(); commit(); toast('Ajustes guardados');
  }
};

/* ---------- Copias, foto ---------- */
async function copyText(txt, msg) {
  try { await navigator.clipboard.writeText(txt); toast(msg); }
  catch (e) {
    const ta = document.createElement('textarea');
    ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(msg); } catch (_) { toast('No se ha podido copiar'); }
    ta.remove();
  }
}
async function downloadJSON() {
  const data = JSON.stringify(S, null, 2), filename = `temario-${ymd()}.json`;
  if (dlCap) {
    try { const d = await dlCap; if (d) { await d.save({ filename, data }); toast('Copia descargada'); return; } }
    catch (e) { toast('No se ha podido descargar; usa «Copiar JSON»'); return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  toast('Copia descargada');
}
function applyImport(txt) {
  let obj;
  try { obj = JSON.parse(txt); } catch (e) { toast('El JSON no es válido'); return; }
  if (!obj || !Array.isArray(obj.courses) || !Array.isArray(obj.masters)) { toast('No parece una copia de TecnoTech'); return; }
  ask('Importar copia', `Se añadirán los másteres, cursos y eventos de la copia (${plural(obj.courses.length, 'curso', 'cursos')}). Los que ya existan se actualizarán con la versión de la copia. No se borra nada.`, 'Importar', () => {
    snap();
    const m = migrate(obj);
    for (const k of ['masters', 'courses', 'events']) m[k].forEach(o => { const i = S[k].findIndex(x => x.id === o.id); if (i >= 0) S[k][i] = o; else S[k].push(o); });
    commit(true); toast('Copia importada', true);
  });
}
function loadPhoto(file) {
  if (!file) return;
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => {
    const s = 192, cv = document.createElement('canvas'); cv.width = cv.height = s;
    const k = Math.max(s / img.width, s / img.height), w = img.width * k, h = img.height * k;
    cv.getContext('2d').drawImage(img, (s - w) / 2, (s - h) / 2, w, h);
    S.profile.photo = cv.toDataURL('image/jpeg', .85);
    URL.revokeObjectURL(url); persist(); draw(false);
    const ph = $('#f-ph'); if (ph) ph.innerHTML = `<img src="${S.profile.photo}" alt="">`;
  };
  img.onerror = () => toast('No se ha podido leer la imagen');
  img.src = url;
}

/* ---------- Acciones ---------- */
const flip = (row, on) => { row.classList.toggle('on', on); row.classList.toggle('done', on); };
const ACTS = {
  menu() { document.body.classList.toggle('menu-open'); },
  search: openSearch,
  bell: toggleBell,
  settings: settingsForm,
  backup: backupForm,
  undo,
  import: (t, id) => importForm(id || ''),
  'new-master': () => masterForm(),
  'edit-master': (t, id) => masterForm(getM(id)),
  'del-master': (t, id) => {
    const m = getM(id), n = S.courses.filter(c => c.masterId === id).length;
    ask('Eliminar máster', (n ? `«${m.name}» y sus ${plural(n, 'curso', 'cursos')} irán a la papelera.` : `«${m.name}» irá a la papelera.`) + ' Puedes restaurarlo cuando quieras.', 'Mover a la papelera', () => {
      snap();
      const gone = new Set(S.courses.filter(c => c.masterId === id).map(c => c.id));
      toBin('master', m.name, { master: m, courses: S.courses.filter(c => gone.has(c.id)), events: S.events.filter(e => gone.has(e.courseId)) });
      S.masters = S.masters.filter(x => x.id !== id);
      S.courses = S.courses.filter(c => !gone.has(c.id));
      S.events = S.events.filter(e => !gone.has(e.courseId));
      commit(); toast('Máster enviado a la papelera', true);
    });
  },
  'new-course': (t, id) => genForm(id),
  'gen-own': (t, id) => {
    ui.genOwn = id === 'si' ? 'si' : 'no';
    $('#gen-own-si').classList.toggle('on', ui.genOwn === 'si'); $('#gen-own-no').classList.toggle('on', ui.genOwn === 'no');
    $('#gen-own-w').hidden = ui.genOwn !== 'si'; $('#gen-own-h').hidden = ui.genOwn === 'si';
    if (ui.genOwn === 'si') $('#gen-own-in').focus();
  },
  'gen-manual': () => courseForm(null, ui.genMid),
  'gen-review': () => {
    const r = ui.genRes; if (!r || !r.ok) return;
    const v = r.vals, mid = r.masterId || (r.masterName ? '__new' : '');
    courseForm(null, ui.genMid, { ...v, propietario: genOwner(), masterId: mid, newMaster: r.masterId ? '' : r.masterName, words: v.horas !== '' ? planTotal(+v.horas).words : '' });
  },
  'gen-create': () => {
    const r = ui.genRes; if (!r || !r.ok || !r.vals.name) return;
    const c = courseFromTask(r, ui.genMid, genOwner()); ui.genRes = null;
    closeModal(); persist(); ui.tab = 'indice'; openCourse(c);
    toast(`Curso «${c.name}» creado con los datos de la tarea`);
  },
  'hw-tab': (t, id) => { ui.hw = id; draw(false); },
  hmm: (t, id) => { ui.hmm = +id === 0 ? 0 : ui.hmm + +id; ui.hmd = null; draw(false); },
  hmday: (t, id) => { ui.hmd = id; draw(false); },
  'cp-ck': (t, id) => { const r = findIn('checklist', id); r.x.done = !r.x.done; r.x.doneAt = r.x.done ? Date.now() : null; logAct('c', r.c.id, r.x.done); cpDone(r.c); },
  'cp-item': (t, id) => { const f = findItem(id); f.it.done = !f.it.done; logAct('e', f.c.id, f.it.done); cpDone(f.c); },
  'cp-vst': (t, id) => { const r = findIn('videos', id), old = r.x.status; r.x.status = VIDEO_STATES[(VIDEO_STATES.indexOf(old) + 1) % VIDEO_STATES.length]; logVideo(r.c, old, r.x.status); cpDone(r.c); },
  'cp-ai': (t, id) => { const c = getC(ui.cpId); c.aiVideos = Math.max(0, (+c.aiVideos || 0) + +id); cpDone(c); },
  'cp-template': () => { const c = getC(ui.cpId); c.checklist.push(...checklistFrom(S.settings.checklist)); cpDone(c); },
  'cp-note': () => cpAdd('note'),
  'cp-tab': (t, id) => { ui.cpTab = id; cpRender(); },
  'cp-focus': (t, id) => { const d = t.closest('details'); if (d) { d.open = true; ui.cpOpen[d.dataset.k] = true; } setTimeout(() => $(`#tp [data-cpin=${id}]`)?.focus(), 30); },
  'cp-copy': (t, id) => copyText(location.href.split('#')[0] + '#curso-' + id, 'Enlace del curso copiado'),
  'cp-pin': (t, id) => { ACTS['pin-note'](t, id); cpRender(); },
  'cp-delnote': (t, id) => { ACTS['del-note'](t, id); cpRender(); },
  'open-course': (t, id) => openCoursePanel(id),
  'go-course': (t, id) => { tpClose(); go('curso-' + id); },
  'cp-status': (t, id) => { ACTS['toggle-status'](t, id); cpRender(); },
  hr: (t, id) => { ui.hr = +id; draw(false); },
  'sync-help': () => syncForm(),
  'sync-off': () => { ask('Quitar la clave', 'Este navegador dejará de sincronizarse con GitHub. Los datos que ya están en GitHub no se tocan y puedes volver a conectar la clave cuando quieras.', 'Quitar clave', () => { Store.disconnect(); closeModal(); toast('Clave quitada de este navegador'); }); },
  'mv-toggle': (t, id) => { const el = t.closest('.mv'); const on = !el.classList.contains('open'); el.classList.toggle('open', on); t.setAttribute('aria-expanded', on); if (on) ui.mvOpen.add(id); else ui.mvOpen.delete(id); },
  'mv-copy': (t, id) => {
    const cs = id === 'none' ? S.courses.filter(c => !getM(c.masterId)) : S.courses.filter(c => c.masterId === id);
    const rows = cs.flatMap(c => c.videos.map(v => `${v.code || ''}\t${v.title}\t${c.name}`));
    if (rows.length) copyText(rows.join('\n'), `${plural(rows.length, 'vídeo copiado', 'vídeos copiados')} (código, nombre y curso)`);
  },
  'edit-course': (t, id) => courseForm(getC(id)),
  'scorm': (t, id) => scormForm(getC(id)),
  'claude-prompt': (t, id) => promptForm(getC(id)),
  'copy-index': (t, id) => { const c = getC(id); if (!c.units.length) { toast('Este curso aún no tiene índice'); return; } copyText(indexText(c), 'Índice copiado'); },
  'copy-field': (t, id) => {
    const el = document.getElementById(id); if (!el) return;
    const v = el.tagName === 'SELECT' ? (el.value && el.value !== '__new' ? el.value : (id === 'sc-emp' ? 'Sin empresa vinculada' : '')) : el.value.trim();
    if (!v) { toast('Este campo está vacío'); el.focus(); return; }
    copyText(v, 'Copiado: ' + (v.length > 46 ? v.slice(0, 44) + '…' : v));
  },
  'del-course': (t, id) => {
    const c = getC(id);
    ask('Eliminar curso', `«${c.name}» irá a la papelera con su índice, checklist, vídeos y notas. Puedes restaurarlo cuando quieras.`, 'Mover a la papelera', () => {
      snap();
      toBin('curso', c.name, { course: c, events: S.events.filter(e => e.courseId === id) }, c);
      S.courses = S.courses.filter(x => x.id !== id);
      S.events = S.events.filter(e => e.courseId !== id);
      persist(); toast('Curso enviado a la papelera', true);
      if (ui.route === 'curso') go('masteres'); else draw(false);
    });
  },
  tab: (t, id) => { ui.tab = id; draw(false); $('#pane')?.classList.add('pop'); },
  'fold-sec': (t, k) => {
    const key = ui.param + ':' + k, sec = document.getElementById('sec-' + k), set = ui.fold;
    if (set.has(key)) set.delete(key); else set.add(key);
    const f = secFolded(ui.param, k); sec?.classList.toggle('fold', f); t.setAttribute('aria-expanded', String(!f)); saveFold();
  },
  cjump: (t, id) => {
    const key = ui.param + ':' + id.replace('sec-', '');
    const k0 = id.replace('sec-', '');
    if (secFolded(ui.param, k0)) { ui.fold.delete(key); document.getElementById(id)?.classList.remove('fold'); document.querySelector(`#${id} .sec-tg`)?.setAttribute('aria-expanded', 'true'); saveFold(); }
    const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); },
  'toggle-unit': (t, id) => {
    if (ui.shut.has(id)) ui.shut.delete(id); else ui.shut.add(id);
    document.getElementById('row-' + id)?.classList.toggle('shut', ui.shut.has(id));
    t.setAttribute('aria-expanded', String(!ui.shut.has(id)));
  },
  'fold-all': () => {
    const c = getC(ui.param), all = c.units.every(u => ui.shut.has(u.id));
    c.units.forEach(u => { if (all) ui.shut.delete(u.id); else ui.shut.add(u.id); document.getElementById('row-' + u.id)?.classList.toggle('shut', !all); });
    $('#fold-btn').textContent = all ? 'Contraer todo' : 'Expandir todo';
  },
  'add-unit': () => {
    const c = getC(ui.param), n = c.units.length + 1, u = { id: uid('u'), num: String(n), title: `Tema ${n}`, items: [] };
    c.units.push(u); touch(c); ui.flash = u.id; commit();
    setTimeout(() => { const ed = $(`[data-edit="unit"][data-id="${u.id}"]`); if (ed) { ed.focus(); document.getSelection().selectAllChildren(ed); } }, 450);
  },
  'del-unit': (t, id) => {
    const f = findUnit(id);
    const run = () => { snap(); toBin('tema', `${f.u.num}. ${f.u.title}`, { unit: f.u, idx: f.c.units.indexOf(f.u) }, f.c); f.c.units = f.c.units.filter(u => u.id !== id); touch(f.c); commit(); toast('Tema enviado a la papelera', true); };
    if (f.u.items.length) ask('Eliminar tema', `«${f.u.title}» irá a la papelera con ${plural(f.u.items.length, 'epígrafe', 'epígrafes')}.`, 'Mover a la papelera', run); else run();
  },
  'toggle-item': (t, id) => { const f = findItem(id); f.it.done = !f.it.done; logAct('e', f.c.id, f.it.done); touch(f.c); flip(t.closest('.it'), f.it.done); t.setAttribute('aria-pressed', f.it.done); persist(); later(); },
  'del-item': (t, id) => { const f = findItem(id); snap(); toBin('epigrafe', `${f.it.num} ${f.it.title}`, { item: f.it, unitId: f.u.id, idx: f.u.items.indexOf(f.it) }, f.c); f.u.items = f.u.items.filter(i => i.id !== id); touch(f.c); commit(); toast('Epígrafe enviado a la papelera', true); },
  'add-item': (t, id) => {
    const v = t.value.trim(); if (!v) return;
    const f = findUnit(id), m = v.match(/^(\d+(?:\.\d+)+)\.?\s+(.+)$/);
    const n2 = f.u.items.filter(i => i.level !== 3).length + 1;
    f.u.items.push(m ? { id: uid('e'), num: m[1], title: m[2], level: m[1].split('.').length >= 3 ? 3 : 2, done: false } : { id: uid('e'), num: `${f.u.num}.${n2}`, title: v, level: 2, done: false });
    touch(f.c); t.value = ''; commit();
  },
  'toggle-check': (t, id) => {
    const r = findIn('checklist', id); r.x.done = !r.x.done; r.x.doneAt = r.x.done ? Date.now() : null;
    logAct('c', r.c.id, r.x.done); touch(r.c);
    const row = t.closest('.it'); flip(row, r.x.done); persist();
    if (ui.route === 'pendientes') { setTimeout(() => row.classList.add('gone'), 260); later(720); } else later();
  },
  'toggle-status': (t, id) => { const c = getC(id); c.status = c.status === 'terminado' ? 'curso' : 'terminado'; touch(c); commit(); toast(c.status === 'terminado' ? 'Curso marcado como terminado' : 'Curso reabierto'); },
  'ai-step': (t, id) => { const c = getC(ui.param); c.aiVideos = Math.max(0, (+c.aiVideos || 0) + +id); touch(c); commit(); },
  'del-check': (t, id) => { const r = findIn('checklist', id); snap(); toBin('tarea', r.x.text, { item: r.x, idx: r.c.checklist.indexOf(r.x) }, r.c); r.c.checklist = r.c.checklist.filter(k => k.id !== id); touch(r.c); commit(); toast('Tarea enviada a la papelera', true); },
  'add-check': t => { const v = t.value.trim(); if (!v) return; const c = getC(ui.param); c.checklist.push(...checklistFrom([v])); touch(c); t.value = ''; commit(); },
  'apply-template': () => {
    const c = getC(ui.param), have = new Set(c.checklist.map(k => norm(k.text))), add = checklistFrom(S.settings.checklist).filter(k => !have.has(norm(k.text)));
    if (!add.length) { toast('La checklist ya tiene todas las tareas de la plantilla'); return; }
    c.checklist.push(...add);
    touch(c); commit(); toast(plural(add.length, 'tarea añadida', 'tareas añadidas'));
  },
  'add-video': () => {
    const c = getC(ui.param), ti = $(`#vt-${c.id}`), title = ti.value.trim();
    if (!title) { ti.focus(); return; }
    const v = { id: uid('v'), code: $(`#vc-${c.id}`).value.trim(), title, unitId: '', status: 'pendiente', url: '', duration: '', notes: '' };
    c.videos.push(v); touch(c); ui.flash = v.id; commit();
    $(`#vt-${c.id}`)?.focus();
  },
  'new-video': (t, id) => videoForm(null, id),
  'edit-video': (t, id) => videoForm(findIn('videos', id).x),
  'del-video': (t, id) => { const r = findIn('videos', id); snap(); toBin('video', `${r.x.code || 'Sin código'} · ${r.x.title}`, { item: r.x, idx: r.c.videos.indexOf(r.x) }, r.c); r.c.videos = r.c.videos.filter(v => v.id !== id); touch(r.c); closeModal(); commit(); toast('Vídeo enviado a la papelera', true); },
  'cycle-video': (t, id) => {
    const r = findIn('videos', id), old = r.x.status;
    r.x.status = VIDEO_STATES[(VIDEO_STATES.indexOf(old) + 1) % VIDEO_STATES.length];
    logVideo(r.c, old, r.x.status); touch(r.c);
    t.className = 'st ' + r.x.status; t.textContent = VIDEO_LABEL[r.x.status];
    persist(); later(600);
  },
  'copy-code': (t, id) => { const r = findIn('videos', id); if (r.x.code) copyText(r.x.code, `Código ${r.x.code} copiado`); },
  'add-note': () => {
    const ta = $('#note-in'), v = ta.value.trim(); if (!v) { ta.focus(); return; }
    const c = getC(ta.dataset.cid), n = { id: uid('n'), text: v, at: Date.now(), pin: false };
    c.notes.push(n); logAct('n', c.id); touch(c); ui.flash = n.id; ta.value = ''; commit();
    $('#note-in')?.focus();
  },
  'add-note2': () => {
    const ta = $('#nn-text'), v = ta.value.trim(); if (!v) { ta.focus(); return; }
    const c = getC($('#nn-course').value), n = { id: uid('n'), text: v, at: Date.now(), pin: false };
    ui.nc = c.id; c.notes.push(n); logAct('n', c.id); touch(c); ui.flash = n.id; ta.value = ''; commit();
  },
  'pin-note': (t, id) => { const r = findIn('notes', id); r.x.pin = !r.x.pin; commit(); toast(r.x.pin ? 'Nota fijada' : 'Nota desfijada'); },
  'del-note': (t, id) => { const r = findIn('notes', id); snap(); toBin('nota', r.x.text, { item: r.x }, r.c); r.c.notes = r.c.notes.filter(n => n.id !== id); commit(); toast('Nota enviada a la papelera', true); },
  'new-task': t => newTask({ date: t.dataset.date || '', courseId: t.dataset.cid || (ui.route === 'curso' ? ui.param : ''), start: t.dataset.start || '', end: t.dataset.end || '' }),
  'open-task': (t, id) => { $('#bell-pop').hidden = true; openTask(id); },
  'toggle-task': (t, id) => toggleTask(id),
  'cal-pop': (t, id) => { ui.pop = ui.pop === id ? null : id; $$('.wk-pop').forEach(p => { p.hidden = p.id !== 'pop-' + ui.pop; }); $$('[data-act=cal-pop]').forEach(b => b.classList.toggle('on', b.dataset.id === ui.pop)); },
  'cf-clear': () => { ui.cf = { course: '', status: 'all', who: '' }; draw(false); },
  'tp-close': () => tpClose(),
  'tp-next': () => { const k = curTask(); if (!k) return; const i = SECTIONS.indexOf(k.section); tpSection(SECTIONS[(i + 1) % SECTIONS.length]); },
  'tp-done': () => { const t = curTask(); if (t) toggleTask(t.id); },
  'tp-expand': () => $('#tp').classList.toggle('wide'),
  'tp-link': () => { const t = curTask(); if (!t || ui.tpDraft) { toast('Escribe primero el título de la tarea'); return; } copyText(`${location.href.split('#')[0]}#tarea-${t.id}`, 'Enlace de la tarea copiado'); },
  'tp-like': () => { const t = curTask(); if (!t) return; tpSet({ liked: !t.liked }); tpRender(); },
  'tp-more': () => { ui.tpMore = !ui.tpMore; const m = $('#tp .tp-menu'); if (m) m.hidden = !ui.tpMore; },
  'tp-dup': () => { const t = curTask(); if (!t || ui.tpDraft) return; const c = { ...JSON.parse(JSON.stringify(t)), id: uid('ev'), title: t.title + ' (copia)', done: false, doneAt: 0, comments: [], liked: false, created: Date.now(), color: nextTaskColor(S.settings) }; S.events.push(c); persist(); ui.tpMore = false; openTask(c.id); draw(false); toast('Tarea duplicada'); },
  'tp-del': () => { const t = curTask(); if (!t) return; if (ui.tpDraft) { tpClose(); return; } snap(); toBin('evento', t.title, { item: t }, getC(t.courseId)); S.events = S.events.filter(e => e.id !== t.id); tpClose(); commit(); toast('Tarea enviada a la papelera', true); },
  'tp-clear-date': () => { tpSet({ date: '', start: '', end: '' }, 'draw'); tpRender(); },
  'tp-clear-who': () => { tpSet({ assignee: '' }); tpRender(); },
  'tp-focus-who': () => $('#tp-who')?.focus(),
  'tp-add-time': () => { const t = curTask(); if (!t) return; tpSet({ start: '09:00', end: '10:00' }, 'draw'); tpRender(); },
  'tp-clear-time': () => { tpSet({ start: '', end: '' }, 'draw'); tpRender(); },
  'tp-sub-add': t => { const v = t.value.trim(); if (!v) return; const k = curTask(); if (!k) return; if (ui.tpDraft && !k.title.trim()) { toast('Escribe primero el título de la tarea'); return; } k.subs.push({ id: uid('s'), title: v, done: false }); tpSet({}); tpRender(); $('#tp-sub-in')?.focus(); },
  'tp-sub': (t, id) => { const k = curTask(); const s = k?.subs.find(x => x.id === id); if (!s) return; s.done = !s.done; tpSet({}); tpRender(); },
  'tp-sub-del': (t, id) => { const k = curTask(); if (!k) return; k.subs = k.subs.filter(x => x.id !== id); tpSet({}); tpRender(); },
  'tp-comment': () => { const k = curTask(), inp = $('#tp-cm'); const v = inp?.value.trim(); if (!k || !v) return; if (ui.tpDraft && !k.title.trim()) { toast('Escribe primero el título de la tarea'); return; } k.comments.push({ id: uid('cm'), by: S.profile.name || 'Yo', at: Date.now(), text: v }); tpSet({}); tpRender(); $('#tp-cm')?.focus(); },
  'tp-cm-del': (t, id) => { const k = curTask(); if (!k) return; k.comments = k.comments.filter(x => x.id !== id); tpSet({}); tpRender(); },
  'del-event': (t, id) => { snap(); const ev = S.events.find(e => e.id === id); if (ev) toBin('evento', ev.title, { item: ev }, getC(ev.courseId)); S.events = S.events.filter(e => e.id !== id); closeModal(); commit(); toast('Evento enviado a la papelera', true); },
  week: (t, id) => { const n = +id, v = ui.calView; if (n === 0) { ui.week = 0; ui.cm = 0; } else if (v === 'mes') ui.cm += n; else if (v === 'bisemana') ui.week += 2 * n; else ui.week += n; ui.mini = null; draw(false); replay('.ev'); },
  'cal-view': (t, id) => { const prev = ui.calView; if (id === prev) return; const t0 = new Date(); if (id === 'mes') { const d = addDays(weekStart(ui.week), 3); ui.cm = (d.getFullYear() - t0.getFullYear()) * 12 + d.getMonth() - t0.getMonth(); } else if (prev === 'mes') { ui.week = ui.cm === 0 ? 0 : weeksFrom(monthBase()); } ui.calView = id; try { localStorage.setItem('tt.calview', id); } catch (e) { /* sin almacenamiento */ } ui.mini = null; draw(false); replay('.ev'); },
  'mc-day': (t, id) => { calFocus(parseYmd(id)); ui.calView = 'semana'; try { localStorage.setItem('tt.calview', 'semana'); } catch (e) { /* sin almacenamiento */ } draw(false); replay('.ev'); },
  theme: () => { setTheme(curTheme() === 'dark' ? 'light' : 'dark'); },
  mini: (t, id) => { const b = miniBase(); ui.mini = new Date(b.getFullYear(), b.getMonth() + +id, 1); draw(false); },
  'mini-day': (t, id) => { const d = parseYmd(id); calFocus(d); ui.mini = new Date(d.getFullYear(), d.getMonth(), 1); if (ui.route !== 'calendario') go('calendario'); else { draw(false); replay('.ev'); } },
  'act-nav': (t, id) => { ui.act = Math.max(0, ui.act + +id); draw(false); replay('.seg'); },
  'up-more': () => { ui.upMore = !ui.upMore; draw(false); },
  vfilter: (t, id) => { ui.vf = id; draw(false); replay('.vr.li'); },
  'scroll-masters': () => $('#all-masters')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }),
  'paste-apply': () => { const c = getC(ui.param), units = importInto(c, $('#paste-in').value, false); if (units) { draw(true); toast(`Índice montado: ${countText(units)}`); } },
  export: downloadJSON,
  'copy-json': () => copyText(JSON.stringify(S, null, 2), 'JSON copiado'),
  'import-json': () => { const txt = $('#f-impjson').value.trim(); if (!txt) { toast('Pega el JSON o elige un archivo'); return; } applyImport(txt); },
  'rm-photo': () => { S.profile.photo = ''; persist(); draw(false); settingsForm(); }
};

/* ---------- Bosque de la cabecera ---------- */
function fogSvg(W, H, seed) {
  let sd = seed;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const k = H / 1000, r = v => Math.round(v);
  const pine = (x, base, h, w, T) => {
    const top = base - h, step = h / T, pts = [];
    for (let t = 1; t <= T; t++) { const ww = w / 2 * (.1 + .9 * t / T) * (.82 + rnd() * .36), y = top + step * t; pts.push([ww, y]); if (t < T) pts.push([ww * (.38 + rnd() * .12), y - step * .2]); }
    const tw = Math.max(2, w * .05);
    return `M${r(x)} ${r(top)}` + pts.map(([dx, y]) => `L${r(x + dx)} ${r(y)}`).join('') + `L${r(x + tw)} ${r(base)}L${r(x - tw)} ${r(base)}` + pts.slice().reverse().map(([dx, y]) => `L${r(x - dx)} ${r(y)}`).join('') + 'Z';
  };
  const layer = (n, b0, b1, h0, h1, ratio, T, fill, blur, edge) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      let x = (i + rnd()) * (W / n);
      if (edge) x = rnd() < .5 ? rnd() * W * .28 : W - rnd() * W * .28;
      const h = (h0 + rnd() * (h1 - h0)) * k;
      d += pine(x, (b0 + rnd() * (b1 - b0)) * k, h, h * ratio * (.85 + rnd() * .3), T);
    }
    return `<path d="${d}" fill="${fill}"${blur ? ` filter="url(#b${String(blur).replace('.', '')})"` : ''}/>`;
  };
  const fog = (y0, y1, o) => `<rect x="0" y="${r(y0 * k)}" width="${W}" height="${r((y1 - y0) * k)}" fill="url(#fg)" opacity="${o}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1ef"/><stop offset=".55" stop-color="#c7d2cc"/><stop offset="1" stop-color="#9fb0a8"/></linearGradient><linearGradient id="fg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f6f5" stop-opacity="0"/><stop offset=".5" stop-color="#f4f6f5" stop-opacity="1"/><stop offset="1" stop-color="#f4f6f5" stop-opacity="0"/></linearGradient><filter id="b3"><feGaussianBlur stdDeviation="${(3 * k + .6).toFixed(1)}"/></filter><filter id="b2"><feGaussianBlur stdDeviation="${(2 * k + .4).toFixed(1)}"/></filter><filter id="b1"><feGaussianBlur stdDeviation="${(1 * k + .2).toFixed(1)}"/></filter></defs><rect width="${W}" height="${H}" fill="url(#sky)"/>${layer(48, 560, 600, 180, 300, .3, 5, '#b3c1ba', 3)}${fog(380, 720, .6)}${layer(38, 680, 720, 260, 380, .3, 6, '#91a49b', 2)}${fog(520, 820, .45)}${layer(30, 830, 870, 360, 520, .29, 8, '#66796f', 1)}${fog(680, 940, .3)}${layer(20, 1000, 1040, 520, 760, .28, 10, '#3d5249', 0)}${layer(7, 1060, 1080, 820, 1000, .27, 11, '#24372f', 0, true)}<rect width="${W}" height="${r(460 * k)}" fill="url(#fg)" opacity=".35"/></svg>`;
}
function forest() { return fogSvg(1600, 420, 11); }
function setFog() {
  try { document.documentElement.style.setProperty('--fog', `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(fogSvg(1600, 1000, 29))}")`); } catch (e) { /* sin fondo */ }
}

/* ---------- Datos compartidos: sincronización ---------- */
let drawWanted = false, rdT = 0;
function busyEditing() {
  const a = document.activeElement;
  return !!a && a !== document.body && (a.isContentEditable || a.matches('input:not([type=file]):not([type=checkbox]), textarea')) && !!a.closest('#view, #right');
}
function scheduleRedraw() {
  clearTimeout(rdT);
  rdT = setTimeout(() => { if (busyEditing()) { drawWanted = true; return; } drawWanted = false; draw(false); }, 350);
}
function applyRemote(ch) {
  for (const { col, id, data } of ch) {
    if (col === 'meta') { const m = migrate({ ...S, profile: data.profile, settings: data.settings }); S.profile = m.profile; S.settings = m.settings; continue; }
    if (col === 'log') { S.log = S.log.filter(l => String(l.d).slice(0, 7) !== id).concat(data.entries || []).sort((a, b) => a.t - b.t); continue; }
    const arr = S[col]; if (!arr) continue;
    const i = arr.findIndex(o => o.id === id);
    if (data._del) { if (i >= 0) arr.splice(i, 1); continue; }
    const o = col === 'courses' ? migrate({ courses: [data] }).courses[0] : data;
    if (i >= 0) arr[i] = o; else arr.push(o);
  }
  if (ui.route === 'curso' && !getC(ui.param)) { go('masteres'); return; }
  scheduleRedraw();
}
const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new?name=TecnoTech&description=Sincronizar+TecnoTech&target_name=Maury3a&expires_in=365&contents=write';
function renderSync(st) {
  const el = $('#sync'); if (!el) return;
  let t, tip, cls = '', msg = '';
  if (st.mode === 'connecting') { t = 'Conectando…'; tip = 'Cargando los datos compartidos'; }
  else if (st.mode === 'github') {
    if (st.tokenBad) { t = 'Clave no válida'; tip = 'GitHub no acepta la clave de este navegador'; cls = 'bad'; msg = `${icon('alert')}<span><b>La clave de GitHub de este navegador no funciona.</b> Ha caducado, se ha revocado o no tiene permiso para escribir. Mientras tanto, lo que cambies aquí no se sincroniza.</span><button class="btn sm mint" data-act="sync-help">Poner una clave nueva</button>`; }
    else if (!st.token) { t = 'Sin sincronizar'; tip = 'Este navegador no tiene la clave de GitHub: los cambios no llegan a otros dispositivos'; cls = 'warn'; msg = `${icon('alert')}<span><b>Este navegador no está sincronizado.</b> Lo que cambies aquí no llegará a tus otros dispositivos hasta que conectes la clave de GitHub (se hace una sola vez).</span><button class="btn sm mint" data-act="sync-help">Conectar la clave</button>`; }
    else if (st.pending) { t = 'Guardando…'; tip = 'Subiendo los cambios a GitHub'; }
    else if (st.failed) { t = st.offline ? 'Sin conexión' : 'Sin guardar'; tip = 'El último cambio no se ha podido subir a GitHub; se reintenta solo'; cls = 'bad'; }
    else { t = 'Sincronizado'; tip = 'Guardado en GitHub (Maury3a/temario): lo ves igual en todos tus dispositivos'; cls = 'ok'; }
  }
  else if (st.mode === 'db') { msg = `${icon('alert')}<span><b>Versión dentro de Claude.</b> Sus datos son aparte de los de la web principal, <a href="https://maury3a.github.io/temario/" target="_blank" rel="noopener">maury3a.github.io/temario</a>, que es la que se sincroniza con GitHub.</span>`; }
  if (st.mode === 'db') { if (!st.writable) { t = 'Solo lectura'; tip = 'Puedes verlo todo; para editar necesitas permiso de Colaborador'; cls = 'warn'; } else if (st.pending) { t = 'Guardando…'; tip = 'Guardando los cambios para todo el equipo'; } else if (st.failed) { t = 'Sin guardar'; tip = 'El último cambio no se ha podido guardar; vuelve a intentarlo'; cls = 'bad'; } else { t = 'Guardado'; tip = 'Guardado en Claude: lo ve todo el que abre TecnoTech'; cls = 'ok'; } }
  else if (st.mode === 'github') { /* ya resuelto arriba */ }
  else if (st.mode === 'local') { t = 'En este navegador'; tip = 'Fuera de Claude los datos solo se guardan en este navegador'; cls = 'warn'; }
  el.className = 'sync ' + cls; el.textContent = t || ''; el.title = tip || '';
  const bar = $('#syncbar');
  if (bar) { const key = msg; if (bar.dataset.k !== key) { bar.dataset.k = key; bar.innerHTML = msg; } bar.hidden = !msg; bar.className = 'syncbar' + (cls === 'bad' ? ' bad' : st.mode === 'db' ? ' info' : ''); }
  const fm = $('#sf-mode'); if (fm) fm.textContent = st.mode === 'db' ? 'Datos en Claude · nada se borra: lo eliminado va a la papelera' : st.mode === 'github' ? 'Datos en GitHub · nada se borra: lo eliminado va a la papelera' : 'Nada se borra: lo eliminado va a la papelera';
}
/* Primera lectura (y cada vez que se conecta una clave): GitHub manda, salvo lo que este navegador tenga sin subir */
async function ghSync() {
  try {
    const remote = await Store.loadAll(S);
    if (remote) {
      S = migrate(remote);
      if (ui.route === 'curso' && !getC(ui.param)) location.hash = 'masteres';
      draw(false); persist();
    } else if (Store.token) {
      if (await Store.seed(S)) toast('Tus cursos ya están en GitHub: se verán igual en todos tus dispositivos');
    }
    return true;
  } catch (e) { console.warn('[TecnoTech] carga', e); toast('No se ha podido leer GitHub; trabajas con la copia de este navegador'); return false; }
}
async function bootStore() {
  const { mode } = await Store.init({ onRemote: applyRemote, onStatus: renderSync });
  if (mode === 'github') { await ghSync(); Store.subscribe(); }
  if (mode === 'db') {
    try {
      const remote = await Store.loadAll();
      if (remote) {
        S = migrate(remote);
        if (ui.route === 'curso' && !getC(ui.param)) location.hash = 'masteres';
        draw(false);
        persist();
      } else if (Store.writable) {
        if (await Store.seed(S)) toast('Tus cursos ya se guardan en Claude para todo el equipo');
      }
      Store.subscribe();
    } catch (e) { console.warn('[TecnoTech] carga', e); toast('No se han podido cargar los datos compartidos'); }
  }
  Store.watch('auditorias', docs => { if (!docs) return; AU.list = docs; AU.ready = true; onAuditData(); });
  Store.watch('incidencias', docs => { if (!docs) return; AU.incs = docs; AU.incsReady = true; onAuditData(); });
  draw(false);
}

/* ---------- Papelera ---------- */
async function binForm() {
  modal(`${xBtn}<h2>Papelera</h2><p class="lead">Aquí está todo lo que se ha eliminado. Nada se borra para siempre: restaura lo que necesites.</p><div class="binl" id="binl"><p class="tiny">Cargando…</p></div>`, true);
  let items = [];
  try { items = await Store.list('papelera'); } catch (e) { /* sin acceso */ }
  items = items.filter(b => !b.restoredAt).sort((a, b) => b.at - a.at);
  const el = $('#binl'); if (!el) return;
  el.innerHTML = items.length ? items.slice(0, 300).map(b => `<div class="binr" id="bin-${esc(b.id)}"><span class="tag b">${esc(BIN_LABEL[b.kind] || b.kind)}</span><span class="tx"><b>${esc(b.label)}</b><small>${esc([b.courseName, fWhen(b.at)].filter(Boolean).join(' · '))}</small></span><button class="btn sm" data-act="restore" data-id="${esc(b.id)}">${icon('undo')} Restaurar</button></div>`).join('') : '<p class="tiny">La papelera está vacía.</p>';
  binCache = new Map(items.map(b => [b.id, b]));
}
let binCache = new Map();
function restoreBin(b) {
  const d = b.data || {}, c = getC(b.courseId);
  const need = () => { if (!c) { toast('El curso de este elemento ya no existe: restaura antes el curso'); return false; } return true; };
  const ins = (arr, item, idx) => { if (arr.some(x => x.id === item.id)) return; arr.splice(Math.min(Math.max(idx ?? arr.length, 0), arr.length), 0, item); };
  switch (b.kind) {
    case 'master': if (!getM(d.master.id)) S.masters.push(d.master); (d.courses || []).forEach(o => { if (!getC(o.id)) S.courses.push(migrate({ courses: [o] }).courses[0]); }); (d.events || []).forEach(e => ins(S.events, e)); break;
    case 'curso': if (!getC(d.course.id)) S.courses.push(migrate({ courses: [d.course] }).courses[0]); (d.events || []).forEach(e => ins(S.events, e)); break;
    case 'evento': ins(S.events, d.item); break;
    case 'tema': if (!need()) return false; ins(c.units, d.unit, d.idx); touch(c); break;
    case 'epigrafe': { if (!need()) return false; const u = c.units.find(x => x.id === d.unitId) || c.units[c.units.length - 1]; if (!u) { toast('El curso no tiene temas donde devolver el epígrafe'); return false; } ins(u.items, d.item, d.idx); touch(c); break; }
    case 'tarea': if (!need()) return false; ins(c.checklist, d.item, d.idx); touch(c); break;
    case 'video': if (!need()) return false; ins(c.videos, d.item, d.idx); touch(c); break;
    case 'nota': if (!need()) return false; ins(c.notes, d.item); touch(c); break;
    case 'indice': if (!need()) return false; if (c.units.length) toBin('indice', `Índice de ${c.name} antes de restaurar (${plural(c.units.length, 'tema', 'temas')})`, { units: c.units }, c); c.units = d.units || []; touch(c); break;
    default: return false;
  }
  return true;
}

/* ---------- Incidencias: auditorías de PDF ---------- */
const AU = { list: [], incs: [], ready: false, names: {}, run: null };
const CATS = ['Errata', 'Obsolescencia', 'Código', 'Rigor'];
const PART_T = { I: 'Primera parte · Cambios que piden las instrucciones', P: 'Segunda parte · Cambios propios' };
const PAGE_SEP = '\n\f\n', MAXW = 6500;
const partOf = i => i.parte === 'I' ? 'I' : 'P';
const audits = () => AU.list.filter(a => !a._del).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
const incsOf = aid => AU.incs.filter(i => i.aid === aid && !i.superseded).sort((a, b) => a.pos - b.pos);
function numbered(list) { const n = { I: 0, P: 0 }; return list.map(i => { const p = partOf(i); n[p]++; return { i, code: i.code || `${p}-${n[p]}` }; }); }
const countWords = t => (String(t).match(/\S+/g) || []).length;
function titleFromFile(name) {
  const t = String(name).replace(/\.pdf$/i, '').replace(/[_]+/g, ' ').replace(/\s+\d{4}-\d{2}-\d{2}.*$/, '').replace(/\s+/g, ' ').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : 'Curso sin título';
}
function auditState(a) {
  const xs = incsOf(a.id), d = xs.filter(x => x.done).length;
  if (AU.run && AU.run.aid === a.id) return { label: 'Auditando…', cls: 'run' };
  if (a.status === 'lista') return xs.length && d === xs.length ? { label: 'Todo corregido', cls: 'ok' } : { label: 'Auditoría lista', cls: 'ok' };
  if ((a.status === 'auditando' || a.status === 'leyendo') && a.beat && Date.now() - a.beat < 180000) return { label: 'En marcha', cls: 'run' };
  return { label: 'A medias', cls: 'warn' };
}
/* Auditoría de ejemplo: se carga una sola vez (ids fijos, así no se duplica entre dispositivos) */
function seedExample() {
  const ex = window.EXAMPLE_AUDIT;
  if (!ex || S.settings.exampleAudit || !AU.ready || !AU.incsReady || !Store.writable) return;
  S.settings.exampleAudit = true;
  persist();
  if (AU.list.some(a => a.id === 'a-ejemplo-afo0295sg')) return;
  const now = Date.now(), a = { id: 'a-ejemplo-afo0295sg', title: ex.title, file: '', source: 'ejemplo', status: 'lista', chunks: 0, chunkDone: 0, createdAt: now, updatedAt: now, by: Store.me, more: false, example: true, obs: ex.resumen ? { resumen: 'Sobre el código: ' + ex.resumen, urgentes: [] } : null };
  AU.list.push(a); Store.put('auditorias/' + a.id, a);
  ex.incs.forEach((o, n) => {
    const done = n < 8, id = 'i-ejemplo-' + String(n + 1).padStart(3, '0');
    const i = { id, aid: a.id, chunk: -1, pos: n + 1, code: o.code, parte: o.parte, ud: o.ud, epigrafe: o.epigrafe, zona: o.zona, categoria: o.categoria, problema: o.problema, buscar: o.buscar, quitar: o.quitar, poner: o.poner, cambios: o.cambios, nota: o.nota, done, doneAt: done ? now - (8 - n) * 3600e3 : null, doneBy: done ? Store.me : '', at: now };
    AU.incs.push(i); Store.put('incidencias/' + id, i);
  });
  onAuditData();
}
function onAuditData() {
  seedExample();
  const ids = [...new Set(AU.incs.map(i => i.doneBy).filter(id => id && !(id in AU.names)))];
  if (ids.length) { ids.forEach(id => { AU.names[id] = ''; }); Store.names(ids).then(n => { Object.assign(AU.names, n); if (ui.route === 'auditoria') scheduleRedraw(); }); }
  badges();
  if (ui.route === 'incidencias' || ui.route === 'auditoria') scheduleRedraw();
}
function redrawAudit() { if (ui.route === 'incidencias' || (ui.route === 'auditoria' && AU.run && ui.param === AU.run.aid)) scheduleRedraw(); }

function pdfCard() {
  const f = ui.auFile;
  const why = !Store.sample ? (Store.mode === 'connecting' ? 'Conectando con Claude…' : 'La auditoría automática funciona al abrir TecnoTech dentro de Claude.') : !Store.writable ? 'Para auditar un PDF necesitas permiso de Colaborador o superior en esta web.' : AU.run ? 'Ya hay una auditoría en marcha en esta pestaña.' : '';
  const can = !why && !!f;
  const tiers = [['complex', 'Máxima'], ['default', 'Rápida']].map(([k, l]) => `<button type="button" class="${ui.auTier === k ? 'on' : ''}" data-act="au-tier" data-id="${k}" aria-pressed="${ui.auTier === k}">${l}</button>`).join('');
  return `<section class="conv" id="au-up"><div class="conv-h"><h2>Audita el manual aquí mismo</h2><span class="conv-card" aria-hidden="true"><b>PDF</b><i></i></span></div><div class="conv-in"><div class="conv-row"><label class="conv-f drop ${f ? 'has' : ''}" id="au-drop"><small>Manual del curso</small><span class="chipf"><i class="flag f-ud"></i>${f ? 'Cambiar' : 'Elegir PDF'} ${icon('chev-d')}</span><b>${f ? esc(f.name) : 'Suelta aquí el PDF'}</b><em>${f ? (f.size / 1048576).toFixed(1) + ' MB' : 'o pulsa para elegirlo'}</em><input type="file" id="au-file" accept="application/pdf,.pdf"></label><label class="conv-f"><small>Instrucciones de la auditoría (opcional)</small><textarea id="au-ins" rows="4" placeholder="Pega aquí las instrucciones que te han pasado. Si lo dejas vacío, reviso erratas, versiones obsoletas, código y rigor técnico.">${esc(ui.auIns)}</textarea></label></div><div class="inc-meta"><div><span class="mi">${icon('spark')}</span><span><small>Profundidad</small><span class="seg-mini">${tiers}</span></span></div><div><span class="mi">${icon('alert')}</span><span><small>Ojo</small><b>Sin búsquedas web: para versiones recientes, mejor la conversación</b></span></div></div><button class="conv-go" data-act="au-start" ${can ? '' : 'disabled'}>${AU.run ? 'Auditando…' : 'Auditar PDF'}</button>${why ? `<p class="conv-why">${esc(why)}</p>` : ''}</div></section>`;
}
function pasteCard() {
  const p = parseAudit(ui.pzText || ''), can = Store.writable;
  return `<section class="conv" id="au-up"><div class="conv-h"><h2>Pega la auditoría y te la enseño clarita</h2><span class="conv-card" aria-hidden="true"><b>I-1</b><i></i></span></div><div class="conv-in"><div class="inc-top"><div class="inc-half"><small>Curso auditado</small><div class="inc-row"><span class="chipf"><i class="flag f-ud"></i>Título ${icon('chev-d')}</span></div><input class="pz-title" id="pz-title" value="${esc(ui.pzTitleTouched ? ui.pzTitle : p.title)}" placeholder="Sale de la línea CURSO:" aria-label="Título del curso auditado"></div><div class="inc-half"><small>Incidencias detectadas</small><div class="inc-row"><span class="chipf"><i class="flag f-i"></i>I y P ${icon('chev-d')}</span><b class="bignum" id="pz-n">${p.incs.length}</b></div></div></div><textarea id="pz-text" class="pz-text" spellcheck="false" placeholder="Pega aquí la respuesta de la conversación: el bloque que empieza por CURSO:">${esc(ui.pzText || '')}</textarea><div class="inc-meta"><div><span class="mi">${icon('copy')}</span><span><small>Prompt para una conversación nueva</small><b>Pégalo junto al PDF y copia aquí la respuesta</b></span><button class="lnk" data-act="copy-prompt">Copiar ${icon('chev-r')}</button></div><div><span class="mi">${icon('list')}</span><span><small>Detectado</small><b id="pz-sum">${esc(pasteSummary(p))}</b></span></div></div><button class="conv-go" id="pz-go" data-act="paste-create" ${p.incs.length && can ? '' : 'disabled'}>Crear auditoría</button>${can ? '' : '<p class="conv-why">Para crear auditorías necesitas permiso de Colaborador o superior.</p>'}</div></section>`;
}
function vInc() {
  const list = audits(), all = AU.incs.filter(i => !i.superseded && list.some(a => a.id === i.aid));
  const pend = all.filter(i => !i.done).length, mode = ui.incMode === 'pdf' ? 'pdf' : 'pegar';
  const seg = `<div class="seg-btns on-fog">${[['pegar', 'Pegar auditoría'], ['pdf', 'Auditar el PDF aquí']].map(([k, l]) => `<button class="${mode === k ? 'on' : ''}" data-act="inc-mode" data-id="${k}">${l}</button>`).join('')}</div>`;
  const cards = list.map((a, i) => auditCard(a, i)).join('');
  const body = `<div class="fogzone rv" style="--i:0">${seg}${mode === 'pdf' ? pdfCard() : pasteCard()}</div><div class="sec-h rv" style="--i:1"><h2>Cursos auditados</h2><small>${plural(list.length, 'curso', 'cursos')}</small></div>` + (cards ? `<div class="agrid">${cards}</div>` : `<div class="empty rv" style="--i:2"><h3>Aún no hay auditorías</h3><p>Copia el prompt, pégalo en una conversación nueva con el PDF del curso y pega aquí la respuesta.</p></div>`);
  return { title: 'Gestión de\nincidencias', sub: list.length ? `${plural(pend, 'incidencia por corregir', 'incidencias por corregir')} en ${plural(list.length, 'curso auditado', 'cursos auditados')}` : 'Pega la auditoría que te dé Claude y la verás cambio a cambio, con su check.', cta: `<button class="btn mint" data-act="copy-prompt">${icon('copy')} Copiar prompt</button><button class="btn line" data-act="au-focus">Pegar auditoría</button>`, body, right: incRight(all) };
}
function auditCard(a, i) {
  const xs = incsOf(a.id), d = xs.filter(x => x.done).length, n = xs.length, p = pctOf(d, n), st = auditState(a);
  const cats = CATS.map(c => [c, xs.filter(x => x.categoria === c).length]).filter(([, v]) => v);
  return `<article class="acard li" style="--i:${Math.min(i, 12)}"><div class="acard-fig"><span class="acard-st ${st.cls}">${esc(st.label)}</span><span class="acard-n">${n}</span><small>${n === 1 ? 'incidencia' : 'incidencias'}</small><span class="acard-cats">${cats.map(([c, v]) => `<i title="${c}: ${v}" class="k-${norm(c)}" style="flex:${v}"></i>`).join('')}</span></div><h3>${esc(a.title)}</h3><p>${esc([a.pages ? plural(a.pages, 'página', 'páginas') : '', fShort(new Date(a.createdAt || Date.now()))].filter(Boolean).join(' · '))}</p><span class="okl">${icon('tick')} ${d} de ${n} corregidas · ${p}%</span><button class="btn line" data-go="auditoria-${esc(a.id)}">Abrir auditoría</button></article>`;
}
function incRight(all) {
  const d = all.filter(i => i.done).length, n = all.length;
  const cats = CATS.map(c => [c, all.filter(i => i.categoria === c && !i.done).length]);
  const steps = [['Copia el prompt', 'Botón «Copiar prompt». Si te han pasado instrucciones, pégalas donde indica.'], ['Conversación nueva con el PDF', 'Pega el prompt, adjunta el PDF y espera. Si se corta, escribe «continúa».'], ['Pega aquí la respuesta', 'Copia la respuesta entera (con el botón de copiar del mensaje) y pégala arriba, o pásamela a mí. Se crea el curso auditado con todas sus incidencias.'], ['Marca cada cambio', 'Con el check de cada tarjeta. Queda guardado y al volver te lleva a donde te quedaste.']];
  return `<section class="prof incsum rv" style="--i:0"><div class="big">${ring(pctOf(d, n), 120, 9)}<em data-count="${pctOf(d, n)}" data-suf="%">${pctOf(d, n)}%</em></div><b>${d} de ${n} corregidas</b><small>en todos los cursos auditados</small><div class="cbars">${cats.map(([c, v]) => `<div><span>${c}</span><span class="meter k-${norm(c)}"><i style="--p:${pctOf(v, Math.max(1, n - d))}%"></i></span><b>${v}</b></div>`).join('')}</div><p class="tiny" style="margin-top:6px">Pendientes por categoría</p></section><section class="rsec steps rv" style="--i:1"><div class="sec-h"><h2>Cómo funciona</h2></div><ol class="tline">${steps.map(([h, t], i) => `<li class="${i === 0 ? 'on' : ''}"><b>${h}</b><small>${t}</small></li>`).join('')}</ol></section>`;
}
function incCard(i, code, k, next) {
  const who = i.doneBy ? AU.names[i.doneBy] : '';
  const mono = i.categoria === 'Código' ? 'mono' : '';
  const cambios = Array.isArray(i.cambios) ? i.cambios.filter(Boolean) : [];
  const udShort = ((UD_RE.exec(i.ud || '') || [''])[0]).replace(/\s+/g, '') || (i.ud || 'Sin UD').slice(0, 10);
  const epNum = (/^(\d+(?:\.\d+)*)/.exec(i.epigrafe || '') || [])[1] || '';
  const epTitle = (i.epigrafe || '').replace(/^\d+(?:\.\d+)*\.?\s*/, '');
  const swap = i.quitar || i.poner ? `<div class="inc-x"><div class="inc-col"><div class="inc-lh"><small>Quitar</small><span class="cur"><i class="dt q"></i>Texto actual</span></div><p class="inc-t ${mono}">${esc(i.quitar || '—')}</p></div><div class="inc-col"><div class="inc-lh"><small>Poner</small><span class="cur"><i class="dt p"></i>Corregido</span></div><p class="inc-t put ${mono}">${esc(i.poner || '—')}</p></div></div>` : '';
  const ch = cambios.length ? `<ul class="inc-ch">${cambios.map(c => { const [a, b] = String(c).split(/\s*(?:→|->)\s*/); return `<li><del>${esc(a)}</del>${b !== undefined ? `${icon('arrow')}<ins>${esc(b)}</ins>` : ''}</li>`; }).join('')}</ul>` : '';
  const when = i.doneAt ? fShort(new Date(i.doneAt)) : '';
  const copyBtn = i.poner ? `<button class="lnk" data-act="inc-copy" data-id="${esc(i.id)}" data-f="poner">Copiar «Poner» ${icon('chev-r')}</button>` : '';
  return `<article class="inc li ${i.done ? 'done' : ''} ${next ? 'next' : ''}" style="--i:${Math.min(k, 8)}" id="row-${esc(i.id)}"><header class="inc-band"><button class="inc-ck" data-act="inc-toggle" data-id="${esc(i.id)}" aria-pressed="${!!i.done}" aria-label="${i.done ? 'Desmarcar' : 'Marcar'} ${code} como corregida" title="${i.done ? 'Corregida' : 'Marcar como corregida'}">${icon('tick')}</button><p class="inc-ttl">${esc(incTitle(i))}</p>${next ? '<span class="inc-next">Sigue aquí</span>' : ''}<span class="inc-card" aria-hidden="true"><em>${code}</em><i></i></span></header><div class="inc-in"><div class="inc-top"><div class="inc-half"><small>Ubicación</small><div class="inc-row"><span class="chipf"><i class="flag f-ud"></i>${esc(udShort)} ${icon('chev-d')}</span><b class="bignum">${esc(epNum || '—')}</b></div><p class="inc-sub">${esc(epTitle || i.ud || 'Sin epígrafe')}</p></div><div class="inc-half"><small>Categoría</small><div class="inc-row"><span class="chipf"><i class="flag k-${norm(i.categoria)}"></i>${esc(i.categoria || '—')} ${icon('chev-d')}</span><b class="bignum">${code}</b></div><p class="inc-sub">${partOf(i) === 'I' ? 'Lo piden las instrucciones' : 'Propuesta propia'}</p></div></div>${swap}${ch}<div class="inc-meta"><div><span class="mi">${icon('search')}</span><span><small>Buscar con Ctrl+F</small><b class="${mono}">${esc(i.buscar || '—')}</b></span>${i.buscar ? `<button class="ib" data-act="inc-copy" data-id="${esc(i.id)}" data-f="buscar" aria-label="Copiar el texto para buscar" title="Copiar">${icon('copy')}</button>` : ''}</div><div><span class="mi">${icon('file')}</span><span><small>Zona del epígrafe</small><b>${esc(i.zona || '—')}</b></span>${copyBtn}</div></div>${i.nota ? `<p class="inc-note">${icon('alert')}<span>${esc(i.nota)}</span></p>` : ''}<button class="inc-go" data-act="inc-toggle" data-id="${esc(i.id)}" aria-pressed="${!!i.done}">${i.done ? `${icon('tick')} Corregida${who ? ' por ' + esc(who) : ''}${when ? ' · ' + esc(when) : ''}` : 'Marcar como corregida'}</button></div></article>`;
}
function vAudit() {
  const a = AU.list.find(x => x.id === ui.param && !x._del);
  if (!a) return { title: AU.ready ? 'Auditoría\nno encontrada' : 'Cargando…', sub: '', body: `<div class="empty rv"><h3>${AU.ready ? 'No encuentro esta auditoría' : 'Cargando la auditoría…'}</h3><p><a class="link" href="#incidencias">Volver a incidencias</a></p></div>`, right: '' };
  const all = numbered(incsOf(a.id)), d = all.filter(x => x.i.done).length, n = all.length, q = norm(ui.aq);
  const shown = all.filter(({ i }) => (ui.af === 'all' || (ui.af === 'done') === !!i.done) && (!ui.acat || i.categoria === ui.acat) && (!q || norm([i.ud, i.epigrafe, i.zona, i.problema, i.buscar, i.quitar, i.poner, ...(i.cambios || [])].join(' ')).includes(q)));
  const tools = n ? `<div class="filters rv" style="--i:1"><div class="seg-btns">${[['pend', 'Pendientes', n - d], ['done', 'Corregidas', d], ['all', 'Todas', n]].map(([k, l, c]) => `<button class="${ui.af === k ? 'on' : ''}" data-act="af" data-id="${k}">${l}<span>${c}</span></button>`).join('')}</div><select class="fsel" id="acat" aria-label="Filtrar por categoría"><option value="">Todas las categorías</option>${CATS.map(c => `<option ${ui.acat === c ? 'selected' : ''}>${c}</option>`).join('')}</select><input class="search-in" id="aq" type="search" placeholder="Buscar en las incidencias" value="${esc(ui.aq)}" aria-label="Buscar en las incidencias"><button class="btn mint" data-act="au-where">${icon('arrow')} Seguir por donde lo dejé</button><button class="btn" data-act="au-add" data-id="${esc(a.id)}">${icon('plus')} Añadir incidencias</button></div>` : '';
  const intro = n ? `<p class="aintro rv" style="--i:2">Primero van los cambios que piden las instrucciones (I-). Después, separados, los que propongo (P-). Cada cambio indica la unidad, el epígrafe, la zona y un texto corto para buscar con Ctrl+F.${a.ins || a.source === 'pegada' ? '' : ' Sin instrucciones propias, la primera parte sigue la revisión estándar: erratas, versiones, código y rigor.'}</p>` : '';
  const udIdx = new Map();
  const nextId = d && d < n ? (shown.find(x => !x.i.done) || {}).i?.id : null;
  let parts = '';
  for (const P of ['I', 'P']) {
    const xs = shown.filter(x => partOf(x.i) === P);
    if (!xs.length) continue;
    let last = null, k = 0, html = '';
    for (const x of xs) {
      if (x.i.ud !== last) { last = x.i.ud; const key = P + '|' + (last || ''); if (!udIdx.has(key)) udIdx.set(key, udIdx.size); html += `<h3 class="ud-h" id="ud-${udIdx.get(key)}" data-k="${esc(key)}">${esc(last || 'Sin unidad')}</h3>`; }
      html += incCard(x.i, x.code, k++, x.i.id === nextId);
    }
    parts += `<section class="part"><h2 class="part-h">${PART_T[P]}</h2><div class="fogzone">${html}</div></section>`;
  }
  const none = n && !shown.length ? `<div class="empty rv"><h3>${ui.af === 'pend' && !q && !ui.acat ? 'Todo corregido' : 'Sin resultados'}</h3><p>${ui.af === 'pend' && !q && !ui.acat ? 'No queda ninguna incidencia por corregir en este curso.' : 'Ninguna incidencia coincide con el filtro.'}</p></div>` : '';
  const waiting = !n && a.status !== 'lista' && a.source !== 'pegada' ? `<div class="empty rv"><h3>Aún no hay incidencias</h3><p>Aparecerán aquí según las vaya encontrando.</p></div>` : !n ? `<div class="empty rv"><h3>Sin incidencias</h3><p>No he encontrado nada que corregir en este manual.</p></div>` : '';
  const obs = a.obs && (a.obs.resumen || (a.obs.urgentes || []).length) ? `<section class="obs rv"><h2>Observaciones generales</h2>${String(a.obs.resumen || '').split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('')}${(a.obs.urgentes || []).length ? `<h3>Cambios más urgentes</h3><ol>${a.obs.urgentes.map(u => `<li>${esc(u)}</li>`).join('')}</ol>` : ''}</section>` : '';
  const sub = [a.file, a.pages ? plural(a.pages, 'página', 'páginas') : '', `auditado el ${fDate(new Date(a.createdAt || Date.now()))}`, plural(n, 'incidencia', 'incidencias')].filter(Boolean).join(' · ');
  const more = a.more ? `<section class="runp warn rv" style="--i:0"><div class="runp-t"><b>Falta la continuación de esta auditoría</b><small>La respuesta de Claude se cortó. Escríbele «continúa» en la conversación y pega aquí el bloque nuevo.</small></div><button class="btn mint" data-act="au-add" data-id="${esc(a.id)}">${icon('plus')} Añadir incidencias</button></section>` : '';
  const prog = n ? `<div class="aprog rv" style="--i:1"><span class="meter"><i style="--p:${pctOf(d, n)}%"></i></span><b>${d} de ${n} corregidas</b></div>` : '';
  return { title: a.title, long: a.title.length > 26, sub, body: runPanel(a) + more + prog + tools + intro + parts + none + waiting + obs, right: auditRight(a, all) };
}
function runPanel(a) {
  const r = AU.run && AU.run.aid === a.id ? AU.run : null;
  if (r) {
    const p = r.stage === 'leyendo' ? pctOf(r.page, r.pages) : r.stage === 'resumen' ? 100 : pctOf(r.k, r.n);
    const txt = r.stage === 'leyendo' ? `Leyendo el PDF: página ${r.page} de ${r.pages || '…'}` : r.stage === 'resumen' ? 'Escribiendo las observaciones generales' : r.stage === 'subiendo' ? 'Guardando el PDF con la auditoría' : `Auditando el fragmento ${r.k + 1} de ${r.n} · páginas ${r.from}–${r.to}`;
    return `<section class="runp rv" style="--i:0"><div class="runp-t"><b>${txt}</b><small>${plural(r.found, 'incidencia encontrada', 'incidencias encontradas')} hasta ahora. No cierres esta pestaña mientras audito; si se corta, podrás continuar donde se quedó.</small><span class="meter"><i style="--p:${p}%"></i></span></div><button class="btn line-w" data-act="au-stop">Detener</button></section>`;
  }
  if (a.status === 'lista') return '';
  if ((a.status === 'auditando' || a.status === 'leyendo') && a.beat && Date.now() - a.beat < 180000) return `<section class="runp rv" style="--i:0"><div class="runp-t"><b>Este PDF se está auditando ahora mismo</b><small>Fragmento ${(a.chunkDone || 0) + 1} de ${a.chunks || '…'}. Las incidencias aparecen aquí según se encuentran.</small></div></section>`;
  const need = !a.textAsset;
  const can = Store.sample && Store.writable;
  return `<section class="runp warn rv" style="--i:0"><div class="runp-t"><b>${esc(a.error || 'La auditoría se quedó a medias.')}</b><small>Hecho: ${a.chunkDone || 0} de ${a.chunks || '…'} fragmentos. ${can ? (need ? 'Para continuar, vuelve a elegir el mismo PDF.' : 'Puedes continuar donde se quedó.') : 'Para continuar, ábrelo dentro de Claude con permiso de Colaborador.'}</small></div>${can ? (need ? `<label class="btn mint">${icon('upload')} Elegir el PDF<input type="file" id="au-refile" accept="application/pdf,.pdf" hidden></label>` : `<button class="btn mint" data-act="au-continue">Continuar auditoría</button>`) : ''}</section>`;
}
function auditRight(a, all) {
  const d = all.filter(x => x.i.done).length, n = all.length, p = pctOf(d, n);
  const cats = CATS.map(c => [c, all.filter(x => x.i.categoria === c).length]).filter(([, v]) => v);
  const uds = [];
  for (const { i } of all) { const u = i.ud || 'Sin unidad', key = partOf(i) + '|' + (i.ud || ''); let o = uds.find(x => x.key === key); if (!o) { o = { key, u, P: partOf(i), n: 0, d: 0 }; uds.push(o); } o.n++; if (i.done) o.d++; }
  uds.sort((x, y) => (x.P === y.P ? 0 : x.P === 'I' ? -1 : 1));
  const card = `<section class="prof incsum rv" style="--i:0"><div class="big">${ring(p, 120, 9)}<em data-count="${p}" data-suf="%">${p}%</em></div><b>${d} de ${n} corregidas</b><small>${esc(a.file || '')}</small><div class="cbars">${cats.map(([c, v]) => `<div><span>${c}</span><span class="meter k-${norm(c)}"><i style="--p:${pctOf(v, n)}%"></i></span><b>${v}</b></div>`).join('')}</div><div class="bar-tools" style="justify-content:center;margin-top:14px">${a.pdfAsset ? `<a class="btn sm" href="/_blob/${encodeURIComponent(a.pdfAsset)}" target="_blank" rel="noopener">${icon('file')} Ver PDF</a>` : ''}<button class="btn sm" data-act="au-copyall" data-id="${esc(a.id)}">${icon('copy')} Copiar todo</button><button class="btn sm" data-act="au-dl" data-id="${esc(a.id)}">${icon('backup')} Descargar</button></div></section>`;
  const list = uds.length ? `<section class="rsec rv" style="--i:1"><div class="sec-h"><h2>Unidades</h2></div><p class="sub2">Salta a cada unidad; entre paréntesis, lo que queda.</p><div class="up">${uds.map((o, i) => `<button class="up-i li" style="--i:${i}" data-act="au-jump" data-id="${esc(o.key)}"><span class="badge">${o.P}</span><span><b>${esc(o.u)}</b><small>${o.d}/${o.n} corregidas${o.n - o.d ? ` (${o.n - o.d})` : ''}</small></span></button>`).join('')}</div></section>` : '';
  return card + list;
}

/* Lectura del PDF con pdf.js (se carga solo al usarlo) */
let pdfLib = null;
function loadScript(src) { return new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko({ code: 'pdfjs' }); document.head.appendChild(s); }); }
async function pdfjs() {
  if (pdfLib) return pdfLib;
  const base = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  await loadScript(base + 'pdf.worker.min.js');
  await loadScript(base + 'pdf.min.js');
  pdfLib = window.pdfjsLib;
  pdfLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js';
  return pdfLib;
}
async function readPdf(file, onPage) {
  const lib = await pdfjs();
  const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  let title = '';
  try { title = String((await doc.getMetadata())?.info?.Title || ''); } catch (e) { /* sin metadatos */ }
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    let s = '', y = null, xEnd = null;
    for (const it of tc.items) {
      if (typeof it.str !== 'string') continue;
      const ny = it.transform[5], nx = it.transform[4];
      if (y !== null && Math.abs(ny - y) > 2) s += '\n';
      else if (xEnd !== null && nx - xEnd > 1.5 && !/\s$/.test(s) && !/^\s/.test(it.str)) s += ' ';
      s += it.str;
      if (it.hasEOL) s += '\n';
      y = ny; xEnd = nx + (it.width || 0);
    }
    pages.push(s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim());
    onPage && onPage(i, doc.numPages);
  }
  return { title, pages };
}
async function fetchText(id) {
  const r = await fetch('/_blob/' + encodeURIComponent(id));
  if (!r.ok) throw { code: 'no_text_asset' };
  return (await r.text()).split(PAGE_SEP);
}
function makeChunks(pages, maxWords) {
  const out = [];
  let cur = null;
  pages.forEach((t, i) => {
    const w = countWords(t);
    if (!cur || (cur.words > 0 && cur.words + w > maxWords)) { cur = { from: i + 1, to: i + 1, words: 0, text: '' }; out.push(cur); }
    cur.text += `\n\n[[Página ${i + 1}]]\n${t}`; cur.words += w; cur.to = i + 1;
  });
  return out.filter(c => c.words > 0);
}

/* Instrucciones para Claude */
const AUDIT_BASE = y => `Audita el documento sobre estos ejes:
1. Erratas y calidad textual: faltas de ortografía, errores gramaticales, tipográficos o de puntuación; oraciones ambiguas, incoherencias de estilo o problemas de redacción.
2. Obsolescencia de contenidos y versiones: versiones de software, librerías, frameworks, estándares o normas; términos, conceptos o metodologías desfasados respecto al estado del arte actual (año ${y}). Indica la versión estable actual y propón la actualización.
3. Verificación de código y comandos: sintaxis de bloques de código, comandos de terminal o scripts; funciones, parámetros, librerías o flags deprecados o eliminados. Reescribe el código corregido con las buenas prácticas actuales.
4. Fiabilidad y rigor técnico: veracidad de datos, explicaciones conceptuales, definiciones y afirmaciones técnicas; señala alucinaciones, imprecisiones o afirmaciones engañosas.`;
function chunkPrompt(a, chunks, k, mine, round) {
  const ch = chunks[k], now = new Date();
  const prev = AU.incs.filter(x => x.aid === a.id && !x.superseded && x.chunk < k).sort((x, y) => x.pos - y.pos).slice(-40).map(x => `- ${(x.epigrafe || x.ud || '').slice(0, 70)}: ${(x.buscar || x.problema || '').slice(0, 90)}`);
  const ctx = k > 0 && a.ctx ? `El fragmento anterior terminaba en la unidad «${a.ctx.ud}», epígrafe «${a.ctx.epigrafe}». Úsalo para ubicar lo que aparezca antes del primer título de este fragmento.` : 'Es el principio del manual.';
  const ins = a.ins ? `Instrucciones que ha recibido el autor (los cambios que piden van en la parte "I"):\n${a.ins}\n\nAdemás, revisa por tu cuenta (parte "P"):\n${AUDIT_BASE(now.getFullYear())}` : `${AUDIT_BASE(now.getFullYear())}\nLos hallazgos de estos ejes van en la parte "I". Las mejoras adicionales que propongas por tu cuenta (claridad didáctica, ejemplos, actualizaciones recomendables pero no obligatorias) van en la parte "P".`;
  const cont = round > 0 ? `\n\nCONTINUACIÓN\nTu respuesta anterior se cortó por longitud. De este fragmento ya registraste estos cambios; no los repitas y sigue con los siguientes:\n${mine.map(o => '- ' + String(o.buscar || o.problema || '').slice(0, 110)).join('\n')}` : '';
  return `Eres un Editor Técnico Senior, Auditor de Contenidos y Corrector de Estilo especializado en tecnología y material didáctico. Estás auditando por fragmentos el manual «${a.title}» de un máster online en español. Hoy es ${fDate(now)}. Este es el fragmento ${k + 1} de ${chunks.length} (páginas ${ch.from}–${ch.to}).

QUÉ REVISAR
${ins}

CÓMO ENTREGAR CADA CAMBIO
- El autor aplica los cambios en una plataforma donde el curso es un árbol de unidades (UD o UDI) y epígrafes, no un documento paginado. Localiza cada cambio por la unidad (número y título), el epígrafe (número y título) y la zona dentro del epígrafe: «primer párrafo», «bloque de código», «tabla comparativa», «viñeta "Blogs"», «pie de la figura 3»…
- "buscar": un texto corto y literal (de 4 a 10 palabras) copiado tal cual del fragmento, para localizarlo con Ctrl+F.
- "quitar": el párrafo completo tal como está en el manual (o la línea o bloque de código completo).
- "poner": el párrafo completo que lo sustituye, ya corregido y listo para pegar.
- En la plataforma no se puede borrar contenido: si algo desfasado debería desaparecer, reescríbelo en pasado («Hasta la versión X…», «En versiones antiguas…») en lugar de eliminarlo.
- Para erratas sueltas dentro de un párrafo usa "cambios", una lista de sustituciones cortas "texto mal → texto bien", y deja "quitar" y "poner" vacíos.
- "parte": "I" o "P", según lo explicado arriba.
- "categoria": Errata, Obsolescencia, Código o Rigor.
- "problema": una o dos frases que expliquen el fallo.
- "nota" (opcional): aviso para el autor, por ejemplo si el cambio depende de otro o si debe comprobar una versión.
- Si no estás seguro de cuál es la versión vigente de algo, porque puede haber cambiado después de lo que sabes, no inventes un número: dilo en "nota".
- Los saltos de línea, guiones de corte de palabra, números de página y cabeceras o pies repetidos vienen de la extracción del PDF: no son erratas del manual, salvo que sea evidente que están en el original.
- No repitas cambios ya registrados. Solo hallazgos reales y útiles; si el fragmento está bien, no devuelvas ninguno.

FORMATO DE RESPUESTA
Responde solo con líneas JSON, un objeto por línea, sin texto antes ni después y sin bloques de código. Cada cambio:
{"t":"inc","parte":"I","ud":"UD1 Introducción","epigrafe":"2.4. Instalación de Visual Studio","zona":"primer párrafo","categoria":"Obsolescencia","problema":"…","buscar":"…","quitar":"…","poner":"…","cambios":[],"nota":""}
La última línea, siempre:
{"t":"fin","titulo":"título del curso tal como aparece en el manual","ud":"unidad en la que termina el fragmento","epigrafe":"epígrafe en el que termina el fragmento"}

CONTEXTO
${ctx}
${prev.length ? 'Cambios ya registrados en fragmentos anteriores (no los repitas):\n' + prev.join('\n') : 'Todavía no hay cambios registrados.'}${cont}

FRAGMENTO
<<<
${ch.text.trim()}
>>>`;
}
function obsPrompt(a) {
  const xs = numbered(incsOf(a.id));
  let list = xs.map(({ i, code }) => `${code} [${i.categoria}] ${i.ud} › ${i.epigrafe}: ${i.problema}`.slice(0, 260)).join('\n');
  if (list.length > 180000) list = list.slice(0, 180000);
  return `Eres un Editor Técnico Senior. Has auditado el manual «${a.title}» (${a.pages || '?'} páginas) de un máster online y has encontrado estas incidencias:

${list || '(ninguna)'}

Escribe las observaciones generales de la auditoría en español: un resumen ejecutivo del estado de actualización global del documento y los cambios estructurales más urgentes que requiere, por orden de prioridad. Responde solo con un objeto JSON así:
{"resumen":"dos o tres párrafos separados por \\n","urgentes":["cambio 1","cambio 2"]}
Como mucho 8 cambios urgentes, cada uno en una frase.`;
}
function parseLine(l) {
  let s = String(l).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim().replace(/,$/, '');
  if (!s.startsWith('{')) return null;
  try { return JSON.parse(s); } catch (e) { return null; }
}
let beatAt = 0;
function incTitle(i) {
  if (i.problema) return i.problema;
  const where = [i.epigrafe, i.zona].filter(Boolean).join(' · ');
  if (!i.quitar && i.poner && !i.cambios.length) return 'Añadir' + (where ? ' en ' + where : ' contenido nuevo');
  return where ? 'Cambio en ' + where : 'Incidencia';
}
function addInc(a, k, n, o, upd) {
  const s = v => String(v ?? '').trim();
  const cat = CATS.find(c => norm(c) === norm(o.categoria)) || 'Rigor';
  const i = { id: uid('i'), aid: a.id, chunk: k, pos: k * 1000 + n, parte: s(o.parte).toUpperCase() === 'I' ? 'I' : 'P', ud: s(o.ud), epigrafe: s(o.epigrafe), zona: s(o.zona), categoria: cat, problema: s(o.problema), buscar: s(o.buscar), quitar: s(o.quitar), poner: s(o.poner), cambios: Array.isArray(o.cambios) ? o.cambios.map(s).filter(Boolean).slice(0, 40) : [], nota: s(o.nota), done: false, doneAt: null, doneBy: '', at: Date.now() };
  if (!i.problema && !i.poner && !i.cambios.length) return false;
  AU.incs.push(i);
  if (AU.run) AU.run.found++;
  Store.put('incidencias/' + i.id, i);
  if (Date.now() - beatAt > 60000) { beatAt = Date.now(); upd({}); }
  redrawAudit(); badges();
  return true;
}
async function auditChunk(a, chunks, k, sample, signal, upd) {
  for (const x of AU.incs.filter(x => x.aid === a.id && x.chunk === k && !x.superseded)) { x.superseded = true; Store.patch('incidencias/' + x.id, { superseded: true }); }
  const mine = [];
  let fin = null, n = 0;
  for (let round = 0; round < 3 && !fin; round++) {
    let done = 0;
    const eat = (text, final) => {
      const lines = text.split('\n'), upto = final ? lines.length : lines.length - 1;
      for (let j = done; j < upto; j++) {
        const o = parseLine(lines[j]);
        if (!o) continue;
        if (o.t === 'fin') fin = o;
        else if (addInc(a, k, n, o, upd)) { n++; mine.push(o); }
      }
      done = Math.max(done, upto);
    };
    const r = await sample(chunkPrompt(a, chunks, k, mine, round), { modelTier: a.tier || 'complex', signal, cache: false, onText: ({ text }) => eat(text, false) });
    eat(r.text, true);
    if (!r.truncated) break;
  }
  return { ctx: fin ? { ud: String(fin.ud || ''), epigrafe: String(fin.epigrafe || '') } : null, titulo: fin && fin.titulo ? String(fin.titulo).trim() : '' };
}
let auCtl = null;
async function startAudit() {
  const f = ui.auFile;
  if (!f || AU.run) return;
  if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { toast('Elige un archivo PDF'); return; }
  const now = Date.now(), a = { id: uid('a'), title: titleFromFile(f.name), file: f.name, size: f.size, ins: ui.auIns.trim(), tier: ui.auTier, maxWords: MAXW, status: 'leyendo', chunks: 0, chunkDone: 0, ctx: null, createdAt: now, updatedAt: now, beat: now, by: Store.me };
  AU.list.push(a);
  Store.put('auditorias/' + a.id, a);
  ui.auFile = null; ui.auIns = ''; ui.af = 'pend'; ui.acat = ''; ui.aq = '';
  go('auditoria-' + a.id);
  runAudit(a, { file: f });
}
async function runAudit(a, src) {
  if (AU.run) { toast('Ya hay una auditoría en marcha en esta pestaña'); return; }
  const sample = Store.sample;
  if (!sample) { toast('La auditoría solo funciona dentro de Claude'); return; }
  if (!await Store.lock('audit-' + a.id)) { toast('Otra persona está auditando este PDF ahora mismo'); return; }
  const ctl = new AbortController(); auCtl = ctl;
  AU.run = { aid: a.id, stage: 'leyendo', page: 0, pages: a.pages || 0, k: a.chunkDone || 0, n: a.chunks || 0, found: incsOf(a.id).length, from: 0, to: 0 };
  const upd = fields => { const t = Date.now(); Object.assign(a, fields, { updatedAt: t, beat: t }); Store.patch('auditorias/' + a.id, { ...fields, updatedAt: t, beat: t }); };
  redrawAudit();
  try {
    let pages = null;
    if (src.file) {
      const r = await readPdf(src.file, (i, n) => { AU.run.page = i; AU.run.pages = n; if (i % 4 === 0 || i === n) redrawAudit(); });
      pages = r.pages;
      if (a.pages && pages.length !== a.pages) throw { code: 'wrong_pdf' };
      if (!pages.some(t => countWords(t) > 20)) throw { code: 'no_text' };
      if (!a.pages) {
        const fields = { pages: pages.length, words: pages.reduce((x, t) => x + countWords(t), 0), status: 'auditando' };
        if (r.title && r.title.length > 6 && !/^(microsoft|untitled|sin t[ií]tulo|documento)/i.test(r.title)) fields.title = r.title.trim().slice(0, 140);
        upd(fields);
      }
      if ((!a.pdfAsset || !a.textAsset) && Store.hasAssets) {
        AU.run.stage = 'subiendo'; redrawAudit();
        const [pa, ta] = await Promise.all([!a.pdfAsset && src.file.size < 20 * 1048576 ? Store.upload(src.file) : null, !a.textAsset ? Store.upload(new Blob([pages.join(PAGE_SEP)], { type: 'text/plain' })) : null]);
        const fx = {};
        if (pa && pa.id) fx.pdfAsset = pa.id;
        if (ta && ta.id) fx.textAsset = ta.id;
        if (fx.pdfAsset || fx.textAsset) upd(fx);
      }
    } else if (a.textAsset) {
      pages = await fetchText(a.textAsset);
    } else throw { code: 'need_file' };
    const chunks = makeChunks(pages, a.maxWords || MAXW);
    if (a.chunks !== chunks.length || a.status !== 'auditando') upd({ chunks: chunks.length, status: 'auditando', error: '' });
    AU.run.n = chunks.length;
    for (let k = a.chunkDone || 0; k < chunks.length; k++) {
      Object.assign(AU.run, { stage: 'auditando', k, from: chunks[k].from, to: chunks[k].to });
      redrawAudit();
      const res = await auditChunk(a, chunks, k, sample, ctl.signal, upd);
      const fx = { chunkDone: k + 1 };
      if (res.ctx) fx.ctx = res.ctx;
      if (k === 0 && res.titulo && res.titulo.length > 4) fx.title = res.titulo.slice(0, 140);
      upd(fx);
      await Store.lock('audit-' + a.id);
    }
    AU.run.stage = 'resumen'; redrawAudit();
    let obs = null;
    try { obs = await sample.json(obsPrompt(a), { modelTier: a.tier || 'complex', signal: ctl.signal }); }
    catch (e) { if (e && e.code === 'cancelled') throw e; obs = null; }
    upd({ status: 'lista', error: '', obs: obs ? { resumen: String(obs.resumen || '').slice(0, 6000), urgentes: (Array.isArray(obs.urgentes) ? obs.urgentes : []).map(x => String(x).slice(0, 400)).slice(0, 10) } : null });
    toast(`Auditoría terminada: ${plural(incsOf(a.id).length, 'incidencia', 'incidencias')}`);
  } catch (e) {
    const code = e && e.code;
    const msg = { cancelled: 'Auditoría detenida.', not_granted: 'Claude no tiene permiso para auditar desde esta página.', sampling_disabled: 'Claude no está disponible para esta cuenta.', rate_limited: 'Se ha alcanzado el límite de uso de Claude. Continúa más tarde.', no_text: 'Este PDF no tiene texto seleccionable (parece escaneado).', wrong_pdf: 'Ese PDF no es el mismo: tiene otro número de páginas.', need_file: 'Falta el PDF para continuar.', pdfjs: 'No se ha podido cargar el lector de PDF.', prompt_too_large: 'Un fragmento del PDF es demasiado grande.', session_expired: 'La sesión de Claude ha caducado: vuelve a entrar y continúa.', no_text_asset: 'No se ha podido recuperar el texto guardado del PDF.' }[code] || 'Se ha cortado la auditoría.';
    if (code !== 'wrong_pdf') upd({ status: 'pausada', error: msg }); else toast(msg);
    if (code !== 'cancelled' && code !== 'wrong_pdf') toast(msg);
    if (code !== 'cancelled') console.warn('[TecnoTech] auditoría', e);
  } finally { AU.run = null; auCtl = null; scheduleRedraw(); }
}
function auditText(a) {
  const all = numbered(incsOf(a.id)), out = [`${a.title}: cambios para el manual`, '', 'Primero van los cambios que piden las instrucciones (I-). Después, separados, los que propongo (P-). Cada cambio indica la unidad, el epígrafe, la zona y un texto corto para buscar con Ctrl+F.', ''];
  for (const P of ['I', 'P']) {
    const xs = all.filter(x => partOf(x.i) === P);
    if (!xs.length) continue;
    out.push('---', '', `## ${PART_T[P].toUpperCase()}`, '');
    let last = null;
    for (const { i, code } of xs) {
      if (i.ud !== last) { last = i.ud; out.push(`### ${i.ud || 'Sin unidad'}`, ''); }
      out.push(`**${code} · ${[i.epigrafe, i.zona].filter(Boolean).join(' › ')}**${i.done ? ' (corregida)' : ''}`, i.problema, '');
      if (i.buscar) out.push(`**Buscar:** \`${i.buscar}\``, '');
      if (i.quitar) out.push('**Quitar:**', ...i.quitar.split('\n').map(l => '> ' + l), '');
      if (i.poner) out.push('**Poner:**', ...i.poner.split('\n').map(l => '> ' + l), '');
      (i.cambios || []).forEach(c => out.push(`- ${c}`));
      if ((i.cambios || []).length) out.push('');
      if (i.nota) out.push(`Nota: ${i.nota}`, '');
    }
  }
  if (a.obs) { out.push('---', '', '## OBSERVACIONES GENERALES', '', a.obs.resumen || ''); (a.obs.urgentes || []).forEach((u, n) => out.push(`${n + 1}. ${u}`)); }
  return out.join('\n');
}

/* ---------- Auditoría pegada desde una conversación de Claude ---------- */
const AUDIT_PROMPT = `Actúa como Editor Técnico Senior, Auditor de Contenidos y Corrector de Estilo especializado en tecnología y material didáctico. Te adjunto el manual (PDF) de un curso de un máster online en español. Audítalo entero, de principio a fin, y dame todos los cambios con el formato exacto que te indico al final: voy a pasar tu respuesta tal cual a una web que la lee automáticamente y la convierte en una tarjeta por cada cambio, con su check. Si el formato no se respeta, la web no puede leerla.

INSTRUCCIONES QUE ME HAN PASADO
[Pega aquí las instrucciones de la revisión. Si no tienes, borra este bloque y usa solo la revisión estándar.]

REVISIÓN ESTÁNDAR
1. Erratas y calidad textual: faltas de ortografía, errores gramaticales, tipográficos o de puntuación; oraciones ambiguas, incoherencias de estilo o problemas de redacción.
2. Obsolescencia de contenidos y versiones: versiones de software, librerías, frameworks, estándares o normas; términos, conceptos o metodologías desfasados respecto al estado del arte actual. Comprueba con búsquedas web cuál es la versión estable vigente de cada cosa que cites y propón la actualización. Incluye normativa derogada o sustituida.
3. Verificación de código y comandos: sintaxis de bloques de código, comandos de terminal y scripts; funciones, parámetros, librerías o flags deprecados o eliminados. Reescribe el código corregido con las buenas prácticas actuales. Si puedes ejecutarlo, ejecútalo; si no puedes, dilo en «Sobre el código».
4. Fiabilidad y rigor técnico: veracidad de datos, explicaciones conceptuales, definiciones y afirmaciones técnicas; señala alucinaciones, imprecisiones o afirmaciones engañosas.

CÓMO APLICO LOS CAMBIOS (esto condiciona cómo debes escribirlos)
- Trabajo en una plataforma donde el curso es un árbol de unidades (UD o UDI) y epígrafes, no un documento paginado. Ubica cada cambio por la unidad (número, título y código UDI si aparece), el epígrafe (número y título) y la zona dentro del epígrafe (primer párrafo, bloque de código, tabla, viñeta «…», pie de figura, pregunta de autoevaluación…). No uses números de página.
- En la plataforma no puedo borrar contenido (nodos, bloques ni imágenes). Si algo desfasado debería desaparecer, reescríbelo en pasado («Hasta la versión X…», «En versiones antiguas…») en lugar de eliminarlo. Lo nuevo se añade.
- Cada cambio es independiente: lleva sus textos completos, listos para copiar y pegar. Nunca «igual que el anterior», «ídem» ni referencias a otros cambios.
- Un cambio = un solo párrafo, bloque de código, viñeta o pregunta. Si un epígrafe necesita varios cambios, haz varios cambios (I-5, I-6…), no uno gigante con subapartados numerados.
- QUITAR y PONER llevan el párrafo completo, tal como está en el manual y tal como debe quedar. Ignora los saltos de línea, guiones de corte de palabra y cabeceras repetidas que vengan de la conversión a PDF: reconstruye el párrafo limpio.
- Para erratas sueltas dentro de un párrafo usa CAMBIOS en lugar de QUITAR y PONER.
- Para contenido nuevo (un párrafo, una nota, un epígrafe entero) usa AÑADIR indicando dónde va.
- Divide la auditoría en dos partes: primero los cambios que piden las instrucciones (I-1, I-2…) y después los que propones tú por tu cuenta (P-1, P-2…). Si no hay instrucciones, la revisión estándar cuenta como instrucciones y la parte P es para mejoras opcionales. Dentro de cada parte, ordena por unidad empezando por la UD1 y, dentro de la unidad, por epígrafe.
- CATEGORÍA, una de estas cuatro: Errata, Obsolescencia, Código o Rigor.

FORMATO DE RESPUESTA (obligatorio)
Responde en Markdown normal, sin envolver todo en un bloque de código y sin ningún texto fuera de la estructura. Los títulos, las etiquetas en negrita y los símbolos > deben ir exactamente como aquí:

# CÓDIGO-DEL-CURSO · Título del curso tal como aparece en el manual: lista completa de cambios

Sobre el código: una o dos frases indicando qué código has ejecutado y funciona, y cuál no has podido ejecutar.

---

# PRIMERA PARTE · Cambios que piden las instrucciones

## UD1 TÍTULO DE LA UNIDAD

### I-1 · 3.4. Título del epígrafe › zona dentro del epígrafe
**Categoría:** Obsolescencia
**Problema:** una o dos frases que expliquen el fallo.
**Buscar:** \`texto literal corto del manual, de 4 a 10 palabras, para Ctrl+F\`
**Quitar:**
> párrafo completo actual
**Poner:**
> párrafo completo corregido
**Nota:** aviso opcional (si depende de otro cambio, si hay que comprobar algo…)

### I-2 · 3.5. Título del epígrafe › segundo párrafo
**Categoría:** Errata
**Problema:** …
**Buscar:** \`texto literal corto\`
**Cambios:**
- texto mal → texto bien
- otro texto mal → otro texto bien

### I-3 · 4.2. Título del epígrafe › bloque de código
**Categoría:** Código
**Problema:** …
**Buscar:** \`texto literal corto\`
**Quitar:**
\`\`\`lenguaje
código actual
\`\`\`
**Poner:**
\`\`\`lenguaje
código corregido
\`\`\`

### I-4 · Epígrafe nuevo: 3.6. Título del epígrafe nuevo
**Categoría:** Rigor
**Problema:** …
**Añadir** al final de 3.5, justo antes del título 3.7 (buscar \`texto literal del final del epígrafe anterior\`):
> primer párrafo nuevo completo
>
> segundo párrafo nuevo completo

### I-5 · 4.1. Título del epígrafe › después de la tabla
**Categoría:** Rigor
**Problema:** …
**Buscar:** \`texto literal corto del punto de inserción\`
**Añadir** después del bloque indicado:
> párrafo nuevo completo

## UD2 TÍTULO DE LA SIGUIENTE UNIDAD

### I-6 · …

# SEGUNDA PARTE · Cambios propios

## UD1 TÍTULO DE LA UNIDAD

### P-1 · …

# OBSERVACIONES GENERALES

Resumen del estado de actualización del manual, en dos o tres párrafos.

URGENTES:
1. Cambio más urgente (I-n)
2. …

Sources:
- [Título de la fuente](https://url)

REGLAS DEL FORMATO
- Cada cambio empieza por «### I-n ·» o «### P-n ·» con un número correlativo que no se repite entre partes. Cada unidad empieza por «## UDn TÍTULO».
- El texto de QUITAR, PONER y AÑADIR va siempre en líneas que empiezan por «> » (o en un bloque de código si es código). Los párrafos se separan con una línea «>» vacía.
- No numeres sub-cambios dentro de un cambio, no uses tablas y no anides listas.
- BUSCAR va entre comillas invertidas simples, sin saltos de línea.
- Si no hay nada que poner en una etiqueta, omítela: no escribas «N/A».
- Si la auditoría no cabe en una respuesta, corta al terminar un cambio completo, escribe como última línea «=== CONTINÚA EN EL SIGUIENTE MENSAJE ===» y no cierres con observaciones. Cuando te escriba «continúa», sigue en la misma estructura, repitiendo la línea de la parte y de la unidad en la que estabas, con la numeración donde la dejaste. Las OBSERVACIONES GENERALES y las fuentes van solo al final del todo.`;

const UD_RE = /^(UDI?\s*\d+|Unidad(?:\s+did[aá]ctica)?\s*\d+|Tema\s*\d+|M[oó]dulo\s*\d+)\b/i;
const LABEL_RE = /^(categor[ií]a|problema|buscar|quitar|poner|cambios|nota|zona|ep[ií]grafe|unidad)\s*:\s*(.*)$/i;
const LABEL_KEY = { 'categoría': 'categoria', 'categoria': 'categoria', problema: 'problema', buscar: 'buscar', quitar: 'quitar', poner: 'poner', cambios: 'cambios', nota: 'nota', zona: 'zona', 'epígrafe': 'epigrafe', epigrafe: 'epigrafe', unidad: 'ud' };
function guessCat(i) {
  const s = norm([i.problema, i.nota].join(' '));
  if (/version|obsolet|desfas|deprecad|retirad|ya no existe|actualiz|vigente|eol|fin de soporte/.test(s)) return 'Obsolescencia';
  const t = norm(String(i.poner || '').slice(0, 700));
  if (/derog|desplazad|sustituy|sustituido|quedo obsolet|dejo de |ya no se |hasta mysql|ha desaparecid|retirad|heredad|obsolet|hoy (esta|ha|el|la|su|solo)|actualmente|desde (mysql|ggplot2|r )\d|desde \d{4}/.test(t)) return 'Obsolescencia';
  if (/codigo|comando|sintaxis|flag|funcion|compila|script/.test(s) || /[;{}]|\(\)|=\s*\w/.test(i.quitar || '')) return 'Código';
  if (i.cambios.length || /tilde|errata|ortograf|puntuaci|falta/.test(s)) return 'Errata';
  return 'Rigor';
}
function parseAudit(text) {
  const out = { title: '', file: '', incs: [], obs: { resumen: '', urgentes: [] }, more: false };
  const src = String(text || '').replace(/\r/g, '');
  const jl = src.split('\n').map(l => l.trim()).filter(l => /^\{.*"t"\s*:\s*"(inc|fin)"/.test(l));
  if (jl.length) {
    jl.forEach(l => { const o = parseLine(l); if (!o) return; if (o.t === 'fin') { if (o.titulo) out.title = String(o.titulo); return; } out.incs.push({ parte: String(o.parte).toUpperCase() === 'I' ? 'I' : 'P', code: '', ud: String(o.ud || ''), epigrafe: String(o.epigrafe || ''), zona: String(o.zona || ''), categoria: String(o.categoria || ''), problema: String(o.problema || ''), buscar: String(o.buscar || ''), quitar: String(o.quitar || ''), poner: String(o.poner || ''), cambios: Array.isArray(o.cambios) ? o.cambios.map(String) : [], nota: String(o.nota || '') }); });
    out.incs.forEach(i => { if (!CATS.includes(i.categoria)) i.categoria = CATS.find(c => norm(c) === norm(i.categoria)) || guessCat(i); });
    return out;
  }
  /* Normaliza las formas que el modelo usa para varios cambios dentro de una misma incidencia */
  const unqx = s => s.trim().replace(/^[`«"“'*]+|[`»"”'*]+$/g, '').trim();
  const pre = [];
  let fz = 0;
  const srcLines = src.split('\n'), nz = srcLines.map((l, i) => [l.trim(), i]).filter(x => x[0]);
  if (nz.length > 2 && /^`{3,}\s*(markdown|md|text|txt)?$/i.test(nz[0][0]) && /^`{3,}$/.test(nz[nz.length - 1][0])) { srcLines[nz[0][1]] = ''; srcLines[nz[nz.length - 1][1]] = ''; }
  for (const raw of srcLines) {
    const fm0 = /^\s*(`{3,})(.*)$/.exec(raw);
    if (fm0 && (!fz || (fm0[1].length >= fz && !fm0[2].trim()))) { fz = fz ? 0 : fm0[1].length; pre.push(raw); continue; }
    if (fz || /^\s*>/.test(raw)) { pre.push(raw); continue; }
    let l = raw, m;
    if ((m = /^\s*\*{0,2}T[ií]tulo\.?\*{0,2}\s*Quitar:\s*(.+?)\s*→\s*Poner:\s*(.+)$/i.exec(l))) { const a = unqx(m[1]), b = unqx(m[2]); pre.push('**Buscar:** `' + a + '`', '**Quitar:** `' + a + '`', '**Poner:** `' + b + '`'); continue; }
    l = l.replace(/^(\s*[-•*]?\s*)\*\*\d+\.\*\*\s+(?=(?:Buscar|Quitar|Poner)\b)/i, '$1');
    if ((m = /^(.*?)\s+→\s+(?:\*\*)?Poner(?:\*\*)?:\s*(.*)$/i.exec(l)) && /^\s*[-•*]?\s*(?:\*\*)?(?:Buscar|Quitar)\b/i.test(m[1])) { pre.push(m[1], '**Poner:** ' + m[2]); continue; }
    if ((m = /^\s*\*\*\d+\.\*\*\s+(.*)$/.exec(l)) && /buscar\s+`/i.test(m[1])) { const bm = /buscar\s+`([^`]+)`/i.exec(m[1]); pre.push('**Buscar:** `' + bm[1] + '`', '**Nota:** ' + m[1]); continue; }
    if ((m = /^\s*\*\*(Quitar|Poner)\*\*\s*\((.*)\)\s*:\s*$/i.exec(l))) { pre.push('**Nota:** ' + m[1] + ' (' + m[2] + ')', '**' + m[1] + ':**'); continue; }
    pre.push(l);
  }
  const lines = pre;
  let part = 'I', ud = '', cur = null, field = null, quoteMode = false, sec = 'body', extra = [], sub = 0;
  const strip = s => s.replace(/\*\*/g, '').replace(/^\s*#{1,6}\s*/, '').replace(/^\s*[-•*]\s+(?=\S+\s*:)/, '').trim();
  const unq = s => s.trim().replace(/^[`«"“'*]+|[`»"”'*]+$/g, '').trim();
  const add = (k, v) => { cur[k] = cur[k] ? cur[k] + '\n' + v : v; };
  const close = () => {
    if (!cur) return;
    for (const k of ['problema', 'quitar', 'poner', 'nota', 'buscar', 'zona', 'epigrafe']) cur[k] = String(cur[k] || '').replace(/\n{3,}/g, '\n\n').trim();
    cur.nota = cur.nota.replace(/\*\*/g, '');
    for (const k of ['quitar', 'poner']) cur[k] = cur[k].replace(/^\*([^*\s](?:.*[^*\s])?)\*$/gm, '$1');
    if (extra.length) { const e = extra.join('\n').trim(); if (!cur.problema) cur.problema = e; else cur.nota = [cur.nota, e].filter(Boolean).join('\n'); }
    const cat = CATS.find(c => norm(c) === norm(cur.categoria));
    cur.categoria = cat || guessCat(cur);
    if (cur.problema || cur.poner || cur.quitar || cur.cambios.length || cur.nota || cur.buscar) out.incs.push(cur);
    cur = null; field = null; extra = []; quoteMode = false;
  };
  const open = (p, code, rest) => {
    close();
    const segs = rest.split(/\s*[›»]\s*/).map(s => s.replace(/[*`]+$/g, '').replace(/^[*`]+/, '').trim()).filter(Boolean);
    let u = ud;
    const tok = x => ((UD_RE.exec(x) || [''])[0]).replace(/\s+/g, '').toLowerCase();
    if (segs.length > 1 && UD_RE.test(segs[0])) { const s0 = segs.shift(); u = ud && tok(ud) === tok(s0) ? (s0.length > ud.length ? s0 : ud) : s0; ud = u; }
    cur = { parte: p, code, ud: u, epigrafe: segs[0] || '', zona: segs.slice(1).join(' › '), categoria: '', problema: '', buscar: '', quitar: '', poner: '', cambios: [], nota: '' };
    sub = 0;
  };
  let inFence = false, fenceLen = 3;
  for (const raw of lines) {
    if (sec === 'src') continue;
    const fm = /^\s*(`{3,})(.*)$/.exec(raw), fence = !!fm && (!inFence || (fm[1].length >= fenceLen && !fm[2].trim()));
    if (fence) { if (inFence) inFence = false; else { inFence = true; fenceLen = fm[1].length; } if (cur && field && /^(quitar|poner|nota)$/.test(field) && !/^\s*```\s*\w*\s*$/.test(raw)) add(field, raw); continue; }
    if (inFence) { if (cur && field && /^(quitar|poner|nota)$/.test(field)) add(field, raw); continue; }
    const quoted = /^\s*>/.test(raw);
    const body = quoted ? raw.replace(/^\s*>\s?/, '') : raw;
    const plain = strip(body);
    if (/CONTIN[ÚU]A EN EL SIGUIENTE/i.test(plain)) { out.more = true; continue; }
    if (!quoted) {
      const pl = plain.replace(/^=+\s*|\s*=+$/g, '').trim();
      let m;
      if (!cur && (m = /^curso\s*:\s*(.+)$/i.exec(pl))) { out.title = m[1].trim(); continue; }
      if (!cur && (m = /^archivo\s*:\s*(.+)$/i.exec(pl))) { out.file = m[1].trim(); continue; }
      if (/^(-{3,}|_{3,}|\*{3,})$/.test(pl)) { if (cur && field !== 'quitar' && field !== 'poner') field = null; continue; }
      if (/^(sources?|fuentes)\s*:?\s*$/i.test(pl)) { close(); sec = 'src'; continue; }
      if (/^(primera parte|parte i\b)/i.test(pl)) { close(); part = 'I'; sec = 'body'; continue; }
      if (/^(segunda parte|parte p\b|parte ii\b)/i.test(pl)) { close(); part = 'P'; sec = 'body'; continue; }
      if (/^observaciones generales/i.test(pl)) { close(); sec = 'obs'; continue; }
      if (sec === 'obs') {
        if (/^urgentes\s*:?\s*$/i.test(pl) || /^cambios (estructurales )?m[aá]s urgentes/i.test(pl)) { field = 'urg'; continue; }
        const nm = /^\s*(?:\d+[.)]|[-•*])\s+(.+)$/.exec(body);
        if (nm && (field === 'urg' || /^\s*\d+[.)]/.test(body))) out.obs.urgentes.push(strip(nm[1]));
        else if (pl) out.obs.resumen += (out.obs.resumen ? '\n' : '') + body.replace(/\*\*/g, '').trim();
        continue;
      }
      if ((m = /^([IP])\s*-\s*(\d+[a-z]?)\b\s*(?:[·:.\-–—|]\s*)?(.*)$/.exec(pl)) && (pl.length < 260)) { open(m[1].toUpperCase(), `${m[1].toUpperCase()}-${m[2]}`, m[3].replace(/\*+$/, '')); part = cur.parte; continue; }
      const isHead = /^\s*#/.test(body) || /^\s*\*\*/.test(body);
      if (UD_RE.test(pl) && (isHead || (!field && pl.length < 160)) && !LABEL_RE.test(pl)) { close(); ud = pl.replace(/[*`]+/g, '').trim(); continue; }
      if (!cur && !out.title && /:\s*cambios para el manual\s*$/i.test(pl)) { out.title = pl.replace(/:\s*cambios para el manual\s*$/i, '').trim(); continue; }
      if (!cur && !out.title && /^#\s/.test(body.trim()) && !/parte/i.test(pl)) { out.title = pl.replace(/:\s*cambios para el manual\s*$/i, '').trim(); continue; }
      const am = cur && /(^\s*(?:[-•*]\s+)?|[.:]\s+)\*\*(?:\d+\.\s*)?A[ñn]adir:?\*\*:?\s*(.*)$/i.exec(body);
      if (am) {
        const pref = body.slice(0, am.index + am[1].length).replace(/\*\*/g, '').trim();
        if (cur.quitar || cur.poner || cur.cambios.length) { const prev = cur; close(); sub++; cur = { ...prev, code: prev.code.replace(/[a-z]$/, '') + String.fromCharCode(97 + sub % 26), problema: '', buscar: '', quitar: '', poner: '', cambios: [], nota: '' }; }
        if (pref) extra.push(pref);
        let z = am[2].replace(/\*\*/g, '').replace(/[:：]\s*$/, '').trim();
        const zb = /\(buscar\s+`([^`]+)`\)/i.exec(z);
        if (zb) { cur.buscar = zb[1]; z = z.replace(zb[0], '').replace(/\s+/g, ' ').trim(); }
        cur.zona = [sub ? '' : cur.zona, z].filter(Boolean).join(' › ');
        cur.nuevo = true; field = 'poner'; quoteMode = false;
        continue;
      }
      if (cur && (m = LABEL_RE.exec(plain))) {
        const k = LABEL_KEY[norm(m[1])] || LABEL_KEY[m[1].toLowerCase()] || norm(m[1]);
        const v = m[2].trim();
        if (k === 'buscar' && cur.buscar && (cur.quitar || cur.poner || cur.cambios.length)) {
          const prev = cur; close(); sub++;
          cur = { ...prev, code: prev.code.replace(/[a-z]$/, '') + String.fromCharCode(97 + sub % 26), problema: prev.problema, buscar: '', quitar: '', poner: '', cambios: [], nota: '' };
        }
        field = k; quoteMode = false;
        if (k === 'cambios') { if (v && /→|->/.test(v)) cur.cambios.push(unq(v)); continue; }
        if (k === 'buscar') {
          const bm = /^`([^`]+)`\s*[.,;:]?\s*(.*)$/.exec(v);
          if (bm && bm[2]) { cur.buscar = bm[1].trim(); add('nota', bm[2].replace(/\*\*/g, '')); field = /\bpon(er)?\s*:\s*$/i.test(bm[2].replace(/\*\*/g, '')) ? 'poner' : /\bquita(r)?\s*:\s*$/i.test(bm[2].replace(/\*\*/g, '')) ? 'quitar' : 'nota'; }
          else cur.buscar = unq(v);
          continue;
        }
        if (v) {
          if (k === 'categoria' || k === 'zona' || k === 'epigrafe' || k === 'ud') cur[k] = v.replace(/[`*]/g, '').trim();
          else if (k === 'quitar' || k === 'poner') { const bm = /^`([^`]+)`\s*[.,;:]?\s*(.+)$/.exec(v); if (bm && !bm[2].includes('`')) { add(k, bm[1]); add('nota', bm[2].replace(/\*\*/g, '')); field = 'nota'; } else { add(k, unq(v)); if (/^(`[^`]*`|\*[^*].*\*)[.,;:]?$/.test(v.trim())) field = 'nota'; } }
          else add(k, v);
        }
        continue;
      }
    }
    if (!cur) continue;
    const bl = /^\s*[-•*]\s+(.+)$/.exec(body);
    if (bl && /\s(→|->)\s/.test(bl[1]) && (field === 'cambios' || field === null || field === 'buscar')) { cur.cambios.push(bl[1].replace(/`/g, '').trim()); continue; }
    if ((field === 'quitar' || field === 'poner') && !quoted && quoteMode && plain && !inFence) { field = 'nota'; add('nota', body.trim()); continue; }
    if (field === 'quitar' || field === 'poner' || field === 'nota' || field === 'problema') {
      if (quoted) quoteMode = true;
      if (!body.trim() && !cur[field]) continue;
      add(field, quoted ? body : body.replace(/\s+$/, ''));
      continue;
    }
    if (field === 'cambios' && bl) { cur.cambios.push(bl[1].replace(/`/g, '').trim()); continue; }
    if (plain) extra.push(body.trim().replace(/^[-•*]\s+/, ''));
  }
  close();
  return out;
}
const incKey = i => [i.code, norm(i.buscar), norm(String(i.quitar || '').slice(0, 80)), norm(String(i.problema || '').slice(0, 60))].join('|');
function saveParsed(a, parsed) {
  const have = new Set(incsOf(a.id).map(incKey));
  const base = AU.incs.filter(i => i.aid === a.id).reduce((m, i) => Math.max(m, i.pos || 0), 0);
  let added = 0, dup = 0;
  parsed.incs.forEach((o, n) => {
    if (have.has(incKey(o))) { dup++; return; }
    const i = { id: uid('i'), aid: a.id, chunk: -1, pos: base + 1 + n, code: o.code || '', parte: o.parte === 'I' ? 'I' : 'P', ud: o.ud, epigrafe: o.epigrafe, zona: o.zona, categoria: o.categoria, problema: o.problema, buscar: o.buscar, quitar: o.quitar, poner: o.poner, cambios: o.cambios.slice(0, 60), nota: o.nota, done: false, doneAt: null, doneBy: '', at: Date.now() };
    AU.incs.push(i); Store.put('incidencias/' + i.id, i); added++;
  });
  if (parsed.obs.resumen || parsed.obs.urgentes.length) { const obs = { resumen: parsed.obs.resumen.slice(0, 8000), urgentes: parsed.obs.urgentes.slice(0, 15) }; a.obs = obs; Store.patch('auditorias/' + a.id, { obs, updatedAt: Date.now() }); }
  return { added, dup };
}
function pasteSummary(p) {
  const nI = p.incs.filter(i => i.parte === 'I').length, nP = p.incs.length - nI, uds = new Set(p.incs.map(i => i.ud).filter(Boolean)).size;
  return p.incs.length ? `${nI} de la primera parte · ${nP} propias · ${plural(uds, 'unidad', 'unidades')}${p.more ? ' · falta la continuación' : ''}` : 'Todavía no reconozco ninguna incidencia';
}
function updPastePreview() {
  const ta = $('#pz-text'); if (!ta) return;
  const p = parseAudit(ta.value);
  ui.pzText = ta.value;
  const n = $('#pz-n'), s = $('#pz-sum'), t = $('#pz-title'), go = $('#pz-go');
  if (n) n.textContent = p.incs.length;
  if (s) s.textContent = pasteSummary(p);
  if (t && !ui.pzTitleTouched) t.value = p.title || '';
  if (go) go.disabled = !p.incs.length || !Store.writable;
}
function pasteForm(a) {
  modal(`${xBtn}<h2>Añadir incidencias</h2><p class="lead">Pega la continuación de la auditoría (o una auditoría nueva del mismo curso). Las incidencias que ya estén no se repiten.</p><div class="form"><label class="field">Texto de la auditoría<textarea id="pa-text" style="min-height:260px" placeholder="### I-12 · 3.2. … › primer párrafo&#10;CATEGORÍA: …"></textarea></label><p class="tiny" id="pa-sum">Todavía no reconozco ninguna incidencia</p><div class="md-acts"><button type="button" class="btn ghost left" data-act="copy-prompt">${icon('copy')} Copiar prompt</button><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn pri" data-act="paste-append" data-id="${esc(a.id)}" id="pa-go" disabled>Añadir</button></div></div>`, true);
}
function autoWhere() {
  const el = $('.inc.next');
  if (!el || !$('.inc.done')) return;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1700);
}

Object.assign(ACTS, {
  bin: () => binForm(),
  restore: (t, id) => {
    const b = binCache.get(id); if (!b) return;
    snap();
    if (!restoreBin(b)) return;
    Store.patch('papelera/' + id, { restoredAt: Date.now(), restoredBy: Store.me });
    binCache.delete(id);
    $('#bin-' + CSS.escape(id))?.remove();
    commit(); toast(`${BIN_LABEL[b.kind] || 'Elemento'} restaurado`);
  },
  'au-tier': (t, id) => { ui.auTier = id === 'default' ? 'default' : 'complex'; draw(false); },
  'au-start': () => startAudit(),
  'au-focus': () => { if (ui.incMode === 'pdf') { ui.incMode = 'pegar'; draw(false); } const u = $('#au-up'); u?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); setTimeout(() => $('#pz-text')?.focus({ preventScroll: true }), reduce ? 0 : 400); },
  'inc-mode': (t, id) => { ui.incMode = id === 'pdf' ? 'pdf' : 'pegar'; draw(false); },
  'copy-prompt': () => copyText(AUDIT_PROMPT, 'Prompt copiado: pégalo en una conversación nueva junto al PDF'),
  'paste-create': () => {
    if (!Store.writable) { toast('Necesitas permiso de Colaborador para crear auditorías'); return; }
    const p = parseAudit($('#pz-text')?.value || '');
    if (!p.incs.length) { toast('No reconozco ninguna incidencia en el texto'); return; }
    const title = (($('#pz-title')?.value || '').trim() || p.title || 'Curso sin título').slice(0, 160), now = Date.now();
    const a = { id: uid('a'), title, file: p.file || '', source: 'pegada', status: 'lista', chunks: 0, chunkDone: 0, createdAt: now, updatedAt: now, by: Store.me, more: !!p.more, obs: null };
    AU.list.push(a); Store.put('auditorias/' + a.id, a);
    const r = saveParsed(a, p);
    ui.pzText = ''; ui.pzTitle = ''; ui.pzTitleTouched = false; ui.af = 'all'; ui.acat = ''; ui.aq = '';
    go('auditoria-' + a.id);
    toast(`Auditoría creada con ${plural(r.added, 'incidencia', 'incidencias')}${p.more ? '. Falta pegar la continuación' : ''}`);
  },
  'au-add': (t, id) => { const a = AU.list.find(x => x.id === id); if (a) pasteForm(a); },
  'paste-append': (t, id) => {
    const a = AU.list.find(x => x.id === id), p = parseAudit($('#pa-text')?.value || '');
    if (!a || !p.incs.length) { toast('No reconozco ninguna incidencia en el texto'); return; }
    const r = saveParsed(a, p);
    a.more = !!p.more; Store.patch('auditorias/' + a.id, { more: a.more, updatedAt: Date.now() });
    closeModal(); draw(false);
    toast(`${plural(r.added, 'incidencia añadida', 'incidencias añadidas')}${r.dup ? ` · ${r.dup} ya estaban` : ''}`);
  },
  'au-stop': () => auCtl && auCtl.abort(),
  'au-continue': () => { const a = AU.list.find(x => x.id === ui.param); if (a) runAudit(a, {}); },
  af: (t, id) => { ui.af = id; draw(false); replay('.inc.li'); },
  'au-where': () => {
    if (ui.af === 'done') { ui.af = 'all'; draw(false); }
    const el = $('.inc.next') || $('.inc:not(.done)');
    if (!el) { toast('No queda nada por corregir'); return; }
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1700);
  },
  'au-jump': (t, id) => {
    const find = () => $$('.ud-h').find(h => h.dataset.k === id);
    let h = find();
    if (!h) { ui.af = 'all'; ui.acat = ''; ui.aq = ''; draw(false); h = find(); }
    h?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  },
  'inc-toggle': (t, id) => {
    const i = AU.incs.find(x => x.id === id); if (!i) return;
    if (!Store.writable) { toast('Necesitas permiso de Colaborador para marcar incidencias'); return; }
    i.done = !i.done; i.doneAt = i.done ? Date.now() : null; i.doneBy = i.done ? Store.me : '';
    Store.patch('incidencias/' + id, { done: i.done, doneAt: i.doneAt, doneBy: i.doneBy });
    const card = t.closest('.inc');
    card.classList.toggle('done', i.done);
    card.querySelectorAll('[data-act="inc-toggle"]').forEach(b => b.setAttribute('aria-pressed', String(i.done)));
    const go = card.querySelector('.inc-go');
    if (go) go.innerHTML = i.done ? `${icon('tick')} Corregida · ${esc(fShort(new Date()))}` : 'Marcar como corregida';
    badges();
    if (ui.af === 'pend' && i.done) { setTimeout(() => card.classList.add('gone'), 350); later(850); } else later(900);
  },
  'inc-copy': (t, id) => { const i = AU.incs.find(x => x.id === id), v = i && i[t.dataset.f]; if (v) copyText(v, t.dataset.f === 'buscar' ? 'Texto para buscar copiado' : 'Texto corregido copiado'); },
  'au-copyall': (t, id) => { const a = AU.list.find(x => x.id === id); if (a) copyText(auditText(a), 'Auditoría copiada'); },
  'au-dl': async (t, id) => {
    const a = AU.list.find(x => x.id === id); if (!a) return;
    const filename = `auditoria-${norm(a.title).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'curso'}.md`;
    try { const d = dlCap && await dlCap; if (d) { await d.save({ filename, data: auditText(a) }); toast('Auditoría descargada'); return; } } catch (e) { /* sigue con copiar */ }
    copyText(auditText(a), 'No se puede descargar aquí: la he copiado');
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'au-ins') ui.auIns = t.value;
  else if (t.id === 'pz-text') updPastePreview();
  else if (t.id === 'pz-title') { ui.pzTitle = t.value; ui.pzTitleTouched = true; }
  else if (t.id === 'pa-text') { const p = parseAudit(t.value), s2 = $('#pa-sum'), g = $('#pa-go'); if (s2) s2.textContent = pasteSummary(p); if (g) g.disabled = !p.incs.length; }
  else if (t.id === 'aq') { ui.aq = t.value; draw(false); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'au-file' && t.files[0]) { ui.auFile = t.files[0]; draw(false); }
  else if (t.id === 'acat') { ui.acat = t.value; draw(false); }
  else if (t.id === 'au-refile' && t.files[0]) { const a = AU.list.find(x => x.id === ui.param); if (a) runAudit(a, { file: t.files[0] }); }
});
/* Arrastrar eventos y entregas a otro día (y, en la semana, a otra hora) */
const dropTarget = e => e.target.closest && e.target.closest('.mc[data-date], .dcol[data-date], .mini-g button[data-date], .wk-days [data-date]');
function clearDrop() { $$('.dropt').forEach(x => x.classList.remove('dropt')); }
document.addEventListener('dragstart', e => {
  const s = e.target.closest && e.target.closest('[data-drag]');
  if (!s) return;
  ui.drag = s.dataset.drag; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', ui.drag); } catch (x) { /* nada */ }
  setTimeout(() => { s.classList.add('dragging'); const pp = s.closest('.wk-pop'); if (pp) pp.classList.add('ghosted'); }, 0);
});
document.addEventListener('dragend', () => { ui.drag = null; clearDrop(); $$('.dragging').forEach(x => x.classList.remove('dragging')); $$('.wk-pop.ghosted').forEach(x => x.classList.remove('ghosted')); });
document.addEventListener('dragover', e => {
  if (!ui.drag) return;
  const t = dropTarget(e); if (!t) return;
  e.preventDefault(); e.dataTransfer.dropEffect = 'move';
  if (!t.classList.contains('dropt')) { clearDrop(); t.classList.add('dropt'); }
});
document.addEventListener('drop', e => {
  if (!ui.drag) return;
  const t = dropTarget(e), [kind, id] = ui.drag.split(':'); ui.drag = null; clearDrop();
  if (!t) return;
  e.preventDefault(); e.stopPropagation();
  const date = t.dataset.date;
  if (kind === 'dl') { const c = getC(id); if (!c || c.deadline === date) return; snap(); c.deadline = date; touch(c); commit(); toast(`Entrega de «${c.name}» movida al ${fDate(parseYmd(date))}`, true); return; }
  const ev = S.events.find(x => x.id === id); if (!ev) return;
  let start = ev.start, end = ev.end;
  if (t.classList.contains('dcol') && ev.start) {
    const dur = Math.max(15, toMin(ev.end || ev.start) - toMin(ev.start)), y = e.clientY - t.getBoundingClientRect().top;
    let s0 = H0 * 60 + Math.round(y / HH * 4) * 15; s0 = Math.min(Math.max(s0, H0 * 60), H1 * 60 - dur);
    start = `${pad(Math.floor(s0 / 60))}:${pad(s0 % 60)}`; const e0 = s0 + dur; end = `${pad(Math.floor(e0 / 60))}:${pad(e0 % 60)}`;
  }
  if (ev.date === date && ev.start === start) return;
  snap(); ev.date = date; ev.start = start; ev.end = end; ui.pop = null; commit(); if (ui.tpId === ev.id) tpRender();
  toast(`«${ev.title}» movida al ${fDate(parseYmd(date))}${t.classList.contains('dcol') && start ? ' a las ' + start : ''}`, true);
}, true);
document.addEventListener('dragover', e => { if (ui.route === 'incidencias') { e.preventDefault(); $('#au-drop')?.classList.add('over'); } });
document.addEventListener('dragleave', e => { if (!e.relatedTarget) $('#au-drop')?.classList.remove('over'); });
document.addEventListener('drop', e => {
  if (ui.route !== 'incidencias') return;
  e.preventDefault();
  const f = [...(e.dataTransfer?.files || [])].find(x => /\.pdf$/i.test(x.name) || x.type === 'application/pdf');
  if (f) { ui.auFile = f; draw(false); } else toast('Suelta un archivo PDF');
});

/* ---------- Tareas del calendario (panel de detalle al estilo Asana) ---------- */
const curTask = () => S.events.find(e => e.id === ui.tpId) || ui.tpDraft || null;
const whoList = () => [...new Set([S.profile.name, ...S.events.map(e => e.assignee), ...S.events.flatMap(e => e.comments.map(c => c.by))].filter(Boolean))];
const avatar = name => { const p = S.profile; return name && name === p.name && p.photo ? `<span class="av" style="background-image:url('${esc(p.photo)}')"></span>` : `<span class="av">${esc(initials(name || '?'))}</span>`; };
const rich = s => esc(s).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`).replace(/\n/g, '<br>');
function tpSet(patch, then, task) {
  const t = task || curTask(); if (!t) return;
  Object.assign(t, patch);
  if (ui.tpDraft === t && t.title.trim()) { if (!t.color) t.color = nextTaskColor(S.settings); S.events.push(t); ui.tpDraft = null; }
  if (!ui.tpDraft) { persist(); if (then === 'draw') draw(false); }
}
function toggleTask(id) {
  const t = S.events.find(e => e.id === id) || (ui.tpDraft && ui.tpDraft.id === id ? ui.tpDraft : null); if (!t) return;
  if (ui.tpDraft === t && !t.title.trim()) { toast('Escribe primero el título de la tarea'); return; }
  const done = !t.done;
  tpSet({ done, doneAt: done ? Date.now() : 0, section: done ? 'Hecho' : (t.section === 'Hecho' ? 'Tareas nuevas' : t.section) }, undefined, t);
  draw(false); if (ui.tpId === id) tpRender();
  if (done) toast('Tarea finalizada', true);
}
function openTask(id) { if (!S.events.some(e => e.id === id)) return; ui.cpId = null; ui.tpId = id; ui.tpDraft = null; ui.tpMore = false; tpRender(); }
function newTask(p = {}) {
  ui.tpDraft = normTask({ id: uid('ev'), title: '', assignee: S.profile.name || '', created: Date.now(), ...p });
  ui.cpId = null; ui.tpId = ui.tpDraft.id; ui.tpMore = false; tpRender();
  setTimeout(() => $('#tp-title')?.focus(), 120);
}
function tpClose() {
  if (ui.tpDraft && !ui.tpDraft.title.trim()) ui.tpDraft = null;
  ui.tpId = null; ui.tpDraft = null; ui.tpMore = false; ui.cpId = null;
  const el = $('#tp'); el.classList.remove('cp'); el.classList.remove('open'); el.setAttribute('aria-hidden', 'true');
}
const STAT = { 'Tareas nuevas': 'nueva', 'En curso': 'curso', 'En revisión': 'rev', 'Hecho': 'hecho' };
const fFull = d => `${fShort(d)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
function tpSection(v) {
  const k = curTask(); if (!k || !SECTIONS.includes(v)) return;
  tpSet({ section: v, done: v === 'Hecho' ? true : (k.section === 'Hecho' ? false : k.done), doneAt: v === 'Hecho' ? (k.doneAt || Date.now()) : 0 }, 'draw');
  tpRender();
}
function tpHTML(t) {
  const c = getC(t.courseId), m = c ? getM(c.masterId) : null, over = t.date && !t.done && t.date < ymd(), s = courseStatsSafe(c), me = S.profile.name || 'Alguien';
  const st = STAT[t.section] || 'nueva';
  const head = `<div class="tq-head"><i class="tq-ico tcol" style="${tv(t)}">${icon('cal')}</i><input id="tp-title" class="tq-title" value="${esc(t.title)}" placeholder="Nombre de la tarea" aria-label="Nombre de la tarea" autocomplete="off"><label class="tq-pill st-${st}"><i></i><select id="tp-sec" aria-label="Estado de la tarea">${SECTIONS.map(x => `<option ${x === t.section ? 'selected' : ''}>${x}</option>`).join('')}</select></label><span class="end"><button class="tq-avs" data-act="tp-focus-who" aria-label="Responsable" title="Responsable">${t.assignee ? avatar(t.assignee) : icon('userplus')}</button><button class="btn sm pri" data-act="tp-link">${icon('link')} Compartir</button><button class="ib" data-act="tp-expand" aria-label="Ampliar o reducir el panel">${icon('expand')}</button><span class="pwrap"><button class="ib" data-act="tp-more" aria-label="Más acciones">${icon('more')}</button><div class="tp-menu" ${ui.tpMore ? '' : 'hidden'}><button data-act="tp-dup">${icon('copy')} Duplicar tarea</button><button class="danger" data-act="tp-del">${icon('trash')} Eliminar tarea</button></div></span><button class="ib" data-act="tp-close" aria-label="Cerrar el panel">${icon('panelx')}</button></span></div>`;
  const desc = `<h3>Descripción de la tarea</h3><textarea id="tp-desc" class="tq-desc" rows="3" placeholder="¿De qué trata esta tarea? Añade los detalles aquí.">${esc(t.desc)}</textarea>`;
  const roles = `<h3>Responsables</h3><div class="tq-roles"><button class="tq-add" data-act="tp-focus-who"><i>${icon('plus')}</i><span>Añadir responsable</span></button><div class="tq-role">${avatar(t.assignee)}<div><input id="tp-who" list="tp-whol" value="${esc(t.assignee)}" placeholder="Sin asignar" autocomplete="off" aria-label="Responsable"><small>Responsable</small></div>${t.assignee ? `<button class="ib x" data-act="tp-clear-who" aria-label="Quitar responsable">${icon('x')}</button>` : ''}<datalist id="tp-whol">${whoList().map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>${t.created ? `<div class="tq-role">${avatar(me)}<div><b>${esc(me)}</b><small>Creador</small></div></div>` : ''}</div>`;
  const proj = `<h3>Proyecto</h3><div class="tq-proj"><div class="tq-pk ${c ? '' : 'none'}" style="${tv(t)}"><b>${esc(c ? c.name : 'Sin proyecto')}</b><small>${c ? esc(m ? m.name : 'Curso') : 'Elige un curso'}</small></div><div class="tq-pi"><select id="tp-course" aria-label="Proyecto (curso)"><option value="">Sin proyecto</option>${ordered().map(o => `<option value="${o.id}" ${o.id === t.courseId ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select><p>${c ? `Progreso del curso: <b>${s.pct}%</b>${c.deadline ? ` · Entrega: <b>${esc(fShort(parseYmd(c.deadline)))}</b>` : ''}` : 'Vincula la tarea a un curso para ver aquí su progreso y su entrega.'}</p>${c ? `<a class="lnk" href="#curso-${c.id}">Abrir curso →</a>` : ''}</div></div>`;
  const nd = t.subs.filter(x => x.done).length;
  const subs = `<h3>Subtareas${t.subs.length ? `<span class="cnt">${nd}/${t.subs.length}</span>` : ''}</h3><div class="tq-subs">${t.subs.map(x => `<div class="tp-sub ${x.done ? 'done' : ''}"><button class="ck" data-act="tp-sub" data-id="${x.id}" aria-pressed="${x.done}" aria-label="Marcar subtarea">${icon('tick')}</button><span>${esc(x.title)}</span><button class="ib x" data-act="tp-sub-del" data-id="${x.id}" aria-label="Eliminar subtarea">${icon('x')}</button></div>`).join('')}<label class="tq-subadd">${icon('plus')}<input id="tp-sub-in" data-enter="tp-sub-add" placeholder="Añadir subtarea (Intro para guardar)" aria-label="Nueva subtarea"></label></div>`;
  const last = t.comments[t.comments.length - 1];
  const card = `<div class="tq-card st-${st}">${last ? `<h4>Último comentario · ${esc(fShort(new Date(last.at)))}</h4><p>${rich(last.text)}</p><div class="tq-by">${avatar(last.by)}<span><b>${esc(last.by)}</b><small>${esc(fFull(new Date(last.at)))}</small></span><button class="tq-like ${t.liked ? 'on' : ''}" data-act="tp-like" aria-pressed="${!!t.liked}" aria-label="Me gusta">${t.liked ? 1 : 0} ${icon('thumb')}</button></div>` : `<h4>Sin comentarios todavía</h4><p>Escribe un comentario abajo para dejar aquí la última actualización de la tarea.</p><div class="tq-by"><span></span><button class="tq-like ${t.liked ? 'on' : ''}" data-act="tp-like" aria-pressed="${!!t.liked}" aria-label="Me gusta">${t.liked ? 1 : 0} ${icon('thumb')}</button></div>`}</div>`;
  const date = `<div class="tq-date ${over ? 'over' : ''}"><span class="dcirc">${icon('cal')}</span><div><input type="date" id="tp-date" value="${esc(t.date)}" aria-label="Fecha de entrega">${t.date ? `<button class="ib x" data-act="tp-clear-date" aria-label="Quitar fecha">${icon('x')}</button>` : ''}</div><div class="tq-time">${t.start ? `<input type="time" id="tp-start" value="${esc(t.start)}" aria-label="Hora de inicio"><span>–</span><input type="time" id="tp-end" value="${esc(t.end)}" aria-label="Hora de fin"><button class="ib x" data-act="tp-clear-time" aria-label="Quitar hora">${icon('x')}</button>` : `<button class="lnk" data-act="tp-add-time">+ Añadir hora</button>`}</div></div>`;
  const evts = [...t.comments.map(x => ({ at: x.at, k: 'cm', x })), ...(t.done && t.doneAt ? [{ at: t.doneAt, k: 'done' }] : []), ...(t.created ? [{ at: t.created, k: 'new' }] : [])].sort((p, q) => q.at - p.at);
  const tl = `<div class="tq-tl">${evts.map(v => v.k === 'cm' ? `<div class="tq-ti cm"><i></i><div><b>${esc(v.x.by)} comentó</b><small>${esc(fFull(new Date(v.at)))}</small><p>${rich(v.x.text)}</p></div><button class="ib x" data-act="tp-cm-del" data-id="${v.x.id}" aria-label="Eliminar comentario">${icon('x')}</button></div>` : `<div class="tq-ti ${v.k}"><i></i><div><b>${v.k === 'done' ? 'Tarea finalizada' : esc(me) + ' creó la tarea'}</b><small>${esc(fFull(new Date(v.at)))}</small></div></div>`).join('')}</div>`;
  const side = `<aside class="tq-side"><div class="tq-st st-${st}"><h2>${esc(t.section)}</h2><button class="btn sm line" data-act="tp-next">Actualizar estado</button></div><button class="tp-done wide ${t.done ? 'on' : ''}" data-act="tp-done">${icon('tick')} ${t.done ? 'Finalizada' : 'Marcar como finalizada'}</button>${card}${date}<h5>Actividad</h5>${tl}</aside>`;
  const comp = `<div class="tp-comp"><textarea id="tp-cm" rows="2" placeholder="Agrega un comentario (Ctrl+Intro para enviar)"></textarea><button class="btn sm pri" data-act="tp-comment" aria-label="Enviar comentario">${icon('send')}</button></div>`;
  return `<div class="tq">${head}<div class="tp-body tq-body"><main class="tq-main">${desc}${roles}${proj}${subs}</main>${side}</div>${comp}</div>`;
}
const courseStatsSafe = c => c ? courseStats(c) : { pct: 0 };
function tpRender() {
  const t = curTask(), el = $('#tp'); if (!t) return;
  el.classList.remove('cp');
  const keep = el.querySelector('.tp-body')?.scrollTop || 0;
  el.innerHTML = tpHTML(t);
  el.classList.add('open'); el.setAttribute('aria-hidden', 'false');
  const b = el.querySelector('.tp-body'); if (b) b.scrollTop = keep;
}
function tpField(t, fin) {
  const k = curTask(); if (!k) return;
  switch (t.id) {
    case 'tp-title': tpSet({ title: t.value.trim() ? t.value : k.title }); if (fin) { if (!t.value.trim() && !ui.tpDraft) t.value = k.title; draw(false); } break;
    case 'tp-desc': tpSet({ desc: t.value }); break;
    case 'tp-who': tpSet({ assignee: t.value.trim() }); if (fin) { draw(false); tpRender(); } break;
    case 'tp-sec': tpSection(t.value); break;
    case 'tp-date': tpSet({ date: t.value }, 'draw'); if (t.value) calFocus(parseYmd(t.value)); tpRender(); break;
    case 'tp-start': { let end = k.end; if (!end || toMin(end) <= toMin(t.value)) { const e0 = Math.min(toMin(t.value) + 60, 24 * 60 - 1); end = `${pad(Math.floor(e0 / 60))}:${pad(e0 % 60)}`; } tpSet({ start: t.value, end }, 'draw'); if (fin) tpRender(); break; }
    case 'tp-end': if (toMin(t.value) <= toMin(k.start)) { toast('La hora de fin debe ser posterior al inicio'); t.value = k.end; return; } tpSet({ end: t.value }, 'draw'); break;
    case 'tp-course': tpSet({ courseId: t.value }, 'draw'); tpRender(); break;
    default:
  }
}
document.addEventListener('input', e => { if (e.target.closest && e.target.closest('#tp') && e.target.id !== 'tp-cm' && e.target.id !== 'tp-sub-in') { if (e.target.id === 'tp-title' || e.target.id === 'tp-desc') tpField(e.target, false); } });
document.addEventListener('change', e => { if (e.target.closest && e.target.closest('#tp')) tpField(e.target, true); });
document.addEventListener('focusout', e => { if (e.target.id === 'tp-title') tpField(e.target, true); });

/* ---------- Panel lateral del curso (desde el calendario) ---------- */
ui.cpId = null; ui.cpOpen = { mas: false, ck: true, vid: true, idx: false, tar: true }; ui.cpTab = 'notas';
const cpSec = (k, title, body, cnt = '') => `<details class="cp-sec" data-k="${k}" ${ui.cpOpen[k] ? 'open' : ''}><summary><span>${title}${cnt ? `<em>${cnt}</em>` : ''}</span>${icon('chev-d')}</summary><div class="cp-b">${body}</div></details>`;
const cpF = (label, inner, wide) => `<label class="cp-f ${wide ? 'wide' : ''}"><span>${label}</span>${inner}</label>`;
const cpIn = (f, v, o = '') => `<input data-cp="${f}" value="${esc(v ?? '')}" ${o} autocomplete="off">`;
const caRow = (label, inner) => `<div class="ca-row"><span>${label}</span><div>${inner}</div></div>`;
const caSel = (f, opts, cur) => `<select data-cp="${f}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(cur ?? '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const caSec = (k, title, cnt, add, body) => `<details class="ca-sec" data-k="${k}" ${ui.cpOpen[k] ? 'open' : ''}><summary><h3>${title}</h3>${cnt ? `<em>${cnt}</em>` : ''}${add ? `<button class="ib" data-act="cp-focus" data-id="${add}" aria-label="Añadir">${icon('plus')}</button>` : ''}<i>${icon('chev-d')}</i></summary><div class="ca-sb">${body}</div></details>`;
function cpHTML(c) {
  const s = courseStats(c), m = getM(c.masterId), col = c.color || '#0b3b2d', over = c.deadline && !s.done && c.deadline < ymd();
  const tasks = S.events.filter(e => e.courseId === c.id).sort((x, y) => (x.date || '9') < (y.date || '9') ? -1 : 1);
  const left = c.deadline && !s.done ? leftText(c.deadline) : '';
  const top = `<div class="tp-top"><button class="tp-done ${s.done ? 'on' : ''}" data-act="cp-status" data-id="${c.id}">${icon('tick')} ${s.done ? 'Terminado' : 'Marcar como terminado'}</button><span class="end">${avatar(S.profile.name)}<button class="btn sm line" data-act="go-course" data-id="${c.id}">Ir al curso ${icon('arrow')}</button><span class="tp-sep"></span><button class="ib" data-act="cp-copy" data-id="${c.id}" aria-label="Copiar el enlace del curso" title="Copiar enlace">${icon('link')}</button><button class="ib" data-act="tp-expand" aria-label="Ampliar o reducir el panel" title="Ampliar">${icon('expand')}</button><button class="ib" data-act="tp-close" aria-label="Cerrar el panel" title="Cerrar">${icon('panelx')}</button></span></div>`;
  const ban = `<div class="tp-ban">${icon('info')}<span>${m ? esc(m.name) : 'Curso sin máster'}${c.propietario && c.propietario !== 'Pendiente' ? ' · ' + esc(c.propietario) : ''}</span><b class="ca-pct">${s.pct}%</b></div>`;
  const fields = [
    caRow('Estado', caSel('status', [['curso', 'En curso'], ['terminado', 'Terminado']], s.done ? 'terminado' : 'curso')),
    caRow('Máster', caSel('masterId', [['', 'Sin máster'], ...S.masters.map(x => [x.id, x.name])], c.masterId)),
    caRow('Fecha de entrega', `<input type="date" data-cp="deadline" value="${esc(c.deadline || '')}" class="${over ? 'late' : ''}">${left ? `<small class="ca-left ${over ? 'late' : ''}">${esc(left)}</small>` : ''}`),
    caRow('Propietario', cpIn('propietario', c.propietario, 'list="cp-empl" placeholder="Pendiente"') + `<datalist id="cp-empl">${['Euroinnova', 'Inesem', 'Structuralia', ...SCORM_EMP].filter((v, i, r) => r.indexOf(v) === i).map(v => `<option value="${esc(v)}">`).join('')}</datalist>`),
    caRow('Proyecto', cpIn('proyecto', c.proyecto, 'list="cp-projl" placeholder="Sin proyecto"') + `<datalist id="cp-projl">${proyectos().map(v => `<option value="${esc(v)}">`).join('')}</datalist>`),
    caRow('Código Innotutor', cpIn('code', c.code, 'placeholder="—"')),
    caRow('Enlace EducaLLM', cpIn('educallm', c.educallm, 'placeholder="https://www.educallm.com/program/…"') + (eduUrl(c.educallm) ? `<a class="ib" href="${esc(eduUrl(c.educallm))}" target="_blank" rel="noopener" aria-label="Abrir en EducaLLM" title="Abrir en EducaLLM">${icon('link')}</a>` : '')),
    caRow('Horas · palabras', `<span class="ca-duo">${cpIn('horas', c.horas, 'inputmode="numeric" placeholder="Horas"')}${cpIn('words', c.words, 'inputmode="numeric" placeholder="Palabras"')}</span>`)
  ].join('');
  const mas = `<div class="ca-fields">${caRow('Nº de módulo', cpIn('modulo', c.modulo, 'placeholder="—"'))}${caRow('Alcance', caSel('alcance', [['', '—'], ['Nacional', 'Nacional'], ['Internacional', 'Internacional'], ['LATAM', 'LATAM']], c.alcance))}${caRow('TOP 50', `<label class="ca-ck"><input type="checkbox" data-cp="top50" ${c.top50 ? 'checked' : ''}> Proyecto TOP 50</label>`)}${caRow('Empresa', cpIn('empresa', c.empresa, 'list="cp-eml" placeholder="—"') + `<datalist id="cp-eml">${SCORM_EMP.map(v => `<option value="${esc(v)}">`).join('')}</datalist>`)}${caRow('Área', cpIn('area', c.area, 'list="cp-arl" placeholder="—"') + `<datalist id="cp-arl">${SCORM_AREAS.map(v => `<option value="${esc(v)}">`).join('')}</datalist>`)}${caRow('Facultad', cpIn('facultad', c.facultad, 'list="cp-fcl" placeholder="—"') + `<datalist id="cp-fcl">${SCORM_FAC.map(v => `<option value="${esc(v)}">`).join('')}</datalist>`)}${caRow('Ruta / carpeta', cpIn('ruta', c.ruta, 'placeholder="—"'))}${caRow('Color', `<input type="color" data-cp="color" value="${esc(col)}">`)}</div>`;
  const cb = (act, id, on, label) => `<button class="ca-cb ${on ? 'on' : ''}" data-act="${act}" data-id="${id}" aria-pressed="${!!on}" aria-label="${label}">${icon('tick')}</button>`;
  const ck = `<div data-sort="${c.id}">${c.checklist.map(k => `<div class="ca-it ${k.done ? 'done' : ''}" data-sk="${k.id}">${GRIP}${cb('cp-ck', k.id, k.done, 'Marcar tarea')}<span>${esc(k.text)}</span></div>`).join('')}${c.checklist.length ? '' : '<p class="ca-none">Este curso aún no tiene checklist.</p>'}</div><label class="ca-add">${icon('plus')}<input data-cpin="ck" placeholder="Añadir tarea (Intro para guardar)" autocomplete="off"></label>${c.checklist.length ? '' : `<button class="btn sm line" data-act="cp-template">Poner la plantilla (${plural(S.settings.checklist.length, 'tarea', 'tareas')})</button>`}`;
  const vid = `<div class="ca-ai"><span>${icon('spark')} Vídeos dados por la IA</span><button class="ib" data-act="cp-ai" data-id="-1" aria-label="Uno menos" ${c.aiVideos ? '' : 'disabled'}>${icon('minus')}</button><b>${+c.aiVideos || 0}</b><button class="ib" data-act="cp-ai" data-id="1" aria-label="Uno más">${icon('plus')}</button></div>${c.videos.map(v => `<div class="ca-it ${v.status === 'insertado' ? 'done' : ''}"><button class="vcode" data-act="copy-code" data-id="${v.id}" title="Copiar código">${esc(v.code || '—')}</button><span>${esc(v.title)}</span><button class="st ${v.status}" data-act="cp-vst" data-id="${v.id}" title="Cambiar estado">${VIDEO_LABEL[v.status] || v.status}</button></div>`).join('') || '<p class="ca-none">Sin vídeos de la videoteca todavía.</p>'}<div class="ca-vadd"><input data-cpin="vc" placeholder="Código" aria-label="Código del vídeo"><input data-cpin="vt" placeholder="Nombre del vídeo (Intro para añadir)" aria-label="Nombre del vídeo" autocomplete="off"></div>`;
  const idx = c.units.length ? c.units.map(u => { const d = u.items.filter(i => i.done).length; return `<div class="ca-u"><b>Unidad ${esc(u.num)}. ${esc(u.title)}</b><small>${d}/${u.items.length}</small></div>${u.items.map(it => `<div class="ca-it ${it.done ? 'done' : ''} ${it.level === 3 ? 'l3' : ''}">${cb('cp-item', it.id, it.done, 'Marcar epígrafe')}<em>${esc(it.num)}</em><span>${esc(it.title)}</span></div>`).join('')}`; }).join('') : '<p class="ca-none">Este curso aún no tiene índice. Impórtalo desde el curso.</p>';
  const tar = `${tasks.map(x => `<button class="ca-it ca-tk ${x.done ? 'done' : ''}" style="--tc:${x.color || '#7C9A82'}" data-act="open-task" data-id="${x.id}"><i></i><span>${esc(x.title)}</span><small>${x.date ? esc(fDate(parseYmd(x.date))) : ''}</small></button>`).join('') || '<p class="ca-none">Este curso aún no tiene tareas.</p>'}<button class="ca-addb" data-act="new-task" data-cid="${c.id}">${icon('plus')} Nueva tarea</button>`;
  const me = S.profile.name || 'Mauricio', ns = c.notes.slice().sort((x, y) => (y.pin - x.pin) || (y.at - x.at));
  const KL = { e: 'completó un epígrafe', c: 'completó un punto de la checklist', v: 'insertó un vídeo', n: 'añadió una anotación' };
  const feed = ui.cpTab === 'act'
    ? S.log.filter(l => l.c === c.id).slice(-40).reverse().map(l => `<div class="ca-ev">${avatar(me)}<div><b>${esc(me)}</b> ${KL[l.k] || 'hizo un cambio'} <small>· ${esc(fWhen(l.t || parseYmd(l.d).getTime()))}</small></div></div>`).join('') || '<p class="ca-none">Sin actividad todavía.</p>'
    : ns.map(n => `<div class="ca-ev note ${n.pin ? 'pin' : ''}">${avatar(me)}<div><div class="ca-nh"><b>${esc(me)}</b> <small>· ${esc(fWhen(n.at))}${n.pin ? ' · fijada' : ''}</small><span><button class="ib" data-act="cp-pin" data-id="${n.id}" aria-label="${n.pin ? 'Desfijar' : 'Fijar'} anotación">${icon('pin')}</button><button class="ib" data-act="cp-delnote" data-id="${n.id}" aria-label="Eliminar anotación">${icon('trash')}</button></span></div><p>${rich(n.text)}</p></div></div>`).join('') || '<p class="ca-none">Todavía no hay anotaciones en este curso. Escríbelas abajo.</p>';
  const tabs = `<div class="ca-tabs" role="tablist"><button role="tab" class="${ui.cpTab !== 'act' ? 'on' : ''}" data-act="cp-tab" data-id="notas">Anotaciones${ns.length ? ` <em>${ns.length}</em>` : ''}</button><button role="tab" class="${ui.cpTab === 'act' ? 'on' : ''}" data-act="cp-tab" data-id="act">Toda la actividad</button></div>`;
  const comp = `<div class="ca-comp"><textarea data-cpin="note" rows="2" placeholder="Escribe una anotación sobre el curso… (Ctrl+Intro para guardar)" aria-label="Nueva anotación"></textarea><button class="ca-send" data-act="cp-note" aria-label="Guardar anotación">${icon('send')}</button></div>`;
  return `<div class="ca">${top}<div class="tp-body ca-body">${ban}<div class="ca-ttl"><i class="tcol" style="--tv:${col}"></i><input data-cp="name" class="ca-title" value="${esc(c.name)}" placeholder="Nombre del curso" aria-label="Nombre del curso" autocomplete="off"></div><div class="ca-fields">${fields}</div>${caSec('mas', 'Más parámetros', '', '', mas)}${caSec('ck', 'Checklist', s.k ? `${s.kd} / ${s.k}` : '', 'ck', ck)}${caSec('vid', 'Vídeos', s.v ? `${s.vd} / ${s.v}` : (s.ai ? `IA ${s.ai}` : ''), 'vt', vid)}${caSec('idx', 'Índice', s.e ? `${s.ed} / ${s.e}` : '', '', idx)}${caSec('tar', 'Tareas', tasks.length || '', '', tar)}${tabs}<div class="ca-feed">${feed}</div></div>${comp}</div>`;
}
function cpRender() {
  const c = getC(ui.cpId), el = $('#tp'); if (!c) return;
  const keep = el.querySelector('.tp-body')?.scrollTop || 0;
  el.innerHTML = cpHTML(c); el.classList.add('open', 'cp'); el.setAttribute('aria-hidden', 'false');
  const b = el.querySelector('.tp-body'); if (b) b.scrollTop = keep;
}
function cpDone(c, focus) { touch(c); persist(); draw(false); cpRender(); if (focus) $(`#tp [data-cpin=${focus}]`)?.focus(); }
function cpAdd(kind) {
  const c = getC(ui.cpId); if (!c) return;
  const inp = $(`#tp [data-cpin=${kind === 'vc' ? 'vt' : kind}]`); if (!inp) return; const v = inp.value.trim();
  if (!v) { inp.focus(); return; }
  snap();
  if (kind === 'ck') c.checklist.push(...checklistFrom([v]));
  else if (kind === 'vt' || kind === 'vc') c.videos.push({ id: uid('v'), code: ($('#tp [data-cpin=vc]')?.value || '').trim(), title: v, unitId: '', status: 'pendiente', url: '', duration: '', notes: '' });
  else if (kind === 'note') { c.notes.push({ id: uid('n'), text: v, at: Date.now(), pin: false }); logAct('n', c.id); }
  cpDone(c, kind === 'vc' ? 'vt' : kind);
}
document.addEventListener('keydown', e => {
  const t = e.target; if (!t.dataset || !t.dataset.cpin) return;
  if (t.dataset.cpin === 'note') { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); cpAdd('note'); } }
  else if (e.key === 'Enter') { e.preventDefault(); cpAdd(t.dataset.cpin); }
});
function openCoursePanel(id) { if (!getC(id)) return; ui.tpId = null; ui.tpDraft = null; ui.tpMore = false; ui.cpId = id; cpRender(); }
function cpSave(t) {
  const c = getC(ui.cpId); if (!c) return;
  const f = t.dataset.cp; let v = t.type === 'checkbox' ? t.checked : t.value;
  snap();
  if (f === 'name') { v = v.trim(); if (!v) { t.value = c.name; return; } }
  if (f === 'horas' || f === 'words' || f === 'aiVideos') { v = String(v).replace(/[^\d]/g, ''); if (f === 'aiVideos') v = Math.max(0, +v || 0); t.value = v; }
  if (f === 'horas') { const old = c.horas; c[f] = v; if (+v > 0 && (!c.words || +c.words === planTotal(+old || 0).words)) c.words = planTotal(+v).words; const w = $('#tp [data-cp=words]'); if (w) w.value = c.words || ''; }
  else if (f === 'proyecto') c[f] = v ? addProyecto(v) : '';
  else if (f === 'propietario') c[f] = v.trim() || 'Pendiente';
  else if (f === 'educallm') { c[f] = eduUrl(v); t.value = c[f]; }
  else c[f] = v;
  if (f === 'propietario' && !v.trim()) t.value = '';
  touch(c); persist(); draw(false);
  if (f === 'name' || f === 'masterId' || f === 'status' || f === 'educallm') cpRender();
  else if (f === 'color') $('#tp .tq-ico')?.style.setProperty('--tv', v);
}
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.cp && e.target.closest('#tp')) cpSave(e.target); });
document.addEventListener('pointerdown', e => {
  if (!ui.cpId) return; const t = e.target;
  if (!(t instanceof Element) || t.closest('#tp, #modal-root, dialog, .toast, [data-act="open-course"], [data-act="open-task"]')) return;
  tpClose();
}, true);
document.addEventListener('toggle', e => { const d = e.target; if (d.classList && d.classList.contains('cp-sec')) ui.cpOpen[d.dataset.k] = d.open; }, true);

/* ---------- Reordenar la checklist arrastrando ---------- */
let SORT = null;
function reorderCheck(cid, id, refId, after) {
  const c = getC(cid); if (!c || id === refId) return false;
  const arr = c.checklist, i = arr.findIndex(k => k.id === id); if (i < 0) return false;
  const before = arr.map(k => k.id).join();
  snap(); const [it] = arr.splice(i, 1);
  let j = arr.findIndex(k => k.id === refId); if (j < 0) { arr.splice(i, 0, it); return false; }
  arr.splice(after ? j + 1 : j, 0, it);
  if (arr.map(k => k.id).join() === before) return false;
  touch(c); ui.keepTab = true; commit(); if (ui.cpId) cpRender(); return true;
}
function sortScroller(el) { return el.closest('.tp-body') || document.scrollingElement; }
function sortTarget(y) {
  const S_ = SORT; let ref = null, after = false;
  const rows = [...S_.box.querySelectorAll('[data-sk]')].filter(r => r !== S_.row);
  for (const r of rows) { const b = r.getBoundingClientRect(); if (y < b.top + b.height / 2) { ref = r; after = false; break; } }
  if (!ref && rows.length) { ref = rows[rows.length - 1]; after = true; }
  return { ref, after };
}
function sortMark() {
  $$('.drop-before, .drop-after').forEach(x => x.classList.remove('drop-before', 'drop-after'));
  if (SORT.ref) SORT.ref.classList.add(SORT.after ? 'drop-after' : 'drop-before');
}
function sortFrame() {
  if (!SORT) return;
  const sc = SORT.sc, r = sc === document.scrollingElement ? { top: 0, bottom: innerHeight } : sc.getBoundingClientRect(), y = SORT.y;
  if (y < r.top + 60) sc.scrollTop -= Math.min(18, (r.top + 60 - y) / 3 + 2); else if (y > r.bottom - 60) sc.scrollTop += Math.min(18, (y - (r.bottom - 60)) / 3 + 2);
  SORT.row.style.transform = `translateY(${SORT.y - SORT.y0 + (sc.scrollTop - SORT.s0)}px)`;
  const t = sortTarget(SORT.y); SORT.ref = t.ref; SORT.after = t.after; sortMark();
  SORT.raf = requestAnimationFrame(sortFrame);
}
function sortEnd(commitIt) {
  if (!SORT) return; const S_ = SORT; SORT = null; cancelAnimationFrame(S_.raf);
  S_.row.classList.remove('sorting'); S_.row.style.transform = ''; document.body.classList.remove('sorting-on');
  $$('.drop-before, .drop-after').forEach(x => x.classList.remove('drop-before', 'drop-after'));
  try { S_.grip.releasePointerCapture(S_.pid); } catch (e) { /* ya liberado */ }
  if (commitIt && S_.ref) { const moved = reorderCheck(S_.cid, S_.id, S_.ref.dataset.sk, S_.after); if (moved) { toast('Orden cambiado', true); ui.flash = S_.id; } }
}
document.addEventListener('pointerdown', e => {
  const g = e.target instanceof Element && e.target.closest('[data-grip]'); if (!g || e.button > 0 || SORT) return;
  const row = g.closest('[data-sk]'), box = row && row.closest('[data-sort]'); if (!box) return;
  e.preventDefault(); e.stopPropagation();
  const sc = sortScroller(row);
  SORT = { row, box, grip: g, pid: e.pointerId, id: row.dataset.sk, cid: box.dataset.sort, y0: e.clientY, y: e.clientY, sc, s0: sc.scrollTop, ref: null, after: false };
  row.classList.add('sorting'); document.body.classList.add('sorting-on');
  try { g.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
  SORT.raf = requestAnimationFrame(sortFrame);
}, true);
document.addEventListener('pointermove', e => { if (SORT && e.pointerId === SORT.pid) SORT.y = e.clientY; });
document.addEventListener('pointerup', e => { if (SORT && e.pointerId === SORT.pid) sortEnd(Math.abs(SORT.y - SORT.y0) > 4); });
document.addEventListener('pointercancel', () => sortEnd(false));
document.addEventListener('keydown', e => {
  if (SORT && e.key === 'Escape') { e.stopPropagation(); sortEnd(false); return; }
  const g = e.target instanceof Element && e.target.closest('[data-grip]'); if (!g || !e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
  e.preventDefault();
  const row = g.closest('[data-sk]'), box = row.closest('[data-sort]'), rows = [...box.querySelectorAll('[data-sk]')], i = rows.indexOf(row), up = e.key === 'ArrowUp', ref = rows[up ? i - 1 : i + 1];
  if (!ref) return; const id = row.dataset.sk;
  if (reorderCheck(box.dataset.sort, id, ref.dataset.sk, !up)) setTimeout(() => document.querySelector(`[data-sk="${id}"] [data-grip]`)?.focus(), 30);
}, true);

/* ---------- Eventos globales ---------- */
document.addEventListener('mouseover', e => { const b = e.target.closest && e.target.closest('[data-act="copy-prompt"]'); if (b) ppopShow(b); });
document.addEventListener('mouseout', e => { const b = e.target.closest && e.target.closest('[data-act="copy-prompt"]'); if (b && !b.contains(e.relatedTarget) && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('#ppop'))) ppopHide(); });
document.addEventListener('focusin', e => { const b = e.target.closest && e.target.closest('[data-act="copy-prompt"]'); if (b) ppopShow(b); });
document.addEventListener('focusout', e => { if (e.target.closest && e.target.closest('[data-act="copy-prompt"]')) ppopHide(); });
document.addEventListener('mouseover', e => { const d = e.target.closest && e.target.closest('.mdot'); if (d) cpopShow(d); });
document.addEventListener('mouseout', e => { const d = e.target.closest && e.target.closest('.mdot'); if (d && !d.contains(e.relatedTarget)) cpopHide(); });
document.addEventListener('focusin', e => { const d = e.target.closest && e.target.closest('.mdot'); if (d) cpopShow(d); });
document.addEventListener('focusout', e => { if (e.target.closest && e.target.closest('.mdot')) cpopHide(); });
addEventListener('scroll', cpopHide, { passive: true });
document.addEventListener('click', e => {
  const pop = $('#bell-pop');
  if (!pop.hidden && !e.target.closest('#bell-pop, #bell')) pop.hidden = true;
  if (ui.pop && !e.target.closest('.wk-pop, [data-act="cal-pop"]')) { ui.pop = null; $$('.wk-pop').forEach(p => { p.hidden = true; }); $$('[data-act=cal-pop]').forEach(b => b.classList.remove('on')); }
  if (ui.tpMore && !e.target.closest('.tp-menu, [data-act="tp-more"]')) { ui.tpMore = false; const mm = $('#tp .tp-menu'); if (mm) mm.hidden = true; }
  const col = e.target.closest('.dcol');
  if (col && !e.target.closest('.ev')) {
    const h = Math.max(0, Math.floor((e.clientY - col.getBoundingClientRect().top) / HH));
    newTask({ date: col.dataset.date, start: `${pad(Math.min(H0 + h, H1 - 1))}:00`, end: `${pad(Math.min(H0 + h + 1, H1))}:00` });
    return;
  }
  const t = e.target.closest('[data-act],[data-go],[data-close]');
  if (!t) return;
  if (t.hasAttribute('data-close')) { closeModal(); return; }
  if (t.dataset.go) {
    e.preventDefault();
    if (t.dataset.tab) { ui.tab = t.dataset.tab; ui.keepTab = true; }
    if (t.dataset.flash) { ui.flash = t.dataset.flash; const f = findItem(t.dataset.flash); if (f) ui.shut.delete(f.u.id); }
    pop.hidden = true;
    closeModal();
    go(t.dataset.go);
    return;
  }
  const a = t.dataset.act;
  if (ACTS[a]) { if (t.tagName === 'A') e.preventDefault(); ACTS[a](t, t.dataset.id, e); }
});
document.addEventListener('submit', e => { const f = e.target; if (!f.dataset.form) return; e.preventDefault(); FORMS[f.dataset.form](f, new FormData(f)); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'paste-in') { const u = parseIndex(t.value); $('#paste-prev').innerHTML = t.value.trim() ? previewHTML(u) : ''; $('#paste-count').textContent = countText(u); }
  else if (t.id === 'gen-text') genUpdate();
  else if (t.id === 'f-chor') { const h = +t.value; $('#f-chint').textContent = planHint(h); if (h > 0) $('#f-cwords').value = planTotal(h).words; }
  else if (t.id === 'f-itext') { const u = parseIndex(t.value); $('#f-iprev').innerHTML = previewHTML(u); $('#f-icount').textContent = countText(u); }
  else if (t.id === 'vf-q') { ui.vq = t.value; draw(false); }
  else if (t.id === 'cal-q') { ui.cq = t.value; draw(false); }
  else if (t.id === 'nq') { ui.nq = t.value; draw(false); }
  else if (t.id === 'pal-q') renderPal(t.value);
  else if (t.id === 'note-in') { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 140) + 'px'; }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'vf-course') { ui.vc = t.value; draw(false); }
  else if (t.id === 'f-cmaster') $('#f-newm-w').hidden = t.value !== '__new';
  else if (t.id === 'f-cproj') { $('#f-newp-w').hidden = t.value !== '__new'; if (t.value === '__new') $('#f-newp').focus(); }
  else if (t.id === 'f-icourse' || t.id === 'f-imaster') syncImport();
  else if (t.id === 'f-vcourse') syncVideoForm();
  else if (t.id === 'f-photo') loadPhoto(t.files[0]);
  else if (t.id === 'f-impfile' && t.files[0]) { const r = new FileReader(); r.onload = () => applyImport(String(r.result)); r.readAsText(t.files[0]); }
  else if (t.id === 'nn-course') ui.nc = t.value;
  else if (t.id === 'cf-course' || t.id === 'cf-status' || t.id === 'cf-who') { ui.cf = { course: $('#cf-course').value, status: $('#cf-status').value, who: $('#cf-who').value }; draw(false); }
  else if (t.id === 'co-done' || t.id === 'co-dl' || t.id === 'co-color') { calOpt.showDone = $('#co-done').checked; calOpt.showDl = $('#co-dl').checked; calOpt.color = $('#co-color').value; saveOpt(); draw(false); }
  else if (t.id === 'c-dl') { const c = getC(t.dataset.id); if (!c || c.deadline === t.value) return; snap(); c.deadline = t.value; touch(c); commit(); toast(t.value ? `Entrega fijada el ${fDate(parseYmd(t.value))}` : 'Entrega quitada', true); }
});
document.addEventListener('keydown', e => {
  const t = e.target;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); return; }
  if (e.key === 'Escape') {
    if ($('#modal-root').classList.contains('open')) closeModal();
    else if (ui.pop) { ui.pop = null; $$('.wk-pop').forEach(p => { p.hidden = true; }); $$('[data-act=cal-pop]').forEach(b => b.classList.remove('on')); }
    else if (ui.tpId || ui.cpId) tpClose();
    else if (!$('#bell-pop').hidden) $('#bell-pop').hidden = true;
    else document.body.classList.remove('menu-open');
    return;
  }
  if (t.id === 'pal-q') {
    const n = $$('#pal-res button').length;
    if (e.key === 'ArrowDown' && n) { e.preventDefault(); palSel = (palSel + 1) % n; markPal(); }
    else if (e.key === 'ArrowUp' && n) { e.preventDefault(); palSel = (palSel - 1 + n) % n; markPal(); }
    else if (e.key === 'Enter') { e.preventDefault(); $$('#pal-res button')[palSel]?.click(); }
    return;
  }
  if (t.isContentEditable && e.key === 'Enter') { e.preventDefault(); t.blur(); return; }
  if (t.id === 'tp-cm' && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ACTS['tp-comment'](); return; }
  if (t.id === 'tp-title' && e.key === 'Enter') { e.preventDefault(); t.blur(); return; }
  if (t.matches && t.matches('[role=button][data-act]') && (e.key === 'Enter' || e.key === ' ') && !e.target.closest('input,textarea')) { e.preventDefault(); t.click(); return; }
  if (t.dataset && t.dataset.enter && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ACTS[t.dataset.enter](t, t.dataset.id, e); return; }
  if (t.id === 'note-in' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ACTS['add-note'](); return; }
  if (t.classList && t.classList.contains('promo') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ACTS.import(t, ''); }
});
document.addEventListener('focusout', e => {
  const t = e.target;
  if (!t.dataset || !t.dataset.edit) return;
  const val = t.textContent.replace(/\s+/g, ' ').trim(), id = t.dataset.id, kind = t.dataset.edit;
  const ref = kind === 'item' ? (() => { const f = findItem(id); return f && { c: f.c, o: f.it, k: 'title' }; })()
    : kind === 'unit' ? (() => { const f = findUnit(id); return f && { c: f.c, o: f.u, k: 'title' }; })()
    : kind === 'check' ? (() => { const r = findIn('checklist', id); return r && { c: r.c, o: r.x, k: 'text' }; })()
    : (() => { const r = findIn('videos', id); return r && { c: r.c, o: r.x, k: 'title' }; })();
  if (!ref) return;
  if (!val) { t.textContent = ref.o[ref.k]; return; }
  if (ref.o[ref.k] !== val) { ref.o[ref.k] = val; touch(ref.c); persist(); toast('Guardado'); }
});
document.addEventListener('focusout', () => { if (drawWanted) scheduleRedraw(); });
document.addEventListener('paste', e => {
  const t = e.target.closest && e.target.closest('[contenteditable]');
  if (!t) return;
  e.preventDefault();
  document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain').replace(/\s+/g, ' '));
});
document.addEventListener('mousemove', e => {
  const g = document.getElementById('ghost');
  if (!g) return;
  const col = e.target.closest && e.target.closest('.dcol');
  if (!col || e.target.closest('.ev')) { g.style.display = 'none'; return; }
  const h = Math.floor((e.clientY - col.getBoundingClientRect().top) / HH);
  g.style.cssText = `display:grid;left:${col.offsetLeft + 4}px;width:${col.offsetWidth - 8}px;top:${h * HH + 2}px;height:${HH - 4}px`;
});
let rsT = 0;
addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => { setNav(); placeTab(); }, 120); });
addEventListener('hashchange', route);

/* ---------- Arranque ---------- */
$('#forest').innerHTML = forest();
setFog();
$('#yr').textContent = new Date().getFullYear();
addEventListener('pagehide', flushSave);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { navPlaced = false; setNav(); placeTab(); });
if (window.claude && typeof window.claude.use === 'function') { try { dlCap = window.claude.use('downloads'); } catch (e) { dlCap = null; } }
if (S.settings.intro && !reduce) {
  document.documentElement.style.setProperty('--base', '1.25s');
  document.body.classList.add('intro');
  setTimeout(() => { document.body.classList.remove('intro'); document.documentElement.style.setProperty('--base', '0s'); }, 3600);
}
route();
if (fresh) persist();
paintThemeBtn();
bootStore();
}
