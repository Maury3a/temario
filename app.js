/* Temario · interfaz: vistas, animaciones, formularios y acciones. */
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

const stored = loadState();
const seed = window.TEMARIO_SEED ? migrate(JSON.parse(JSON.stringify(window.TEMARIO_SEED))) : null;
let S = stored && !(stored.demo && seed) ? stored : (seed || stored || demoState());
const fresh = S !== stored;
const ui = { route: 'panel', param: null, tab: 'indice', keepTab: false, week: 0, act: 0, mini: null, shut: new Set(), vf: 'todos', vc: '', vq: '', nq: '', nc: '', upMore: false, flash: null, lastUnit: '' };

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
function persist() { clearTimeout(saveT); saveT = setTimeout(() => { if (!saveState(S)) toast('No se ha podido guardar en este navegador'); }, 200); }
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
function suggestCode(c) {
  const n = c.videos.length + 1;
  return (S.settings.videoCode || '{prefijo}V{nn}').split('{prefijo}').join(c.prefix || '').split('{codigo}').join(c.code || '').split('{nn}').join(pad(n)).split('{n}').join(String(n));
}

/* ---------- Ilustraciones ---------- */
const ART = `<svg class="art" viewBox="0 0 460 260" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dbe5fb"/></linearGradient><linearGradient id="gb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a82ff"/><stop offset="1" stop-color="#16399a"/></linearGradient><radialGradient id="gc"><stop offset="0" stop-color="#8fb1ff" stop-opacity=".55"/><stop offset="1" stop-color="#8fb1ff" stop-opacity="0"/></radialGradient></defs><circle cx="320" cy="120" r="170" fill="url(#gc)"/><g transform="rotate(-8 265 135)"><rect x="198" y="38" width="150" height="196" rx="18" fill="#06122f" opacity=".35" transform="translate(10 12)"/><rect x="198" y="38" width="150" height="196" rx="18" fill="url(#ga)"/><path d="M216 38h114a18 18 0 0 1 18 18v20H198V56a18 18 0 0 1 18-18z" fill="#0b1f4d"/><rect x="214" y="52" width="64" height="9" rx="4.5" fill="#fff"/><rect x="286" y="52" width="24" height="9" rx="4.5" fill="#fff" opacity=".45"/>${[0, 1, 2, 3, 4].map(i => `<circle cx="219" cy="${100 + i * 26}" r="7.5" fill="${i < 3 ? '#2453c9' : 'none'}" stroke="${i < 3 ? '#2453c9' : '#b8c7ea'}" stroke-width="2"/>${i < 3 ? `<path d="M215.5 ${100 + i * 26}l2.6 2.6 5-5.2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` : ''}<rect x="234" y="${96 + i * 26}" width="${[92, 74, 98, 66, 84][i]}" height="8" rx="4" fill="${i < 3 ? '#c3d2ef' : '#e2e9f8'}"/>`).join('')}</g><g transform="rotate(7 378 168)"><rect x="304" y="118" width="150" height="100" rx="18" fill="#06122f" opacity=".4" transform="translate(8 12)"/><rect x="304" y="118" width="150" height="100" rx="18" fill="url(#gb)"/><rect x="304.5" y="118.5" width="149" height="99" rx="17.5" fill="none" stroke="#fff" stroke-opacity=".35"/><circle cx="379" cy="162" r="23" fill="#fff"/><path d="M372 151.5v21l18-10.5z" fill="#0b1f4d"/><rect x="320" y="198" width="118" height="5" rx="2.5" fill="#fff" opacity=".3"/><rect x="320" y="198" width="64" height="5" rx="2.5" fill="#fff"/></g><g transform="translate(150 190) rotate(-4)"><rect width="104" height="40" rx="13" fill="#06122f" opacity=".3" transform="translate(5 7)"/><rect width="104" height="40" rx="13" fill="#fff"/><circle cx="21" cy="20" r="10" fill="#0b1f4d"/><path d="M16.5 20l3 3 5.5-6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><rect x="38" y="15" width="50" height="9" rx="4.5" fill="#c3d2ef"/></g><path d="M430 34c1.2 8 4.3 11.2 12 12.4-7.7 1.2-10.8 4.4-12 12.4-1.2-8-4.3-11.2-12-12.4 7.7-1.2 10.8-4.4 12-12.4z" fill="#fff"/><path d="M176 40c.8 5 2.7 7 7.5 7.8-4.8.8-6.7 2.8-7.5 7.8-.8-5-2.7-7-7.5-7.8 4.8-.8 6.7-2.8 7.5-7.8z" fill="#9db8ff"/></svg>`;
const VART = `<svg class="art" viewBox="0 0 240 210" aria-hidden="true"><defs><radialGradient id="vg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cfdcff"/></radialGradient></defs><path d="M0 160C70 120 120 200 240 128V210H0z" fill="#6c9bff" opacity=".45"/><path d="M40 210C90 168 160 196 240 160V210z" fill="#a9c3ff" opacity=".45"/><circle cx="164" cy="108" r="54" fill="#061238" opacity=".35" transform="translate(7 12)"/><circle cx="164" cy="108" r="54" fill="url(#vg)"/><path d="M149 83v50l42-25z" fill="#1442c8"/><path d="M128 78a44 44 0 0 1 30-22" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".9"/></svg>`;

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
const demoBar = () => S.demo ? `<div class="demo rv" style="--i:0">${icon('spark')}<span><b>Datos de ejemplo.</b> Pruébalo todo y vacíalo cuando quieras empezar con tus cursos.</span><button class="btn sm" data-act="clear-all">Vaciar y empezar</button></div>` : '';
function emptyStart() {
  return `<div class="empty rv" style="--i:1"><h3>Aún no hay cursos</h3><p>Crea un máster y añade sus cursos, o pega el índice de un curso y lo monto por temas y epígrafes.</p><div class="bar-tools"><button class="btn pri" data-act="new-master">${icon('plus')} Nuevo máster</button><button class="btn" data-act="import">${icon('upload')} Importar índice</button><button class="btn ghost" data-act="load-demo">Cargar ejemplo</button></div></div>`;
}
function upcoming() {
  const today = ymd();
  const ev = S.events.filter(e => e.date >= today).map(e => ({ kind: 'ev', id: e.id, date: e.date, time: `${e.start}–${e.end}`, title: e.title, cid: e.courseId, sort: e.date + e.start }));
  const dl = S.courses.filter(c => c.deadline && c.deadline >= today).map(c => ({ kind: 'dl', id: c.id, date: c.deadline, time: 'entrega', title: c.name, cid: c.id, sort: c.deadline + '99' }));
  return [...ev, ...dl].sort((a, b) => a.sort < b.sort ? -1 : 1);
}
function upItem(u, i) {
  const c = getC(u.cid), d = parseYmd(u.date), diff = dayDiff(d, new Date());
  const when = diff === 0 ? 'Hoy' : diff === 1 ? 'Mañana' : cap(fmt(d, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, ''));
  const act = u.kind === 'ev' ? `data-act="edit-event" data-id="${u.id}"` : `data-go="curso-${u.id}"`;
  return `<button class="up-i li ${tone(u.cid || u.id)}" style="--i:${i}" ${act}><span class="badge">${esc((c ? shortName(c) : initials(u.title)).slice(0, 3).toUpperCase())}</span><span><b>${u.kind === 'dl' ? 'Entrega · ' : ''}${esc(u.title)}</b><small>${esc(when)} · ${esc(u.time)}</small></span></button>`;
}
function upcomingSec(n, title) {
  const list = upcoming(), shown = ui.upMore ? list : list.slice(0, n);
  return `<section class="rsec rv" style="--i:2"><div class="sec-h"><h2>${title}</h2></div><p class="sub2">${list.length ? plural(list.length, 'cita próxima', 'citas próximas') : 'Nada programado'}</p><div class="up">${shown.map(upItem).join('')}</div>${list.length > n ? `<button class="btn ghost sm" data-act="up-more" style="align-self:center;margin-top:8px">${ui.upMore ? 'Ver menos' : 'Ver más'} ${icon('chev-d')}</button>` : ''}</section>`;
}
function todaySec() {
  const k = ymd(), evs = S.events.filter(e => e.date === k).sort((a, b) => toMin(a.start) - toMin(b.start));
  let h0 = 9, h1 = 19;
  evs.forEach(e => { h0 = Math.min(h0, Math.floor(toMin(e.start) / 60)); h1 = Math.max(h1, Math.ceil(toMin(e.end) / 60)); });
  const span = (h1 - h0) * 60;
  const hours = Array.from({ length: h1 - h0 + 1 }, (_, i) => `<div class="tl-h" style="top:${(i / (h1 - h0) * 100).toFixed(2)}%"><span>${pad(h0 + i)}:00</span></div>`).join('');
  const blocks = evs.map((e, i) => { const a = toMin(e.start) - h0 * 60, b = toMin(e.end) - h0 * 60; return `<button class="tl-ev ${tone(e.courseId || e.id)}" style="top:${(a / span * 100).toFixed(2)}%;height:max(44px, ${((b - a) / span * 100).toFixed(2)}%);--i:${i}" data-act="edit-event" data-id="${e.id}"><b>${esc(e.title)}</b><small>${esc(e.start)}–${esc(e.end)}</small></button>`; }).join('');
  const n = new Date(), nowM = n.getHours() * 60 + n.getMinutes() - h0 * 60;
  const now = nowM >= 0 && nowM <= span ? `<div class="tl-now" style="top:${(nowM / span * 100).toFixed(2)}%"></div>` : '';
  return `<section class="rsec rv" style="--i:1"><div class="sec-h"><h2>Hoy</h2><span class="end"><button class="rb" data-go="calendario" aria-label="Abrir calendario">${icon('cal')}</button></span></div><p class="sub2">${cap(fmt(n, { weekday: 'long', day: 'numeric', month: 'long' }))}${evs.length ? ' · ' + plural(evs.length, 'evento', 'eventos') : ' · sin eventos'} <button class="btn ghost sm" data-act="new-event" data-date="${k}">${icon('plus')} Añadir</button></p><div class="tl">${hours}${blocks}${now}</div></section>`;
}
const rightDefault = (today = false) => profile(ringsAll()) + (today ? todaySec() : upcomingSec(5, 'Próximas citas'));

