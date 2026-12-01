/* Laufkalender 2027 – all page logic. Plain JavaScript, no build step.
   Leaflet 1.9.4 is loaded from cdnjs (see index.html). */
(() => {
'use strict';

/* ================================================================
   Config
   ================================================================ */
const OWNER = 'louishuetter';     // fallback when not running on *.github.io
const REPO = 'laufkalender';
const BRANCH = 'main';
const PATH = 'races.json';
const TOKEN_KEY = 'laufkalender.token';
const LAYER_KEY = 'laufkalender.layer';
const API = 'https://api.github.com';

// swisstopo XYZ tiles, Web Mercator (EPSG:3857). Checked on 1 Dec 2026 by requesting tiles:
// all three layers serve JPEG from z7; the Landeskarte goes to z19, SWISSIMAGE to z20 (one level more → HTTP 400).
const TILE_URL = 'https://wmts.geo.admin.ch/1.0.0/{layer}/default/current/3857/{z}/{x}/{y}.jpeg';
const BASE_LAYERS = [
  { id: 'ch.swisstopo.pixelkarte-farbe', label: 'Landeskarte', maxNativeZoom: 19 },
  { id: 'ch.swisstopo.pixelkarte-grau', label: 'Landeskarte grau', maxNativeZoom: 19 },
  { id: 'ch.swisstopo.swissimage', label: 'Luftbild', maxNativeZoom: 20 },
];
const MIN_ZOOM = 7;
const MAX_ZOOM = 21;                                 // 1–2 levels above the highest native zoom
const CH_BOUNDS = [[45.6, 5.7], [48.0, 10.8]];       // panning limit
// Tiles exist (at every zoom, all three layers) for about lon 3.89–13.65, lat 44.31–48.70; outside that → HTTP 400.
// Loading tiles up to just inside that box fills the margins at low zoom without failed requests.
const TILE_BOUNDS = [[44.35, 3.95], [48.65, 13.6]];
const CH_BOX = { s: 45.8, n: 47.85, w: 5.9, e: 10.5 }; // form validation: Switzerland's bounding box
const ATTRIBUTION = '<a href="https://www.swisstopo.admin.ch" target="_blank" rel="noopener">© swisstopo</a>';
const FLY_MIN_ZOOM = 11;

const TERRAIN = {
  road: { label: 'Strasse', color: '#d81e17' },
  trail: { label: 'Trail', color: '#18764b' },
  mountain: { label: 'Berglauf', color: '#9a4c17' },
};
const INK = '#14171a';
const CANTONS = [
  ['AG', 'Aargau'], ['AI', 'Appenzell Innerrhoden'], ['AR', 'Appenzell Ausserrhoden'], ['BE', 'Bern'],
  ['BL', 'Basel-Landschaft'], ['BS', 'Basel-Stadt'], ['FR', 'Freiburg'], ['GE', 'Genf'], ['GL', 'Glarus'],
  ['GR', 'Graubünden'], ['JU', 'Jura'], ['LU', 'Luzern'], ['NE', 'Neuenburg'], ['NW', 'Nidwalden'],
  ['OW', 'Obwalden'], ['SG', 'St. Gallen'], ['SH', 'Schaffhausen'], ['SO', 'Solothurn'], ['SZ', 'Schwyz'],
  ['TG', 'Thurgau'], ['TI', 'Tessin'], ['UR', 'Uri'], ['VD', 'Waadt'], ['VS', 'Wallis'], ['ZG', 'Zug'], ['ZH', 'Zürich'],
];
const CANTON_NAME = Object.fromEntries(CANTONS);
const MONTHS_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const MONTHS_LONG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
// Bins include the lower bound and exclude the upper one.
const DIST = [
  { label: 'bis 12 km', min: 0, max: 12 },
  { label: '12–25 km', min: 12, max: 25 },
  { label: '25–43 km', min: 25, max: 43 },
  { label: 'Ultra 43+', min: 43, max: Infinity },
];
const ASC = [
  { label: 'unter 300', min: 0, max: 300 },
  { label: '300–1000', min: 300, max: 1000 },
  { label: '1000–2000', min: 1000, max: 2000 },
  { label: 'über 2000', min: 2000, max: Infinity },
];
// Swiss towns for the "Ort" field: [name, canton, lat, lon]
const TOWNS = [
  ['Zürich', 'ZH', 47.3769, 8.5417], ['Winterthur', 'ZH', 47.4997, 8.7241], ['Uster', 'ZH', 47.348, 8.718],
  ['Uetliberg', 'ZH', 47.3497, 8.4917], ['Baden', 'AG', 47.4733, 8.3086], ['Aarau', 'AG', 47.3925, 8.0444],
  ['Basel', 'BS', 47.5596, 7.5886], ['Liestal', 'BL', 47.4845, 7.7347], ['Bern', 'BE', 46.948, 7.4474],
  ['Thun', 'BE', 46.758, 7.628], ['Interlaken', 'BE', 46.6863, 7.8632], ['Grindelwald', 'BE', 46.6242, 8.0414],
  ['Lauterbrunnen', 'BE', 46.5935, 7.9091], ['Adelboden', 'BE', 46.492, 7.56], ['Kandersteg', 'BE', 46.495, 7.674],
  ['Gstaad', 'BE', 46.475, 7.286], ['Biel/Bienne', 'BE', 47.1368, 7.2468], ['Solothurn', 'SO', 47.2088, 7.5323],
  ['Olten', 'SO', 47.3499, 7.9077], ['Delémont', 'JU', 47.3653, 7.3442], ['Fribourg', 'FR', 46.8065, 7.162],
  ['Murten', 'FR', 46.9282, 7.117], ['Kerzers', 'FR', 46.975, 7.195], ['Neuchâtel', 'NE', 46.99, 6.9293],
  ['La Chaux-de-Fonds', 'NE', 47.1035, 6.8328], ['Lausanne', 'VD', 46.5197, 6.6323], ['Montreux', 'VD', 46.4312, 6.9107],
  ['Nyon', 'VD', 46.3833, 6.2398], ['Genève', 'GE', 46.2044, 6.1432], ['Champéry', 'VS', 46.177, 6.87],
  ['Sion', 'VS', 46.2331, 7.3606], ['Sierre', 'VS', 46.292, 7.535], ['Martigny', 'VS', 46.1027, 7.0727],
  ['Verbier', 'VS', 46.0961, 7.2286], ['Zermatt', 'VS', 46.0207, 7.7491], ['St. Niklaus', 'VS', 46.177, 7.803],
  ['Saas-Fee', 'VS', 46.108, 7.928], ['Visp', 'VS', 46.2934, 7.8815], ['Brig', 'VS', 46.3159, 7.9877],
  ['Fiesch', 'VS', 46.4, 8.135], ['Leukerbad', 'VS', 46.379, 7.627], ['Luzern', 'LU', 47.0502, 8.3093],
  ['Zug', 'ZG', 47.1662, 8.5155], ['Schwyz', 'SZ', 47.0207, 8.653], ['Altdorf', 'UR', 46.8805, 8.6444],
  ['Andermatt', 'UR', 46.6355, 8.594], ['Engelberg', 'OW', 46.8196, 8.4074], ['Sarnen', 'OW', 46.896, 8.246],
  ['Stans', 'NW', 46.958, 8.366], ['St. Gallen', 'SG', 47.4245, 9.3767], ['Rapperswil', 'SG', 47.2267, 8.8184],
  ['Wil', 'SG', 47.4615, 9.0455], ['Appenzell', 'AI', 47.331, 9.409], ['Herisau', 'AR', 47.386, 9.279],
  ['Frauenfeld', 'TG', 47.5536, 8.8987], ['Schaffhausen', 'SH', 47.6973, 8.6349], ['Glarus', 'GL', 47.0404, 9.0681],
  ['Chur', 'GR', 46.8508, 9.532], ['Flims', 'GR', 46.836, 9.284], ['Davos', 'GR', 46.8027, 9.836],
  ['Klosters', 'GR', 46.869, 9.877], ['St. Moritz', 'GR', 46.4908, 9.8355], ['Pontresina', 'GR', 46.493, 9.902],
  ['Scuol', 'GR', 46.796, 10.298], ['Lugano', 'TI', 46.0037, 8.9511], ['Mendrisio', 'TI', 45.8705, 8.981],
  ['Chiasso', 'TI', 45.835, 9.03], ['Bellinzona', 'TI', 46.1955, 9.0244], ['Locarno', 'TI', 46.1709, 8.7995],
  ['Ascona', 'TI', 46.157, 8.772], ['Airolo', 'TI', 46.529, 8.61],
];

/* ================================================================
   Helpers
   ================================================================ */
const $ = sel => document.querySelector(sel);
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const NARROW = matchMedia('(max-width: 899.98px)');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fold = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const DAY = 864e5;

function ymd(s) { return s.split('-').map(Number); }
function isISO(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = ymd(s);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
const dayNum = s => { const [y, m, d] = ymd(s); return Date.UTC(y, m - 1, d) / DAY; };
const utcDate = s => { const [y, m, d] = ymd(s); return new Date(Date.UTC(y, m - 1, d)); };
const TODAY = (() => { const n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / DAY; })();
const fmtWeekday = new Intl.DateTimeFormat('de-CH', { weekday: 'long', timeZone: 'UTC' });

// Dates are shown as dd/mm/yyyy everywhere; races.json keeps ISO dates (yyyy-mm-dd).
const pad2 = n => String(n).padStart(2, '0');
function dmy(iso) { const [y, m, d] = ymd(iso); return `${pad2(d)}/${pad2(m)}/${y}`; }
// Reads what people type: "20/03/2027", "20.3.2027", "20-03-2027", "20032027", or ISO "2027-03-20".
function parseDMY(text) {
  const s = String(text ?? '').trim();
  if (isISO(s)) return s;
  const m = s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/) || s.match(/^(\d{2})(\d{2})(\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${pad2(m[2])}-${pad2(m[1])}`;
  return isISO(iso) ? iso : null;
}

// Parse user input: accepts "21,1", "21.1", "1'200", "1’200".
function toNum(v) {
  if (v == null) return null;
  const s = String(v).trim().replace(/[\s'’]/g, '').replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
// Swiss number format: decimal comma, ’ as thousands separator ("42,2", "2’458").
function fmtNum(n, digits) {
  if (n == null || !Number.isFinite(n)) return '—';
  const fixed = Math.abs(n).toFixed(digits);
  const [i, f = ''] = fixed.split('.');
  const frac = f.replace(/0+$/, '');
  const sign = n < 0 && Number(fixed) !== 0 ? '−' : '';
  return sign + i.replace(/\B(?=(\d{3})+(?!\d))/g, '’') + (frac ? ',' + frac : '');
}
const fmtKm = km => fmtNum(km, 1);
const fmtHm = m => fmtNum(m, 0);

// "20/03/2027", or "09/07/2027 – 11/07/2027" for multi-day events
const dateText = r => (r.end ? `${dmy(r.date)} – ${dmy(r.end)}` : dmy(r.date));
// Card: "Samstag, 20/03/2027"
const dateLine = r => (r.end ? dateText(r) : `${fmtWeekday.format(utcDate(r.date))}, ${dmy(r.date)}`);
function relDays(r) {
  const a = dayNum(r.date) - TODAY, b = dayNum(r.end || r.date) - TODAY;
  if (a === 0) return 'heute';
  if (a < 0 && b >= 0) return 'läuft gerade';
  if (a === 1) return 'morgen';
  if (a > 1) return `in ${a} Tagen`;
  if (b === -1) return 'gestern';
  return `vor ${-b} Tagen`;
}

function slugify(s) {
  const slug = fold(s).replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  return slug || 'rennen';
}
function uniqueId(base, list) {
  const ids = new Set(list.map(x => x && x.id));
  if (!ids.has(base)) return base;
  for (let i = 2; ; i++) if (!ids.has(`${base}-${i}`)) return `${base}-${i}`;
}
const isHttps = u => {
  if (typeof u !== 'string' || !u.startsWith('https://')) return false;
  try { return new URL(u).protocol === 'https:'; } catch { return false; }
};

/* ================================================================
   Data: normalise for display, serialise for saving
   ================================================================ */
function normRace(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const id = str(r.id, 100);
  if (!id || !isISO(r.date)) return null;
  const lat = num(r.lat), lon = num(r.lon);
  const courses = Array.isArray(r.courses)
    ? r.courses.filter(c => c && typeof c === 'object').map(c => ({ name: str(c.name, 80), km: num(c.km), ascent: num(c.ascent) }))
    : [];
  return {
    id,
    name: str(r.name, 120) || '(ohne Name)',
    date: r.date,
    end: isISO(r.end) && r.end > r.date ? r.end : null,
    dateConfirmed: r.dateConfirmed === true,
    place: str(r.place, 80),
    canton: str(r.canton, 2).toUpperCase(),
    lat: lat != null && Math.abs(lat) <= 90 ? lat : null,
    lon: lon != null && Math.abs(lon) <= 180 ? lon : null,
    terrain: Object.hasOwn(TERRAIN, r.terrain) ? r.terrain : 'road',
    travelIncluded: r.travelIncluded === true ? true : r.travelIncluded === false ? false : null,   // null = unknown
    url: isHttps(r.url) ? r.url : null,
    courses,
    comment: str(r.comment, COMMENT_MAX) || null,
    month: ymd(r.date)[1] - 1,
  };
}
const COMMENT_MAX = 1000;
const RACE_KEYS = ['id', 'name', 'date', 'end', 'dateConfirmed', 'place', 'canton', 'lat', 'lon', 'terrain', 'travelIncluded', 'url', 'courses', 'comment'];
const COURSE_KEYS = ['name', 'km', 'ascent'];
function canon(obj, keys) {
  const out = {};
  for (const k of keys) if (k in obj) out[k] = obj[k];
  for (const k of Object.keys(obj)) if (!(k in out)) out[k] = obj[k];   // keep unknown fields, after the known ones
  return out;
}
const sortKey = (a, b) =>
  String(a?.date ?? '').localeCompare(String(b?.date ?? '')) ||
  String(a?.name ?? '').localeCompare(String(b?.name ?? ''), 'de-CH') ||
  String(a?.id ?? '').localeCompare(String(b?.id ?? ''));
// Pretty-printed, one race per line, sorted by date then name.
function serialize(list) {
  const rows = [...list].sort(sortKey).map(r => {
    const c = canon(r, RACE_KEYS);
    if (Array.isArray(c.courses)) c.courses = c.courses.map(x => (x && typeof x === 'object' ? canon(x, COURSE_KEYS) : x));
    return '  ' + JSON.stringify(c);
  });
  return rows.length ? `[\n${rows.join(',\n')}\n]\n` : '[]\n';
}

/* ================================================================
   State and filters
   ================================================================ */
const state = { raw: [], races: [], sel: null, loaded: false, loadError: false, editing: false };
const F = { months: new Set(), terrain: new Set(), dist: new Set(), asc: new Set(), conf: false, travel: false, q: '', sort: 'date' };
const find = id => state.races.find(r => r.id === id) || null;

const inBin = (v, b) => v != null && v >= b.min && v < b.max;
const courseFilterOn = () => F.dist.size > 0 || F.asc.size > 0;
function courseFits(c) {
  if (F.dist.size && ![...F.dist].some(i => inBin(c.km, DIST[i]))) return false;
  if (F.asc.size && ![...F.asc].some(i => inBin(c.ascent, ASC[i]))) return false;  // unknown ascent fails
  return true;
}
const relevantCourses = r => (courseFilterOn() ? r.courses.filter(courseFits) : r.courses);
function matches(r, ignoreMonth = false) {
  if (F.terrain.size && !F.terrain.has(r.terrain)) return false;
  if (F.conf && !r.dateConfirmed) return false;
  if (F.travel && r.travelIncluded !== true) return false;
  if (F.q) {
    const hay = fold(`${r.name} ${r.place} ${r.canton} ${CANTON_NAME[r.canton] || ''}`);
    if (!fold(F.q).split(/\s+/).filter(Boolean).every(w => hay.includes(w))) return false;
  }
  if (!ignoreMonth && F.months.size && !F.months.has(r.month)) return false;
  if (courseFilterOn() && !r.courses.some(courseFits)) return false;
  return true;
}
const maxOf = (r, k) => Math.max(-1, ...relevantCourses(r).map(c => c[k] ?? -1));
function sortRaces(list) {
  const s = [...list];
  if (F.sort === 'dist') s.sort((a, b) => maxOf(b, 'km') - maxOf(a, 'km') || sortKey(a, b));
  else if (F.sort === 'asc') s.sort((a, b) => maxOf(b, 'ascent') - maxOf(a, 'ascent') || sortKey(a, b));
  else s.sort(sortKey);
  return s;
}
const visibleRaces = () => sortRaces(state.races.filter(r => matches(r)));
function nextUpcoming(list) {
  const byDate = [...list].sort(sortKey);
  return (byDate.find(r => dayNum(r.end || r.date) >= TODAY) || byDate[0] || null);
}
const activeChips = () => F.terrain.size + F.dist.size + F.asc.size + (F.conf ? 1 : 0) + (F.travel ? 1 : 0);
const anyFilter = () => activeChips() > 0 || F.months.size > 0 || F.q !== '';
function resetFilters() {
  F.months.clear(); F.terrain.clear(); F.dist.clear(); F.asc.clear(); F.conf = false; F.travel = false; F.q = '';
  $('#q').value = '';
}

/* ================================================================
   Rendering
   ================================================================ */
function render() {
  const vis = visibleRaces();
  if (state.loaded && (!state.sel || !vis.some(r => r.id === state.sel))) {
    const next = nextUpcoming(vis);
    state.sel = next ? next.id : null;
  }
  renderMonths();
  renderChips();
  renderSummary(vis);
  renderList(vis);
  renderBib();
  MapView.pins(vis, state.sel);
  $('#add').hidden = !state.editing;
}

function renderMonths() {
  const counts = Array(12).fill(0);
  for (const r of state.races) if (matches(r, true)) counts[r.month]++;
  const max = Math.max(1, ...counts);
  $('#months').innerHTML = MONTHS_SHORT.map((m, i) => {
    const h = Math.round((counts[i] / max) * 100);
    return `<button type="button" class="mo${counts[i] ? '' : ' zero'}" data-m="${i}" aria-pressed="${F.months.has(i)}" aria-label="${MONTHS_LONG[i]}: ${counts[i]} Rennen">` +
      `<span class="bar" style="--h:${h}%"><i style="height:${h}%"></i><b>${counts[i] || ''}</b></span><span class="lbl">${m}</span></button>`;
  }).join('');
}

function chip(group, value, label, on, prefix = '') {
  return `<button type="button" class="chip" data-g="${group}" data-v="${value}" aria-pressed="${on}">${prefix}${esc(label)}</button>`;
}
function renderChips() {
  const n = activeChips();
  $('#fsum').textContent = n ? `Filter · ${n} aktiv` : 'Filter';
  $('#chips').innerHTML =
    `<div class="grp" role="group" aria-label="Gelände"><span>Gelände</span>${Object.entries(TERRAIN).map(([k, t]) => chip('terrain', k, t.label, F.terrain.has(k), `<i class="dot t-${k}"></i>`)).join('')}</div>` +
    `<div class="grp" role="group" aria-label="Distanz"><span>Distanz</span>${DIST.map((b, i) => chip('dist', i, b.label, F.dist.has(i))).join('')}</div>` +
    `<div class="grp" role="group" aria-label="Höhenmeter"><span>Höhenmeter</span>${ASC.map((b, i) => chip('asc', i, b.label, F.asc.has(i))).join('')}</div>` +
    `<div class="grp">${chip('conf', 1, 'Nur bestätigte Daten', F.conf)}${chip('travel', 1, 'Anreise inklusive', F.travel)}${anyFilter() ? '<button type="button" class="clear" data-reset>Filter zurücksetzen</button>' : ''}</div>`;
}

function renderSummary(vis) {
  const el = $('#sum');
  if (!state.loaded) { el.textContent = state.loadError ? 'Rennen konnten nicht geladen werden.' : 'Lade Rennen …'; return; }
  const next = vis.filter(r => dayNum(r.end || r.date) >= TODAY).sort(sortKey)[0];
  el.innerHTML = `<b>${vis.length}</b> von ${state.races.length} angezeigt` +
    (next ? ` · nächstes: <b>${esc(next.name)}</b> ${esc(relDays(next))}` : '');
}

function courseLine(r) {
  const c = relevantCourses(r)[0] || r.courses[0];
  const parts = [r.place];
  if (c) {
    if (c.km != null) parts.push(`${fmtKm(c.km)} km`);
    if (c.ascent != null) parts.push(`${fmtHm(c.ascent)} Hm`);
  }
  let s = parts.filter(Boolean).join(' · ');
  if (c && r.courses.length > 1) s += ` (+${r.courses.length - 1})`;
  return s;
}
function renderList(vis) {
  const list = $('#list');
  $('#lcount').textContent = state.loaded ? `${vis.length} Rennen` : 'Rennen';
  if (!state.loaded) {
    list.innerHTML = `<li class="empty">${state.loadError ? 'Die Daten konnten nicht geladen werden. Bitte später nochmals versuchen.' : 'Lade Rennen …'}</li>`;
    return;
  }
  if (!vis.length) {
    list.innerHTML = `<li class="empty">Keine Rennen passen zu diesen Filtern. <button type="button" class="clear" data-reset>Filter zurücksetzen</button></li>`;
    return;
  }
  list.innerHTML = vis.map(r => {
    const [, m, d] = ymd(r.date);
    const on = r.id === state.sel;
    return `<li><button type="button" class="row t-${r.terrain}${on ? ' on' : ''}" data-id="${esc(r.id)}"${on ? ' aria-current="true"' : ''}>` +
      `<span class="d"><b>${d}</b><i>${MONTHS_SHORT[m - 1]}</i></span>` +
      `<span><strong>${esc(r.name)}</strong><small>${esc(courseLine(r))}</small></span>` +
      `<span class="tags"><i class="dot" title="${TERRAIN[r.terrain].label}"></i><span class="sr">${TERRAIN[r.terrain].label}</span>` +
      `${r.travelIncluded ? '<span class="pill travel">Anreise inkl.</span>' : ''}${r.dateConfirmed ? '' : '<span class="pill">Datum offen</span>'}</span></button></li>`;
  }).join('');
}

function sameWeekend(r) {
  const lo = dayNum(r.date) - 1, hi = dayNum(r.end || r.date) + 1;
  return state.races.filter(o => o.id !== r.id && dayNum(o.date) <= hi && dayNum(o.end || o.date) >= lo).sort(sortKey);
}
function renderBib() {
  const el = $('#bib');
  const r = find(state.sel);
  if (!r) { el.hidden = true; el.innerHTML = ''; return; }
  const [, m, d] = ymd(r.date);
  const hl = courseFilterOn();
  const rows = r.courses.map(c => {
    const perKm = c.km && c.ascent != null ? c.ascent / c.km : null;
    const effort = c.km != null && c.ascent != null ? c.km + c.ascent / 100 : null;
    return `<tr${hl && courseFits(c) ? ' class="hit"' : ''}><td>${esc(c.name || 'Strecke')}</td><td>${fmtKm(c.km)}</td>` +
      `<td>${fmtHm(c.ascent)}</td><td>${fmtHm(perKm)}</td><td>${fmtKm(effort)}</td></tr>`;
  }).join('');
  const near = sameWeekend(r);
  el.className = `bib t-${r.terrain}`;
  el.hidden = false;
  el.innerHTML =
    '<i class="hole" style="top:8px;left:8px"></i><i class="hole" style="top:8px;right:8px"></i>' +
    '<i class="hole" style="bottom:8px;left:8px"></i><i class="hole" style="bottom:8px;right:8px"></i>' +
    `<div class="bibtop"><span>${TERRAIN[r.terrain].label} · ${r.dateConfirmed ? 'Datum bestätigt' : 'Datum noch offen'}</span>` +
    `<span title="${esc(CANTON_NAME[r.canton] || '')}">${esc(r.canton)}</span></div>` +
    '<div class="bibbody">' +
    `<div class="bibhead"><div class="big">${d}</div><div class="bm">${MONTHS_LONG[m - 1]}<small>${esc(dateLine(r))} · ${esc(relDays(r))}</small></div></div>` +
    `<h2>${esc(r.name)}</h2><p class="where">${esc(r.place)}</p>` +
    (r.travelIncluded === null ? '' : `<p class="trv${r.travelIncluded ? ' yes' : ''}">${r.travelIncluded ? 'Anreise inklusive' : 'Anreise nicht inklusive'}</p>`) +
    (rows ? '<div class="scroll"><table><thead><tr><th scope="col">Strecke</th><th scope="col">km</th><th scope="col">Hm</th><th scope="col">Hm/km</th>' +
      `<th scope="col" title="km + Hm/100">Leistungs-<wbr>km</th></tr></thead><tbody>${rows}</tbody></table></div>` : '') +
    (r.comment ? `<div class="note"><b>Bemerkungen</b><p>${esc(r.comment)}</p></div>` : '') +
    (near.length ? `<p class="near">Am selben Wochenende: ${near.map(o => `<button type="button" data-goto="${esc(o.id)}">${esc(o.name)}</button> (${esc(dateText(o))})`).join(', ')}</p>` : '') +
    '<div class="acts">' +
    (r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Website ↗</a>` : '') +
    (r.lat != null && r.lon != null && MapView.ok ? '<button type="button" data-act="map">Auf Karte zeigen</button>' : '') +
    (state.editing ? '<button type="button" data-act="edit">Bearbeiten</button>' : '') +
    '</div></div>';
}

function select(id, { fly = false, reveal = null } = {}) {
  state.sel = id;
  render();
  const r = find(id);
  if (fly && r) MapView.fly(r);
  if (reveal && NARROW.matches) $(reveal).scrollIntoView({ block: reveal === '#map' ? 'start' : 'nearest', behavior: RM.matches ? 'auto' : 'smooth' });
}

/* ================================================================
   Map (Leaflet + swisstopo)
   ================================================================ */
const MapView = (() => {
  const el = $('#map');
  const msg = $('#mapmsg');
  const stub = { ok: false, map: null, pins() {}, fly() {}, fit() {}, pick(cb) { cb(null); }, picking: () => false, cancelPick() {} };
  if (!window.L) {
    msg.textContent = 'Die Karte konnte nicht geladen werden. Liste und Filter funktionieren trotzdem.';
    msg.hidden = false;
    return stub;
  }
  const map = L.map(el, {
    zoomControl: false, minZoom: MIN_ZOOM, maxZoom: MAX_ZOOM,
    maxBounds: CH_BOUNDS, maxBoundsViscosity: 1, worldCopyJump: false,
  });
  const layers = {};
  for (const b of BASE_LAYERS) {
    layers[b.label] = L.tileLayer(TILE_URL.replace('{layer}', b.id), {
      minZoom: MIN_ZOOM, maxZoom: MAX_ZOOM, maxNativeZoom: b.maxNativeZoom, bounds: TILE_BOUNDS, attribution: ATTRIBUTION,
    });
  }
  let saved = null;
  try { saved = localStorage.getItem(LAYER_KEY); } catch { /* storage unavailable */ }
  (layers[saved] || layers[BASE_LAYERS[0].label]).addTo(map);
  map.on('baselayerchange', e => { try { localStorage.setItem(LAYER_KEY, e.name); } catch { /* ignore */ } });
  L.control.layers(layers, null, { position: 'topright' }).addTo(map);
  const toggle = el.querySelector('.leaflet-control-layers-toggle');
  if (toggle) { toggle.title = 'Kartenebene wählen'; toggle.setAttribute('aria-label', 'Kartenebene wählen'); }

  const animate = () => !RM.matches;
  const Tools = L.Control.extend({
    options: { position: 'topleft' },
    onAdd() {
      const box = L.DomUtil.create('div', 'lk-tools');
      box.innerHTML =
        '<div class="leaflet-bar lk-bar"><button type="button" data-z="in" title="Hineinzoomen" aria-label="Hineinzoomen">+</button>' +
        '<button type="button" data-z="out" title="Herauszoomen" aria-label="Herauszoomen">−</button></div>' +
        '<div class="leaflet-bar lk-bar"><button type="button" data-z="fit" class="fit">Alle anzeigen</button></div>';
      L.DomEvent.disableClickPropagation(box);
      L.DomEvent.disableScrollPropagation(box);
      box.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        // step to the next whole zoom level, also from a half level left by fit()
        const z = map.getZoom();
        if (b.dataset.z === 'in') map.setZoom(Math.floor(z + 1e-6) + 1, { animate: animate() });
        else if (b.dataset.z === 'out') map.setZoom(Math.ceil(z - 1e-6) - 1, { animate: animate() });
        else fit(lastVisible, true);
      });
      return box;
    },
  });
  new Tools().addTo(map);

  const pinLayer = L.layerGroup().addTo(map);
  let lastVisible = [];
  let pickCb = null;

  function pins(vis, selId) {
    lastVisible = vis;
    pinLayer.clearLayers();
    const withPos = vis.filter(r => r.lat != null && r.lon != null);
    withPos.sort((a, b) => (a.id === selId) - (b.id === selId));   // selected pin on top
    for (const r of withPos) {
      const color = TERRAIN[r.terrain].color;
      const on = r.id === selId;
      const m = L.circleMarker([r.lat, r.lon], r.dateConfirmed
        ? { radius: on ? 11 : 7, color: on ? INK : '#fff', weight: on ? 3 : 2, fillColor: color, fillOpacity: 1, opacity: 1, bubblingMouseEvents: false }
        : { radius: on ? 11 : 7, color, weight: on ? 5 : 4, fillColor: '#fff', fillOpacity: 1, opacity: 1, bubblingMouseEvents: false });
      m.bindTooltip(on ? esc(r.name) : `${esc(r.name)} · ${esc(dateText(r))}`, {
        permanent: on, direction: 'right', offset: [on ? 12 : 8, 0], className: on ? 'lk-tip on' : 'lk-tip',
      });
      m.on('click', e => {
        if (pickCb) { finishPick(e.latlng); return; }
        select(r.id, { reveal: '#bib' });
      });
      m.addTo(pinLayer);
    }
  }
  function fly(r) {
    if (r.lat == null || r.lon == null) return;
    const z = Math.max(map.getZoom(), FLY_MIN_ZOOM);
    if (animate()) map.flyTo([r.lat, r.lon], z, { duration: 0.9 });
    else map.setView([r.lat, r.lon], z, { animate: false });
  }
  // Fit the races with 40 px padding. Fitting may stop at a half zoom level (e.g. 7.5, where all of Switzerland
  // fills a laptop-sized map); everywhere else the map stays on whole levels so the raster maps stay crisp.
  function fit(list, anim) {
    const pts = list.filter(r => r.lat != null && r.lon != null).map(r => [r.lat, r.lon]);
    const bounds = pts.length ? L.latLngBounds(pts) : L.latLngBounds(CH_BOUNDS);
    map.options.zoomSnap = 0.5;
    const z = Math.min(map.getBoundsZoom(bounds, false, L.point(80, 80)), 12);
    const sw = map.project(bounds.getSouthWest(), z), ne = map.project(bounds.getNorthEast(), z);
    map.setView(map.unproject(sw.add(ne).divideBy(2), z), z, { animate: anim && animate() });
    map.options.zoomSnap = 1;
  }
  function finishPick(latlng) {
    const cb = pickCb;
    pickCb = null;
    el.classList.remove('pick');
    $('#pickbar').hidden = true;
    if (cb) cb(latlng);
  }
  function pick(cb) {
    pickCb = cb;
    el.classList.add('pick');
    $('#pickbar').hidden = false;
    el.scrollIntoView({ block: 'center', behavior: animate() ? 'smooth' : 'auto' });
    el.focus({ preventScroll: true });
  }
  map.on('click', e => { if (pickCb) finishPick(e.latlng); });
  $('#pickx').addEventListener('click', () => finishPick(null));
  map.fitBounds(CH_BOUNDS, { animate: false });

  return { ok: true, map, pins, fly, fit, pick, picking: () => !!pickCb, cancelPick: () => finishPick(null) };
})();

/* ================================================================
   GitHub Contents API
   ================================================================ */
const GH = (() => {
  const host = location.hostname.toLowerCase();
  if (host.endsWith('.github.io')) {
    const owner = host.slice(0, -'.github.io'.length);
    const first = location.pathname.split('/').filter(Boolean)[0] || '';
    const repo = first && !first.includes('.') ? decodeURIComponent(first) : host;   // user site: repo is <owner>.github.io
    if (owner) return { owner, repo };
  }
  return { owner: OWNER, repo: REPO };
})();
const repoPath = `/repos/${encodeURIComponent(GH.owner)}/${encodeURIComponent(GH.repo)}`;
const filePath = `${repoPath}/contents/${PATH.split('/').map(encodeURIComponent).join('/')}`;

let token = null;
let remote = null;   // { list, sha } – the latest version of races.json known from the API

function readToken() { try { return localStorage.getItem(TOKEN_KEY) || null; } catch { return null; } }
function storeToken(t) { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } }

