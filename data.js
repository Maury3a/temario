/* TecnoTech · modelo de datos, estadísticas e importador de índices.
   El guardado lo hace store.js: en Claude, datos compartidos; fuera, este navegador. */

const STORE_KEY = 'temario.v1';
const VIDEO_STATES = ['pendiente', 'insertado'];
const VIDEO_LABEL = { pendiente: 'Pendiente', insertado: 'Insertado' };

/* Plantilla de checklist para cursos nuevos. Una URL al final de la línea se guarda como enlace. */
const DEFAULT_CHECKLIST = [
  'Nº vídeos (5 dados por la IA)',
  'Mirar numeración epígrafes',
  'Incluir vídeos (1 por unidad si es posible) (5 por módulo)',
  'Revisar complementos (quitar quiz mixto y poner quiz con el nombre de autoevaluación) https://teams.microsoft.com/l/message/48:notes/1778059888965?context=%7B%22contextType%22%3A%22chat%22%2C%22oid%22%3A%228%3Aorgid%3A08c38e33-ca8a-44a3-bfb8-17f9503db2ba%22%7D',
  'Comprobar que las imágenes no corten las listas hechas con viñetas',
  'TODOS los ejemplos deberán aparecer mediante el botón de «Cita»',
  'Comprobar rúbrica actividades prácticas',
  'Comprobar diagramas',
  'En legislación de referencia, no leyes españolas ni europeas',
  'Revisar referencias españolas y europeas en el texto',
  'Revisar que el examen tenga 20 preguntas',
  'Mirar en los mapas de conexiones de los «Recuerda» que no se corten palabras',
  'Revisar que en los «Recuerda» no vengan los mapas de conexiones como código',
  'Mirar que en las autoevaluaciones y en las tarjetas de estudio las preguntas empiecen con interrogación',
  'Las autoevaluaciones deben llevar 5 preguntas, no 10',
  'Revisar que en «Quiero saber más» no venga la palabra expansión entre paréntesis',
  'Poner en tarea redacción que se hace referencia a cosas europeas',
  'Mirar mensaje Lidia que pone que en editor debe poner euro',
  'Si hay evaluación inicial, revisar que no haya «según el texto» en los enunciados',
  'Revisar que en la bibliografía no haya editoriales',
  'Añadir lecturas sugeridas (UDAVINCI)',
  'Añadir en SCORM el foro con nombre, y no añadirlo a educallm',
  'Solicitar ítems (UDAVINCI)',
  'Los epígrafes de UDAVINCI van numerados',
  'Revisar las palabras «unidad» y «epígrafe»',
  'Poner en la tarea el nº de vídeos reutilizados',
  'Rellenar campo publisher en educallm (ver captura)'
];

const uid = (p = 'x') => p + Math.random().toString(36).slice(2, 8) + (Date.now() % 46656).toString(36);
const pad = n => String(n).padStart(2, '0');
const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const dayDiff = (a, b) => Math.round((parseYmd(ymd(a)) - parseYmd(ymd(b))) / 864e5);
const toMin = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };

function blankState() {
  return {
    v: 1,
    demo: false,
    profile: { name: 'Mauricio', role: 'Diseño instruccional', app: 'TecnoTech', photo: '' },
    settings: { intro: true, collapsed: false, checklist: [...DEFAULT_CHECKLIST], videoCode: 'VID' },
    masters: [],
    courses: [],
    events: [],
    log: []
  };
}