/* ---------- Vista: Panel ---------- */
function vPanel() {
  const rc = recent(), first = (S.profile.name || '').split(' ')[0];
  if (!S.courses.length) return { title: `Hola, ${first}.\nEmpecemos`, body: demoBar() + emptyStart(), right: rightDefault(true) };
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
  const legend = `<div class="legend"><div><i style="background:var(--navy)"></i>Epígrafes<b>${sum.e}</b></div><div><i style="background:#4d7ff0"></i>Checklist<b>${sum.c}</b></div><div><i style="background:var(--tone-k)"></i>Vídeos<b>${sum.v}</b></div></div>`;
  const foot = `<div class="foot"><div><b>Actividad</b><small>${fShort(days[0])} – ${fShort(days[13])}</small></div><div class="end">${cap(fmt(end, { month: 'long' }))}<button class="ib" data-act="act-nav" data-id="1" aria-label="Periodo anterior">${icon('chev-l')}</button><button class="ib" data-act="act-nav" data-id="-1" aria-label="Periodo siguiente" ${ui.act ? '' : 'disabled style="opacity:.35"'}>${icon('chev-r')}</button></div></div>`;

  const list = ordered().slice(0, 3).map((c, i) => { const s = courseStats(c); return `<button class="lrow li" style="--i:${i}" data-go="curso-${c.id}"><span class="tx"><b>${esc(c.name)}</b><small>${esc(progressText(s))}</small></span>${icon('arrow', 'go')}</button>`; }).join('');
  const vt = totals(S.courses), pend = vt.v - vt.vd;
  const vcard = `<div class="vcard rv" style="--i:3"><small>Vídeos</small><h3>${pend ? `${pend} por<br>insertar` : 'Todo<br>insertado'}</h3><p>${plural(vt.v, 'vídeo de la videoteca', 'vídeos de la videoteca')} y ${plural(vt.ai, 'dado', 'dados')} por la IA.</p><button class="btn" data-go="videos">Ver vídeos</button>${VART}</div>`;

  const body = `${demoBar()}<div class="row2"><section class="card perf rv" style="--i:0"><div class="bars">${barsH}</div><div class="foot"><div><b>Progreso por curso</b><small>${plural(nDone, 'curso completado', 'cursos completados')}</small></div><span class="end">${icon('orbit', 'orbit')}</span></div></section><section class="card rv" style="--i:1"><div class="act"><div class="cols">${cols}</div>${legend}</div>${foot}</section></div><div class="sec-h rv" style="--i:2"><h2>Tus cursos</h2><small>${plural(S.courses.length, 'curso', 'cursos')}</small><span class="end"><a class="link" href="#masteres">Ver todos</a></span></div><div class="row2 b"><div class="list rv" style="--i:2">${list}</div>${vcard}</div>`;
  return { title: 'Sigamos con\ntus cursos', body, right: rightDefault(true) };
}

/* ---------- Vista: Másteres ---------- */
function courseTile(c, i) {
  const s = courseStats(c), dl = c.deadline ? parseYmd(c.deadline) : null, dd = dl ? dayDiff(dl, new Date()) : null;
  return `<button class="tile li" style="--i:${i}" data-go="curso-${c.id}"><b>${esc(c.name)}</b><span class="meta">${s.fin ? '<span class="tag b">Terminado</span>' : '<span class="tag">En curso</span>'}${c.prefix ? `<span class="tag">${esc(c.prefix)}</span>` : ''}${c.code ? `<span class="tag">${esc(c.code)}</span>` : ''}${dl ? `<span class="tag">${dd < 0 ? 'Entregado' : 'Entrega'} ${fShort(dl)}</span>` : ''}</span><span class="bot"><span class="row"><span>${[s.e ? `${s.ed}/${s.e} epígrafes` : '', s.k && !s.fin ? `${s.kd}/${s.k} checklist` : '', `${plural(s.v, 'vídeo', 'vídeos')}${s.ai ? ` + ${s.ai} IA` : ''}`].filter(Boolean).join(' · ')}</span><strong>${s.pct}%</strong></span><span class="meter"><i style="--p:${s.pct}%"></i></span></span></button>`;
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
  const arcs = [{ p: pctOf(t.kd, t.k), r: 78, c: '#4d7ff0' }, { p: pctOf(t.ed, t.e), r: 62, c: 'var(--navy)' }, { p: pctOf(t.vd, t.v), r: 46, c: 'var(--tone-k)' }];
  const donut = `<svg viewBox="0 0 180 180" aria-hidden="true">${arcs.map(a => { const L = 2 * Math.PI * a.r; return `<circle cx="90" cy="90" r="${a.r}" fill="none" stroke="var(--soft-2)" stroke-width="10"/><circle class="ring-fg" cx="90" cy="90" r="${a.r}" fill="none" style="stroke:${a.c};stroke-dashoffset:${L}" stroke-width="10" stroke-dasharray="${L}" data-c="${L}" data-t="${a.p}" transform="rotate(-90 90 90)"/>`; }).join('')}<text x="90" y="97" text-anchor="middle" font-size="21" font-weight="600" fill="currentColor">${t.pct}%</text></svg>`;
  const donutCard = `<section class="card donut rv" style="--i:2"><h3>Progreso de tareas</h3>${donut}<div class="lg"><span><i style="background:#4d7ff0"></i>Checklist ${t.kd}/${t.k}</span><span><i style="background:var(--navy)"></i>Epígrafes ${t.ed}/${t.e}</span><span><i style="background:var(--tone-k)"></i>Vídeos ${t.vd}/${t.v}</span></div></section>`;
  const block = (m, cs, i) => {
    const mt = totals(cs);
    const head = m ? `<h3>${esc(m.name)}</h3>${m.code ? `<span class="code">${esc(m.code)}</span>` : ''}` : '<h3>Sin máster</h3>';
    const tools = m ? `<button class="ib" data-act="edit-master" data-id="${m.id}" aria-label="Editar máster">${icon('edit')}</button><button class="ib" data-act="del-master" data-id="${m.id}" aria-label="Eliminar máster">${icon('trash')}</button>` : '';
    return `<section class="mblock rv" id="${m ? 'mb-' + m.id : 'mb-none'}" style="--i:${i + 3}"><div class="mb-h">${head}<span class="tiny">${plural(cs.length, 'curso', 'cursos')}</span><span class="end"><span class="mb-meter"><span class="meter"><i style="--p:${mt.pct}%"></i></span>${mt.pct}%</span>${tools}</span></div><div class="tiles">${cs.map(courseTile).join('')}${m ? `<button class="tile add" data-act="new-course" data-id="${m.id}">${icon('plus')}<span>Añadir curso</span></button>` : ''}</div></section>`;
  };
  const byName = (a, b) => (a.createdAt - b.createdAt) || a.name.localeCompare(b.name, 'es');
  const blocks = S.masters.map((m, i) => block(m, S.courses.filter(c => c.masterId === m.id).sort(byName), i)).join('');
  const orphans = S.courses.filter(c => !getM(c.masterId));
  const body = `${demoBar()}${hero}${cur ? `<div class="sec-h rv" style="--i:1"><h2>Continuar cursos</h2><small>${plural(nDone, 'completado', 'completados')}</small><span class="end"><button class="link" data-act="scroll-masters">Ver todos</button></span></div><div class="row2 b"><div class="list rv" style="--i:1">${cont}</div>${donutCard}</div>` : ''}<div class="sec-h rv" style="--i:2" id="all-masters"><h2>Másteres</h2><small>${plural(S.masters.length, 'máster', 'másteres')}</small><span class="end"><button class="btn sm" data-act="import">${icon('upload')} Importar índice</button><button class="btn pri sm" data-act="new-master">${icon('plus')} Nuevo máster</button></span></div>${blocks}${orphans.length ? block(null, orphans.sort(byName), S.masters.length) : ''}`;
  return { title, sub, body, right: profile(ringsAll()) + rightNotes() };
}