class GhError extends Error {
  constructor(status, text) { super(text || `HTTP ${status}`); this.status = status; }
}
async function gh(tok, method, path, body) {
  let res;
  try {
    res = await fetch(API + path, {
      method,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${tok}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new GhError(0);
  }
  if (!res.ok) {
    const e = new GhError(res.status);
    e.rateLimited = res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0';
    throw e;
  }
  return res.json();
}
function ghText(e, writing) {
  const tail = writing ? ' – nicht gespeichert' : '';
  if (!(e instanceof GhError)) return (e && e.userText) || `Unerwarteter Fehler${tail}`;
  if (e.message && !/^HTTP \d+$/.test(e.message) && e.status === -1) return e.message;
  if (e.rateLimited) return `GitHub-Anfragelimit erreicht – später nochmals versuchen${tail}`;
  if (e.status === 401 || e.status === 403) return 'Token ungültig oder abgelaufen';
  if (e.status === 404) return 'Repo oder Datei nicht gefunden – Token hat keinen Zugriff?';
  if (e.status === 0) return writing ? 'Keine Verbindung – nicht gespeichert' : 'Keine Verbindung';
  if (e.status === 409 || e.status === 422) return `Die Datei wurde gleichzeitig geändert. Bitte Seite neu laden${tail}`;
  return `GitHub-Fehler ${e.status}${tail}`;
}

function b64decode(b64) {
  return new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
}
function b64encode(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function apiLoad(tok) {
  const j = await gh(tok, 'GET', `${filePath}?ref=${encodeURIComponent(BRANCH)}`);
  let list;
  try { list = JSON.parse(b64decode(j.content || '')); } catch { list = null; }
  if (!Array.isArray(list)) throw Object.assign(new Error('format'), { userText: 'races.json ist kein gültiges JSON-Array' });
  return { list, sha: j.sha };
}
async function publicLoad() {
  const res = await fetch(PATH, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const list = await res.json();
  if (!Array.isArray(list)) throw new Error('format');
  return list;
}

// An operation is applied to whatever list is newest, so it can be re-applied after a conflict.
function applyOp(list, op) {
  const next = list.slice();
  const idx = next.findIndex(x => x && x.id === op.id);
  if (op.kind === 'add') {
    const race = { ...op.race };
    if (next.some(x => x && x.id === race.id)) race.id = uniqueId(race.id, next);
    next.push(race);
    return { list: next, id: race.id, message: `Rennen hinzugefügt: ${race.name}` };
  }
  if (op.kind === 'update') {
    if (idx < 0) throw new GhError(-1, 'Dieses Rennen gibt es nicht mehr – wurde es inzwischen gelöscht?');
    next[idx] = { ...next[idx], ...op.race, id: op.id };   // id never changes; unknown fields survive
    return { list: next, id: op.id, message: `Rennen geändert: ${op.race.name}` };
  }
  if (op.kind === 'delete') {
    if (idx < 0) return { list: next, id: op.id, message: null };   // already gone, nothing to commit
    const [gone] = next.splice(idx, 1);
    return { list: next, id: op.id, message: `Rennen gelöscht: ${gone.name}` };
  }
  throw new Error('unknown op');
}

async function commitOp(op) {
  if (!remote) remote = await apiLoad(token);
  for (let attempt = 0; ; attempt++) {
    const res = applyOp(remote.list, op);
    if (!res.message) { setData(res.list); return res; }
    const text = serialize(res.list);
    try {
      const j = await gh(token, 'PUT', filePath, { message: res.message, content: b64encode(text), sha: remote.sha, branch: BRANCH });
      remote = { list: JSON.parse(text), sha: j.content.sha };
      setData(remote.list);
      return res;
    } catch (e) {
      if (attempt === 0 && (e.status === 409 || e.status === 422)) { remote = await apiLoad(token); continue; }  // stale sha: refetch, re-apply, retry once
      throw e;
    }
  }
}

// One write at a time.
let queue = Promise.resolve();
let pending = 0;
function enqueue(op) {
  pending++;
  updateBusy();
  const p = queue.then(() => commitOp(op));
  queue = p.catch(() => {});
  return p.finally(() => { pending--; updateBusy(); });
}
function updateBusy() {
  const busy = pending > 0;
  $('#f-save').disabled = busy;
  $('#f-del').disabled = busy;
  $('#f-save').textContent = busy ? 'Speichert …' : 'Speichern';
}

/* ================================================================
   Data loading
   ================================================================ */
function setData(list) {
  state.raw = list;
  state.races = list.map(normRace).filter(Boolean);
  state.loaded = true;
  state.loadError = false;
  const towns = new Map(TOWNS.map(t => [fold(t[0]), t]));
  for (const r of state.races) if (r.place && r.lat != null && !towns.has(fold(r.place))) towns.set(fold(r.place), [r.place, r.canton, r.lat, r.lon]);
  townIndex = towns;
  $('#towns').innerHTML = [...towns.values()].map(t => `<option value="${esc(t[0])}"></option>`).join('');
}
let townIndex = new Map();

function banner(text) { const b = $('#banner'); b.textContent = text || ''; b.hidden = !text; }

async function boot() {
  render();
  token = readToken();
  if (token) {
    try {
      remote = await apiLoad(token);
      setData(remote.list);
      state.editing = true;
    } catch (e) {
      remote = null;
      state.editing = false;
      banner(`Bearbeiten ist ausgeschaltet: ${ghText(e, false)}. Über ⚙ das Token prüfen.`);
    }
  }
  if (!state.loaded) {
    try { setData(await publicLoad()); } catch { state.loadError = true; }
  }
  render();
  if (state.loaded) MapView.fit(state.races, false);
}

/* ================================================================
   Toast
   ================================================================ */
let toastTimer = 0;
let undoFn = null;
function toast(text, undo) {
  $('#tmsg').textContent = text;
  undoFn = undo || null;
  $('#tundo').hidden = !undo;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').hidden = true; undoFn = null; }, undo ? 7000 : 4500);
}
$('#tundo').addEventListener('click', () => {
  const f = undoFn;
  undoFn = null;
  $('#toast').hidden = true;
  if (f) f();
});

/* ================================================================
   Add / edit form
   ================================================================ */
const dlg = $('#dlg');
let editId = null;
let reopenAfterPick = false;

$('#f-canton').innerHTML = '<option value="">– wählen –</option>' + CANTONS.map(([k, n]) => `<option value="${k}">${k} – ${esc(n)}</option>`).join('');

function courseRow(c = {}) {
  const row = document.createElement('div');
  row.className = 'crow';
  row.innerHTML =
    '<label>Strecke<input class="cn" maxlength="80" autocomplete="off" placeholder="z. B. Halbmarathon"></label>' +
    '<label>km<input class="ck" inputmode="decimal" autocomplete="off" placeholder="21,1"></label>' +
    '<label>Hm<input class="ca" inputmode="numeric" autocomplete="off" placeholder="350"></label>' +
    '<button type="button" aria-label="Strecke entfernen" title="Strecke entfernen">×</button>';
  row.querySelector('.cn').value = c.name || '';
  row.querySelector('.ck').value = c.km != null ? String(c.km) : '';
  row.querySelector('.ca').value = c.ascent != null ? String(c.ascent) : '';
  row.querySelector('button').addEventListener('click', () => {
    if ($('#f-courses').children.length > 1) row.remove();
    else row.querySelectorAll('input').forEach(i => { i.value = ''; });
  });
  $('#f-courses').appendChild(row);
  return row;
}

function openForm(r) {
  editId = r ? r.id : null;
  $('#ftitle').textContent = r ? 'Rennen bearbeiten' : 'Rennen hinzufügen';
  $('#f-name').value = r ? r.name : '';
  $('#f-date').value = r ? dmy(r.date) : '';
  $('#f-end').value = r && r.end ? dmy(r.end) : '';
  $('#f-conf').checked = r ? r.dateConfirmed : true;
  $('#f-place').value = r ? r.place : '';
  $('#f-canton').value = r && CANTON_NAME[r.canton] ? r.canton : '';
  $('#f-lat').value = r && r.lat != null ? String(r.lat) : '';
  $('#f-lon').value = r && r.lon != null ? String(r.lon) : '';
  $('#f-terrain').value = r ? r.terrain : 'road';
  $('#f-travel').value = !r || r.travelIncluded === null ? '' : r.travelIncluded ? 'yes' : 'no';
  $('#f-url').value = r && r.url ? r.url : '';
  $('#f-comment').value = r && r.comment ? r.comment : '';
  $('#f-courses').innerHTML = '';
  (r && r.courses.length ? r.courses : [{}]).forEach(c => courseRow(c));
  $('#f-del').hidden = !r;
  disarmDelete();
  $('#f-err').textContent = '';
  updateBusy();
  dlg.showModal();
  $('#f-name').focus();
}

function fillFromTown() {
  const t = townIndex.get(fold($('#f-place').value.trim()));
  if (!t) return;
  $('#f-canton').value = t[1];
  $('#f-lat').value = String(t[2]);
  $('#f-lon').value = String(t[3]);
}
$('#f-place').addEventListener('change', fillFromTown);
$('#f-place').addEventListener('input', e => { if (!e.inputType || e.inputType === 'insertReplacementText') fillFromTown(); });  // picked from the list

function readForm() {
  const fail = (text, el) => ({ error: text, el });
  const name = $('#f-name').value.trim().replace(/\s+/g, ' ');
  if (!name) return fail('Bitte einen Namen eingeben.', $('#f-name'));
  const dateRaw = $('#f-date').value.trim();
  const date = parseDMY(dateRaw);
  if (!dateRaw) return fail('Bitte ein Datum eingeben.', $('#f-date'));
  if (!date) return fail('Das Datum bitte als TT/MM/JJJJ eingeben, z. B. 20/03/2027.', $('#f-date'));
  const endRaw = $('#f-end').value.trim();
  const endV = endRaw ? parseDMY(endRaw) : null;
  if (endRaw && !endV) return fail('Das Enddatum bitte als TT/MM/JJJJ eingeben, z. B. 21/03/2027.', $('#f-end'));
  if (endV && endV < date) return fail('Das Enddatum liegt vor dem Datum.', $('#f-end'));
  const place = $('#f-place').value.trim().replace(/\s+/g, ' ');
  if (!place) return fail('Bitte einen Ort eingeben.', $('#f-place'));
  const canton = $('#f-canton').value;
  if (!CANTON_NAME[canton]) return fail('Bitte einen Kanton wählen.', $('#f-canton'));
  const lat = toNum($('#f-lat').value), lon = toNum($('#f-lon').value);
  if (lat == null || lon == null) return fail('Bitte Breite und Länge angeben – oder «Auf Karte wählen».', lat == null ? $('#f-lat') : $('#f-lon'));
  if (lat < CH_BOX.s || lat > CH_BOX.n || lon < CH_BOX.w || lon > CH_BOX.e) {
    return fail('Die Koordinaten liegen nicht in der Schweiz (Breite 45,8–47,85, Länge 5,9–10,5).', $('#f-lat'));
  }
  const courses = [];
  for (const row of $('#f-courses').querySelectorAll('.crow')) {
    const cn = row.querySelector('.cn'), ck = row.querySelector('.ck'), ca = row.querySelector('.ca');
    if (!cn.value.trim() && !ck.value.trim() && !ca.value.trim()) continue;
    const km = toNum(ck.value);
    if (km == null || km <= 0) return fail('Jede Strecke braucht km grösser als 0.', ck);
    let ascent = null;
    if (ca.value.trim()) {
      ascent = toNum(ca.value);
      if (ascent == null || ascent < 0) return fail('Höhenmeter müssen eine Zahl ab 0 sein.', ca);
      ascent = Math.round(ascent);
    }
    const kmR = Math.round(km * 1000) / 1000;
    courses.push({ name: cn.value.trim().replace(/\s+/g, ' ') || `${fmtKm(kmR)} km`, km: kmR, ascent });
  }
  if (!courses.length) return fail('Bitte mindestens eine Strecke mit km angeben.', $('#f-courses .ck'));
  const url = $('#f-url').value.trim();
  if (url && !url.startsWith('https://')) return fail('Die Website muss mit https:// beginnen.', $('#f-url'));
  if (url && !isHttps(url)) return fail('Die Website-Adresse ist ungültig.', $('#f-url'));
  const travel = $('#f-travel').value;
  const comment = $('#f-comment').value.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return {
    race: {
      id: editId || uniqueId(slugify(name), state.raw),
      name,
      date,
      end: endV && endV > date ? endV : null,
      dateConfirmed: $('#f-conf').checked,
      place,
      canton,
      lat: Math.round(lat * 1e5) / 1e5,
      lon: Math.round(lon * 1e5) / 1e5,
      terrain: $('#f-terrain').value,
      travelIncluded: travel === 'yes' ? true : travel === 'no' ? false : null,
      url: url || null,
      courses,
      comment: comment.slice(0, COMMENT_MAX) || null,
    },
  };
}

// Date fields: typed as TT/MM/JJJJ (tidied on leaving the field), plus a calendar button that opens the
// browser's own date picker (a hidden native date input) where the browser supports showPicker().
const CAL_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
for (const input of [$('#f-date'), $('#f-end')]) {
  input.addEventListener('change', () => { const iso = parseDMY(input.value); if (iso) input.value = dmy(iso); });
  if (!('showPicker' in HTMLInputElement.prototype)) continue;
  const native = document.createElement('input');
  native.type = 'date';
  native.className = 'native';
  native.tabIndex = -1;
  native.setAttribute('aria-hidden', 'true');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'cal';
  btn.title = 'Kalender öffnen';
  btn.setAttribute('aria-label', `Kalender öffnen (${input.id === 'f-date' ? 'Datum' : 'Enddatum'})`);
  btn.innerHTML = CAL_ICON;
  input.parentElement.append(btn, native);
  btn.addEventListener('click', () => {
    native.value = parseDMY(input.value) || parseDMY($('#f-date').value) || '';
    try { native.showPicker(); } catch { input.focus(); }
  });
  native.addEventListener('change', () => {
    if (isISO(native.value)) input.value = dmy(native.value);
    input.focus();
  });
}

$('#frm').addEventListener('submit', async e => {
  e.preventDefault();
  if (pending) return;
  const f = readForm();
  if (f.error) { $('#f-err').textContent = f.error; if (f.el) f.el.focus(); return; }
  $('#f-err').textContent = '';
  const wasEdit = !!editId;
  const op = wasEdit ? { kind: 'update', id: editId, race: f.race } : { kind: 'add', id: f.race.id, race: f.race };
  try {
    const res = await enqueue(op);
    dlg.close();
    select(res.id, { fly: true });
    toast(wasEdit ? 'Gespeichert. Die öffentliche Seite ist in etwa einer Minute aktuell.' : 'Hinzugefügt. Die öffentliche Seite ist in etwa einer Minute aktuell.');
  } catch (err) {
    $('#f-err').textContent = ghText(err, true);   // the form keeps its contents
    if (!dlg.open) dlg.showModal();
  }
});
$('#f-addc').addEventListener('click', () => courseRow().querySelector('.cn').focus());
$('#f-cancel').addEventListener('click', () => { if (!pending) dlg.close(); });
dlg.addEventListener('cancel', e => { if (pending) e.preventDefault(); });
dlg.addEventListener('close', () => { if (!reopenAfterPick) disarmDelete(); });

$('#f-pick').addEventListener('click', () => {
  if (!MapView.ok) { $('#f-err').textContent = 'Die Karte ist nicht verfügbar – bitte die Koordinaten eintippen.'; return; }
  reopenAfterPick = true;
  dlg.close();
  MapView.pick(ll => {
    reopenAfterPick = false;
    if (ll) {
      $('#f-lat').value = ll.lat.toFixed(4);
      $('#f-lon').value = ll.lng.toFixed(4);
    }
    dlg.showModal();
    $('#f-lat').focus();
  });
});

let armTimer = 0;
function disarmDelete() {
  clearTimeout(armTimer);
  const b = $('#f-del');
  delete b.dataset.armed;
  b.textContent = 'Löschen';
}
$('#f-del').addEventListener('click', async () => {
  if (pending || !editId) return;
  const b = $('#f-del');
  if (b.dataset.armed !== '1') {
    b.dataset.armed = '1';
    b.textContent = 'Nochmals klicken zum Löschen';
    armTimer = setTimeout(disarmDelete, 4000);
    return;
  }
  disarmDelete();
  const raw = state.raw.find(x => x && x.id === editId);
  if (!raw) return;
  const snapshot = JSON.parse(JSON.stringify(raw));
  try {
    await enqueue({ kind: 'delete', id: snapshot.id });
    dlg.close();
    if (state.sel === snapshot.id) state.sel = null;
    render();
    toast(`«${snapshot.name}» gelöscht.`, () => undoDelete(snapshot));
  } catch (err) {
    $('#f-err').textContent = ghText(err, true);
  }
});
async function undoDelete(snapshot) {
  try {
    const res = await enqueue({ kind: 'add', id: snapshot.id, race: snapshot });
    select(res.id, { fly: true });
    toast(`«${snapshot.name}» wiederhergestellt.`);
  } catch (err) {
    toast(`Rückgängig fehlgeschlagen: ${ghText(err, true)}`);
  }
}

/* ================================================================
   Settings dialog (token)
   ================================================================ */
const settings = $('#settings');
const sStatus = t => { $('#s-status').textContent = t || ''; };
$('#s-repo').textContent = `${GH.owner}/${GH.repo}`;

$('#gear').addEventListener('click', () => {
  $('#s-token').value = '';
  $('#s-remove').hidden = !token;
  sStatus(token
    ? (state.editing ? `Bearbeiten ist aktiv. Ein Token ist in diesem Browser gespeichert.` : 'Ein Token ist gespeichert, funktioniert aber gerade nicht.')
    : 'Kein Token gespeichert – die Seite ist nur lesbar.');
  settings.showModal();
  $('#s-token').focus();
});
$('#s-close').addEventListener('click', () => settings.close());
$('#s-test').addEventListener('click', async () => {
  const t = $('#s-token').value.trim() || token;
  if (!t) { sStatus('Bitte zuerst ein Token einfügen.'); return; }
  sStatus('Teste …');
  try {
    const repo = await gh(t, 'GET', repoPath);
    const name = repo.full_name || `${GH.owner}/${GH.repo}`;
    sStatus(repo.permissions && repo.permissions.push
      ? `✓ Token gültig – darf auf ${name} schreiben.`
      : `Token gültig, aber ohne Schreibrecht auf ${name}. Beim Token «Contents: Read and write» wählen.`);
  } catch (e) {
    sStatus(ghText(e, false));
  }
});
$('#sfrm').addEventListener('submit', async e => {
  e.preventDefault();
  const t = $('#s-token').value.trim();
  if (!t) { sStatus('Bitte ein Token einfügen.'); return; }
  if (!/^[A-Za-z0-9_]{20,255}$/.test(t)) { sStatus('Das sieht nicht wie ein GitHub-Token aus.'); return; }
  sStatus('Prüfe Token …');
  $('#s-save').disabled = true;
  try {
    const rem = await apiLoad(t);
    token = t;
    storeToken(t);
    remote = rem;
    setData(rem.list);
    state.editing = true;
    banner('');
    settings.close();
    render();
    toast('Bearbeiten aktiviert.');
  } catch (err) {
    sStatus(`Nicht gespeichert: ${ghText(err, false)}`);
  } finally {
    $('#s-save').disabled = false;
  }
});
$('#s-remove').addEventListener('click', () => {
  token = null;
  remote = null;
  storeToken(null);
  state.editing = false;
  banner('');
  $('#s-token').value = '';
  $('#s-remove').hidden = true;
  sStatus('Token entfernt – die Seite ist wieder nur lesbar.');
  render();
});

/* ================================================================
   Events
   ================================================================ */
$('#add').addEventListener('click', () => { if (state.editing) openForm(null); });
$('#months').addEventListener('click', e => {
  const b = e.target.closest('.mo');
  if (!b) return;
  const m = Number(b.dataset.m);
  if (F.months.has(m)) F.months.delete(m); else F.months.add(m);
  render();
});
function onReset(e) {
  if (!e.target.closest('[data-reset]')) return false;
  resetFilters();
  render();
  return true;
}
$('#chips').addEventListener('click', e => {
  if (onReset(e)) return;
  const b = e.target.closest('.chip');
  if (!b) return;
  const g = b.dataset.g, v = b.dataset.v;
  const toggle = (set, x) => (set.has(x) ? set.delete(x) : set.add(x));
  if (g === 'terrain') toggle(F.terrain, v);
  else if (g === 'dist') toggle(F.dist, Number(v));
  else if (g === 'asc') toggle(F.asc, Number(v));
  else if (g === 'conf') F.conf = !F.conf;
  else if (g === 'travel') F.travel = !F.travel;
  render();
});
let qTimer = 0;
$('#q').addEventListener('input', e => {
  clearTimeout(qTimer);
  qTimer = setTimeout(() => { F.q = e.target.value.trim(); render(); }, 120);
});
$('#sort').addEventListener('change', e => { F.sort = e.target.value; render(); });
$('#list').addEventListener('click', e => {
  if (onReset(e)) return;
  const b = e.target.closest('.row');
  if (b) select(b.dataset.id, { fly: true, reveal: '#map' });
});
$('#bib').addEventListener('click', e => {
  const r = find(state.sel);
  if (!r) return;
  const go = e.target.closest('[data-goto]');
  if (go) { select(go.dataset.goto, { fly: true }); return; }
  const act = e.target.closest('[data-act]');
  if (!act) return;
  if (act.dataset.act === 'edit' && state.editing) openForm(r);
  if (act.dataset.act === 'map') {
    MapView.fly(r);
    if (NARROW.matches) $('#map').scrollIntoView({ block: 'start', behavior: RM.matches ? 'auto' : 'smooth' });
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && MapView.picking()) { e.preventDefault(); MapView.cancelPick(); }
});

// Filters fold into a "Filter" toggle under 600 px.
const wide = matchMedia('(min-width: 600px)');
$('#fdet').open = wide.matches;
wide.addEventListener('change', e => { $('#fdet').open = e.matches; });

// Small handle for debugging in the browser console.
window.laufkalender = Object.freeze({ state, filters: F, serialize, normRace, get map() { return MapView.map; }, repo: `${GH.owner}/${GH.repo}` });

boot();
})();