const TASK_COLORS = ["#C97A63", "#D48C79", "#D6A452", "#C9B15B", "#C7B299", "#7C9A82", "#8FA36B", "#5F938E", "#7BA3B8", "#68829E", "#737CA8", "#9B7B9E", "#9A92B8", "#C98A9B", "#B07D8B", "#8E9299", "#9E978E", "#4A4E54", "#B89B72", "#A38A6F", "#6E8F84", "#7F96A6", "#8C7A9E", "#B5837A", "#9E9E78", "#697885", "#A67F8E", "#7D8C75", "#8A847D", "#5C646E"];
// Reparto de colores sin repetir: una «bolsa» barajada con los 30 colores; no se vuelve a sacar uno hasta agotarla
function nextTaskColor(settings) {
  let bag = Array.isArray(settings.colorBag) ? settings.colorBag.filter(i => Number.isInteger(i) && i >= 0 && i < TASK_COLORS.length) : [];
  if (!bag.length) {
    bag = TASK_COLORS.map((_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    if (bag[bag.length - 1] === settings.colorLast) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
  }
  const i = bag.pop(); settings.colorBag = bag; settings.colorLast = i;
  return TASK_COLORS[i];
}
const normTask = e => ({ color: '',  courseId: '', date: '', start: '', end: '', done: false, doneAt: 0, assignee: '', section: 'Tareas nuevas', desc: '', subs: [], comments: [], liked: false, created: 0, ...e });
function migrate(s) {
  const b = blankState();
  const out = {
    ...b, ...s,
    profile: (p => ({ ...p, app: !p.app || p.app === 'Temario' ? 'TecnoTech' : p.app }))({ ...b.profile, ...(s.profile || {}) }),
    settings: { ...b.settings, ...(s.settings || {}) },
    masters: Array.isArray(s.masters) ? s.masters : [],
    courses: (Array.isArray(s.courses) ? s.courses : []).map(c => {
      const o = { code: '', prefix: '', words: '', deadline: '', status: 'curso', aiVideos: 0, modulo: '', top50: false, alcance: '', empresa: '', area: '', facultad: '', innotutor: '', ruta: '', accion: '', horas: '', proyecto: '', propietario: '', scormVideos: false, scormSoloPend: false, units: [], checklist: [], videos: [], notes: [], createdAt: Date.now(), updatedAt: Date.now(), ...c };
      o.videos = o.videos.map(v => ({ url: '', duration: '', notes: '', unitId: '', ...v, status: VIDEO_STATES.includes(v.status) ? v.status : (v.status ? 'insertado' : 'pendiente') }));
      o.checklist = o.checklist.map(k => ({ url: '', ...k }));
      return o;
    }),
    events: Array.isArray(s.events) ? s.events.map(normTask) : [],
    log: Array.isArray(s.log) ? s.log : []
  };
  out.settings = { ...out.settings };
  out.courses.filter(c => !/^#[0-9a-f]{6}$/i.test(c.color)).forEach(c => { c.color = nextTaskColor(out.settings); });
  out.events.filter(e => !/^#[0-9a-f]{6}$/i.test(e.color)).sort((a, b) => (a.created || 0) - (b.created || 0)).forEach(e => { e.color = nextTaskColor(out.settings); });
  return out;
}

function checklistFrom(lines) {
  return lines.map(line => {
    const str = String(line), m = str.match(/\s*(https:\/\/\S+)\s*$/);
    return { id: uid('k'), text: (m ? str.slice(0, m.index) : str).trim(), url: m ? m[1] : '', done: false, doneAt: null };
  }).filter(k => k.text);
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) { /* almacenamiento no disponible */ }
  return null;
}

function saveState(s) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); return true; }
  catch (e) { return false; }
}

/* ---------- Estadísticas ---------- */

function courseStats(c) {
  const items = c.units.flatMap(u => u.items);
  const e = items.length, ed = items.filter(i => i.done).length;
  const k = c.checklist.length, kd = c.checklist.filter(i => i.done).length;
  const v = c.videos.length, vd = c.videos.filter(x => x.status !== 'pendiente').length;
  const ai = +c.aiVideos || 0, fin = c.status === 'terminado';
  const tot = e + k, done = ed + kd;
  return { e, ed, k, kd, v, vd, ai, fin, n: c.notes.length, pct: fin ? 100 : tot ? Math.round(done / tot * 100) : 0, done: fin || (tot > 0 && done === tot) };
}