/* ---------- Notas tipo chat (panel derecho) ---------- */
function rightNotes(courseId) {
  const course = courseId ? getC(courseId) : null;
  const notes = course ? course.notes.map(n => ({ ...n, cid: course.id })) : S.courses.flatMap(c => c.notes.map(n => ({ ...n, cid: c.id })));
  const pins = notes.filter(n => n.pin).sort((a, b) => a.at - b.at);
  const rest = notes.filter(n => !n.pin).sort((a, b) => a.at - b.at).slice(course ? -60 : -8);
  const bub = (n, i) => `<div class="bub ${n.pin ? 'pin' : ''} ${ui.flash === n.id ? 'pop' : 'li'}" style="--i:${i}" id="row-${n.id}">${course ? '' : `<a class="who" href="#curso-${n.cid}">${esc(getC(n.cid)?.name || '')}</a>`}${esc(n.text)}<time>${esc(fWhen(n.at))}</time><span class="acts"><button data-act="pin-note" data-id="${n.id}" aria-label="${n.pin ? 'Desfijar nota' : 'Fijar nota'}">${icon('pin')}</button><button data-act="del-note" data-id="${n.id}" aria-label="Eliminar nota">${icon('trash')}</button></span></div>`;
  const target = course || recent()[0];
  const say = target ? `<div class="say"><textarea id="note-in" rows="1" placeholder="${course ? 'Escribe una anotación…' : `Nota rápida para ${esc(target.name)}…`}" data-cid="${target.id}" aria-label="Nueva nota"></textarea><button class="ib" data-act="add-note" aria-label="Guardar nota">${icon('send')}</button></div>` : '';
  return `<section class="rsec rv" style="--i:1"><div class="sec-h"><h2>${course ? 'Anotaciones' : 'Notas recientes'}</h2>${course ? '' : '<span class="end"><a class="link" href="#notas">Ver todas</a></span>'}</div><p class="sub2">${plural(notes.length, 'nota', 'notas')}${pins.length ? ' · ' + plural(pins.length, 'fijada', 'fijadas') : ''}</p><div class="chat">${pins.map(bub).join('')}${pins.length && rest.length ? '<div class="sep">Recientes</div>' : ''}${rest.map((n, i) => bub(n, i + pins.length)).join('')}${notes.length ? '' : '<p class="tiny">Todavía no hay notas.</p>'}</div>${say}</section>`;
}