function totals(courses) {
  const t = { e: 0, ed: 0, k: 0, kd: 0, v: 0, vd: 0, ai: 0, fin: 0 };
  let sum = 0;
  courses.forEach(c => { const s = courseStats(c); for (const key in t) t[key] += +s[key]; sum += s.pct; });
  t.pct = courses.length ? Math.round(sum / courses.length) : 0;
  return t;
}

/* ---------- Importador de índices ----------
   Reconoce: «Tema 1. Título», «UD 2: Título», «Unidad didáctica 3 – Título», «Módulo 4»,
   «UDI 1», «1. Título» (tema si no hay palabras clave), «1.1. Epígrafe», «1.1.1 Subepígrafe»,
   viñetas (- • *) y líneas sin numerar. Quita puntos guía y números de página. */

function cleanTitle(t) {
  return String(t || '')
    .replace(/[\s.·…_]{3,}\d+\s*$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/* Índice copiado de la plataforma (EducaLLM): cada unidad es una línea «Título12/12 · 9h 23min»,
   y sus epígrafes son los enlaces con «1h 49min · 2,168 words». Introducción, Objetivos, Diagrama,
   Podcast, Recuerda, Tarjetas, Autoevaluación y Quiero saber más no cuentan como epígrafes.
   El bloque final («To finish» / «Para finalizar») no es una unidad. Las unidades se numeran por orden. */
function parseEduca(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean);
  const unitHead = /^(.+?)\s*(\d+)\s*\/\s*(\d+)\s*(?:·\s*(?:\d+\s*h\s*)?(?:\d+\s*min)?)?\s*$/i;
  const epiRe = /^(.*?)\s*(?:(\d+)\s*h\s*)?(\d+)\s*min\s*·\s*([\d.,]+)\s*words?\s*$/i;
  const finalRe = /^(to finish|to finalize|para finalizar|para terminar)$/i;
  const link = /^\[([\s\S]*)\]\((?:https?:)[^)]*\)\s*$/;
  const units = []; let cur = null, ok = false;
  for (const raw of lines) {
    const m = raw.match(link), t = (m ? m[1] : raw).trim();
    if (!m) {
      const h = t.match(unitHead);
      if (h && !/words?$/i.test(t)) {
        const title = h[1].replace(/\s+/g, ' ').trim();
        if (finalRe.test(title)) { cur = null; continue; }
        cur = { id: uid('u'), num: String(units.length + 1), title, items: [] }; units.push(cur); continue;
      }
    }
    const e = t.match(epiRe);
    if (e && cur) {
      ok = true;
      const words = +e[4].replace(/[.,]/g, ''), min = (+e[2] || 0) * 60 + +e[3];
      cur.items.push({ id: uid('e'), num: `${cur.num}.${cur.items.length + 1}`, title: e[1].replace(/\s+/g, ' ').trim(), level: 2, done: false, words, min });
    }
  }
  return ok && units.length ? units : null;
}

function parseIndex(text) {
  const educa = parseEduca(text);
  if (educa) return educa;
  const lines = String(text || '').replace(/\r/g, '').split('\n').map(l => l.replace(/\t/g, '    '));
  const unitRe = /^(?:tema|unidad(?:\s+did[aá]ctica)?|udi|u\.?\s?d\.?|m[oó]dulo|bloque|cap[ií]tulo|lecci[oó]n|parte)\s*(\d+|[IVXLC]+)\b\s*[.:\-–—)]*\s*(.*)$/i;
  const numRe = /^(\d{1,2}(?:\.\d{1,2})*)\.?\s*[)\-–—:]?\s+(.+)$/;
  const bulletRe = /^[-•*·▪◦–]\s+(.+)$/;
  const hasUnitWords = lines.some(l => unitRe.test(l.trim()));
  const units = [];
  let cur = null;
  const newUnit = (num, title) => {
    cur = { id: uid('u'), num: String(num || units.length + 1), title: cleanTitle(title) || `Tema ${num || units.length + 1}`, items: [] };
    units.push(cur);
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    let m = line.match(unitRe);
    if (m) { newUnit(m[1], m[2]); continue; }
    m = line.match(numRe);
    if (m) {
      const parts = m[1].split('.');
      if (parts.length === 1 && !hasUnitWords) { newUnit(m[1], m[2]); continue; }
      if (!cur) newUnit(parts[0], '');
      cur.items.push({ id: uid('e'), num: m[1], title: cleanTitle(m[2]), level: parts.length >= 3 ? 3 : 2, done: false });
      continue;
    }
    const b = line.match(bulletRe);
    const t = cleanTitle(b ? b[1] : line);
    if (!t) continue;
    if (!cur) { newUnit(units.length + 1, t); continue; }
    const indent = raw.search(/\S/);
    cur.items.push({ id: uid('e'), num: '', title: t, level: indent >= 4 ? 3 : 2, done: false });
  }
  return units;
}