/* ---------- Vista: Curso ---------- */
function vCourse() {
  const c = getC(ui.param), m = getM(c.masterId), s = courseStats(c);
  const bits = [m?.name || 'Sin máster', s.fin ? 'terminado' : 'en curso', c.code, c.prefix ? 'prefijo ' + c.prefix : '', c.words ? Number(c.words).toLocaleString('es-ES') + ' palabras' : '', c.deadline ? 'entrega ' + fDate(parseYmd(c.deadline)) : ''].filter(Boolean);
  const cover = `<section class="cover rv" style="--i:0">${ART}<div class="big">${ring(s.pct, 104, 8)}<em data-count="${s.pct}" data-suf="%">${s.pct}%</em></div><div class="stats"><div><b>${s.ed}/${s.e}</b><small>Epígrafes</small></div><div><b>${s.kd}/${s.k}</b><small>Checklist</small></div><div><b>${s.vd}/${s.v}</b><small>Vídeos insertados${s.ai ? ` · ${s.ai} de la IA` : ''}</small></div><div><b>${s.n}</b><small>Notas</small></div></div><div class="acts"><button class="btn sm" data-act="edit-course" data-id="${c.id}">${icon('edit')} Editar curso</button><button class="btn sm" data-act="import" data-id="${c.id}">${icon('upload')} Importar índice</button><button class="btn sm" data-act="toggle-status" data-id="${c.id}">${icon('check')} ${s.fin ? 'Reabrir curso' : 'Marcar terminado'}</button><button class="btn sm" data-act="new-event" data-cid="${c.id}">${icon('cal')} Evento</button></div></section>`;
  const tabs = `<div class="tabs rv" style="--i:1" role="tablist"><span class="tab-ind"></span>${[['indice', 'Índice', s.e], ['checklist', 'Checklist', `${s.kd}/${s.k}`], ['videos', 'Vídeos', s.ai ? `${s.v}+${s.ai}` : s.v]].map(([k, l, n]) => `<button role="tab" class="${ui.tab === k ? 'on' : ''}" data-act="tab" data-id="${k}" aria-selected="${ui.tab === k}">${l}<span>${n}</span></button>`).join('')}</div>`;
  const pane = ui.tab === 'checklist' ? paneCheck(c) : ui.tab === 'videos' ? paneVideos(c) : paneIndex(c);
  return { title: c.name, long: c.name.length > 32, sub: bits.join(' · '), body: `${cover}${tabs}<div class="pane view" id="pane">${pane}</div>`, right: profile(ringsCourse(c)) + rightNotes(c.id) };
}
const previewHTML = units => units.length ? units.map(u => `<div class="pu">${esc(u.num)}. ${esc(u.title)}</div>${u.items.map(i => `<div class="pe ${i.level === 3 ? 'l3' : ''}">${esc(i.num)} ${esc(i.title)}</div>`).join('')}`).join('') : '<p class="tiny">Aquí verás los temas y epígrafes detectados.</p>';
const countText = units => units.length ? `${plural(units.length, 'tema', 'temas')} · ${plural(units.reduce((a, u) => a + u.items.length, 0), 'epígrafe', 'epígrafes')}` : '';
function paneIndex(c) {
  if (!c.units.length) return `<div class="paste li" style="--i:0"><h3>Pega aquí el índice del curso</h3><p class="muted">Reconozco «Tema 1.», «UD 1:», «Módulo 2», «1.1.», «1.1.1», viñetas y líneas sin numerar. Después puedes editar cada línea.</p><textarea class="big" id="paste-in" aria-label="Índice del curso" placeholder="Tema 1. Introducción&#10;1.1. Primer epígrafe&#10;1.2. Segundo epígrafe&#10;Tema 2. …"></textarea><div class="prev" id="paste-prev"></div><div class="bar-tools"><span class="tiny" id="paste-count"></span><button class="btn" data-act="add-unit">${icon('plus')} Tema vacío</button><button class="btn pri" data-act="paste-apply">Montar índice</button></div></div>`;
  const nE = c.units.reduce((a, u) => a + u.items.length, 0), vBy = {};
  c.videos.forEach(v => { if (v.unitId) vBy[v.unitId] = (vBy[v.unitId] || 0) + 1; });
  const allShut = c.units.every(u => ui.shut.has(u.id));
  const tools = `<div class="bar-tools li" style="--i:0"><span class="tiny">${plural(c.units.length, 'tema', 'temas')} · ${plural(nE, 'epígrafe', 'epígrafes')}</span><button class="btn sm ghost" data-act="fold-all" id="fold-btn">${allShut ? 'Expandir todo' : 'Contraer todo'}</button><button class="btn sm" data-act="import" data-id="${c.id}">${icon('upload')} Importar</button><button class="btn sm pri" data-act="add-unit">${icon('plus')} Tema</button></div>`;
  const units = c.units.map((u, k) => {
    const d = u.items.filter(i => i.done).length, shut = ui.shut.has(u.id);
    const items = u.items.map(it => `<div class="it ${it.done ? 'done on' : ''} ${it.level === 3 ? 'l3' : ''}" id="row-${it.id}"><button class="ck" data-act="toggle-item" data-id="${it.id}" aria-label="Marcar epígrafe" aria-pressed="${it.done}">${icon('tick')}</button><span class="n">${esc(it.num)}</span><span class="ed" contenteditable="true" spellcheck="false" data-edit="item" data-id="${it.id}">${esc(it.title)}</span><button class="ib x" data-act="del-item" data-id="${it.id}" aria-label="Eliminar epígrafe">${icon('x')}</button></div>`).join('');
    return `<section class="unit li ${shut ? 'shut' : ''}" style="--i:${k + 1}" id="row-${u.id}"><div class="u-h"><span class="u-n">${esc(u.num)}</span><span class="ed" contenteditable="true" spellcheck="false" data-edit="unit" data-id="${u.id}">${esc(u.title)}</span>${vBy[u.id] ? `<span class="vc" title="Vídeos de este tema">${icon('video')}${vBy[u.id]}</span>` : ''}<span class="cnt">${d}/${u.items.length}</span><button class="ib x" data-act="del-unit" data-id="${u.id}" aria-label="Eliminar tema">${icon('trash')}</button><button class="ib tg" data-act="toggle-unit" data-id="${u.id}" aria-label="Contraer o expandir tema" aria-expanded="${!shut}">${icon('chev-d')}</button></div><div class="u-b"><div>${items}<label class="addline">${icon('plus')}<input id="add-e-${u.id}" data-enter="add-item" data-id="${u.id}" placeholder="Añadir epígrafe (Intro para guardar)" aria-label="Nuevo epígrafe"></label></div></div></section>`;
  }).join('');
  return tools + units;
}
function paneCheck(c) {
  const d = c.checklist.filter(i => i.done).length, n = c.checklist.length, p = pctOf(d, n);
  const rows = c.checklist.map((k, i) => `<div class="it li ${k.done ? 'done on' : ''}" style="--i:${i}" id="row-${k.id}"><button class="ck" data-act="toggle-check" data-id="${k.id}" aria-pressed="${k.done}" aria-label="Marcar tarea">${icon('tick')}</button><span class="ed" contenteditable="true" spellcheck="false" data-edit="check" data-id="${k.id}">${esc(k.text)}</span>${k.url && /^https:\/\//i.test(k.url) ? `<a class="ib" href="${esc(k.url)}" target="_blank" rel="noopener" aria-label="Abrir enlace de la tarea" title="Abrir enlace">${icon('link')}</a>` : ''}${k.done && k.doneAt ? `<time>${fShort(new Date(k.doneAt))}</time>` : ''}<button class="ib x" data-act="del-check" data-id="${k.id}" aria-label="Eliminar tarea">${icon('x')}</button></div>`).join('');
  return `<div class="ckl"><div class="prog"><span class="meter"><i style="--p:${p}%"></i></span><span>${d}/${n} · ${p}%</span><button class="btn sm ghost" data-act="apply-template">Completar con plantilla</button></div>${rows}<label class="addline">${icon('plus')}<input id="add-k" data-enter="add-check" placeholder="Añadir tarea (Intro para guardar)" aria-label="Nueva tarea"></label></div>`;
}
const unitOptions = (c, sel) => `<option value="">Sin tema</option>` + c.units.map(u => `<option value="${u.id}" ${u.id === sel ? 'selected' : ''}>${esc(u.num)}. ${esc(u.title)}</option>`).join('');
function videoRow(c, v, i) {
  const u = c.units.find(x => x.id === v.unitId);
  const link = v.url && /^https:\/\//i.test(v.url) ? `<a class="ib" href="${esc(v.url)}" target="_blank" rel="noopener" aria-label="Abrir enlace del vídeo">${icon('link')}</a>` : '';
  return `<div class="vr li" style="--i:${i}" id="row-${v.id}"><button class="vcode" data-act="copy-code" data-id="${v.id}" title="Copiar código">${esc(v.code || '—')}</button><span class="ed" contenteditable="true" spellcheck="false" data-edit="video" data-id="${v.id}">${esc(v.title)}</span><span class="u">${u ? esc(u.num + '. ' + u.title) : '—'}</span><button class="st ${v.status}" data-act="cycle-video" data-id="${v.id}" title="Cambiar estado">${VIDEO_LABEL[v.status]}</button><span class="ra">${link}<button class="ib" data-act="edit-video" data-id="${v.id}" aria-label="Editar vídeo">${icon('edit')}</button><button class="ib" data-act="del-video" data-id="${v.id}" aria-label="Eliminar vídeo">${icon('trash')}</button></span></div>`;
}
function paneVideos(c) {
  const sel = c.units.some(u => u.id === ui.lastUnit) ? ui.lastUnit : '';
  const add = `<div class="vadd"><input id="vc-${c.id}" value="${esc(suggestCode(c))}" aria-label="Código del vídeo"><input id="vt-${c.id}" data-enter="add-video" placeholder="Nombre del vídeo" aria-label="Nombre del vídeo"><select id="vu-${c.id}" aria-label="Tema">${unitOptions(c, sel)}</select><button class="btn pri" data-act="add-video">${icon('plus')} Añadir</button></div>`;
  const rows = c.videos.map((v, i) => videoRow(c, v, i)).join('');
  const ai = `<div class="ai-row"><span>${icon('spark')} Vídeos dados por la IA</span><button class="ib" data-act="ai-step" data-id="-1" aria-label="Uno menos" ${c.aiVideos ? '' : 'disabled'}>${icon('minus')}</button><b>${+c.aiVideos || 0}</b><button class="ib" data-act="ai-step" data-id="1" aria-label="Uno más">${icon('plus')}</button></div>`;
  return `<div class="vt">${ai}${add}${c.videos.length ? '<div class="vr vhead"><span>Código</span><span>Nombre</span><span>Tema</span><span>Estado</span><span></span></div>' : ''}${rows || '<p class="tiny" style="padding:10px 12px">Sin vídeos de la videoteca todavía. Escribe el código VID y el nombre, y pulsa Intro.</p>'}</div>`;
}

/* ---------- Vista: Calendario ---------- */
function weekStart(off) { const t = new Date(); t.setHours(0, 0, 0, 0); return addDays(t, -((t.getDay() + 6) % 7) + off * 7); }
function vCal() {
  const ws = weekStart(ui.week), days = Array.from({ length: 7 }, (_, i) => addDays(ws, i)), tk = ymd();
  const label = `${fShort(days[0])} – ${fShort(days[6])} ${days[6].getFullYear()}`;
  const bar = `<div class="wk-bar rv" style="--i:0"><button class="ib" data-act="week" data-id="-1" aria-label="Semana anterior">${icon('chev-l')}</button><button class="btn sm ghost" data-act="week" data-id="0">Hoy</button><button class="ib" data-act="week" data-id="1" aria-label="Semana siguiente">${icon('chev-r')}</button><b>${label}</b><span class="end"><span class="tiny">Semanal</span><button class="btn sm pri" data-act="new-event">${icon('plus')} Evento</button></span></div>`;
  const head = days.map(d => { const k = ymd(d), dls = S.courses.filter(c => c.deadline === k); return `<div class="${k === tk ? 'today' : ''}"><small>${fmt(d, { weekday: 'short' }).replace('.', '')}</small><b>${d.getDate()}</b>${dls.map(c => `<a class="dl" href="#curso-${c.id}" title="Entrega: ${esc(c.name)}">Entrega ${esc(shortName(c))}</a>`).join('')}</div>`; }).join('');
  const hours = Array.from({ length: H1 - H0 }, (_, i) => `<div>${pad(H0 + i)}:00</div>`).join('');
  let ei = 0;
  const n = new Date(), nowM = n.getHours() * 60 + n.getMinutes();
  const cols = days.map(d => {
    const k = ymd(d), evs = S.events.filter(e => e.date === k).sort((a, b) => toMin(a.start) - toMin(b.start));
    const lanes = [], lane = new Map();
    evs.forEach(e => { let l = lanes.findIndex(end => end <= toMin(e.start)); if (l < 0) { l = lanes.length; lanes.push(0); } lanes[l] = toMin(e.end); lane.set(e.id, l); });
    const w = Math.max(1, lanes.length);
    const blocks = evs.map(e => {
      const a = Math.min(Math.max(toMin(e.start), H0 * 60), H1 * 60 - 30), b = Math.min(Math.max(toMin(e.end), a + 30), H1 * 60);
      const top = (a - H0 * 60) / 60 * HH, h = Math.max((b - a) / 60 * HH - 4, 30), c = getC(e.courseId);
      return `<button class="ev ${tone(e.courseId || e.id)}" style="top:${top + 2}px;height:${h}px;left:calc(${(lane.get(e.id) / w * 100).toFixed(2)}% + 4px);width:calc(${(100 / w).toFixed(2)}% - 8px);--i:${ei++}" data-act="edit-event" data-id="${e.id}"><b>${esc(e.title)}</b><small>${esc(e.start)}–${esc(e.end)}${c ? ' · ' + esc(shortName(c)) : ''}</small></button>`;
    }).join('');
    const now = k === tk && nowM >= H0 * 60 && nowM <= H1 * 60 ? `<div class="now-line" style="top:${(nowM - H0 * 60) / 60 * HH}px"></div>` : '';
    return `<div class="dcol" data-date="${k}">${blocks}${now}</div>`;
  }).join('');
  const grid = `<div class="wk rv" style="--i:1"><div class="wk-scroll"><div class="wk-in" style="--hh:${HH}px"><div class="wk-days"><div></div>${head}</div><div class="wk-body" style="height:${(H1 - H0) * HH}px"><div class="wk-hours">${hours}</div>${cols}<div class="slot-ghost" id="ghost">${icon('plus')}</div></div></div></div></div>`;
  const nEv = S.events.filter(e => e.date >= ymd(days[0]) && e.date <= ymd(days[6])).length;
  return { title: 'Mi calendario', sub: `${cap(fDate(new Date()))} · ${plural(nEv, 'evento', 'eventos')} esta semana`, body: demoBar() + bar + grid, right: profile() + miniCal() + upcomingSec(4, 'Próximas citas') };
}
function miniCal() {
  const ws0 = weekStart(ui.week), base = ui.mini || new Date(ws0.getFullYear(), ws0.getMonth(), 1);
  const y = base.getFullYear(), mo = base.getMonth(), first = new Date(y, mo, 1), start = addDays(first, -((first.getDay() + 6) % 7));
  const ws = ymd(ws0), we = ymd(addDays(ws0, 6)), tk = ymd();
  const has = new Set([...S.events.map(e => e.date), ...S.courses.map(c => c.deadline).filter(Boolean)]);
  const cells = Array.from({ length: 42 }, (_, i) => { const d = addDays(start, i), k = ymd(d); const cls = [d.getMonth() !== mo ? 'out' : '', k === tk ? 'now' : '', k >= ws && k <= we ? 'wk' : '', has.has(k) ? 'has' : ''].join(' '); return `<button class="${cls}" data-act="mini-day" data-id="${k}" aria-label="${fDate(d)}">${d.getDate()}</button>`; }).join('');
  return `<section class="mini rv" style="--i:1"><div class="mini-h"><button class="ib" data-act="mini" data-id="-1" aria-label="Mes anterior">${icon('chev-l')}</button><b>${cap(fmt(base, { month: 'long', year: 'numeric' }))}</b><button class="ib" data-act="mini" data-id="1" aria-label="Mes siguiente">${icon('chev-r')}</button></div><div class="mini-g">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(x => `<span>${x}</span>`).join('')}${cells}</div></section>`;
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
    const rows = ks.map((k, i) => `<div class="it li" style="--i:${i}" id="row-${k.id}"><button class="ck" data-act="toggle-check" data-id="${k.id}" aria-label="Marcar tarea">${icon('tick')}</button><span class="ed" contenteditable="true" spellcheck="false" data-edit="check" data-id="${k.id}">${esc(k.text)}</span>${k.url && /^https:\/\//i.test(k.url) ? `<a class="ib" href="${esc(k.url)}" target="_blank" rel="noopener" aria-label="Abrir enlace de la tarea" title="Abrir enlace">${icon('link')}</a>` : ''}</div>`).join('');
    return `<section class="pcard rv" style="--i:${ci}"><div class="grp-h"><b>${esc(c.name)}</b><span class="tiny">${esc(getM(c.masterId)?.name || '')}</span><a class="link" style="margin-left:auto" href="#curso-${c.id}">Abrir</a></div>${rows || '<p class="tiny" style="padding:0 4px">Checklist completa.</p>'}<div class="tags">${s.e - s.ed ? `<span class="tag b">${plural(s.e - s.ed, 'epígrafe sin marcar', 'epígrafes sin marcar')}</span>` : ''}${pv ? `<span class="tag">${plural(pv, 'vídeo por insertar', 'vídeos por insertar')}</span>` : ''}${c.deadline ? `<span class="tag">Entrega ${fShort(parseYmd(c.deadline))}</span>` : ''}</div></section>`;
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

const VIEWS = { panel: vPanel, masteres: vMasters, curso: vCourse, calendario: vCal, videos: vVideos, pendientes: vPend, notas: vNotes };

/* ---------- Dibujo y animación ---------- */
let booted = false, navPlaced = false;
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
  $('#view').innerHTML = out.body;
  $('#right').innerHTML = out.right;
  setNav(); badges(); renderBell();
  afterDraw(anim, prevTab);
  if (fid) { const el = document.getElementById(fid); if (el) { el.focus({ preventScroll: true }); if (sel && el.setSelectionRange) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* sin selección */ } } }
  doFlash();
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
  const r = ui.route === 'curso' ? 'masteres' : ui.route;
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === r));
  const on = $('#nav a.on'), ind = $('.nav-ind');
  if (!on) { ind.style.opacity = 0; return; }
  if (!navPlaced) ind.style.transition = 'none';
  ind.style.transform = `translateY(${on.offsetTop}px)`;
  ind.style.height = on.offsetHeight + 'px';
  ind.style.opacity = 1;
  if (!navPlaced) { ind.offsetWidth; ind.style.transition = ''; navPlaced = true; }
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
  setTimeout(() => { el.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); if (el.matches('.bub, .ncard')) return; el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1700); }, 380);
}
function replay(sel) { $$(sel).forEach(e => e.classList.add('again')); }
function badges() {
  const pend = S.courses.reduce((a, c) => a + c.checklist.filter(k => !k.done).length, 0), notes = S.courses.reduce((a, c) => a + c.notes.length, 0);
  const bp = $('#b-pend'), bn = $('#b-notes');
  bp.textContent = pend; bn.textContent = notes; bp.hidden = !pend; bn.hidden = !notes;
  const app = S.profile.app || 'Temario';
  $$('.app-name').forEach(e => { e.textContent = app; });
  document.title = app === 'Temario' ? 'Temario de cursos' : app;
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
  return [VIEWS[h] && h !== 'curso' ? h : 'panel', null];
}
function go(hash) { if (location.hash.slice(1) === hash) route(); else location.hash = hash; }
function route() {
  let [r, p] = readHash();
  if (r === 'curso' && !getC(p)) { r = 'masteres'; p = null; }
  if (r === 'masteres' && p) { ui.flash = 'mb-' + p; p = null; }
  if (r === 'curso' && p !== ui.param && !ui.keepTab) ui.tab = 'indice';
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
    $('#main').scrollTop = 0; $('#right').scrollTop = 0;
    if (innerWidth <= 1180) window.scrollTo(0, 0);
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
const masterOptions = (sel, none = false) => (none ? `<option value="" ${sel ? '' : 'selected'}>Sin máster</option>` : '') + S.masters.map(m => `<option value="${m.id}" ${m.id === sel ? 'selected' : ''}>${esc(m.name)}</option>`).join('') + `<option value="__new" ${S.masters.length || none ? '' : 'selected'}>＋ Nuevo máster…</option>`;
function courseForm(c, masterId) {
  const mid = c ? (getM(c.masterId) ? c.masterId : '') : (masterId || S.masters[0]?.id || '');
  modal(`${xBtn}<h2>${c ? 'Editar curso' : 'Nuevo curso'}</h2><p class="lead">${c ? 'Cambia los datos del curso.' : 'Se crea con la plantilla de checklist. El índice lo puedes pegar después.'}</p><form class="form" data-form="course" data-id="${c?.id || ''}"><div class="fgrid"><label class="field full">Nombre del curso<input id="f-cname" name="name" required value="${esc(c?.name || '')}" autofocus></label><label class="field full">Máster<select id="f-cmaster" name="master">${masterOptions(mid, true)}</select></label><label class="field full" id="f-newm-w" hidden>Nombre del nuevo máster<input id="f-newm" name="newMaster" placeholder="Máster en …"></label><label class="field">Código del curso<input id="f-ccode" name="code" value="${esc(c?.code || '')}" placeholder="MIA-11"></label><label class="field">Prefijo<input id="f-cpre" name="prefix" value="${esc(c?.prefix || '')}" placeholder="ia-multimodal_"></label><label class="field">Palabras objetivo<input id="f-cwords" name="words" type="number" min="0" step="500" inputmode="numeric" value="${esc(c?.words || '')}"></label><label class="field">Fecha de entrega<input id="f-cdl" name="deadline" type="date" value="${esc(c?.deadline || '')}"></label><label class="field">Estado<select id="f-cstatus" name="status"><option value="curso">En curso</option><option value="terminado" ${c?.status === 'terminado' ? 'selected' : ''}>Terminado</option></select></label><label class="field">Vídeos dados por la IA<input id="f-cai" name="aiVideos" type="number" min="0" step="1" inputmode="numeric" value="${esc(c?.aiVideos || 0)}"></label></div><div class="md-acts">${c ? `<button type="button" class="btn ghost danger left" data-act="del-course" data-id="${c.id}">${icon('trash')} Eliminar</button>` : ''}<button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn pri">${c ? 'Guardar' : 'Crear curso'}</button></div></form>`);
}
function importForm(courseId) {
  modal(`${xBtn}<h2>Importar índice</h2><p class="lead">Pega el índice tal cual venga (Word, PDF o correo). Lo separo en temas y epígrafes; luego puedes editar cada línea. Si el curso ya tenía índice, conservo los epígrafes marcados que coincidan.</p><form class="form" data-form="import"><div class="fgrid"><label class="field full">Curso<select id="f-icourse" name="course"><option value="__new" ${courseId ? '' : 'selected'}>＋ Curso nuevo…</option>${S.courses.map(c => `<option value="${c.id}" ${c.id === courseId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><label class="field" data-new>Nombre del curso<input id="f-iname" name="name" placeholder="Nombre del curso"></label><label class="field" data-new>Máster<select id="f-imaster" name="master">${masterOptions(S.masters[0]?.id)}</select></label><label class="field" data-newm>Nombre del nuevo máster<input id="f-inewm" name="newMaster" placeholder="Máster en …"></label><label class="field" data-new>Prefijo (opcional)<input id="f-ipre" name="prefix" placeholder="docker_"></label><label class="switch field full" data-old><input type="checkbox" id="f-iappend" name="append"> Añadir al final del índice actual en lugar de reemplazarlo</label></div><div class="imp"><label class="field">Índice<textarea id="f-itext" name="text" required placeholder="Tema 1. Introducción&#10;1.1. Primer epígrafe&#10;1.2. Segundo epígrafe"></textarea></label><div class="field">Vista previa<div class="prev" id="f-iprev">${previewHTML([])}</div></div></div><div class="md-acts"><span class="tiny left" id="f-icount"></span><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn pri">Montar índice</button></div></form>`, true);
  syncImport();
}
function syncImport() {
  const cv = $('#f-icourse')?.value; if (!cv) return;
  const isNew = cv === '__new', c = getC(cv);
  $$('[data-new]').forEach(e => { e.hidden = !isNew; });
  $$('[data-newm]').forEach(e => { e.hidden = !(isNew && $('#f-imaster').value === '__new'); });
  $$('[data-old]').forEach(e => { e.hidden = isNew || !c?.units.length; });
}
function eventForm(ev, preset = {}) {
  const e = ev || { title: '', courseId: preset.cid || '', date: preset.date || ymd(), start: preset.start || '10:00', end: preset.end || '11:00' };
  modal(`${xBtn}<h2>${ev ? 'Editar evento' : 'Nuevo evento'}</h2><form class="form" data-form="event" data-id="${ev?.id || ''}"><label class="field">Título<input id="f-etitle" name="title" required value="${esc(e.title)}" placeholder="Grabación, revisión, entrega…" autofocus></label><label class="field">Curso<select id="f-ecourse" name="course"><option value="">Sin curso</option>${S.courses.map(c => `<option value="${c.id}" ${c.id === e.courseId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><div class="fgrid"><label class="field full">Fecha<input id="f-edate" name="date" type="date" required value="${esc(e.date)}"></label><label class="field">Inicio<input id="f-estart" name="start" type="time" required value="${esc(e.start)}"></label><label class="field">Fin<input id="f-eend" name="end" type="time" required value="${esc(e.end)}"></label></div><div class="md-acts">${ev ? `<button type="button" class="btn ghost danger left" data-act="del-event" data-id="${ev.id}">${icon('trash')} Eliminar</button>` : ''}<button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn pri">${ev ? 'Guardar' : 'Crear evento'}</button></div></form>`);
}
function videoForm(v, cid) {
  const r = v ? findIn('videos', v.id) : null;
  const c = r ? r.c : (getC(cid) || (ui.route === 'curso' ? getC(ui.param) : null) || recent()[0]);
  if (!c) { toast('Crea primero un curso'); return; }
  const x = v || { code: suggestCode(c), title: '', unitId: '', status: 'pendiente', url: '', duration: '', notes: '' };
  modal(`${xBtn}<h2>${v ? 'Editar vídeo' : 'Nuevo vídeo'}</h2><form class="form" data-form="video" data-id="${v?.id || ''}"><div class="fgrid">${v ? `<input type="hidden" name="course" value="${c.id}">` : `<label class="field full">Curso<select id="f-vcourse" name="course">${S.courses.map(o => `<option value="${o.id}" ${o.id === c.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>`}<label class="field">Código<input id="f-vcode2" name="code" value="${esc(x.code)}"></label><label class="field">Estado<select id="f-vstatus" name="status">${VIDEO_STATES.map(s => `<option value="${s}" ${s === x.status ? 'selected' : ''}>${VIDEO_LABEL[s]}</option>`).join('')}</select></label><label class="field full">Nombre<input id="f-vtitle" name="title" required value="${esc(x.title)}" autofocus></label><label class="field full">Tema<select id="f-vunit" name="unit">${unitOptions(c, x.unitId)}</select></label><label class="field">Enlace<input id="f-vurl" name="url" type="url" placeholder="https://" value="${esc(x.url)}"></label><label class="field">Duración<input id="f-vdur" name="duration" placeholder="08:30" value="${esc(x.duration)}"></label><label class="field full">Notas del vídeo<textarea id="f-vnotes" name="notes" style="min-height:80px">${esc(x.notes)}</textarea></label></div><div class="md-acts">${v ? `<button type="button" class="btn ghost danger left" data-act="del-video" data-id="${v.id}">${icon('trash')} Eliminar</button>` : ''}<button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn pri">${v ? 'Guardar' : 'Añadir vídeo'}</button></div></form>`);
}
function syncVideoForm() { const c = getC($('#f-vcourse').value); if (!c) return; $('#f-vunit').innerHTML = unitOptions(c, ''); $('#f-vcode2').value = suggestCode(c); }
function settingsForm() {
  const p = S.profile, st = S.settings;
  modal(`${xBtn}<h2>Ajustes</h2><p class="lead">Tu perfil, la plantilla de checklist y el formato de los códigos de vídeo.</p><form class="form" data-form="settings"><div class="ph"><span class="avatar-sm" id="f-ph">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(initials(p.name))}</span><label class="btn sm">${icon('upload')} Subir foto<input type="file" id="f-photo" accept="image/*" hidden></label>${p.photo ? '<button type="button" class="btn sm ghost" data-act="rm-photo">Quitar</button>' : ''}</div><div class="fgrid"><label class="field">Nombre<input id="f-pname" name="name" value="${esc(p.name)}"></label><label class="field">Rol<input id="f-prole" name="role" value="${esc(p.role)}"></label><label class="field">Nombre de la app<input id="f-papp" name="app" value="${esc(p.app)}"></label><label class="field">Código de vídeo<input id="f-vcode" name="videoCode" value="${esc(st.videoCode)}"><span class="hint">{prefijo}, {codigo}, {nn} (01, 02…) o {n}</span></label><label class="field full">Plantilla de checklist para cursos nuevos<textarea id="f-ckl" name="checklist">${esc(st.checklist.join('\n'))}</textarea><span class="hint">Una tarea por línea.</span></label></div><label class="switch"><input type="checkbox" id="f-intro" name="intro" ${st.intro ? 'checked' : ''}> Animación de entrada al abrir la app</label><div class="md-acts"><button type="button" class="btn ghost left" data-act="load-demo">Cargar ejemplo</button><button type="button" class="btn ghost danger" data-act="clear-all">Vaciar todo</button><button class="btn pri">Guardar</button></div></form>`);
}
function backupForm() {
  const kb = Math.max(1, Math.round(new Blob([JSON.stringify(S)]).size / 1024));
  modal(`${xBtn}<h2>Copia de seguridad</h2><p class="lead">Los datos se guardan solo en este navegador (${kb} KB). Exporta una copia de vez en cuando, o para llevarlos a otro equipo o navegador.</p><div class="form"><div class="bar-tools"><button class="btn pri" data-act="export">${icon('backup')} Descargar .json</button><button class="btn" data-act="copy-json">${icon('copy')} Copiar JSON</button></div><label class="field">Importar una copia (.json)<input type="file" id="f-impfile" accept=".json,application/json"></label><label class="field">…o pega el JSON<textarea id="f-impjson" placeholder='{"v":1, …}' style="min-height:110px"></textarea></label><div class="md-acts"><button class="btn" data-act="import-json">Importar y reemplazar</button></div></div>`);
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
  }
  const order = ['Cursos recientes', 'Másteres', 'Cursos', 'Índice', 'Vídeos', 'Notas'];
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
    if (c.units.length) snap();
    const doneBy = new Set(c.units.flatMap(u => u.items.filter(i => i.done).map(i => norm(i.title))));
    const oldNum = Object.fromEntries(c.units.map(u => [u.id, u.num]));
    units.forEach(u => u.items.forEach(i => { if (doneBy.has(norm(i.title))) i.done = true; }));
    c.videos.forEach(v => { if (v.unitId && oldNum[v.unitId]) v.unitId = units.find(u => u.num === oldNum[v.unitId])?.id || ''; });
    c.units = units;
  }
  touch(c); persist(); ui.tab = 'indice';
  return units;
}
function newCourse(vals) {
  const c = { id: uid('c'), code: '', prefix: '', words: '', deadline: '', ...vals, units: [], status: 'curso', aiVideos: 0, checklist: checklistFrom(S.settings.checklist), videos: [], notes: [], createdAt: Date.now(), updatedAt: Date.now() };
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
    const vals = { name, masterId: resolveMaster(d.get('master'), d.get('newMaster')), code: d.get('code').trim(), prefix: d.get('prefix').trim(), words: d.get('words') ? +d.get('words') : '', deadline: d.get('deadline') || '', status: d.get('status') === 'terminado' ? 'terminado' : 'curso', aiVideos: Math.max(0, Math.round(+d.get('aiVideos') || 0)) };
    const id = f.dataset.id;
    closeModal();
    if (id) { const c = getC(id); Object.assign(c, vals); touch(c); commit(); toast('Curso actualizado'); }
    else { const c = newCourse(vals); persist(); ui.tab = 'indice'; openCourse(c); toast('Curso creado'); }
  },
  import(f, d) {
    const text = d.get('text');
    if (!parseIndex(text).length) { toast('No he encontrado temas en el texto'); return; }
    let c = getC(d.get('course'));
    if (!c) {
      const name = (d.get('name') || '').trim();
      if (!name) { toast('Pon un nombre al curso'); $('#f-iname')?.focus(); return; }
      c = newCourse({ name, masterId: resolveMaster(d.get('master'), d.get('newMaster')), prefix: (d.get('prefix') || '').trim() });
    }
    const hadUnits = c.units.length > 0, append = !!d.get('append');
    const units = importInto(c, text, append);
    closeModal();
    toast(`Índice montado: ${countText(units)}`, hadUnits && !append);
    openCourse(c);
  },
  event(f, d) {
    const vals = { title: d.get('title').trim(), courseId: d.get('course') || '', date: d.get('date'), start: d.get('start'), end: d.get('end') };
    if (!vals.title || !vals.date) return;
    if (toMin(vals.end) <= toMin(vals.start)) { toast('La hora de fin debe ser posterior al inicio'); return; }
    const id = f.dataset.id;
    if (id) Object.assign(S.events.find(e => e.id === id), vals); else S.events.push({ id: uid('ev'), ...vals });
    if (ui.route === 'calendario') { const dd = parseYmd(vals.date); ui.week = Math.round((addDays(dd, -((dd.getDay() + 6) % 7)) - weekStart(0)) / 6048e5); ui.mini = null; }
    closeModal(); commit(); toast(id ? 'Evento actualizado' : 'Evento creado');
  },
  video(f, d) {
    const id = f.dataset.id;
    const vals = { code: d.get('code').trim(), title: d.get('title').trim(), unitId: d.get('unit') || '', status: d.get('status'), url: d.get('url').trim(), duration: d.get('duration').trim(), notes: d.get('notes').trim() };
    if (!vals.title) return;
    if (id) { const r = findIn('videos', id); logVideo(r.c, r.x.status, vals.status); Object.assign(r.x, vals); touch(r.c); }
    else { const c = getC(d.get('course')); c.videos.push({ id: uid('v'), ...vals }); if (vals.status !== 'pendiente') logAct('v', c.id); touch(c); }
    closeModal(); commit(); toast(id ? 'Vídeo actualizado' : 'Vídeo añadido');
  },
  settings(f, d) {
    Object.assign(S.profile, { name: d.get('name').trim() || 'Sin nombre', role: d.get('role').trim(), app: d.get('app').trim() || 'Temario' });
    S.settings.videoCode = d.get('videoCode').trim() || '{prefijo}V{nn}';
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
  if (!obj || !Array.isArray(obj.courses) || !Array.isArray(obj.masters)) { toast('No parece una copia de Temario'); return; }
  ask('Importar copia', `Se reemplazarán los datos actuales por la copia (${plural(obj.courses.length, 'curso', 'cursos')}). Puedes deshacerlo justo después.`, 'Importar', () => { snap(); S = migrate(obj); if (ui.route === 'curso' && !getC(ui.param)) location.hash = 'panel'; commit(true); toast('Copia importada', true); });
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
  collapse() { S.settings.collapsed = !S.settings.collapsed; document.body.classList.toggle('side-min', S.settings.collapsed); persist(); setTimeout(() => { setNav(); placeTab(); }, 520); },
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
    ask('Eliminar máster', n ? `Se eliminarán «${m.name}» y sus ${plural(n, 'curso', 'cursos')}.` : `Se eliminará «${m.name}».`, 'Eliminar', () => {
      snap();
      const gone = new Set(S.courses.filter(c => c.masterId === id).map(c => c.id));
      S.masters = S.masters.filter(x => x.id !== id);
      S.courses = S.courses.filter(c => !gone.has(c.id));
      S.events = S.events.filter(e => !gone.has(e.courseId));
      commit(); toast('Máster eliminado', true);
    });
  },
  'new-course': (t, id) => courseForm(null, id),
  'edit-course': (t, id) => courseForm(getC(id)),
  'del-course': (t, id) => {
    const c = getC(id);
    ask('Eliminar curso', `Se eliminará «${c.name}» con su índice, checklist, vídeos y notas.`, 'Eliminar', () => {
      snap();
      S.courses = S.courses.filter(x => x.id !== id);
      S.events = S.events.filter(e => e.courseId !== id);
      persist(); toast('Curso eliminado', true);
      if (ui.route === 'curso') go('masteres'); else draw(false);
    });
  },
  tab: (t, id) => { ui.tab = id; draw(false); $('#pane')?.classList.add('pop'); },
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
    const run = () => { snap(); f.c.units = f.c.units.filter(u => u.id !== id); touch(f.c); commit(); toast('Tema eliminado', true); };
    if (f.u.items.length) ask('Eliminar tema', `Se eliminará «${f.u.title}» con ${plural(f.u.items.length, 'epígrafe', 'epígrafes')}.`, 'Eliminar', run); else run();
  },
  'toggle-item': (t, id) => { const f = findItem(id); f.it.done = !f.it.done; logAct('e', f.c.id, f.it.done); touch(f.c); flip(t.closest('.it'), f.it.done); t.setAttribute('aria-pressed', f.it.done); persist(); later(); },
  'del-item': (t, id) => { const f = findItem(id); snap(); f.u.items = f.u.items.filter(i => i.id !== id); touch(f.c); commit(); toast('Epígrafe eliminado', true); },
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
  'del-check': (t, id) => { const r = findIn('checklist', id); snap(); r.c.checklist = r.c.checklist.filter(k => k.id !== id); touch(r.c); commit(); toast('Tarea eliminada', true); },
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
    ui.lastUnit = $(`#vu-${c.id}`).value;
    const v = { id: uid('v'), code: $(`#vc-${c.id}`).value.trim(), title, unitId: ui.lastUnit, status: 'pendiente', url: '', duration: '', notes: '' };
    c.videos.push(v); touch(c); ui.flash = v.id; commit();
    $(`#vt-${c.id}`)?.focus();
  },
  'new-video': (t, id) => videoForm(null, id),
  'edit-video': (t, id) => videoForm(findIn('videos', id).x),
  'del-video': (t, id) => { const r = findIn('videos', id); snap(); r.c.videos = r.c.videos.filter(v => v.id !== id); touch(r.c); closeModal(); commit(); toast('Vídeo eliminado', true); },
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
  'del-note': (t, id) => { const r = findIn('notes', id); snap(); r.c.notes = r.c.notes.filter(n => n.id !== id); commit(); toast('Nota eliminada', true); },
  'new-event': t => eventForm(null, { date: t.dataset.date, cid: t.dataset.cid || (ui.route === 'curso' ? ui.param : '') }),
  'edit-event': (t, id) => { $('#bell-pop').hidden = true; eventForm(S.events.find(e => e.id === id)); },
  'del-event': (t, id) => { snap(); S.events = S.events.filter(e => e.id !== id); closeModal(); commit(); toast('Evento eliminado', true); },
  week: (t, id) => { ui.week = +id === 0 ? 0 : ui.week + +id; ui.mini = null; draw(false); replay('.ev'); },
  mini: (t, id) => { const ws = weekStart(ui.week), b = ui.mini || new Date(ws.getFullYear(), ws.getMonth(), 1); ui.mini = new Date(b.getFullYear(), b.getMonth() + +id, 1); draw(false); },
  'mini-day': (t, id) => { const d = parseYmd(id); ui.week = Math.round((addDays(d, -((d.getDay() + 6) % 7)) - weekStart(0)) / 6048e5); ui.mini = new Date(d.getFullYear(), d.getMonth(), 1); if (ui.route !== 'calendario') go('calendario'); else { draw(false); replay('.ev'); } },
  'act-nav': (t, id) => { ui.act = Math.max(0, ui.act + +id); draw(false); replay('.seg'); },
  'up-more': () => { ui.upMore = !ui.upMore; draw(false); },
  vfilter: (t, id) => { ui.vf = id; draw(false); replay('.vr.li'); },
  'scroll-masters': () => $('#all-masters')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }),
  'paste-apply': () => { const c = getC(ui.param), units = importInto(c, $('#paste-in').value, false); if (units) { draw(true); toast(`Índice montado: ${countText(units)}`); } },
  export: downloadJSON,
  'copy-json': () => copyText(JSON.stringify(S, null, 2), 'JSON copiado'),
  'import-json': () => { const txt = $('#f-impjson').value.trim(); if (!txt) { toast('Pega el JSON o elige un archivo'); return; } applyImport(txt); },
  'load-demo': () => ask('Cargar datos de ejemplo', 'Se reemplazarán los datos actuales por un ejemplo. Puedes deshacerlo justo después.', 'Cargar ejemplo', () => { snap(); const keep = { profile: S.profile, settings: S.settings }; S = demoState(); Object.assign(S, keep); if (ui.route === 'curso') location.hash = 'panel'; commit(true); toast('Ejemplo cargado', true); }),
  'clear-all': () => ask('Vaciar todo', 'Se borrarán todos los másteres, cursos, eventos y notas guardados en este navegador. Puedes deshacerlo justo después.', 'Vaciar', () => { snap(); const keep = { profile: S.profile, settings: S.settings }; S = blankState(); Object.assign(S, keep); if (ui.route === 'curso') location.hash = 'panel'; commit(true); toast('Datos vaciados', true); }),
  'rm-photo': () => { S.profile.photo = ''; persist(); draw(false); settingsForm(); }
};