/* ---------- Reparto de palabras por horas ----------
   Se trabaja sobre el 40 % de las horas totales, a 1.200 palabras por hora. Cada unidad recibe lo mismo
   y se divide entre sus epígrafes (los subepígrafes de nivel 3 no cuentan). */
const OBJ_PCT = 0.4, WORDS_PER_HOUR = 1200;
const fmtN = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const fmtH = h => (Math.round(h * 10) / 10).toString().replace('.', ',');
function planTotal(horas) { const target = horas * OBJ_PCT; return { target, words: Math.round(target * WORDS_PER_HOUR) }; }
function planHint(horas) { if (!(+horas > 0)) return 'El reparto de palabras sale del 40 % de las horas a 1.200 palabras por hora, cuando haya índice.'; const p = planTotal(+horas); return `${fmtN(horas)} h → el 40 % son ${fmtH(p.target)} h → ${fmtN(p.words)} palabras en total.`; }
function coursePlan(c) {
  const horas = +c.horas || 0, t = planTotal(horas), units = c.units || [];
  const eps = units.reduce((a, u) => a + u.items.filter(i => i.level !== 3).length, 0);
  if (!(horas > 0) || !units.length || !eps) return { ok: false, horas, ...t, eps, units: new Map() };
  const hu = t.target / units.length, map = new Map();
  units.forEach(u => { const n = u.items.filter(i => i.level !== 3).length; map.set(u.id, { n, h: hu, words: hu * WORDS_PER_HOUR, perH: n ? hu / n : 0, perW: n ? hu * WORDS_PER_HOUR / n : 0 }); });
  return { ok: true, horas, ...t, eps, units: map };
}

/* ---------- Datos de ejemplo ---------- */

function demoState() {
  const s = blankState();
  s.demo = true;
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const mon = addDays(today, -((today.getDay() + 6) % 7));

  const masters = [
    { id: uid('m'), name: 'Máster en Ciencia de Datos', code: 'MCD' },
    { id: uid('m'), name: 'Máster en Ciberseguridad', code: 'MCS' },
    { id: uid('m'), name: 'Máster en Cloud y DevOps', code: 'MCO' }
  ];
  s.masters = masters;

  const defs = [
    { m: 0, name: 'Estadística aplicada', prefix: 'est_', code: 'MCD-03', words: 60000, dl: 9, done: .72, idx: `Tema 1. Estadística descriptiva
1.1. Tipos de variables y escalas de medida
1.2. Medidas de tendencia central y dispersión
1.3. Representaciones gráficas
Tema 2. Probabilidad
2.1. Espacios muestrales y sucesos
2.2. Probabilidad condicionada y teorema de Bayes
2.3. Variables aleatorias discretas y continuas
Tema 3. Inferencia estadística
3.1. Distribuciones muestrales
3.2. Intervalos de confianza
3.3. Contrastes de hipótesis
Tema 4. Regresión
4.1. Regresión lineal simple
4.2. Regresión lineal múltiple
4.3. Diagnóstico y validación del modelo`,
      videos: [['Presentación del curso', 'subido'], ['Medidas de dispersión con un caso real', 'editado'], ['Bayes paso a paso', 'grabado'], ['Lectura de un contraste de hipótesis', 'pendiente']],
      notes: ['Revisar que los ejemplos de 2.2 usen datos sanitarios actualizados.', 'El 4.3 queda corto: añadir residuos y heterocedasticidad.'] },
    { m: 0, name: 'Visualización de datos', prefix: 'viz_', code: 'MCD-05', words: 45000, dl: 23, done: .35, idx: `Tema 1. Principios de la visualización
1.1. Percepción visual y codificación
1.2. Elegir el gráfico adecuado
Tema 2. Herramientas
2.1. Gráficos con Python
2.2. Cuadros de mando interactivos
Tema 3. Narrativa con datos
3.1. Estructura de una historia con datos
3.2. Errores frecuentes y cómo evitarlos`,
      videos: [['Bienvenida y objetivos', 'grabado'], ['Del dato al gráfico', 'pendiente'], ['Montar un cuadro de mando', 'pendiente']],
      notes: ['Confirmar con coordinación si el tema 2 usa Plotly o Matplotlib.'] },
    { m: 1, name: 'Seguridad de aplicaciones web', prefix: 'segweb_', code: 'MCS-02', words: 70000, dl: 4, done: .9, idx: `UD 1. Fundamentos de seguridad web
1.1. Modelo de amenazas
1.2. OWASP Top 10 actualizado
UD 2. Autenticación y sesiones
2.1. Gestión segura de contraseñas
2.2. OAuth 2.0 y OpenID Connect
UD 3. Inyecciones y validación
3.1. Inyección SQL
3.2. Cross-site scripting
3.3. Validación y codificación de salidas`,
      videos: [['Qué es un modelo de amenazas', 'subido'], ['Demostración de XSS', 'subido'], ['Flujo OAuth explicado', 'editado']],
      notes: ['Actualizar referencias del OWASP Top 10 a la última edición.', 'Pedir capturas nuevas para 2.2.', 'Entregado borrador de UD 1 a revisión.'] },
    { m: 1, name: 'Gestión de riesgos', prefix: 'riesgos_', code: 'MCS-04', words: 50000, dl: 40, done: .12, idx: `Tema 1. Marco de gestión de riesgos
1.1. Conceptos clave
1.2. Normas de referencia
Tema 2. Análisis de riesgos
2.1. Identificación de activos
2.2. Amenazas y vulnerabilidades
2.3. Cálculo del riesgo
Tema 3. Tratamiento
3.1. Planes de tratamiento
3.2. Seguimiento y mejora continua`,
      videos: [['Introducción al análisis de riesgos', 'pendiente']],
      notes: [] },
    { m: 2, name: 'Fundamentos de cloud', prefix: 'cloud_', code: 'MCO-01', words: 55000, dl: 16, done: .55, idx: `Tema 1. Modelos de servicio
1.1. IaaS, PaaS y SaaS
1.2. Modelo de responsabilidad compartida
Tema 2. Arquitectura
2.1. Regiones y zonas de disponibilidad
2.2. Redes virtuales
2.3. Almacenamiento
Tema 3. Costes
3.1. Modelos de precio
3.2. Optimización del gasto`,
      videos: [['Qué es la nube en 5 minutos', 'subido'], ['Diseñar una red virtual', 'grabado'], ['Calculadora de costes', 'pendiente']],
      notes: ['Comprobar precios con la calculadora oficial antes de cerrar 3.1.'] }
  ];

  const stamp = (daysAgo, h) => { const d = addDays(today, -daysAgo); d.setHours(h, Math.floor(rnd() * 60)); return d.getTime(); };

  defs.forEach((d, ci) => {
    const units = parseIndex(d.idx);
    const items = units.flatMap(u => u.items);
    const nDone = Math.round(items.length * d.done);
    items.forEach((it, i) => { it.done = i < nDone; });
    const checklist = checklistFrom(DEFAULT_CHECKLIST).map((k, i, all) => {
      const done = i < Math.round(all.length * d.done);
      return { ...k, done, doneAt: done ? stamp(Math.floor(rnd() * 20), 10) : null };
    });
    const c = {
      id: uid('c'), masterId: masters[d.m].id, name: d.name, code: d.code, prefix: d.prefix, words: d.words,
      deadline: ymd(addDays(today, d.dl)), units, checklist,
      videos: d.videos.map(([title, status], i) => ({
        id: uid('v'), code: `VID0${pad(i + 1)}EJ`, title, status: status === 'pendiente' ? 'pendiente' : 'insertado',
        unitId: units[Math.min(i, units.length - 1)].id, url: '', duration: '', notes: ''
      })),
      notes: d.notes.map((text, i) => ({ id: uid('n'), text, at: stamp(i * 2 + ci, 9 + i * 3), pin: i === 0 && ci === 2 })),
      createdAt: stamp(30, 9), updatedAt: stamp(ci, 18 - ci)
    };
    s.courses.push(c);
  });

  // Actividad de las últimas tres semanas
  for (let back = 20; back >= 0; back--) {
    const day = addDays(today, -back);
    const wk = day.getDay() === 0 || day.getDay() === 6;
    const counts = { e: Math.floor(rnd() * (wk ? 2 : 6)), c: Math.floor(rnd() * (wk ? 1 : 3)), v: Math.floor(rnd() * (wk ? 1 : 2.4)) };
    for (const k in counts) for (let i = 0; i < counts[k]; i++) {
      const t = new Date(day); t.setHours(9 + Math.floor(rnd() * 9), Math.floor(rnd() * 60));
      s.log.push({ k, c: s.courses[Math.floor(rnd() * s.courses.length)].id, d: ymd(day), t: t.getTime() });
    }
  }

  // Eventos de la semana actual
  const ev = (dayOff, start, end, title, ci) => s.events.push({ id: uid('ev'), date: ymd(addDays(mon, dayOff)), start, end, title, courseId: s.courses[ci].id });
  ev(0, '09:00', '11:00', 'Redacción tema 3', 0);
  ev(0, '12:00', '13:30', 'Guion de vídeos', 1);
  ev(1, '10:00', '11:00', 'Revisión con coordinación', 2);
  ev(2, '08:30', '10:30', 'Auditoría técnica UD 2', 2);
  ev(2, '16:00', '17:30', 'Grabación vídeo 3', 4);
  ev(3, '11:00', '13:00', 'Índice y epígrafes', 3);
  ev(4, '09:30', '12:00', 'Revisión de formato', 0);
  ev(4, '15:00', '16:00', 'Entrega parcial', 4);
  const todayIdx = (today.getDay() + 6) % 7;
  if (todayIdx > 4) { ev(todayIdx, '10:00', '11:30', 'Repaso semanal', 0); }

  return s;
}