/* ---------- Eventos globales ---------- */
document.addEventListener('click', e => {
  const pop = $('#bell-pop');
  if (!pop.hidden && !e.target.closest('#bell-pop, #bell')) pop.hidden = true;
  const col = e.target.closest('.dcol');
  if (col && !e.target.closest('.ev')) {
    const h = Math.max(0, Math.floor((e.clientY - col.getBoundingClientRect().top) / HH));
    eventForm(null, { date: col.dataset.date, start: `${pad(Math.min(H0 + h, H1 - 1))}:00`, end: `${pad(Math.min(H0 + h + 1, H1))}:00` });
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
  else if (t.id === 'f-itext') { const u = parseIndex(t.value); $('#f-iprev').innerHTML = previewHTML(u); $('#f-icount').textContent = countText(u); }
  else if (t.id === 'vf-q') { ui.vq = t.value; draw(false); }
  else if (t.id === 'nq') { ui.nq = t.value; draw(false); }
  else if (t.id === 'pal-q') renderPal(t.value);
  else if (t.id === 'note-in') { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 140) + 'px'; }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'vf-course') { ui.vc = t.value; draw(false); }
  else if (t.id === 'f-cmaster') $('#f-newm-w').hidden = t.value !== '__new';
  else if (t.id === 'f-icourse' || t.id === 'f-imaster') syncImport();
  else if (t.id === 'f-vcourse') syncVideoForm();
  else if (t.id === 'f-photo') loadPhoto(t.files[0]);
  else if (t.id === 'f-impfile' && t.files[0]) { const r = new FileReader(); r.onload = () => applyImport(String(r.result)); r.readAsText(t.files[0]); }
  else if (t.id === 'nn-course') ui.nc = t.value;
});
document.addEventListener('keydown', e => {
  const t = e.target;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); return; }
  if (e.key === 'Escape') {
    if ($('#modal-root').classList.contains('open')) closeModal();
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
addEventListener('storage', e => { if (e.key === STORE_KEY && e.newValue) { try { S = migrate(JSON.parse(e.newValue)); draw(false); } catch (_) { /* ignorar */ } } });

/* ---------- Arranque ---------- */
document.body.classList.toggle('side-min', !!S.settings.collapsed);
$$('.promo-t span').forEach((s, j) => s.style.setProperty('--j', j));
if (window.claude && typeof window.claude.use === 'function') { try { dlCap = window.claude.use('downloads'); } catch (e) { dlCap = null; } }
if (S.settings.intro && !reduce) {
  document.documentElement.style.setProperty('--base', '1.25s');
  document.body.classList.add('intro');
  setTimeout(() => { document.body.classList.remove('intro'); document.documentElement.style.setProperty('--base', '0s'); }, 3600);
}
route();
if (fresh) persist();
}