/* ---------- Generador de cursos: lee el texto de una tarea de la herramienta de trabajo ----------
   Función pura (sin DOM). `o` = { projects, masters:[{id,name}], emps, areas, facs, profileName } */
function parseTaskText(raw, o = {}) {
  const nz = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const TSX = '\\d{1,2}\\/\\d{1,2}\\/\\d{4}\\s+\\d{1,2}:\\d{2}(?::\\d{2})?';
  const ST = 'solicitada|asignada|iniciada|terminada|validada|rechazada|pausada|en pausa|cancelada|anulada|reasignada|devuelta|aprobada|finalizada|cerrada';
  const RANK = { solicitada: 1, asignada: 2, reasignada: 2, iniciada: 3, pausada: 3, 'en pausa': 3, devuelta: 3, rechazada: 3, terminada: 4, finalizada: 4, validada: 5, aprobada: 5, cerrada: 5 };
  const STATE_ONLY = new RegExp(`^(${ST})$`, 'i'), STATE_TS = new RegExp(`^(${ST})\\s+(${TSX})(?:\\s+(.+))?$`, 'i');
  const TSL = new RegExp(`^(${TSX})(?:\\s+(.+))?$`);
  const LABEL = /^(.{2,100}?)\s*\(\s*(obligatorio|opcional)\b[^)]*\)\s*:?$/i;
  const lines = String(raw || '').replace(/\r/g, '').split('\n');
  const secs = []; let cur = null, fld = null, expAuthor = false;
  const open = (state, ts, author) => { cur = { state: state.toLowerCase(), ts: ts || '', author: author || '', fields: [] }; secs.push(cur); fld = null; };
  for (const l0 of lines) {
    const l = l0.trim();
    if (!l) { if (fld) fld.v.push(''); continue; }
    if (expAuthor) {
      expAuthor = false;
      if (!LABEL.test(l) && !STATE_ONLY.test(l) && !STATE_TS.test(l) && !TSL.test(l) && !/^datos requeridos$/i.test(l)) { if (cur && !cur.author) cur.author = l; fld = null; continue; }
    }
    let m;
    if ((m = l.match(STATE_ONLY))) { open(m[1]); expAuthor = false; continue; }
    if ((m = l.match(STATE_TS))) { open(m[1], m[2], m[3]); continue; }
    if ((m = l.match(TSL))) { if (!cur) open(''); if (!cur.ts) cur.ts = m[1]; if (m[2]) { if (!cur.author) cur.author = m[2].trim(); } else expAuthor = true; fld = null; continue; }
    if (/^datos requeridos$/i.test(l) || /^editado por:?/i.test(l)) { fld = null; continue; }
    if ((m = l.match(LABEL))) { if (!cur) open(''); fld = { label: m[1].trim(), v: [] }; cur.fields.push(fld); continue; }
    if (fld) fld.v.push(l0.replace(/\s+$/, ''));
  }
  const F = secs.flatMap(s => s.fields.map(f => { let v = f.v.join('\n').trim(); if (/^vac[ií]o$/i.test(v)) v = ''; return { key: nz(f.label), val: v, state: s.state, author: s.author }; }));
  const get = (re, st) => F.find(f => re.test(f.key) && f.val && (!st || st.includes(f.state)))?.val || '';
  const num = s => { const n = parseFloat(String(s).replace(',', '.').replace(/[^\d.]/g, '')); return Number.isFinite(n) ? n : ''; };
  const iso = s => { const m = String(s).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
  const allText = F.map(f => f.val).join('\n');
  const obs = F.filter(f => /^observaciones/.test(f.key) && f.val).map(f => f.val).join('\n');
  const vals = {}, src = {};
  vals.name = get(/^nombre (aaff|af|de la af|del curso|de la accion formativa)\b/) || get(/^(denominacion|titulo)\b/);
  const cod = get(/^codigo innotutor/); vals.code = (cod.match(/\d{4,8}-\d{3,4}/) || [cod])[0].trim();
  vals.horas = num(get(/^n de horas\b|^horas$|^numero de horas/));
  const pj = get(/^proyecto$/);
  if (pj) { const k = nz(pj), hit = (o.projects || []).find(p => nz(p) === k || nz(p).includes(k) || k.includes(nz(p))); vals.proyecto = hit || pj; src.proyecto = hit ? 'conocido' : 'nuevo'; } else vals.proyecto = '';
  const rt = get(/^ruta de proyecto/) || get(/^ruta de carpeta/) || get(/^ruta$/); vals.ruta = (rt.match(/https?:\/\/\S+/) || [rt])[0].trim();
  const fl = get(/^fecha limite de entrega/), fc = get(/^fecha cliente/);
  vals.deadline = iso(fl) || iso(fc);
  const rk = Math.max(0, ...secs.map(s => RANK[s.state] || 0));
  vals.status = rk >= 4 ? 'terminado' : 'curso';
  const own = secs.find(s => s.state === 'iniciada' && s.author) || secs.find(s => s.state === 'terminada' && s.author);
  if (own) { vals.propietario = own.author; src.propietario = 'texto'; } else if (o.profileName) { vals.propietario = o.profileName; src.propietario = 'perfil'; } else vals.propietario = '';
  const mm = obs.match(/\bM[OÓ]D(?:ULO)?\.?\s*(\d{1,3})\s+(?:de|del)\s+(.+?)(?=\.\s|\.$|\n|$)/i);
  vals.modulo = mm ? mm[1] : '';
  const mname = mm ? mm[2].trim() : '';
  const al = obs.match(/m[aá]ster\s+(nacional|internacional|latam)\b/i) || obs.match(/contenido\s+(nacional|internacional|latam)\b/i);
  vals.alcance = al ? (al[1].toLowerCase() === 'latam' ? 'LATAM' : al[1][0].toUpperCase() + al[1].slice(1).toLowerCase()) : '';
  vals.top50 = /top\s*50/i.test(obs);
  const ia = obs.match(/vien(?:e|en)\s+(\d+)\s+v[ií]deos?\s+introducidos?\s+por\s+la\s+ia/i);
  vals.aiVideos = ia ? +ia[1] : 0;
  const pick = (re, list) => { const v = get(re); if (!v) return ''; const k = nz(v); return (list || []).find(x => nz(x) === k) || ''; };
  vals.empresa = pick(/^empresa vinculada/, o.emps); vals.area = pick(/^area$/, o.areas); vals.facultad = pick(/^facultad$/, o.facs);
  if (vals.name && (!vals.area || !vals.facultad)) {
    const k = ' ' + nz(vals.name) + ' ';
    const RULES = [
      [/ (inteligencia artificial|ia|machine learning|deep learning|datos|data|big data|python|analitica|estadistica) /, 'IT', 'CIENCIA DE DATOS E INTELIGENCIA ARTIFICIAL'],
      [/ (ciberseguridad|seguridad|cloud|devops|devsecops|kubernetes|docker|redes|infraestructura) /, 'IT', 'CIBERSEGURIDAD Y CLOUD COMPUTING'],
      [/ (excel|word|powerpoint|office|microsoft|ofimatica|outlook|access) /, 'IT', 'NUEVAS TECNOLOGIAS'],
      [/ (programacion|software|web|desarrollo|java|javascript|sql|bases de datos|bim) /, 'IT', 'PROGRAMACION Y DESARROLLO DE SOFTWARE'],
      [/ (robotica|ingenieria|industria|industrial|energia|proyectos|construccion|automatizacion) /, 'SCIENCE AND ENGINEERING', 'INGENIERIA'],
      [/ (marketing|ventas|seo) /, 'BUSINESS', 'MARKETING DIGITAL'],
      [/ (finanzas|inversiones|bolsa) /, 'BUSINESS', 'INVERSIONES Y FINANZAS'],
      [/ (recursos humanos|rrhh) /, 'BUSINESS', 'RECURSOS HUMANOS']
    ];
    const r = RULES.find(x => x[0].test(k));
    if (r) {
      const fa = (o.areas || []).find(x => nz(x) === nz(r[1])), ff = (o.facs || []).find(x => nz(x) === nz(r[2]));
      if (!vals.area && fa) { vals.area = fa; src.area = 'sugerido'; }
      if (!vals.facultad && ff) { vals.facultad = ff; src.facultad = 'sugerido'; }
    }
  }
  const mk = nz(mname);
  const mhit = mk ? (o.masters || []).find(x => nz(x.name) === mk) || (o.masters || []).find(x => nz(x.name).includes(mk) || mk.includes(nz(x.name))) : null;
  const extra = {
    tipo: get(/^tipo$/), udis: { nueva: num(get(/^n de udis nueva redaccion/)), revision: num(get(/^n de udis revision/)), ctx: num(get(/^n de udis contextualizacion/)) },
    fechaCliente: iso(fc), codigoProducto: get(/^codigo de producto/), indicaciones: get(/^indicaciones/), observaciones: obs,
    scormId: (allText.match(/scormizar[^:\n]*:\s*(\d+)/i) || [])[1] || '', afo: (allText.match(/\bAFO[0-9A-Z]{5,}\b/) || [])[0] || '', horasEjecucion: num(get(/^tiempo de ejecucion/))
  };
  const ok = !!(vals.name || vals.code);
  return { ok, vals, src, masterName: mname, masterId: mhit ? mhit.id : '', extra, state: Object.keys(RANK).find(s => RANK[s] === rk) || '' };
}
