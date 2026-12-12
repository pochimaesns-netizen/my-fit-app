// KITAE — personal training log (strength, running, protein, habits, AI coach)
// All records stay in this device's storage. AI features call the Claude API
// directly from the browser with the user's own key (stored only on this device).

const APP_VERSION = '1.0.11';
const STORAGE_KEY = 'kitae.v1';
const API_URL = 'https://api.anthropic.com/v1/messages';

/* ------------------------------------------------------------------ */
/* icons (static markup only)                                          */
/* ------------------------------------------------------------------ */
const SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
const ICONS = {
  home: `${SVG_OPEN}<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.6" fill="currentColor" stroke="none"/></svg>`,
  lift: `${SVG_OPEN}<path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/></svg>`,
  run: `${SVG_OPEN}<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h5.5a3.5 3.5 0 0 0 0-7h-3a3.5 3.5 0 0 1 0-7H16"/></svg>`,
  food: `${SVG_OPEN}<path d="M3.5 11h17a8.5 8.5 0 0 1-17 0Z"/><path d="M9 7.5c0-1.5 1-2 1-3.5M13 7.5c0-1.5 1-2 1-3.5"/></svg>`,
  coach: `${SVG_OPEN}<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.1A8 8 0 1 1 20 12Z"/><path d="M8.5 11h7M8.5 14h4"/></svg>`,
  gear: `${SVG_OPEN}<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2 5.5 5.5"/><circle cx="12" cy="12" r="6.2"/></svg>`,
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  camera: `${SVG_OPEN}<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4Z"/><circle cx="12" cy="13.5" r="3.5"/></svg>`,
  plus: `${SVG_OPEN}<path d="M12 5v14M5 12h14"/></svg>`,
  close: `${SVG_OPEN}<path d="M6 6l12 12M18 6 6 18"/></svg>`,
  send: `${SVG_OPEN}<path d="M4 12 20 4l-6 16-3-7Z"/></svg>`,
  edit: `${SVG_OPEN}<path d="M4 20h4L19 9l-4-4L4 16Z"/></svg>`,
};

const TABS = [
  { id: 'home', label: '今日', icon: 'home', domain: 'chalk' },
  { id: 'lift', label: '筋トレ', icon: 'lift', domain: 'red' },
  { id: 'run', label: 'ラン', icon: 'run', domain: 'blue' },
  { id: 'food', label: '食事', icon: 'food', domain: 'yellow' },
  { id: 'coach', label: 'コーチ', icon: 'coach', domain: 'green' },
];

// text colour that stays readable on top of each plate colour
const ON_DOMAIN = { chalk: 'var(--ink)', red: 'var(--chalk)', blue: 'var(--chalk)', yellow: 'var(--ink)', green: 'var(--ink)' };
const domain = (name, extra) => ({ '--domain': `var(--${name})`, '--on-domain': ON_DOMAIN[name], ...(extra || {}) });
const TIMER_PRESETS = [30, 60, 90, 120, 180];

/* ------------------------------------------------------------------ */
/* small utilities                                                     */
/* ------------------------------------------------------------------ */
const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
const pad2 = (n) => String(n).padStart(2, '0');
const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const keyToDate = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const fmtDateJp = (key) => {
  const dt = keyToDate(key);
  return `${dt.getMonth() + 1}月${dt.getDate()}日(${WEEKDAYS[dt.getDay()]})`;
};
const fmtNum = (n) => {
  const v = Math.round(Number(n) * 10) / 10;
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
};
const fmtDuration = (sec) => {
  const total = Math.max(0, Math.round(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
};
const fmtClock = (sec) => {
  const total = Math.max(0, Math.ceil(sec));
  return `${Math.floor(total / 60)}:${pad2(total % 60)}`;
};
const fmtPace = (secPerKm) => {
  if (!Number.isFinite(secPerKm) || secPerKm <= 0 || secPerKm > 3600) return '--\'--"';
  let m = Math.floor(secPerKm / 60);
  let s = Math.round(secPerKm % 60);
  if (s === 60) { m += 1; s = 0; }
  return `${m}'${pad2(s)}"`;
};
const fmtKm = (meters) => (meters / 1000).toFixed(2);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const normalizeDigits = (s) => String(s)
  .replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
  .replace(/[ｋＫ][ｇＧ]/g, 'kg')
  .replace(/　/g, ' ');
const round6 = (v) => Math.round(v * 1e6) / 1e6;

function haversine(lat1, lon1, lat2, lon2) {
  const r = 6371008.8;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

function lastDays(n, base = new Date()) {
  const out = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i);
    out.push(dateKey(d));
  }
  return out;
}

function weekDates(base = new Date()) {
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
}

const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/* DOM builder: text always goes in as text nodes, never as markup */
function h(tag, props, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = Boolean(v);
      else if (k === 'style' && typeof v === 'object') {
        for (const [prop, val] of Object.entries(v)) {
          if (prop.startsWith('--')) el.style.setProperty(prop, val);
          else el.style[prop] = val;
        }
      }
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    }
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

function icon(name, cls) {
  const span = h('span', { class: cls || null, style: { display: 'inline-grid' } });
  span.innerHTML = ICONS[name]; // constant markup from ICONS only
  return span.firstElementChild;
}

/* ------------------------------------------------------------------ */
/* state                                                               */
/* ------------------------------------------------------------------ */
function defaultState() {
  return {
    version: 1,
    settings: {
      bodyWeightKg: 70,
      proteinTargetG: 110,
      waterTargetMl: 1200,
      waterTrainingMl: 2000,
      restSec: 180,
      autoRest: true,
      weightStepKg: 2.5,
      dumbbellStepKg: 2,
      trainingGoal: 'hypertrophy',
      habits: ['ビタパワー', 'クレアチン', '水分補給'],
      apiKey: '',
      chatModel: 'claude-opus-5-5',
      fastModel: 'claude-opus-5-5',
    },
    templates: [
      {
        id: 't-forearm',
        name: '前腕の日',
        exercises: [
          { name: 'ハンマーカール', sets: 3, weightKg: 10, reps: 15 },
          { name: 'リバースリストカール', sets: 3, weightKg: 10, reps: 15 },
          { name: 'リストカール', sets: 4, weightKg: 10, reps: 25 },
        ],
      },
      { id: 't-gym', name: 'ジムの日', exercises: [] },
    ],
    workouts: [],
    session: null,
    runs: [],
    activeRun: null,
    foods: [],
    quickFoods: [
      { label: 'ザバス', proteinG: 20 },
      { label: '卵1個', proteinG: 6 },
      { label: 'ご飯1杯', proteinG: 4 },
      { label: '牛乳1杯', proteinG: 6.6 },
      { label: '納豆1個', proteinG: 7.5 },
      { label: '鶏むね150g', proteinG: 32 },
    ],
    habitLog: {},
    // levelMl stays null until the first tap tells the app how full the bottle is
    water: { bottleMl: 2000, levelMl: null, log: [] },
    // per exercise name: { part, profile, repMin, repMax, stepKg, ai }
    exerciseMeta: {},
    // per day: { text, at } — the AI's comment on the whole day
    dayNotes: {},
    chat: [],
  };
}

function mergeState(base, raw) {
  if (!raw || typeof raw !== 'object') return base;
  const merged = { ...base, ...raw };
  merged.settings = { ...base.settings, ...(raw.settings || {}) };
  for (const key of ['templates', 'workouts', 'runs', 'foods', 'quickFoods', 'chat']) {
    if (!Array.isArray(merged[key])) merged[key] = base[key];
  }
  if (!Array.isArray(merged.settings.habits)) merged.settings.habits = base.settings.habits;
  if (!merged.habitLog || typeof merged.habitLog !== 'object') merged.habitLog = {};
  if (!merged.water || typeof merged.water !== 'object' || !Array.isArray(merged.water.log)) merged.water = base.water;
  if (!merged.exerciseMeta || typeof merged.exerciseMeta !== 'object' || Array.isArray(merged.exerciseMeta)) merged.exerciseMeta = {};
  if (!merged.dayNotes || typeof merged.dayNotes !== 'object' || Array.isArray(merged.dayNotes)) merged.dayNotes = {};
  return merged;
}

function loadState() {
  let raw = null;
  try {
    raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  } catch {
    raw = null;
  }
  return mergeState(defaultState(), raw);
}

let state = loadState();
let saveTimer = 0;
function saveNow() {
  clearTimeout(saveTimer);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    toast('保存できませんでした。端末の空き容量を確認してください。');
  }
}
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 250);
}

/* ------------------------------------------------------------------ */
/* derived data                                                        */
/* ------------------------------------------------------------------ */
const proteinOn = (key) => state.foods.filter((f) => f.date === key).reduce((sum, f) => sum + (Number(f.proteinG) || 0), 0);
const workoutsOn = (key) => state.workouts.filter((w) => w.date === key);
const runsOn = (key) => state.runs.filter((r) => r.date === key);
const waterOn = (key) => state.water.log.filter((w) => w.date === key).reduce((sum, w) => sum + (Number(w.ml) || 0), 0);
const trainedOn = (key) => workoutsOn(key).length > 0 || runsOn(key).length > 0 || (key === dateKey() && Boolean(state.session || state.activeRun));
const waterTargetOn = (key) => (trainedOn(key) ? Number(state.settings.waterTrainingMl) || 2000 : Number(state.settings.waterTargetMl) || 1200);

// body-weight exercises: the weight of a set is what is added (a belt) or, below zero, assistance
const BODYWEIGHT_NAME = /懸垂|チンニング|チンアップ|プルアップ|腕立て|プッシュアップ|ディップス|腹筋|クランチ|レッグレイズ|バーピー|自重/;
const isBodyweightName = (name) => BODYWEIGHT_NAME.test(name);
const isBw = (ex) => ex.bodyweight ?? isBodyweightName(ex.name);
const fmtAdded = (kg) => (kg ? `${kg > 0 ? '+' : '−'}${fmtNum(Math.abs(kg))}kg` : '');

function previousSetsFor(name) {
  for (const w of state.workouts) {
    const ex = w.exercises.find((e) => e.name === name);
    if (ex && ex.sets.length) return { date: w.date, sets: ex.sets, bodyweight: ex.bodyweight === true, bodyWeightKg: ex.bodyWeightKg };
  }
  return null;
}

function setsSummary(sets, ex) {
  if (!sets.length) return '';
  const sameWeight = sets.every((s) => s.weightKg === sets[0].weightKg);
  if (ex?.bodyweight === true) {
    const base = `自重${ex.bodyWeightKg ? `${fmtNum(ex.bodyWeightKg)}kg` : ''}`;
    if (sameWeight) return `${base}${fmtAdded(sets[0].weightKg)} ${sets.map((s) => `${s.reps}回`).join(', ')}`;
    return `${base} ${sets.map((s) => `${fmtAdded(s.weightKg) || '±0kg'} ${s.reps}回`).join(', ')}`;
  }
  if (sameWeight) return `${fmtNum(sets[0].weightKg)}kg ${sets.map((s) => `${s.reps}回`).join(', ')}`;
  return sets.map((s) => `${fmtNum(s.weightKg)}kg ${s.reps}回`).join(', ');
}

/* ------------------------------------------------------------------ */
/* feedback: toast, sheets, sound, notifications, wake lock            */
/* ------------------------------------------------------------------ */
const layer = document.getElementById('layer');
let toastTimer = 0;
function toast(message, opts = {}) {
  layer.querySelector('.toast')?.remove();
  clearTimeout(toastTimer);
  const el = h('div', { class: 'toast', role: 'status' }, h('span', { text: message }));
  if (opts.action) {
    el.append(h('button', {
      type: 'button',
      text: opts.action,
      onClick: () => { el.remove(); opts.onAction?.(); },
    }));
  }
  layer.append(el);
  if (!opts.sticky) toastTimer = setTimeout(() => el.remove(), opts.duration || 3200);
}

function openSheet(build) {
  const backdrop = h('div', { class: 'backdrop' });
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' });
  // sheets pass optional parts as null; the DOM would show them as the word "null"
  const append = sheet.append.bind(sheet);
  const replace = sheet.replaceChildren.bind(sheet);
  sheet.append = (...nodes) => append(...nodes.filter((n) => n != null && n !== false));
  sheet.replaceChildren = (...nodes) => replace(...nodes.filter((n) => n != null && n !== false));
  const close = () => backdrop.remove();
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  sheet.append(h('div', { class: 'grabber' }));
  build(sheet, close);
  backdrop.append(sheet);
  layer.append(backdrop);
  // focus the sheet itself: focusing an input here would pop up the iPhone keyboard
  sheet.setAttribute('tabindex', '-1');
  sheet.focus({ preventScroll: true });
  return close;
}

function confirmSheet({ title, body, confirmLabel, danger, onConfirm }) {
  openSheet((sheet, close) => {
    sheet.append(
      h('h2', { text: title }),
      body ? h('p', { class: 'hint', text: body }) : null,
      h('div', { class: 'sheet-actions' },
        h('button', { type: 'button', class: 'btn ghost', text: 'やめる', onClick: close }),
        h('button', {
          type: 'button',
          class: danger ? 'btn danger' : 'btn',
          text: confirmLabel,
          onClick: () => { close(); onConfirm(); },
        })),
    );
  });
}

let audioCtx = null;
function unlockAudio() {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  } catch {
    audioCtx = null;
  }
}
function beep() {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime + 0.02;
  [0, 0.22, 0.44].forEach((off, i) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.value = i === 2 ? 1320 : 880;
    gain.gain.setValueAtTime(0.0001, t0 + off);
    gain.gain.exponentialRampToValueAtTime(0.22, t0 + off + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.17);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t0 + off);
    osc.stop(t0 + off + 0.2);
  });
  navigator.vibrate?.([200, 100, 200]);
}

async function notify(title, body) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg?.showNotification) await reg.showNotification(title, { body, icon: 'icons/icon-192.png', tag: 'kitae' });
    else new Notification(title, { body });
  } catch {
    /* notifications are a bonus; ignore failures */
  }
}

let wakeLock = null;
let wakeWanted = 0;
async function acquireWake() {
  wakeWanted += 1;
  await refreshWake();
}
async function refreshWake() {
  if (!wakeWanted || wakeLock || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeLock.addEventListener?.('release', () => { wakeLock = null; });
  } catch {
    wakeLock = null;
  }
}
function releaseWake() {
  wakeWanted = Math.max(0, wakeWanted - 1);
  if (!wakeWanted && wakeLock) {
    wakeLock.release().catch(() => {});
    wakeLock = null;
  }
}

/* ------------------------------------------------------------------ */
/* shell: top bar, tab bar, routing                                    */
/* ------------------------------------------------------------------ */
const topbarEl = document.getElementById('topbar');
const tabbarEl = document.getElementById('tabbar');
const screenEl = document.getElementById('screen');
let currentTab = 'home';

function go(tabId) {
  currentTab = tabId;
  render();
  screenEl.scrollTop = 0;
}

function render() {
  const def = TABS.find((t) => t.id === currentTab) || TABS[0];
  document.documentElement.style.setProperty('--domain', `var(--${def.domain})`);
  document.documentElement.style.setProperty('--on-domain', ON_DOMAIN[def.domain]);
  renderTopbar(def);
  renderTabbar();
  screenEl.replaceChildren(SCREENS[currentTab]());
}

function renderTopbar(def) {
  const titles = {
    home: { title: '今日', sub: fmtDateJp(dateKey()) },
    lift: { title: '筋トレ', sub: state.session ? state.session.templateName : 'メニューを選んで始めます' },
    run: { title: 'ラン', sub: state.activeRun ? (state.activeRun.status === 'running' ? '計測中' : '一時停止中') : 'GPSで距離と時間を計測します' },
    food: { title: '食事', sub: 'たんぱく質の記録' },
    coach: { title: 'コーチ', sub: '記録を見ながら相談できます' },
  };
  const t = titles[def.id];
  topbarEl.replaceChildren(
    h('div', null, h('h1', { text: t.title }), h('div', { class: 'sub', text: t.sub })),
    h('div', { class: 'actions' },
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': '設定', onClick: openSettings }, icon('gear'))),
  );
}

function renderTabbar() {
  tabbarEl.replaceChildren(...TABS.map((t) => h('button', {
    type: 'button',
    class: 'tab',
    style: { '--tab-color': `var(--${t.domain})` },
    'aria-current': t.id === currentTab ? 'page' : null,
    onClick: () => go(t.id),
  }, icon(t.icon), h('span', { text: t.label }))));
}

function section(title, meta, ...children) {
  return h('section', { class: 'sec' },
    h('div', { class: 'sec-head' }, h('h2', { text: title }), meta ? h('span', { class: 'meta', text: meta }) : null),
    ...children);
}

function notice(title, body, ...extra) {
  return h('div', { class: 'notice' }, h('b', { text: title }), h('span', { text: body }), ...extra);
}

/* ------------------------------------------------------------------ */
/* shared blocks                                                       */
/* ------------------------------------------------------------------ */
function proteinBlock(key) {
  const total = proteinOn(key);
  const target = Number(state.settings.proteinTargetG) || 110;
  const notchCount = clamp(Math.round(target / 10), 4, 20);
  const per = target / notchCount;
  const notches = h('div', { class: 'notches', style: { gridTemplateColumns: `repeat(${notchCount}, 1fr)` }, role: 'img', 'aria-label': `目標${fmtNum(target)}gのうち${fmtNum(total)}g` });
  for (let i = 0; i < notchCount; i += 1) {
    const filled = total - i * per;
    notches.append(h('i', { class: filled >= per ? 'notch on' : filled >= per / 2 ? 'notch half' : 'notch' }));
  }
  const left = Math.max(0, target - total);
  return h('div', null,
    h('div', { class: 'protein-figure' },
      h('span', { class: 'big', text: fmtNum(total) }),
      h('span', { class: 'of', text: `/ ${fmtNum(target)} g` })),
    notches,
    h('p', { class: 'hint', text: left > 0 ? `あと${fmtNum(left)}gで目標です` : '今日の目標に届きました' }));
}

function addFood(entry, key = dateKey()) {
  const item = { id: uid(), date: key, at: Date.now(), label: entry.label, proteinG: Number(entry.proteinG) || 0, kcal: entry.kcal ? Number(entry.kcal) : null, source: entry.source || 'quick' };
  state.foods.unshift(item);
  save();
  render();
  toast(`${item.label} ${fmtNum(item.proteinG)}g を記録しました`, {
    action: '取り消す',
    onAction: () => {
      state.foods = state.foods.filter((f) => f.id !== item.id);
      save();
      render();
    },
  });
}

function quickFoodChips() {
  return h('div', { class: 'chips', style: domain('yellow', { marginTop: '14px' }) },
    state.quickFoods.map((q) => h('button', {
      type: 'button',
      class: 'chip',
      onClick: () => addFood({ label: q.label, proteinG: q.proteinG, source: 'quick' }),
    }, h('span', { text: q.label }), h('b', { text: `+${fmtNum(q.proteinG)}g` }))));
}

/* water: tap how much is left in the bottle, the app works out what was drunk */
const BOTTLE_LEVELS = [
  { label: '満タン', frac: 1 },
  { label: '3/4', frac: 0.75 },
  { label: '半分', frac: 0.5 },
  { label: '1/4', frac: 0.25 },
  { label: '空', frac: 0 },
];
const WATER_EXTRAS_ML = [200, 500];
const WATER_HABIT = '水分補給';

// liters with up to two decimals: 1250 -> "1.25", 1200 -> "1.2"
const fmtL = (ml) => String(Math.round(ml / 10) / 100);

function waterBlock(key) {
  const total = waterOn(key);
  const target = waterTargetOn(key);
  const notchCount = clamp(Math.round(target / 250), 4, 16);
  const per = target / notchCount;
  const notches = h('div', { class: 'notches', style: { gridTemplateColumns: `repeat(${notchCount}, 1fr)` }, role: 'img', 'aria-label': `目安${fmtL(target)}Lのうち${fmtL(total)}L` });
  for (let i = 0; i < notchCount; i += 1) {
    const filled = total - i * per;
    notches.append(h('i', { class: filled >= per ? 'notch on' : filled >= per / 2 ? 'notch half' : 'notch' }));
  }
  const left = Math.max(0, target - total);
  const w = state.water;
  const current = w.levelMl == null ? null : w.levelMl / w.bottleMl;
  const isCurrent = (frac) => current != null && Math.abs(current - frac) < 0.01;
  return h('div', { class: 'water' },
    h('div', { class: 'water-top' },
      bottleSvg(current ?? 0),
      h('div', { class: 'grow' },
        h('div', { class: 'protein-figure' },
          h('span', { class: 'big', text: fmtL(total) }),
          h('span', { class: 'of', text: `/ ${fmtL(target)} L` })),
        notches,
        h('p', { class: 'hint', text: left > 0 ? `あと${fmtL(left)}Lで目安です` : '今日の目安に届きました' }))),
    h('p', { class: 'level-label', text: current == null ? 'まず今のボトルの残りをタップしてください' : `ボトル（${fmtL(w.bottleMl)}L）の残りをタップ` }),
    h('div', { class: 'chips' }, BOTTLE_LEVELS.map((lv) => h('button', {
      type: 'button',
      class: isCurrent(lv.frac) ? 'chip on' : 'chip',
      'aria-pressed': isCurrent(lv.frac) ? 'true' : 'false',
      text: lv.label,
      onClick: () => setBottleLevel(lv),
    }))),
    h('div', { class: 'chips', style: { marginTop: '8px' } }, WATER_EXTRAS_ML.map((ml) => h('button', {
      type: 'button',
      class: 'chip',
      text: `+${ml}mL`,
      onClick: () => addWater(ml),
    }))),
    h('p', { class: 'hint', text: 'ボトル以外で飲んだ分は「+200mL」（コップ1杯）や「+500mL」で足せます。新しいボトルを開けたら「満タン」を押してください。' }));
}

let bottleClipSeq = 0;
function bottleSvg(frac) {
  const ns = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs) => {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  };
  const shape = 'M15 10 H25 V20 C25 24 34 26 34 32 V88 Q34 94 28 94 H12 Q6 94 6 88 V32 C6 26 15 24 15 20 Z';
  bottleClipSeq += 1;
  const clipId = `bottle-clip-${bottleClipSeq}`;
  const svg = make('svg', { viewBox: '0 0 40 96', class: 'bottle', 'aria-hidden': 'true' });
  const defs = make('defs', {});
  const clip = make('clipPath', { id: clipId });
  clip.append(make('path', { d: shape }));
  defs.append(clip);
  const top = 22;
  const bottom = 94;
  const y = bottom - clamp(frac, 0, 1) * (bottom - top);
  svg.append(defs,
    make('path', { d: shape, class: 'shell' }),
    make('rect', { x: 0, y: y.toFixed(1), width: 40, height: (bottom - y).toFixed(1), class: 'level', 'clip-path': `url(#${clipId})` }),
    make('path', { d: shape, class: 'edge' }),
    make('rect', { x: 14, y: 2, width: 12, height: 8, rx: 2, class: 'cap' }));
  return svg;
}

function setBottleLevel(lv) {
  const w = state.water;
  const before = w.levelMl;
  const after = Math.round(w.bottleMl * lv.frac);
  if (before == null || after > before) {
    // first tap, a refill or a new bottle: nothing was drunk
    w.levelMl = after;
    save();
    render();
    const message = before == null ? `ボトルの残りを${lv.label}にしました。ここから減った分を記録します` : lv.frac === 1 ? '新しいボトルにしました' : `ボトルの残りを${lv.label}にしました`;
    toast(message, { action: '取り消す', onAction: () => { state.water.levelMl = before; save(); render(); } });
    return;
  }
  if (after === before) return;
  addWater(before - after, after);
}

function addWater(ml, levelAfter = null) {
  const key = dateKey();
  const w = state.water;
  const levelBefore = w.levelMl;
  const entry = { id: uid(), date: key, at: Date.now(), ml };
  w.log.unshift(entry);
  if (levelAfter != null) w.levelMl = levelAfter;
  const checked = autoCheckWaterHabit(key);
  save();
  render();
  toast(`水 ${ml}mL を記録しました${checked ? '（水分補給にチェック）' : ''}`, {
    action: '取り消す',
    onAction: () => {
      state.water.log = state.water.log.filter((x) => x.id !== entry.id);
      state.water.levelMl = levelBefore;
      if (checked) state.habitLog[key] = { ...(state.habitLog[key] || {}), [WATER_HABIT]: false };
      save();
      render();
    },
  });
}

// reaching the day's water goal also ticks the "水分補給" check, if there is one
function autoCheckWaterHabit(key) {
  if (!state.settings.habits.includes(WATER_HABIT)) return false;
  if (waterOn(key) < waterTargetOn(key)) return false;
  const log = state.habitLog[key] || {};
  if (log[WATER_HABIT]) return false;
  state.habitLog[key] = { ...log, [WATER_HABIT]: true };
  return true;
}

/* the plate dial: a bumper plate drawn in SVG; the ring shows progress */
function plateDial({ color, big, small, progress = 0, onClick, label, spin, word }) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 300 300');
  svg.setAttribute('aria-hidden', 'true');
  const circle = (attrs) => {
    const c = document.createElementNS(ns, 'circle');
    for (const [k, v] of Object.entries(attrs)) c.setAttribute(k, String(v));
    svg.append(c);
    return c;
  };
  circle({ cx: 150, cy: 150, r: 146, fill: color });
  circle({ cx: 150, cy: 150, r: 131, fill: 'none', stroke: 'rgba(255,255,255,0.18)', 'stroke-width': 2 });
  circle({ cx: 150, cy: 150, r: 112, fill: 'rgba(0,0,0,0.22)' });
  const ringR = 138;
  const circ = 2 * Math.PI * ringR;
  circle({ cx: 150, cy: 150, r: ringR, fill: 'none', stroke: 'rgba(0,0,0,0.28)', 'stroke-width': 6 });
  const ring = circle({
    class: 'ring', cx: 150, cy: 150, r: ringR, fill: 'none', stroke: '#eceae4', 'stroke-width': 6,
    'stroke-linecap': 'round', 'stroke-dasharray': circ.toFixed(2), 'stroke-dashoffset': (circ * (1 - clamp(progress, 0, 1))).toFixed(2),
    transform: 'rotate(-90 150 150)',
  });
  for (let i = 0; i < 4; i += 1) {
    const a = (Math.PI / 2) * i + Math.PI / 4;
    circle({ cx: 150 + Math.cos(a) * 122, cy: 150 + Math.sin(a) * 122, r: 3.5, fill: 'rgba(255,255,255,0.25)' });
  }
  const bigEl = h('span', { class: word ? 'plate-big word' : 'plate-big', text: big });
  const smallEl = h('span', { class: 'plate-small', text: small });
  const el = h(onClick ? 'button' : 'div', {
    type: onClick ? 'button' : null,
    class: spin ? 'plate spin-in' : 'plate',
    'aria-label': label || null,
    onClick: onClick || null,
  }, svg, h('div', { class: 'plate-text' }, bigEl, smallEl));
  const setProgress = (p) => ring.setAttribute('stroke-dashoffset', (circ * (1 - clamp(p, 0, 1))).toFixed(2));
  return { el, bigEl, smallEl, setProgress };
}

/* ------------------------------------------------------------------ */
/* HOME                                                                */
/* ------------------------------------------------------------------ */
function homeScreen() {
  const today = dateKey();
  const frag = document.createDocumentFragment();

  if (isIos() && !isStandalone()) {
    frag.append(h('div', { class: 'sec' }, notice(
      'ホーム画面に追加して使ってください',
      'Safariの共有ボタンから「ホーム画面に追加」を選ぶと、アプリとして全画面で開けます。記録はホーム画面のアイコンから開いた時の保存場所に残ります。',
    )));
  }

  // this week
  const days = weekDates();
  let liftCount = 0;
  let runCount = 0;
  const week = h('div', { class: 'week' }, days.map((d) => {
    const key = dateKey(d);
    const lift = workoutsOn(key).length > 0;
    const run = runsOn(key).length > 0;
    if (lift) liftCount += 1;
    if (run) runCount += 1;
    const cls = ['dot', lift ? 'lift' : '', run ? 'run' : ''].join(' ').trim();
    const inner = [h('span', { class: 'dname', text: WEEKDAYS[d.getDay()] }), h('span', { class: cls, text: d.getDate() })];
    // days up to today open that day's records; days still to come cannot be tapped
    return key > today
      ? h('div', { class: 'day' }, inner)
      : h('button', { type: 'button', class: key === today ? 'day today' : 'day', 'aria-label': `${fmtDateJp(key)}の記録を見る`, onClick: () => daySheet(key) }, inner);
  }));
  frag.append(section('今週', `筋トレ ${liftCount}日、ラン ${runCount}日`, week,
    h('div', { class: 'legend' },
      h('span', null, h('i', { style: { background: 'var(--red)' } }), '筋トレ'),
      h('span', null, h('i', { style: { border: '3px solid var(--blue)', width: '12px', height: '12px', boxSizing: 'border-box' } }), 'ラン')),
    h('p', { class: 'hint', text: '日付をタップすると、その日の記録とまとめが見られます。' })));

  // protein
  frag.append(h('div', { style: domain('yellow') }, section('たんぱく質', null, proteinBlock(today), quickFoodChips())));

  // water
  frag.append(h('div', { style: domain('blue') }, section('水', trainedOn(today) ? '運動した日の目安' : 'ふだんの目安', waterBlock(today))));

  // habits
  const log = state.habitLog[today] || {};
  const habits = state.settings.habits;
  const doneCount = habits.filter((x) => log[x]).length;
  frag.append(h('div', { style: domain('green') }, section('今日のチェック', `${doneCount}/${habits.length}`,
    habits.length
      ? h('div', { class: 'list' }, habits.map((name) => {
        const on = Boolean(log[name]);
        return h('div', { class: 'row' },
          h('span', { class: 'grow title', text: name }),
          h('button', {
            type: 'button',
            class: 'check',
            'aria-pressed': on ? 'true' : 'false',
            'aria-label': `${name}を${on ? '未完了に戻す' : '完了にする'}`,
            onClick: () => toggleHabit(today, name),
          }, icon('check')));
      }))
      : h('p', { class: 'empty', text: 'チェック項目は設定から追加できます。' }))));

  // training shortcuts
  const lastWorkout = state.workouts[0];
  const lastRun = state.runs[0];
  const liftDesc = state.session
    ? `${state.session.templateName}を記録中`
    : lastWorkout ? `前回 ${fmtDateJp(lastWorkout.date)} ${lastWorkout.templateName}` : 'まだ記録がありません';
  const runDesc = state.activeRun
    ? '計測中'
    : lastRun ? `前回 ${fmtDateJp(lastRun.date)} ${lastRun.source === 'treadmill' ? 'トレッドミル' : `${fmtKm(lastRun.distanceM)}km`} ${fmtDuration(lastRun.durationSec)}` : 'まだ記録がありません';
  frag.append(section('トレーニング', null, h('div', { class: 'list' },
    h('div', { class: 'row', style: domain('red') },
      h('span', { class: 'swatch' }),
      h('div', { class: 'grow' }, h('div', { class: 'title', text: '筋トレ' }), h('div', { class: 'desc', text: liftDesc })),
      h('button', { type: 'button', class: 'btn small', text: state.session ? '続ける' : '始める', onClick: () => go('lift') })),
    h('div', { class: 'row', style: domain('blue') },
      h('span', { class: 'swatch' }),
      h('div', { class: 'grow' }, h('div', { class: 'title', text: 'ラン' }), h('div', { class: 'desc', text: runDesc })),
      h('button', { type: 'button', class: 'btn small', text: state.activeRun ? '戻る' : '走る', onClick: () => go('run') })))));

  frag.append(daySummarySection(today));

  // stand-alone timer for rests outside a logged session
  frag.append(section('タイマー', null,
    h('div', { class: 'chips' }, TIMER_PRESETS.map((sec) => h('button', {
      type: 'button',
      class: 'chip',
      text: fmtTimerLabel(sec),
      onClick: () => { unlockAudio(); startRestTimer(sec, 'タイマー'); },
    }))),
    h('p', { class: 'hint', text: 'セット間の休憩や、縄跳びなどのインターバルに使えます。' })));

  return frag;
}

function fmtTimerLabel(sec) {
  if (sec < 60) return `${sec}秒`;
  const rest = sec % 60;
  return `${Math.floor(sec / 60)}分${rest ? `${rest}秒` : ''}`;
}

/* one comment about the whole day, written by the AI when asked */
// key: the day being summarised while busy; errorKey: the day the last error belongs to
const daily = { busy: false, key: null, error: '', errorKey: null };

// the AI comment for one day, with the button to ask for it; redraw refreshes an open sheet
function dayNoteBody(key, redraw) {
  const note = state.dayNotes[key];
  const day = key === dateKey() ? '今日' : 'この日';
  const body = h('div');
  if (note) {
    const t = new Date(note.at);
    const time = `${t.getHours()}:${pad2(t.getMinutes())}`;
    body.append(h('p', { class: 'day-note', text: note.text }),
      h('p', { class: 'hint', text: dateKey(t) === key ? `${time}までの記録をまとめました` : `${fmtDateJp(dateKey(t))} ${time}にまとめました` }));
  } else {
    body.append(h('p', { class: 'hint', text: '筋トレ・ラン・食事・水・チェックをまとめて、AIがひとことコメントします。' }));
  }
  if (daily.busy && daily.key === key) {
    body.append(h('p', { class: 'hint', text: `AIが${day}の記録を見ています…` }));
  } else if (state.settings.apiKey) {
    body.append(h('div', { style: { marginTop: '10px' } },
      h('button', {
        type: 'button',
        class: note ? 'link-btn' : 'btn ghost small',
        disabled: daily.busy,
        text: note ? 'もう一度まとめる' : `${day}のまとめをもらう`,
        onClick: () => askDaySummary(key, redraw),
      })));
  } else {
    body.append(h('p', { class: 'hint', text: '設定でClaude APIのキーを入れると使えます。' }));
  }
  if (daily.error && daily.errorKey === key) body.append(h('p', { class: 'error-text', text: daily.error }));
  return body;
}

function daySummarySection(key) {
  return h('div', { style: domain('green') }, section('今日のまとめ', null, dayNoteBody(key)));
}

// one day's records and its AI comment; 前の日／次の日 also reach days outside this week
function daySheet(startKey) {
  let key = startKey;
  openSheet((sheet, close) => {
    const draw = () => {
      const today = dateKey();
      const ws = workoutsOn(key);
      const rs = runsOn(key);
      const foods = state.foods.filter((f) => f.date === key);
      const hl = state.habitLog[key] || {};
      const habits = state.settings.habits;
      const move = (days) => {
        const d = keyToDate(key);
        d.setDate(d.getDate() + days);
        key = dateKey(d);
        draw();
      };
      const none = () => h('p', { class: 'empty', text: '記録なし' });
      sheet.replaceChildren(
        h('div', { class: 'grabber' }),
        h('div', { class: 'day-nav' },
          h('button', { type: 'button', class: 'link-btn', text: '‹ 前の日', onClick: () => move(-1) }),
          h('h2', { text: key === today ? `今日 ${fmtDateJp(key)}` : fmtDateJp(key) }),
          h('button', { type: 'button', class: 'link-btn', disabled: key >= today, text: '次の日 ›', onClick: () => move(1) })),
        h('div', { class: 'field', style: domain('green') }, h('span', { text: 'この日のまとめ' }), dayNoteBody(key, draw)),
        h('div', { class: 'field' }, h('span', { text: '筋トレ' }),
          ws.length ? h('div', { class: 'list' }, ws.map((w) => h('div', { class: 'row' },
            h('div', { class: 'grow' },
              h('div', { class: 'title', text: w.templateName }),
              w.exercises.map((e) => h('div', { class: 'desc', text: `${e.name}：${setsSummary(e.sets, e)}${e.effort ? `（${EFFORT_SHORT[e.effort]}）` : ''}` })))))) : none()),
        h('div', { class: 'field' }, h('span', { text: 'ラン' }),
          rs.length ? h('div', { class: 'list' }, rs.map((r) => h('div', { class: 'row' },
            h('div', { class: 'grow' },
              h('div', { class: 'title', text: r.source === 'treadmill' ? `トレッドミル ${fmtDuration(r.durationSec)}・約${fmtKm(r.distanceM)}km` : `${fmtKm(r.distanceM)}km ${fmtDuration(r.durationSec)}` }),
              h('div', {
                class: 'desc',
                text: r.source === 'treadmill'
                  ? (r.segments || []).map(segmentText).join('、')
                  : `${fmtPace(r.distanceM ? r.durationSec / (r.distanceM / 1000) : NaN)}/km${r.source === 'manual' ? '（手入力）' : ''}`,
              }))))) : none()),
        h('div', { class: 'field' }, h('span', { text: `食事（たんぱく質 ${fmtNum(proteinOn(key))}g／目標${fmtNum(state.settings.proteinTargetG)}g）` }),
          foods.length ? h('div', { class: 'list' }, foods.map((f) => h('div', { class: 'row' },
            h('div', { class: 'grow' },
              h('div', { class: 'title', text: f.label }),
              h('div', { class: 'desc', text: `たんぱく質${fmtNum(f.proteinG)}g${f.kcal ? `・約${Math.round(f.kcal)}kcal` : ''}` }))))) : none()),
        h('div', { class: 'field' }, h('span', { text: '水' }), h('p', { class: 'day-water', text: `${fmtL(waterOn(key))}L（目安${fmtL(waterTargetOn(key))}L）` })),
        habits.length ? h('div', { class: 'field' }, h('span', { text: '毎日のチェック' }),
          h('div', { class: 'chips' }, habits.map((x) => h('span', { class: hl[x] ? 'chip on' : 'chip', text: hl[x] ? `✓ ${x}` : x })))) : null,
        h('div', { class: 'sheet-actions' }, h('button', { type: 'button', class: 'btn quiet', text: '閉じる', onClick: close })));
    };
    draw();
  });
}

// everything recorded on one day, in plain lines for the AI
function dayRecordText(key) {
  const lines = [];
  for (const w of workoutsOn(key)) {
    lines.push(`- 筋トレ「${w.templateName}」`);
    for (const e of w.exercises) {
      const prog = progressionFor(e.name);
      lines.push(`  - ${e.name}: ${setsSummary(e.sets, e)}${e.effort ? `（最後のセット: ${EFFORT_SHORT[e.effort]}）` : ''}${prog?.short ? `｜アプリの判定: ${prog.short}` : ''}`);
    }
  }
  if (key === dateKey() && state.session) lines.push(`- 筋トレ「${state.session.templateName}」を記録中（まだ保存していない）`);
  for (const r of runsOn(key)) {
    lines.push(r.source === 'treadmill'
      ? `- トレッドミル ${fmtDuration(r.durationSec)}: ${(r.segments || []).map(segmentText).join('、')}（距離は計算で約${fmtKm(r.distanceM)}km）`
      : `- ラン ${fmtKm(r.distanceM)}km ${fmtDuration(r.durationSec)}（${fmtPace(r.distanceM ? r.durationSec / (r.distanceM / 1000) : NaN)}/km）`);
  }
  if (!workoutsOn(key).length && !runsOn(key).length) lines.push('- 運動の記録なし');
  // the week so far (Monday to this day), so the comment can talk about the distance
  const weekRuns = weekDates(keyToDate(key)).map((d) => dateKey(d)).filter((k) => k <= key).flatMap((k) => runsOn(k));
  if (weekRuns.length) lines.push(`- 今週（月曜から）のラン・トレッドミル: ${weekRuns.length}回、合計約${fmtKm(weekRuns.reduce((sum, r) => sum + (Number(r.distanceM) || 0), 0))}km`);
  const foods = state.foods.filter((f) => f.date === key);
  lines.push(foods.length
    ? `- 食事: ${foods.map((f) => `${f.label}（たんぱく質${fmtNum(f.proteinG)}g${f.kcal ? `・約${Math.round(f.kcal)}kcal` : ''}）`).join('、')}`
    : '- 食事の記録なし');
  lines.push(`- たんぱく質: ${fmtNum(proteinOn(key))}g（目標${fmtNum(state.settings.proteinTargetG)}g）`);
  lines.push(`- 水: ${fmtL(waterOn(key))}L（目安${fmtL(waterTargetOn(key))}L）`);
  const hl = state.habitLog[key] || {};
  const habits = state.settings.habits;
  if (habits.length) lines.push(`- 毎日のチェック: できた ${habits.filter((x) => hl[x]).join('、') || 'なし'}／まだ ${habits.filter((x) => !hl[x]).join('、') || 'なし'}`);
  return lines.join('\n');
}

async function askDaySummary(key = dateKey(), redraw) {
  if (daily.busy) return;
  const day = key === dateKey() ? '今日' : 'この日';
  daily.busy = true;
  daily.key = key;
  daily.error = '';
  daily.errorKey = null;
  rerenderKeepScroll();
  if (redraw) redraw();
  try {
    const text = await callClaude({
      model: state.settings.chatModel,
      // thinking counts toward this limit
      maxTokens: 4000,
      system: 'あなたはこのユーザー専属のトレーニングコーチです。1日分の記録を見て、日本語でまとめのコメントを書きます。最初にその日にやったことを一言でまとめます。運動した日は、運動の量（筋トレの種目とセット数、ランやトレッドミルの距離と時間、今週の合計距離）に必ず触れます。次によかった点を記録の数字を使って1〜2個、気になる点や次に向けたひとこと（たんぱく質や水が目標に届いていない、休養など）を1〜2個書き、最後に1日全体を見た感想をひとこと添えます。トレッドミルの距離は速度×時間から計算した値なので「約」をつけます。記録にないことは書かず、推測するときは推測だと書きます。医学的な診断はしません。見出しや箇条書きは使わず、3段落・全体で300字くらいにします。',
      messages: [{ role: 'user', content: `# ${day}（${fmtDateJp(key)}）の記録\n${dayRecordText(key)}\n\n# 参考：この日までの7日間\n${buildContext(keyToDate(key))}` }],
    });
    if (!text || !text.trim()) throw new Error('まとめが空でした。もう一度試してください。');
    state.dayNotes[key] = { text: text.trim(), at: Date.now() };
    // keep the last 60 days
    const keys = Object.keys(state.dayNotes).sort();
    keys.slice(0, Math.max(0, keys.length - 60)).forEach((k) => { delete state.dayNotes[k]; });
    save();
  } catch (e) {
    daily.error = e.message;
    daily.errorKey = key;
  }
  daily.busy = false;
  daily.key = null;
  rerenderKeepScroll();
  if (redraw) redraw();
}

function toggleHabit(key, name) {
  const log = { ...(state.habitLog[key] || {}) };
  log[name] = !log[name];
  state.habitLog[key] = log;
  save();
  render();
  if (log[name]) {
    const btn = [...screenEl.querySelectorAll('.check')].find((b) => b.getAttribute('aria-label')?.startsWith(name));
    btn?.classList.add('pop');
  }
}

/* ------------------------------------------------------------------ */
/* STRENGTH                                                            */
/* ------------------------------------------------------------------ */
function liftScreen() {
  return state.session ? sessionScreen() : menuScreen();
}

function menuScreen() {
  const frag = document.createDocumentFragment();
  frag.append(section('メニューを選ぶ', null,
    h('div', { class: 'list' }, state.templates.map((t) => {
      const setCount = t.exercises.reduce((s, e) => s + (Number(e.sets) || 0), 0);
      return h('div', { class: 'row' },
        h('div', { class: 'grow' },
          h('div', { class: 'title', text: t.name }),
          h('div', { class: 'desc', text: t.exercises.length ? `${t.exercises.map((e) => e.name).join('、')}（${setCount}セット）` : '種目はその場で追加できます' })),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': `${t.name}を編集`, onClick: () => editTemplateSheet(t) }, icon('edit')),
        h('button', { type: 'button', class: 'btn small', text: '始める', onClick: () => startSession(t) }));
    })),
    h('div', { style: { marginTop: '12px' } },
      h('button', { type: 'button', class: 'btn ghost small', onClick: () => editTemplateSheet(null) }, icon('plus'), 'メニューを作る'))));

  frag.append(recordsSection());

  const recent = state.workouts.slice(0, 12);
  frag.append(section('これまでの記録', recent.length ? `${state.workouts.length}回` : null,
    recent.length
      ? h('div', { class: 'list' }, recent.map((w) => {
        const sets = w.exercises.reduce((s, e) => s + e.sets.length, 0);
        return h('button', {
          type: 'button',
          class: 'row',
          style: { width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--ink-3)', textAlign: 'left', color: 'inherit', padding: '13px 0' },
          onClick: () => workoutDetailSheet(w),
        },
        h('div', { class: 'grow' },
          h('div', { class: 'title', text: `${fmtDateJp(w.date)} ${w.templateName}` }),
          h('div', { class: 'desc', text: w.exercises.map((e) => e.name).join('、') })),
        h('span', { class: 'figure', text: `${sets}セット` }));
      }))
      : h('p', { class: 'empty', text: 'メニューを選んで「始める」を押すと、ここに記録が残ります。' })));
  return frag;
}

function startSession(template) {
  const exercises = template.exercises.map((e) => buildExercise(e.name, e.sets, e.weightKg, e.reps));
  state.session = { templateId: template.id, templateName: template.name, startedAt: Date.now(), exercises };
  save();
  render();
  template.exercises.forEach((e) => classifyExercise(e.name));
}

function buildExercise(name, setCount, weightKg, reps, bodyweight) {
  const prev = previousSetsFor(name);
  const bw = bodyweight ?? (prev ? prev.bodyweight : isBodyweightName(name));
  const count = Math.max(1, Number(setCount) || (prev ? prev.sets.length : 3));
  const sets = Array.from({ length: count }, (_, i) => {
    const p = prev?.sets[i] || prev?.sets[prev.sets.length - 1];
    return {
      weightKg: p ? p.weightKg : Number(weightKg) || 0,
      reps: p ? p.reps : Number(reps) || 0,
      done: false,
    };
  });
  return { name, sets, bodyweight: bw };
}

function sessionScreen() {
  const s = state.session;
  const total = s.exercises.reduce((n, e) => n + e.sets.length, 0);
  const done = s.exercises.reduce((n, e) => n + e.sets.filter((x) => x.done).length, 0);
  const frag = document.createDocumentFragment();

  frag.append(h('div', { class: 'sec', style: { marginTop: '4px' } },
    h('div', { class: 'sec-head' },
      h('h2', { text: `完了 ${done}/${total}セット` }),
      h('button', {
        type: 'button',
        class: 'link-btn',
        text: `休憩タイマー ${fmtClock(state.settings.restSec)}`,
        onClick: () => { unlockAudio(); startRestTimer(state.settings.restSec, '休憩', { compact: true }); },
      }))));

  const bodyWeight = Number(state.settings.bodyWeightKg) || 0;
  s.exercises.forEach((ex, ei) => {
    const prev = previousSetsFor(ex.name);
    const bw = isBw(ex);
    // the gym's next weight for this equipment, e.g. 10kg → 12kg for dumbbells
    const step = stepFor(ex.name);
    const block = h('div', { class: 'exercise' },
      h('div', { class: 'exercise-head' },
        h('h3', { text: ex.name }),
        bw ? h('button', { type: 'button', class: 'link-btn', text: `体重 ${fmtNum(bodyWeight)}kg`, onClick: editBodyWeightSheet }) : null),
      h('button', { type: 'button', class: 'ex-profile', text: profileLine(ex.name), onClick: () => exerciseSheet(ex.name) }),
      h('p', { class: 'prev', text: prev ? `前回 ${fmtDateJp(prev.date)}：${setsSummary(prev.sets, prev)}` : '初めての種目です' }));
    const prog = prev ? progressionFor(ex.name) : null;
    if (prog && (prog.level === 'up' || prog.level === 'down')) {
      block.append(h('div', { class: 'prog-hint' },
        h('span', { text: prog.hint }),
        h('button', { type: 'button', class: 'link-btn', text: `${weightLabel(prog.nextKg, bw)}にする`, onClick: () => updateSet(ei, 0, { weightKg: prog.nextKg }) })));
    } else if (prog?.hint) {
      block.append(h('p', { class: 'prog-hint', text: prog.hint }));
    }
    ex.sets.forEach((set, si) => {
      const minus = () => updateSet(ei, si, { weightKg: Math.max(bw ? -bodyWeight : 0, Math.round((set.weightKg - step) * 10) / 10) });
      const plus = () => updateSet(ei, si, { weightKg: Math.round((set.weightKg + step) * 10) / 10 });
      // tapping the number opens the keyboard, so 70kg does not take 28 taps
      const typeWeight = () => numberInputSheet({
        title: `${ex.name} ${si + 1}セット目の${bw ? '加重' : '重さ'}`,
        label: bw ? '重さ（kg）0なら自重だけ' : '重さ（kg）',
        value: set.weightKg,
        signed: bw,
        onSave: (v) => updateSet(ei, si, { weightKg: Math.max(bw ? -bodyWeight : 0, v) }),
      });
      const typeReps = () => numberInputSheet({
        title: `${ex.name} ${si + 1}セット目の回数`,
        label: '回数',
        value: set.reps,
        integer: true,
        onSave: (v) => updateSet(ei, si, { reps: Math.max(0, Math.round(v)) }),
      });
      block.append(h('div', { class: set.done ? 'set done' : 'set' },
        h('span', { class: 'idx', text: si + 1 }),
        bw
          ? stepper(set.weightKg ? fmtAdded(set.weightKg).replace('kg', '') : '自重', set.weightKg ? 'kg' : '', minus, plus, `${ex.name} ${si + 1}セット目の加重`, typeWeight)
          : stepper(fmtNum(set.weightKg), 'kg', minus, plus, `${ex.name} ${si + 1}セット目の重さ`, typeWeight),
        stepper(String(set.reps), '回', () => updateSet(ei, si, { reps: Math.max(0, set.reps - 1) }), () => updateSet(ei, si, { reps: set.reps + 1 }), `${ex.name} ${si + 1}セット目の回数`, typeReps),
        h('button', {
          type: 'button',
          class: 'check',
          style: domain('red'),
          'aria-pressed': set.done ? 'true' : 'false',
          'aria-label': `${si + 1}セット目を${set.done ? '未完了に戻す' : '完了にする'}`,
          onClick: (e) => toggleSet(ei, si, e.currentTarget),
        }, icon('check'))));
    });
    // how hard the last set was; used to judge when to add weight
    if (ex.sets.length && ex.sets[ex.sets.length - 1].done) {
      block.append(h('div', { class: 'effort' },
        h('span', { class: 'effort-label', text: '最後のセットのきつさ' }),
        h('div', { class: 'chips' }, Object.entries(EFFORT_LABEL).map(([key, text]) => h('button', {
          type: 'button',
          class: ex.effort === key ? 'chip on' : 'chip',
          'aria-pressed': ex.effort === key ? 'true' : 'false',
          text,
          onClick: () => setEffort(ei, key),
        })))));
    }
    block.append(h('div', { class: 'exercise-foot' },
      h('button', { type: 'button', class: 'link-btn', text: 'セットを追加', onClick: () => addSet(ei) }),
      ex.sets.length > 1 ? h('button', { type: 'button', class: 'link-btn', text: '最後のセットを消す', onClick: () => removeLastSet(ei) }) : null,
      h('button', { type: 'button', class: 'link-btn', text: '種目を外す', onClick: () => removeExercise(ei) }),
      h('button', { type: 'button', class: 'link-btn', text: bw ? '重さで記録する' : '自重で記録する', onClick: () => toggleBodyweight(ei) })));
    frag.append(block);
  });

  // quick add, with name suggestions from the first letter
  const input = h('input', { type: 'text', placeholder: '例：ラットプル 40キロ 12回 3セット', 'aria-label': '種目を文字で追加', enterkeyhint: 'done' });
  const err = h('p', { class: 'error-text', hidden: true });
  const addBtn = h('button', { type: 'button', class: 'btn small', text: '追加' });
  const suggestLabel = h('p', { class: 'hint' });
  const suggestBox = h('div', { class: 'chips suggest' });
  const inSession = () => state.session.exercises.map((e) => e.name);
  const addByName = (name) => {
    const text = normalizeDigits(input.value);
    const firstNum = text.search(/\d/);
    if (firstNum >= 0) {
      // keep the numbers typed after the name, e.g. "ラットプル 40キロ"
      input.value = `${name} ${text.slice(firstNum)}`;
      submit();
      return;
    }
    state.session.exercises.push(buildExercise(name, 0, 0, 0));
    save();
    rerenderKeepScroll();
    toast(`${name}を追加しました`);
    classifyExercise(name);
  };
  const drawSuggest = () => {
    const query = input.value.trim();
    const names = query ? suggestExercises(query, inSession()) : recordedExerciseNames().filter((n) => !inSession().includes(n)).slice(0, 6);
    if (names.length) suggestLabel.textContent = query ? '候補（タップで追加）' : '最近の種目（タップで追加）';
    else suggestLabel.textContent = query ? '候補なし。「追加」で新しい種目にできます' : '1文字入れると候補が出ます';
    suggestBox.replaceChildren(...names.map((name) => h('button', { type: 'button', class: 'chip', text: name, onClick: () => addByName(name) })));
  };
  input.addEventListener('input', drawSuggest);
  const submit = async () => {
    const text = input.value.trim();
    if (!text) return;
    err.hidden = true;
    // a name alone (no numbers or units) is added as it is, without asking the AI
    if (!/\d|キロ|kg|㎏|回|セット|レップ/i.test(normalizeDigits(text))) {
      addByName(text);
      return;
    }
    let parsed = parseWorkoutText(text);
    if (!parsed && state.settings.apiKey) {
      addBtn.disabled = true;
      addBtn.textContent = '解析中';
      try {
        parsed = await aiParseWorkout(text);
      } catch (e) {
        err.textContent = e.message;
        err.hidden = false;
      }
      addBtn.disabled = false;
      addBtn.textContent = '追加';
    }
    if (!parsed) {
      if (err.hidden) {
        err.textContent = '「種目名 重さ 回数」の順で入力してください。例：ベンチプレス 60キロ 10回';
        err.hidden = false;
      }
      return;
    }
    const ex = buildExercise(parsed.name, parsed.sets, parsed.weightKg, parsed.reps);
    if (parsed.weightKg || parsed.reps) {
      ex.sets = ex.sets.map((x) => ({ ...x, weightKg: parsed.weightKg || x.weightKg, reps: parsed.reps || x.reps }));
    }
    state.session.exercises.push(ex);
    save();
    render();
    toast(`${parsed.name}を追加しました`);
    classifyExercise(parsed.name);
  };
  addBtn.addEventListener('click', submit);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
  drawSuggest();
  // the suggestions sit above the box, so the iPhone keyboard does not cover them
  frag.append(section('種目を追加', null,
    suggestLabel,
    suggestBox,
    h('div', { class: 'quick-add' }, input, addBtn),
    err,
    h('p', { class: 'hint', text: 'キーボードのマイクで話して入力しても大丈夫です。' })));

  frag.append(h('div', { class: 'sec', style: { display: 'grid', gap: '10px' } },
    h('button', { type: 'button', class: 'btn wide', style: domain('red'), text: '保存して終える', onClick: finishSession }),
    h('button', {
      type: 'button',
      class: 'btn ghost wide',
      text: '記録しないで終える',
      onClick: () => confirmSheet({
        title: '記録しないで終えますか？',
        body: '今回入力した内容は保存されません。',
        confirmLabel: '記録しないで終える',
        danger: true,
        onConfirm: () => { state.session = null; save(); render(); },
      }),
    })));
  return frag;
}

function stepper(valueText, unit, onMinus, onPlus, label, onTap) {
  const val = onTap
    ? h('button', { type: 'button', class: 'val', 'aria-label': `${label}を入力`, onClick: onTap }, valueText, h('small', { text: unit }))
    : h('span', { class: 'val' }, valueText, h('small', { text: unit }));
  return h('div', { class: 'stepper', role: 'group', 'aria-label': label },
    h('button', { type: 'button', 'aria-label': `${label}を減らす`, text: '−', onClick: onMinus }),
    val,
    h('button', { type: 'button', 'aria-label': `${label}を増やす`, text: '+', onClick: onPlus }));
}

function updateSet(ei, si, patch) {
  const sets = state.session.exercises[ei].sets;
  Object.assign(sets[si], patch);
  if ('weightKg' in patch) {
    if (si === 0) {
      // the first set's weight carries over to later sets that were not changed by hand
      sets.slice(1).forEach((s) => { if (!s.weightSet && !s.done) s.weightKg = patch.weightKg; });
    } else {
      sets[si].weightSet = true;
    }
  }
  save();
  rerenderKeepScroll();
}

function numberInputSheet({ title, label, value, integer, signed, onSave }) {
  // signed: bodyweight sets, where minus means assisted; the iPhone number pad has no minus key
  let negative = Boolean(signed) && value < 0;
  const input = h('input', { type: 'text', inputmode: integer ? 'numeric' : 'decimal', value: String(signed ? Math.abs(value) : value), 'aria-label': label, enterkeyhint: 'done', autocomplete: 'off' });
  let closeSheet = null;
  const err = h('p', { class: 'error-text', hidden: true });
  const signChips = signed ? h('div', { class: 'chips' }) : null;
  const drawSign = () => signChips.replaceChildren(...[['加重（＋）', false], ['アシスト（−）', true]].map(([text, neg]) => h('button', {
    type: 'button',
    class: neg === negative ? 'chip on' : 'chip',
    'aria-pressed': neg === negative ? 'true' : 'false',
    text,
    onMousedown: (e) => e.preventDefault(),
    onClick: () => {
      negative = neg;
      drawSign();
      input.focus();
    },
  })));
  if (signed) drawSign();
  const commit = () => {
    let v = parseFloat(normalizeDigits(input.value).replace('−', '-'));
    if (!Number.isFinite(v)) {
      err.textContent = '数字を入れてください。';
      err.hidden = false;
      return;
    }
    if (signed) v = negative ? -Math.abs(v) : Math.abs(v);
    closeSheet();
    onSave(Math.round(v * 10) / 10);
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
  closeSheet = openSheet((sheet, close) => {
    sheet.append(
      h('h2', { text: title }),
      signChips,
      h('label', { class: 'field' }, h('span', { text: label }), input),
      err,
      h('div', { class: 'sheet-actions' },
        h('button', { type: 'button', class: 'btn ghost', text: 'やめる', onClick: close }),
        h('button', { type: 'button', class: 'btn', style: domain('red'), text: '決定', onClick: commit })));
  });
  // still inside the tap, so the iPhone keyboard opens right away
  input.focus();
  input.setSelectionRange(0, input.value.length);
}

function toggleSet(ei, si, btn) {
  unlockAudio();
  const set = state.session.exercises[ei].sets[si];
  set.done = !set.done;
  save();
  rerenderKeepScroll();
  if (set.done) {
    btn?.classList.add('pop');
    if (state.settings.autoRest) {
      const ex = state.session.exercises[ei];
      startRestTimer(state.settings.restSec, `${ex.name} ${si + 1}セット目 完了`, { compact: true });
    }
  }
}

function addSet(ei) {
  const sets = state.session.exercises[ei].sets;
  const last = sets[sets.length - 1] || { weightKg: 0, reps: 0 };
  sets.push({ weightKg: last.weightKg, reps: last.reps, done: false });
  // the effort was for the old last set
  delete state.session.exercises[ei].effort;
  save();
  rerenderKeepScroll();
}

function setEffort(ei, effort) {
  const ex = state.session.exercises[ei];
  ex.effort = ex.effort === effort ? null : effort;
  save();
  rerenderKeepScroll();
}

function removeLastSet(ei) {
  state.session.exercises[ei].sets.pop();
  save();
  rerenderKeepScroll();
}

function toggleBodyweight(ei) {
  const ex = state.session.exercises[ei];
  ex.bodyweight = !isBw(ex);
  // the weight changes meaning (extra weight vs. the whole weight), so start again from zero
  ex.sets.forEach((s) => {
    s.weightKg = 0;
    delete s.weightSet;
  });
  save();
  rerenderKeepScroll();
  toast(ex.bodyweight ?`${ex.name}を自重で記録します` : `${ex.name}を重さで記録します`);
}

function editBodyWeightSheet() {
  openSheet((sheet, close) => {
    const input = h('input', { type: 'number', inputmode: 'decimal', step: '0.1', value: state.settings.bodyWeightKg });
    const err = h('p', { class: 'error-text', hidden: true });
    sheet.append(
      h('h2', { text: '体重を入れる' }),
      h('p', { class: 'hint', text: '自重の種目は、この体重と回数で記録します。設定の体重も同じ値になります。' }),
      h('label', { class: 'field' }, h('span', { text: '体重（kg）' }), input),
      err,
      h('div', { class: 'sheet-actions' },
        h('button', { type: 'button', class: 'btn ghost', text: 'やめる', onClick: close }),
        h('button', {
          type: 'button',
          class: 'btn',
          style: domain('red'),
          text: '保存する',
          onClick: () => {
            const kg = parseFloat(normalizeDigits(input.value));
            if (!(kg >= 20 && kg <= 300)) {
              err.textContent = '体重は20〜300kgの間で入れてください。';
              err.hidden = false;
              return;
            }
            state.settings.bodyWeightKg = Math.round(kg * 10) / 10;
            save();
            close();
            rerenderKeepScroll();
            toast('体重を保存しました');
          },
        })),
    );
  });
}

function removeExercise(ei) {
  const name = state.session.exercises[ei].name;
  confirmSheet({
    title: `${name}を外しますか？`,
    body: '今回のトレーニングから外れます。メニュー自体は変わりません。',
    confirmLabel: '外す',
    danger: true,
    onConfirm: () => { state.session.exercises.splice(ei, 1); save(); rerenderKeepScroll(); },
  });
}

function rerenderKeepScroll() {
  const y = screenEl.scrollTop;
  render();
  screenEl.scrollTop = y;
}

function finishSession() {
  const bodyWeight = Number(state.settings.bodyWeightKg) || 0;
  const exercises = state.session.exercises
    .map((e) => {
      const sets = e.sets.filter((x) => x.done).map(({ weightKg, reps }) => ({ weightKg, reps }));
      const effort = e.effort && e.sets[e.sets.length - 1]?.done ? { effort: e.effort } : {};
      // body weight is kept with the record, since it changes over time
      return isBw(e) ? { name: e.name, bodyweight: true, bodyWeightKg: bodyWeight, sets, ...effort } : { name: e.name, sets, ...effort };
    })
    .filter((e) => e.sets.length);
  if (!exercises.length) {
    toast('完了にしたセットがありません。各セットの右の丸を押してから保存してください。', { duration: 4500 });
    return;
  }
  state.workouts.unshift({ id: uid(), date: dateKey(new Date(state.session.startedAt)), templateName: state.session.templateName, exercises, savedAt: Date.now() });
  state.session = null;
  save();
  render();
  toast('筋トレを保存しました');
}

/* "ラットプル 40キロ 12回 3セット" → { name, weightKg, reps, sets } */
function parseWorkoutText(text) {
  const t = normalizeDigits(text).trim();
  const w = t.match(/(\d+(?:\.\d+)?)\s*(?:kg|キロ|㎏)/i);
  const r = t.match(/(\d+)\s*(?:回|reps?|レップ)/i);
  const s = t.match(/(\d+)\s*(?:セット|sets?)/i);
  const firstNum = t.search(/\d/);
  let name = (firstNum >= 0 ? t.slice(0, firstNum) : t).trim();
  name = name.replace(/[、,を　\s]+$/u, '').trim();
  if (!name || (!w && !r)) return null;
  return {
    name,
    weightKg: w ? parseFloat(w[1]) : 0,
    reps: r ? parseInt(r[1], 10) : 0,
    sets: s ? clamp(parseInt(s[1], 10), 1, 20) : 0,
  };
}

function workoutDetailSheet(w) {
  openSheet((sheet, close) => {
    sheet.append(
      h('h2', { text: `${fmtDateJp(w.date)} ${w.templateName}` }),
      h('div', { class: 'list', style: { marginTop: '10px' } }, w.exercises.map((e) => h('div', { class: 'row' },
        h('div', { class: 'grow' }, h('div', { class: 'title', text: e.name }), h('div', { class: 'desc', text: setsSummary(e.sets, e) })),
        h('span', { class: 'figure', text: `${e.sets.length}セット` })))),
      h('div', { class: 'sheet-actions' },
        h('button', {
          type: 'button',
          class: 'btn danger',
          text: 'この記録を消す',
          onClick: () => {
            close();
            confirmSheet({
              title: 'この記録を消しますか？',
              body: '消した記録は元に戻せません。',
              confirmLabel: '消す',
              danger: true,
              onConfirm: () => { state.workouts = state.workouts.filter((x) => x.id !== w.id); save(); render(); },
            });
          },
        }),
        h('button', { type: 'button', class: 'btn quiet', text: '閉じる', onClick: close })),
    );
  });
}

function editTemplateSheet(template) {
  const draft = template
    ? JSON.parse(JSON.stringify(template))
    : { id: uid(), name: '', exercises: [] };
  openSheet((sheet, close) => {
    const nameInput = h('input', { type: 'text', value: draft.name, placeholder: '例：前腕の日' });
    const listEl = h('div');
    const err = h('p', { class: 'error-text', hidden: true });

    const drawList = () => {
      listEl.replaceChildren(...draft.exercises.map((e, i) => h('div', { class: 'exercise' },
        h('label', { class: 'field' }, h('span', { text: `種目${i + 1}` }),
          h('input', { type: 'text', value: e.name, placeholder: '種目名', onInput: (ev) => { e.name = ev.target.value; } })),
        h('div', { class: 'field-row', style: { gridTemplateColumns: '1fr 1fr 1fr' } },
          h('label', { class: 'field' }, h('span', { text: '重さ(kg)' }),
            h('input', { type: 'number', inputmode: 'decimal', step: '0.5', min: '0', value: e.weightKg, onInput: (ev) => { e.weightKg = parseFloat(ev.target.value) || 0; } })),
          h('label', { class: 'field' }, h('span', { text: '回数' }),
            h('input', { type: 'number', inputmode: 'numeric', min: '0', value: e.reps, onInput: (ev) => { e.reps = parseInt(ev.target.value, 10) || 0; } })),
          h('label', { class: 'field' }, h('span', { text: 'セット' }),
            h('input', { type: 'number', inputmode: 'numeric', min: '1', value: e.sets, onInput: (ev) => { e.sets = parseInt(ev.target.value, 10) || 1; } }))),
        h('div', { class: 'exercise-foot' },
          i > 0 ? h('button', { type: 'button', class: 'link-btn', text: '上へ', onClick: () => { [draft.exercises[i - 1], draft.exercises[i]] = [draft.exercises[i], draft.exercises[i - 1]]; drawList(); } }) : null,
          h('button', { type: 'button', class: 'link-btn', text: 'この種目を消す', onClick: () => { draft.exercises.splice(i, 1); drawList(); } })))));
    };
    drawList();

    sheet.append(
      h('h2', { text: template ? 'メニューを編集' : 'メニューを作る' }),
      h('label', { class: 'field' }, h('span', { text: 'メニューの名前' }), nameInput),
      listEl,
      h('div', { style: { marginTop: '12px' } },
        h('button', {
          type: 'button',
          class: 'btn ghost small',
          onClick: () => { draft.exercises.push({ name: '', weightKg: 0, reps: 10, sets: 3 }); drawList(); },
        }, icon('plus'), '種目を追加')),
      err,
      h('div', { class: 'sheet-actions' },
        template ? h('button', {
          type: 'button',
          class: 'btn danger',
          text: '消す',
          onClick: () => {
            close();
            confirmSheet({
              title: `${template.name}を消しますか？`,
              body: 'これまでの筋トレの記録は消えません。',
              confirmLabel: '消す',
              danger: true,
              onConfirm: () => { state.templates = state.templates.filter((t) => t.id !== template.id); save(); render(); },
            });
          },
        }) : null,
        h('button', {
          type: 'button',
          class: 'btn',
          style: domain('red'),
          text: '保存する',
          onClick: () => {
            draft.name = nameInput.value.trim();
            draft.exercises = draft.exercises.filter((e) => e.name.trim()).map((e) => ({ ...e, name: e.name.trim() }));
            if (!draft.name) {
              err.textContent = 'メニューの名前を入れてください。';
              err.hidden = false;
              return;
            }
            const idx = state.templates.findIndex((t) => t.id === draft.id);
            if (idx >= 0) state.templates[idx] = draft;
            else state.templates.push(draft);
            save();
            close();
            render();
            toast('メニューを保存しました');
          },
        })),
    );
  });
}

/* ------------------------------------------------------------------ */
/* EXERCISE LIBRARY: body parts, latest records, when to add weight     */
/* ------------------------------------------------------------------ */
const PARTS = ['肩', '腕', '胸', '背', '脚', '腹', 'その他'];
const MAIN_PARTS = ['肩', '腕', '胸', '背'];
const KIND_LABEL = { compound: '多関節', isolation: '単関節' };
const EQUIP_LABEL = { barbell: 'バーベル', dumbbell: 'ダンベル', machine: 'マシン', cable: 'ケーブル', bodyweight: '自重', other: 'その他' };
const SOURCE_LABEL = { table: '内蔵の種目表', ai: 'AIの判定', user: '自分で設定', guess: '名前から推測' };
const GOAL_LABEL = { hypertrophy: '筋肥大', strength: '筋力', both: '両方' };
const EFFORT_LABEL = { easy: '余裕（あと3回以上）', ok: 'ちょうど（あと1〜2回）', max: '限界（0回）' };
const EFFORT_SHORT = { easy: '余裕あり', ok: 'あと1〜2回', max: '限界' };

// starting rep ranges per goal; "small" is for small muscles moved with light weights (forearms, side delts, calves, abs)
const REP_RANGES = {
  hypertrophy: { compound: [8, 12], isolation: [10, 15], small: [12, 20] },
  strength: { compound: [3, 6], isolation: [6, 10], small: [8, 12] },
  both: { compound: [6, 10], isolation: [8, 12], small: [10, 15] },
};
// smallest weight jump by equipment; dumbbells come from the settings
const EQUIP_STEP = { barbell: 2.5, machine: 5, cable: 5, bodyweight: 2.5 };

// built-in exercises: part, multi-joint (c) or single-joint (i), equipment, main muscles
const COMMON_EXERCISES = [
  ['ベンチプレス', '胸', 'c', 'barbell', '大胸筋・上腕三頭筋・三角筋前部'],
  ['インクラインベンチプレス', '胸', 'c', 'barbell', '大胸筋上部・三角筋前部・上腕三頭筋'],
  ['ダンベルプレス', '胸', 'c', 'dumbbell', '大胸筋・上腕三頭筋・三角筋前部'],
  ['インクラインダンベルプレス', '胸', 'c', 'dumbbell', '大胸筋上部・三角筋前部'],
  ['ダンベルフライ', '胸', 'i', 'dumbbell', '大胸筋'],
  ['チェストプレス', '胸', 'c', 'machine', '大胸筋・上腕三頭筋'],
  ['ペックフライ', '胸', 'i', 'machine', '大胸筋'],
  ['ケーブルクロスオーバー', '胸', 'i', 'cable', '大胸筋'],
  ['ディップス', '胸', 'c', 'bodyweight', '大胸筋下部・上腕三頭筋'],
  ['腕立て伏せ', '胸', 'c', 'bodyweight', '大胸筋・上腕三頭筋', { reading: 'うでたてふせ' }],
  ['ラットプルダウン', '背', 'c', 'machine', '広背筋・上腕二頭筋'],
  ['懸垂', '背', 'c', 'bodyweight', '広背筋・上腕二頭筋', { reading: 'けんすい' }],
  ['チンニング', '背', 'c', 'bodyweight', '広背筋・上腕二頭筋'],
  ['ベントオーバーロウ', '背', 'c', 'barbell', '広背筋・僧帽筋・菱形筋'],
  ['ワンハンドロウ', '背', 'c', 'dumbbell', '広背筋・僧帽筋'],
  ['シーテッドロウ', '背', 'c', 'machine', '広背筋・僧帽筋・菱形筋'],
  ['ケーブルロウ', '背', 'c', 'cable', '広背筋・僧帽筋・菱形筋'],
  ['デッドリフト', '背', 'c', 'barbell', '脊柱起立筋・大殿筋・ハムストリングス'],
  ['バックエクステンション', '背', 'i', 'other', '脊柱起立筋'],
  ['シュラッグ', '背', 'i', 'dumbbell', '僧帽筋'],
  ['ショルダープレス', '肩', 'c', 'machine', '三角筋・上腕三頭筋'],
  ['ダンベルショルダープレス', '肩', 'c', 'dumbbell', '三角筋・上腕三頭筋'],
  ['サイドレイズ', '肩', 'i', 'dumbbell', '三角筋中部', { small: true }],
  ['フロントレイズ', '肩', 'i', 'dumbbell', '三角筋前部', { small: true }],
  ['リアレイズ', '肩', 'i', 'dumbbell', '三角筋後部', { small: true }],
  ['アップライトロウ', '肩', 'c', 'barbell', '三角筋・僧帽筋'],
  ['フェイスプル', '肩', 'i', 'cable', '三角筋後部・僧帽筋', { small: true }],
  ['バーベルカール', '腕', 'i', 'barbell', '上腕二頭筋'],
  ['ダンベルカール', '腕', 'i', 'dumbbell', '上腕二頭筋'],
  ['ハンマーカール', '腕', 'i', 'dumbbell', '腕橈骨筋・上腕筋'],
  ['インクラインカール', '腕', 'i', 'dumbbell', '上腕二頭筋'],
  ['プリーチャーカール', '腕', 'i', 'barbell', '上腕二頭筋'],
  ['トライセプスプレスダウン', '腕', 'i', 'cable', '上腕三頭筋'],
  ['フレンチプレス', '腕', 'i', 'dumbbell', '上腕三頭筋'],
  ['キックバック', '腕', 'i', 'dumbbell', '上腕三頭筋', { small: true }],
  ['ナローベンチプレス', '腕', 'c', 'barbell', '上腕三頭筋・大胸筋'],
  ['リストカール', '腕', 'i', 'dumbbell', '前腕屈筋群', { small: true }],
  ['リバースリストカール', '腕', 'i', 'dumbbell', '前腕伸筋群', { small: true }],
  ['スクワット', '脚', 'c', 'barbell', '大腿四頭筋・大殿筋・ハムストリングス'],
  ['レッグプレス', '脚', 'c', 'machine', '大腿四頭筋・大殿筋'],
  ['レッグエクステンション', '脚', 'i', 'machine', '大腿四頭筋'],
  ['レッグカール', '脚', 'i', 'machine', 'ハムストリングス'],
  ['ランジ', '脚', 'c', 'dumbbell', '大腿四頭筋・大殿筋'],
  ['カーフレイズ', '脚', 'i', 'machine', '下腿三頭筋（ふくらはぎ）', { small: true }],
  ['クランチ', '腹', 'i', 'bodyweight', '腹直筋', { small: true }],
  ['腹筋', '腹', 'i', 'bodyweight', '腹直筋', { small: true, reading: 'ふっきん' }],
  ['レッグレイズ', '腹', 'i', 'bodyweight', '腹直筋下部・腸腰筋', { small: true }],
  ['アブローラー', '腹', 'i', 'other', '腹直筋・体幹', { small: true }],
].map(([name, part, kind, equip, muscles, opts = {}]) => ({
  name, part, kind: kind === 'c' ? 'compound' : 'isolation', equip, muscles, small: Boolean(opts.small), reading: opts.reading || '',
}));

// for names not in the list; the more specific groups come first (レッグカール before カール)
const PART_RULES = [
  ['腹', /腹筋|クランチ|レッグレイズ|プランク|アブ|シットアップ/],
  ['脚', /スクワット|レッグプレス|レッグエクステンション|レッグカール|ランジ|カーフ|ブルガリアン|ヒップ/],
  ['肩', /ショルダー|サイドレイズ|フロントレイズ|リアレイズ|リアデルト|アップライト|フェイスプル|ミリタリー|オーバーヘッド|肩/],
  ['胸', /腕立て|プッシュアップ|ディップス/],
  ['腕', /カール|トライセプス|フレンチ|キックバック|プレスダウン|スカル|ナロー|前腕|上腕|二頭|三頭|腕/],
  ['胸', /ベンチ|チェスト|フライ|ペック|クロスオーバー|プレス|胸/],
  ['背', /ラット|ロウ|ローイング|懸垂|チンニング|チンアップ|プルアップ|デッドリフト|プルダウン|シュラッグ|バックエクステンション|背/],
];

const toKatakana = (s) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
const normName = (s) => toKatakana(String(s).normalize('NFKC').toLowerCase().replace(/\s+/g, ''));
const shortDate = (key) => {
  const d = keyToDate(key);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};
const weightLabel = (kg, bw) => (bw ? `自重${fmtAdded(kg)}` : `${fmtNum(kg)}kg`);
const metaOf = (name) => state.exerciseMeta[name] || {};
const tableEntry = (name) => COMMON_EXERCISES.find((x) => x.name === name) || null;

function setMeta(name, patch) {
  state.exerciseMeta[name] = { ...metaOf(name), ...patch };
  save();
}

// a first guess from the name alone, for exercises outside the built-in list
function guessProfile(name) {
  const rule = PART_RULES.find(([, re]) => re.test(name));
  let equip = 'other';
  if (/ダンベル|DB/i.test(name)) equip = 'dumbbell';
  else if (/バーベル|BB|EZ|スミス/i.test(name)) equip = 'barbell';
  else if (/ケーブル|プーリー|ロープ|プレスダウン/.test(name)) equip = 'cable';
  else if (/マシン|レッグプレス|チェストプレス|ラットプル|プルダウン|ペック|レッグエクステンション|レッグカール|シーテッド/.test(name)) equip = 'machine';
  else if (isBodyweightName(name)) equip = 'bodyweight';
  let kind = 'isolation';
  if (/カール|レイズ|フライ|エクステンション|キックバック|プレスダウン|シュラッグ|クランチ|クロスオーバー/.test(name)) kind = 'isolation';
  else if (/プレス|ロウ|ロー|スクワット|デッドリフト|懸垂|チン|プル|ディップス|腕立て|ランジ|クリーン|スナッチ|スラスト/.test(name)) kind = 'compound';
  const small = /リスト|前腕|カーフ|サイドレイズ|リアレイズ|フロントレイズ|クランチ|腹筋|レッグレイズ/.test(name);
  return { part: rule ? rule[0] : 'その他', kind, equip, muscles: '', small, source: 'guess' };
}

// what the app knows about an exercise: the built-in list or a guess, with the AI's answer and the user's own changes on top
function profileOf(name) {
  const t = tableEntry(name);
  const base = t ? { part: t.part, kind: t.kind, equip: t.equip, muscles: t.muscles, small: t.small, source: 'table' } : guessProfile(name);
  return { ...base, ...(metaOf(name).profile || {}) };
}

function partOf(name) {
  const meta = metaOf(name);
  if (PARTS.includes(meta.part)) return meta.part;
  const part = profileOf(name).part;
  return PARTS.includes(part) ? part : 'その他';
}

// the next weight the gym actually has
function stepFor(name) {
  const meta = metaOf(name);
  if (meta.stepKg > 0) return meta.stepKg;
  const equip = profileOf(name).equip;
  if (equip === 'dumbbell') return Number(state.settings.dumbbellStepKg) || 2;
  return EQUIP_STEP[equip] || Number(state.settings.weightStepKg) || 2.5;
}

function repRangeFor(name) {
  const meta = metaOf(name);
  if (meta.repMin > 0 && meta.repMax >= meta.repMin) return [meta.repMin, meta.repMax];
  const p = profileOf(name);
  const ranges = REP_RANGES[state.settings.trainingGoal] || REP_RANGES.hypertrophy;
  if (p.small) return ranges.small;
  return p.kind === 'compound' ? ranges.compound : ranges.isolation;
}

function profileLine(name) {
  if (classifying.has(name)) return 'AIが種目を判定しています…';
  const p = profileOf(name);
  const [lo, hi] = repRangeFor(name);
  return [p.muscles || partOf(name), KIND_LABEL[p.kind], `${EQUIP_LABEL[p.equip] || 'その他'} ${fmtNum(stepFor(name))}kg刻み`, `目標${lo}〜${hi}回`].join('｜');
}

// saved sessions of one exercise, newest first
function exerciseHistory(name, limit = 6) {
  const out = [];
  for (const w of state.workouts) {
    const ex = w.exercises.find((e) => e.name === name);
    if (ex && ex.sets.length) out.push({ date: w.date, sets: ex.sets, bodyweight: ex.bodyweight === true, bodyWeightKg: ex.bodyWeightKg, effort: ex.effort || null });
    if (out.length >= limit) break;
  }
  return out;
}

// exercises that have a saved record, most recent first
function recordedExerciseNames() {
  const seen = new Set();
  for (const w of state.workouts) for (const e of w.exercises) seen.add(e.name);
  return [...seen];
}

// Epley estimate from the best set; left out for sets over 15 reps, where it is unreliable
function estimateOneRm(entry) {
  let best = 0;
  for (const s of entry.sets) {
    if (!s.reps || s.reps > 15) continue;
    const load = entry.bodyweight ? (Number(entry.bodyWeightKg) || 0) + s.weightKg : s.weightKg;
    if (load > 0) best = Math.max(best, load * (1 + s.reps / 30));
  }
  return best ? Math.round(best * 10) / 10 : null;
}

// the weight actually moved: body weight plus the added weight for bodyweight exercises
const loadOf = (entry, kg) => (entry.bodyweight ? (Number(entry.bodyWeightKg) || Number(state.settings.bodyWeightKg) || 0) + kg : kg);
const epley = (load, reps) => load * (1 + reps / 30);
const repsAt = (oneRm, load) => (load > 0 ? 30 * (oneRm / load - 1) : 0);
const avgReps = (sets) => sets.reduce((a, s) => a + s.reps, 0) / sets.length;

// sets done at the heaviest weight of the day
function workingSets(entry) {
  const top = Math.max(...entry.sets.map((s) => s.weightKg));
  return { top, sets: entry.sets.filter((s) => s.weightKg === top) };
}

/*
 * When to add weight, and how much (the 判定のしくみ sheet explains this to the user):
 * - ready: every working set at the top of the rep range in two sessions in a row (2-for-2),
 *   or in one session that felt easy (3 or more reps left);
 * - how much: one step of the equipment, only if the estimated reps at the new weight (Epley)
 *   stay at or above the bottom of the range; otherwise keep the weight and add reps.
 */
function progressionFor(name) {
  const hist = exerciseHistory(name, 2);
  if (!hist.length) return null;
  const [lo, hi] = repRangeFor(name);
  const step = stepFor(name);
  const [last, prev] = hist;
  const { top, sets } = workingSets(last);
  const prevSets = prev && workingSets(prev).top === top ? workingSets(prev).sets : null;
  const range = `${lo}〜${hi}回`;
  const label = (kg) => weightLabel(kg, last.bodyweight);
  const lowest = (ss) => Math.min(...ss.map((s) => s.reps));
  const atTop = sets.every((s) => s.reps >= hi);
  const prevAtTop = Boolean(prevSets) && prevSets.every((s) => s.reps >= hi);
  const base = { lo, hi, step };

  if (atTop && (prevAtTop || last.effort === 'easy')) {
    const why = prevAtTop ? `2回続けて全セット${hi}回（範囲の上限）に届きました` : `全セット${hi}回に届き、あと3回以上の余裕がありました`;
    const nextKg = Math.round((top + step) * 100) / 100;
    const curLoad = loadOf(last, top);
    const nextLoad = loadOf(last, nextKg);
    if (!(curLoad > 0)) {
      return { ...base, level: 'up', nextKg, short: `↑ 次は${label(nextKg)}`, hint: `重量アップ：${label(nextKg)}`, text: `${why}。${label(nextKg)}にしてみましょう。` };
    }
    const oneRm = Math.min(...sets.map((s) => epley(curLoad, s.reps)));
    const predicted = Math.floor(repsAt(oneRm, nextLoad) + 1e-9);
    const pct = Math.round((step / curLoad) * 100);
    if (predicted >= lo) {
      return {
        ...base, level: 'up', nextKg, pct, predicted,
        short: `↑ 次は${label(nextKg)}`,
        hint: `重量アップ：${label(nextKg)}（+${pct}%・約${predicted}回の計算）`,
        text: `${why}。${label(nextKg)}（+${pct}%）にしても約${predicted}回できる計算で、範囲（${range}）に収まります。`,
      };
    }
    const need = Math.ceil(repsAt(epley(nextLoad, lo), curLoad) - 1e-9);
    return {
      ...base, level: 'reps', nextKg, pct, predicted, need,
      short: `回数で伸ばす（${need}回で${label(nextKg)}へ）`,
      hint: `回数で伸ばす：全セット${need}回できたら${label(nextKg)}へ`,
      text: `${why}。ただ${label(nextKg)}は+${pct}%で、約${Math.max(predicted, 0)}回に下がり範囲（${range}）を下回る計算です。重さはそのままで回数を伸ばし、全セット${need}回できたら${label(nextKg)}にしましょう。`,
    };
  }
  if (atTop) {
    return { ...base, level: 'soon', short: 'もうすぐ重量アップ', hint: `全セット${hi}回をもう一度できたら重量アップ`, text: `前回は全セット${hi}回（範囲の上限）に届きました。次回も届いたら、重さを上げるか判定します。` };
  }
  if (prevSets && lowest(sets) <= lo - 2 && lowest(prevSets) <= lo - 2) {
    const downKg = Math.max(last.bodyweight ? -(Number(last.bodyWeightKg) || 0) : 0, Math.round((top - step) * 100) / 100);
    if (downKg < top) {
      const why = state.settings.trainingGoal === 'strength' ? 'まず範囲の回数をこなせる重さにしましょう。' : '筋肥大は軽めの重さでも、限界近くまでやれば効果があります。';
      return { ...base, level: 'down', nextKg: downKg, short: `↓ ${label(downKg)}に下げる`, hint: `回数が下限に届かない日が続いています：${label(downKg)}がおすすめ`, text: `2回続けて範囲の下限（${lo}回）より2回以上少ない回数でした。${label(downKg)}に下げて範囲に入れましょう。${why}` };
    }
  }
  if (prevSets && avgReps(sets) <= avgReps(prevSets) - 1) {
    const a = fmtNum(Math.round(avgReps(prevSets) * 10) / 10);
    const b = fmtNum(Math.round(avgReps(sets) * 10) / 10);
    return { ...base, level: 'hold', short: '据え置き', hint: '前回より回数が落ちています。重さは据え置き', text: `前回より回数が落ちています（平均${a}回→${b}回）。重さは据え置きで、睡眠や疲れも見直しましょう。` };
  }
  if (last.effort === 'easy') {
    return { ...base, level: 'push', short: '余裕あり：回数を増やす', hint: `前回は余裕あり：上限の${hi}回まで増やしましょう`, text: `前回はあと3回以上の余裕がありました。十分な強度の目安は限界の2〜3回手前なので、範囲の上限（${hi}回）まで回数を増やしましょう。` };
  }
  if (sets.every((s) => s.reps >= lo)) {
    return { ...base, level: 'keep', short: '', hint: '', text: `範囲（${range}）に入っています。全セット${hi}回を2回続けたら、重さを上げるか判定します。` };
  }
  return { ...base, level: 'build', short: '', hint: '', text: `全セット${lo}回（範囲の下限）を目指しましょう。重さは据え置きです。` };
}

// names to offer when adding an exercise: recorded ones first, then menus, then the common list
function knownExerciseNames() {
  const seen = new Set();
  const out = [];
  const add = (n) => {
    if (n && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  };
  recordedExerciseNames().forEach(add);
  state.templates.forEach((t) => t.exercises.forEach((e) => add(e.name)));
  COMMON_EXERCISES.forEach((x) => add(x.name));
  return out;
}

function suggestExercises(query, exclude = [], limit = 8) {
  const q = normName(String(query).split(/[0-9０-９]/)[0]);
  if (!q) return [];
  const reading = (n) => {
    const c = tableEntry(n);
    return c && c.reading ? normName(c.reading) : '';
  };
  const hits = knownExerciseNames()
    .filter((n) => !exclude.includes(n))
    .map((n) => {
      const key = normName(n);
      const kana = reading(n);
      if (key.startsWith(q) || (kana && kana.startsWith(q))) return { n, rank: 0 };
      if (key.includes(q) || (kana && kana.includes(q))) return { n, rank: 1 };
      return null;
    })
    .filter(Boolean);
  return [...hits.filter((x) => x.rank === 0), ...hits.filter((x) => x.rank === 1)].slice(0, limit).map((x) => x.n);
}

const library = { busy: false, error: '' };
const classifying = new Set();

// asks the AI once what a new exercise is; the answer is kept, so each name costs one call
async function classifyExercise(name, force = false) {
  if (!state.settings.apiKey || classifying.has(name)) return;
  if (!force && (tableEntry(name) || metaOf(name).profile)) return;
  classifying.add(name);
  rerenderKeepScroll();
  let message = '';
  try {
    const text = await callClaude({
      model: state.settings.fastModel,
      // thinking counts toward this limit
      maxTokens: 2000,
      system: 'あなたは筋トレ種目の判定役です。種目名（略称や言い間違いを含む）から、どんな種目かを判定します。出力はJSONだけにしてください。形式: {"exercise":true,"part":"肩|腕|胸|背|脚|腹|その他のどれか","muscles":"主に使う筋肉（日本語で1〜3個、・区切り）","kind":"compound（多関節）かisolation（単関節）","equip":"barbell|dumbbell|machine|cable|bodyweight|otherのどれか","small":前腕・三角筋中部や後部・ふくらはぎ・腹筋のように軽い重さで鍛える小さい筋肉が主ならtrue、それ以外はfalse}。筋トレの種目名だと判断できないときは {"exercise":false} だけを返してください。',
      messages: [{ role: 'user', content: name }],
    });
    const j = extractJson(text);
    if (!j || j.exercise === false) throw new Error(`「${name}」がどんな種目か、AIでも判定できませんでした。名前を確かめてください。`);
    const profile = { source: 'ai', at: Date.now(), small: j.small === true };
    if (PARTS.includes(j.part)) profile.part = j.part;
    if (KIND_LABEL[j.kind]) profile.kind = j.kind;
    if (EQUIP_LABEL[j.equip]) profile.equip = j.equip;
    if (typeof j.muscles === 'string' && j.muscles.trim()) profile.muscles = j.muscles.trim().slice(0, 40);
    if (!profile.kind && !profile.equip && !profile.muscles) throw new Error('AIの返事を読み取れませんでした。種目のシートの「AIで判定し直す」で試してください。');
    setMeta(name, { profile });
  } catch (e) {
    message = e.message;
  }
  classifying.delete(name);
  rerenderKeepScroll();
  toast(message || `${name}：${profileLine(name)}`, { duration: 4500 });
}

function rulesSheet() {
  openSheet((sheet, close) => {
    sheet.append(
      h('h2', { text: '重量アップの判定のしくみ' }),
      h('ol', { class: 'rules' },
        h('li', { text: `回数の範囲：目的（いまは${GOAL_LABEL[state.settings.trainingGoal] || '筋肥大'}）と種目の種類から初期値を決めます。筋肥大なら多関節8〜12回、単関節10〜15回、小さい筋肉12〜20回です。これは一般的な目安で、研究で決まった数字ではありません。筋肥大は軽めから重めまで幅広い回数で起こるので、種目ごとに変えてOKです。` }),
        h('li', { text: '上げるタイミング：2回続けて、全セットで範囲の上限に届いたとき（NSCAの「2-for-2ルール」と同じ考え方）。あと3回以上の余裕があった日は1回でOKです。' }),
        h('li', { text: '上げる幅：器具の一番小さい刻みです。上げたあとに何回できるかをEpley式で推定し、範囲の下限以上できるときだけ重さを上げます（ACSMの2009年の指針は、1回あたり2〜10%の増量を勧めています）。' }),
        h('li', { text: '下限に届かないとき：重さはそのままで回数を伸ばします。重さを上げる方法と回数を増やす方法で、筋肉の増え方は同じくらいだったという研究があります（Plotkinら 2022）。' }),
        h('li', { text: 'きつさ：限界の2〜3回手前が、十分な強度の目安のひとつです（ACSM 2026）。あと3回以上できた日は軽すぎるので、回数を増やします。' }),
        h('li', { text: '回数が落ちたとき：前回より平均1回以上落ちたら据え置き、2回続けて下限より2回以上少なければ1段階下げます。ここは研究ではなく、無理をしないための目安のルールです。' })),
      h('p', { class: 'hint', text: '参考：ACSM（アメリカスポーツ医学会）の公式見解（2009年・2026年）、NSCAの2-for-2ルール、Plotkinら 2022、Schoenfeldら 2021、Robinsonら 2024' }),
      h('p', { class: 'hint', text: '推定はあくまで目安です。痛みがあるときやフォームが崩れるときは、判定に関係なく重さを上げないでください。' }),
      h('div', { class: 'sheet-actions' }, h('button', { type: 'button', class: 'btn quiet', text: '閉じる', onClick: close })));
  });
}

function recordsSection() {
  const names = recordedExerciseNames();
  if (!names.length) {
    return section('部位別の記録', null, h('p', { class: 'empty', text: '筋トレを保存すると、種目ごとの最新の記録が部位ごとにまとまります。' }));
  }
  const byPart = new Map(PARTS.map((p) => [p, []]));
  names.forEach((n) => byPart.get(partOf(n)).push(n));
  const body = h('div');
  body.append(state.settings.apiKey
    ? h('button', { type: 'button', class: 'btn ghost small', disabled: library.busy, text: library.busy ? 'AIが記録を見ています…' : 'AIに重量アップを相談', onClick: askAiAboutWeights })
    : h('p', { class: 'hint', text: '設定でClaude APIのキーを入れると、AIにも相談できます。' }));
  body.append(h('button', { type: 'button', class: 'link-btn rules-link', text: `判定のしくみ（目的：${GOAL_LABEL[state.settings.trainingGoal] || '筋肥大'}）`, onClick: rulesSheet }));
  if (library.error) body.append(h('p', { class: 'error-text', text: library.error }));
  for (const part of PARTS) {
    const list = byPart.get(part);
    if (!list.length && !MAIN_PARTS.includes(part)) continue;
    body.append(h('h3', { class: 'part-title', text: part }),
      list.length ? h('div', { class: 'list' }, list.map(recordRow)) : h('p', { class: 'empty', text: 'まだ記録がありません' }));
  }
  return section('部位別の記録', `${names.length}種目`, body);
}

function aiNote(ai) {
  return h('p', { class: 'ai-note', text: `AI（${shortDate(dateKey(new Date(ai.at)))}）：${ai.text}${ai.basis ? `（根拠：${ai.basis}）` : ''}` });
}

function recordRow(name) {
  const last = exerciseHistory(name, 1)[0];
  const prog = progressionFor(name);
  const ai = metaOf(name).ai;
  return h('button', { type: 'button', class: 'row record-row', onClick: () => exerciseSheet(name) },
    h('div', { class: 'grow' },
      h('div', { class: 'title', text: name }),
      h('div', { class: 'desc', text: `${setsSummary(last.sets, last)}${last.effort ? `（${EFFORT_SHORT[last.effort]}）` : ''}` }),
      prog?.short ? h('span', { class: prog.level === 'up' ? 'badge up' : 'badge', text: prog.short }) : null,
      ai ? aiNote(ai) : null),
    h('span', { class: 'row-date', text: shortDate(last.date) }));
}

function exerciseSheet(name) {
  openSheet((sheet, close) => {
    const draw = () => {
      const hist = exerciseHistory(name, 5);
      const prog = progressionFor(name);
      const part = partOf(name);
      const p = profileOf(name);
      const [lo, hi] = repRangeFor(name);
      const step = stepFor(name);
      const ai = metaOf(name).ai;
      const change = (patch) => {
        setMeta(name, patch);
        draw();
        rerenderKeepScroll();
      };
      const changeProfile = (patch) => change({ profile: { ...(metaOf(name).profile || {}), ...patch, source: 'user' } });
      const chipRow = (items, current, onPick) => h('div', { class: 'chips' }, items.map(([value, text]) => h('button', {
        type: 'button',
        class: value === current ? 'chip on' : 'chip',
        'aria-pressed': value === current ? 'true' : 'false',
        text,
        onClick: () => onPick(value),
      })));
      sheet.replaceChildren(
        h('div', { class: 'grabber' }),
        h('h2', { text: name }),
        h('p', { class: 'hint', text: prog ? prog.text : 'まだ記録がありません。保存すると、ここに判定が出ます。' }),
        ai ? aiNote(ai) : null,
        h('div', { class: 'field' }, h('span', { text: `種目の理解（${SOURCE_LABEL[p.source] || '名前から推測'}）` }),
          h('p', { class: 'profile-muscles', text: classifying.has(name) ? 'AIが種目を判定しています…' : (p.muscles ? `主に使う筋肉：${p.muscles}` : '主に使う筋肉はまだわかりません') }),
          chipRow(Object.entries(KIND_LABEL), p.kind, (v) => changeProfile({ kind: v })),
          chipRow(Object.entries(EQUIP_LABEL), p.equip, (v) => changeProfile({ equip: v })),
          chipRow([[false, 'ふつうの筋肉'], [true, '小さい筋肉（前腕・肩の横など）']], p.small, (v) => changeProfile({ small: v })),
          state.settings.apiKey ? h('button', {
            type: 'button',
            class: 'link-btn',
            disabled: classifying.has(name),
            text: 'AIで判定し直す',
            onClick: async () => {
              const pending = classifyExercise(name, true);
              draw();
              await pending;
              draw();
            },
          }) : null),
        h('div', { class: 'field' }, h('span', { text: '部位' }), chipRow(PARTS.map((x) => [x, x]), part, (v) => change({ part: v }))),
        h('div', { class: 'field' }, h('span', { text: `回数の範囲（下限〜上限）目的：${GOAL_LABEL[state.settings.trainingGoal] || '筋肥大'}` }),
          h('div', { class: 'field-row' },
            stepper(String(lo), '回', () => change({ repMin: Math.max(1, lo - 1), repMax: hi }), () => change({ repMin: Math.min(hi, lo + 1), repMax: hi }), `${name}の回数の下限`),
            stepper(String(hi), '回', () => change({ repMin: lo, repMax: Math.max(lo, hi - 1) }), () => change({ repMin: lo, repMax: hi + 1 }), `${name}の回数の上限`))),
        h('div', { class: 'field' }, h('span', { text: '重さの刻み（ジムで次に重いものとの差）' }),
          h('div', { style: { maxWidth: '220px' } },
            stepper(fmtNum(step), 'kg', () => change({ stepKg: Math.max(0.5, Math.round((step - 0.5) * 10) / 10) }), () => change({ stepKg: Math.round((step + 0.5) * 10) / 10 }), `${name}の重さの刻み`))),
        h('div', { class: 'field' }, h('span', { text: '最近の記録' }),
          hist.length ? h('div', { class: 'list' }, hist.map((e) => {
            const rm = estimateOneRm(e);
            return h('div', { class: 'row' },
              h('div', { class: 'grow' },
                h('div', { class: 'title', text: fmtDateJp(e.date) }),
                h('div', { class: 'desc', text: `${setsSummary(e.sets, e)}${e.effort ? `（${EFFORT_SHORT[e.effort]}）` : ''}` })),
              rm ? h('span', { class: 'row-date', text: `推定1RM ${fmtNum(rm)}kg` }) : null);
          })) : h('p', { class: 'empty', text: 'まだ記録がありません' })),
        h('button', { type: 'button', class: 'link-btn', text: '判定のしくみ（根拠）', onClick: rulesSheet }),
        h('div', { class: 'sheet-actions' }, h('button', { type: 'button', class: 'btn quiet', text: '閉じる', onClick: close })));
    };
    draw();
  });
}

async function askAiAboutWeights() {
  const names = recordedExerciseNames();
  if (library.busy || !names.length) return;
  library.busy = true;
  library.error = '';
  rerenderKeepScroll();
  try {
    const goal = GOAL_LABEL[state.settings.trainingGoal] || '筋肥大';
    const lines = names.map((name) => {
      const hist = exerciseHistory(name, 4);
      const prog = progressionFor(name);
      const p = profileOf(name);
      const [lo, hi] = repRangeFor(name);
      const info = [partOf(name), p.muscles || '筋肉は不明', KIND_LABEL[p.kind], EQUIP_LABEL[p.equip], `刻み${fmtNum(stepFor(name))}kg`, `範囲${lo}〜${hi}回`, `アプリの判定: ${prog ? prog.text : 'なし'}`].join('、');
      const records = hist.map((e) => `${shortDate(e.date)} ${setsSummary(e.sets, e)}${e.effort ? `（きつさ: ${EFFORT_SHORT[e.effort]}）` : ''}`).join(' / ');
      return `- ${name}（${info}）: ${records}`;
    });
    const text = await callClaude({
      model: state.settings.chatModel,
      // thinking counts toward this limit, and the answer grows with the number of exercises
      maxTokens: 8000,
      system: `あなたは筋トレのコーチです。目的は${goal}です。種目ごとの記録（日付、重さと各セットの回数、最後のセットのきつさ）、種目の情報（主な筋肉、多関節か単関節か、器具、重さの刻み）、回数の範囲、アプリの計算による判定を見て、次回の重さと回数を提案します。判断は次の根拠に沿ってください。
1) 2回続けて全セットで範囲の上限に届いたら、重さを上げる候補にする（NSCAの2-for-2ルール。ACSMの2009年の指針では、目標より1〜2回多くできたら2〜10%の増量）。
2) 上げ幅は器具の刻み単位。上げたあとに範囲の下限を下回りそうなら、重さは据え置きで回数を伸ばす（Plotkinら 2022: 回数を増やす方法でも、重さを増やす方法と同じくらい筋肉が増えた）。
3) 筋肥大は軽めから重めまで幅広い負荷で起こる（Schoenfeldら 2021、ACSM 2026）。十分な強度の目安のひとつは限界の2〜3回手前（ACSM 2026）。余裕が3回以上なら軽すぎる。
4) 回数が落ちているときは、据え置くか下げる。
アプリの判定と違う提案をするときは、その理由を書いてください。痛みやフォームの崩れが疑われるときは、無理に上げないでください。
adviceは各種目1〜2文、basisは根拠を短く1文（上の1〜4のどれか、または種目の特徴）。出力はJSONだけにしてください。形式: {"items":[{"name":"種目名","advice":"提案","basis":"根拠","nextKg":次回の重さの数値（自重の種目は加重の値）}]}`,
      messages: [{ role: 'user', content: `体重: ${fmtNum(state.settings.bodyWeightKg)}kg\n${lines.join('\n')}` }],
    });
    const json = extractJson(text);
    const items = Array.isArray(json?.items) ? json.items : [];
    const at = Date.now();
    let applied = 0;
    for (const it of items) {
      if (!it || !names.includes(it.name) || typeof it.advice !== 'string') continue;
      setMeta(it.name, {
        ai: {
          text: it.advice.slice(0, 200),
          basis: typeof it.basis === 'string' ? it.basis.slice(0, 120) : '',
          at,
          nextKg: Number.isFinite(Number(it.nextKg)) ? Number(it.nextKg) : null,
        },
      });
      applied += 1;
    }
    if (!applied) throw new Error('AIの返事を読み取れませんでした。もう一度試してください。');
  } catch (e) {
    library.error = e.message;
  }
  library.busy = false;
  rerenderKeepScroll();
}

/* ------------------------------------------------------------------ */
/* REST TIMER                                                          */
/* ------------------------------------------------------------------ */
const rest = { endAt: 0, totalMs: 0, intervalId: 0, closeId: 0, el: null, dial: null, timeEl: null, ring: null, finished: false, caption: '', compact: false };

// compact: a small bar above the tabs, so the rest of the app can be used while it counts down
function startRestTimer(sec, caption, opts = {}) {
  stopRestTimer();
  rest.totalMs = sec * 1000;
  rest.endAt = Date.now() + rest.totalMs;
  rest.finished = false;
  rest.caption = caption || '';
  rest.compact = Boolean(opts.compact);
  drawRest(true);
  acquireWake();
  rest.intervalId = setInterval(tickRest, 250);
  tickRest();
}

function drawRest(first = false) {
  rest.el?.remove();
  rest.dial = null;
  rest.timeEl = null;
  rest.ring = null;
  const remainingSec = rest.finished ? 0 : Math.max(0, (rest.endAt - Date.now()) / 1000);
  const progress = rest.finished ? 0 : clamp((rest.endAt - Date.now()) / rest.totalMs, 0, 1);
  const closeBtn = () => h('button', { type: 'button', class: rest.compact ? 'btn small' : 'btn', style: domain('red'), text: '閉じる', onClick: stopRestTimer });
  const plusBtn = () => h('button', { type: 'button', class: rest.compact ? 'btn ghost small' : 'btn ghost', text: '+30秒', onClick: () => { rest.endAt += 30000; rest.totalMs += 30000; tickRest(); } });
  const skipBtn = () => h('button', { type: 'button', class: rest.compact ? 'btn small' : 'btn', style: domain('red'), text: 'スキップ', onClick: stopRestTimer });
  if (rest.compact) {
    rest.ring = miniRing(progress);
    rest.timeEl = h('span', { class: 'mini-time', text: fmtClock(remainingSec) });
    rest.el = h('div', { class: rest.finished ? 'mini-timer done' : 'mini-timer', role: 'status' },
      h('button', { type: 'button', class: 'mini-main', 'aria-label': '休憩タイマーを大きく表示', onClick: () => { rest.compact = false; drawRest(); } },
        rest.ring.el,
        h('span', { class: 'mini-text' }, rest.timeEl, h('small', { text: rest.finished ? '休憩おわり' : rest.caption || '休憩' }))),
      h('div', { class: 'mini-actions' }, ...(rest.finished ? [closeBtn()] : [plusBtn(), skipBtn()])));
  } else {
    rest.dial = plateDial({ color: 'var(--red)', big: fmtClock(remainingSec), small: rest.finished ? '次のセットへ' : '休憩', progress, spin: first });
    rest.el = h('div', { class: 'timer-layer', role: 'dialog', 'aria-label': '休憩タイマー' },
      rest.dial.el,
      h('p', { class: 'caption', text: rest.finished ? '休憩おわり' : rest.caption }),
      h('div', { class: 'row-btns' }, ...(rest.finished
        ? [closeBtn()]
        : [h('button', { type: 'button', class: 'btn ghost', text: '−30秒', onClick: () => { rest.endAt -= 30000; tickRest(); } }), plusBtn(), skipBtn()])),
      rest.finished ? null : h('button', { type: 'button', class: 'link-btn', text: '小さくする（タイマーは続きます）', onClick: () => { rest.compact = true; drawRest(); } }));
  }
  document.body.classList.toggle('has-timer', rest.compact);
  layer.append(rest.el);
}

function miniRing(progress) {
  const ns = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs) => {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  };
  const r = 15;
  const circ = 2 * Math.PI * r;
  const svg = make('svg', { viewBox: '0 0 40 40', class: 'mini-ring', 'aria-hidden': 'true' });
  const bar = make('circle', { cx: 20, cy: 20, r, class: 'mini-bar', 'stroke-dasharray': circ.toFixed(2), transform: 'rotate(-90 20 20)' });
  svg.append(make('circle', { cx: 20, cy: 20, r: 19, class: 'mini-plate' }), make('circle', { cx: 20, cy: 20, r, class: 'mini-track' }), bar);
  const set = (p) => bar.setAttribute('stroke-dashoffset', (circ * (1 - clamp(p, 0, 1))).toFixed(2));
  set(progress);
  return { el: svg, set };
}

function tickRest() {
  if (!rest.el) return;
  const remaining = rest.endAt - Date.now();
  if (remaining <= 0) {
    if (!rest.finished) {
      rest.finished = true;
      clearInterval(rest.intervalId);
      drawRest();
      beep();
      notify('休憩おわり', '次のセットを始めましょう');
      // a finished small bar goes away by itself after a minute
      if (rest.compact) rest.closeId = setTimeout(stopRestTimer, 60000);
    }
    return;
  }
  const sec = remaining / 1000;
  const p = remaining / rest.totalMs;
  if (rest.dial) {
    rest.dial.bigEl.textContent = fmtClock(sec);
    rest.dial.setProgress(p);
  }
  if (rest.timeEl) {
    rest.timeEl.textContent = fmtClock(sec);
    rest.ring.set(p);
  }
}

function stopRestTimer() {
  clearInterval(rest.intervalId);
  clearTimeout(rest.closeId);
  document.body.classList.remove('has-timer');
  if (rest.el) {
    rest.el.remove();
    rest.el = null;
    releaseWake();
  }
}

/* ------------------------------------------------------------------ */
/* RUNNING (GPS)                                                       */
/* ------------------------------------------------------------------ */
const runEngine = { watchId: null, tickId: 0, lastFix: null, samples: [], accuracy: null, error: '', refs: null };

const runElapsedMs = (r) => r.accumulatedMs + (r.status === 'running' ? Date.now() - r.resumedAt : 0);

function runScreen() {
  const r = state.activeRun;
  const frag = document.createDocumentFragment();
  const elapsedSec = r ? runElapsedMs(r) / 1000 : 0;
  const dist = r ? r.distanceM : 0;
  const dial = plateDial({
    color: 'var(--blue)',
    big: r ? fmtDuration(elapsedSec) : 'スタート',
    small: r ? (r.status === 'running' ? '計測中' : '一時停止中') : 'タップで計測を始めます',
    progress: r ? (dist % 1000) / 1000 : 0,
    label: r ? 'ランの経過時間' : 'ランの計測を始める',
    onClick: r ? null : startRun,
    word: !r,
  });
  const distEl = h('div', { class: 'v', text: fmtKm(dist) });
  const avgEl = h('div', { class: 'v', text: fmtPace(dist > 30 ? elapsedSec / (dist / 1000) : NaN) });
  const curEl = h('div', { class: 'v', text: fmtPace(currentPace()) });
  const gpsEl = h('p', { class: 'gps-state', 'aria-live': 'polite', text: gpsText() });
  runEngine.refs = { dial, distEl, avgEl, curEl, gpsEl };

  frag.append(h('div', { class: 'plate-wrap' }, dial.el));
  frag.append(h('div', { class: 'metrics' },
    h('div', { class: 'metric' }, distEl, h('div', { class: 'l', text: '距離 km' })),
    h('div', { class: 'metric' }, avgEl, h('div', { class: 'l', text: '平均ペース /km' })),
    h('div', { class: 'metric' }, curEl, h('div', { class: 'l', text: '今のペース /km' }))));
  frag.append(gpsEl);

  if (r) {
    frag.append(h('div', { class: 'run-controls' },
      r.status === 'running'
        ? h('button', { type: 'button', class: 'btn ghost', text: '一時停止', onClick: pauseRun })
        : h('button', { type: 'button', class: 'btn', text: '再開', onClick: resumeRun }),
      h('button', { type: 'button', class: 'btn', style: domain('chalk'), text: '終える', onClick: finishRunSheet })));
    frag.append(h('div', { class: 'sec' }, notice('画面はつけたままにしてください', 'iPhoneでは画面を消すと位置情報の記録が止まります。アプリが画面を消えにくくしますが、ポケットに入れる時は画面ロックをしないでください。')));
  } else {
    frag.append(h('p', { class: 'hint', style: { textAlign: 'center' }, text: '走っている間は画面をつけたままにしてください。' }));
    // indoors the GPS cannot measure anything, so treadmill runs are typed in
    frag.append(h('div', { class: 'run-alt' },
      h('button', { type: 'button', class: 'btn ghost small', onClick: treadmillSheet }, icon('plus'), 'ジムのトレッドミルを記録')));
  }

  const recent = state.runs.slice(0, 15);
  frag.append(section('これまでの記録', recent.length ? `合計 ${fmtKm(state.runs.reduce((s, x) => s + x.distanceM, 0))}km` : null,
    recent.length
      ? h('div', { class: 'list' }, recent.map((run) => h('button', {
        type: 'button',
        class: 'row',
        style: { width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--ink-3)', textAlign: 'left', color: 'inherit', padding: '10px 0' },
        onClick: () => runDetailSheet(run),
      },
      routeSketch(run.points),
      h('div', { class: 'grow' },
        h('div', { class: 'title', text: fmtDateJp(run.date) }),
        h('div', {
          class: 'desc',
          text: run.source === 'treadmill'
            ? `トレッドミル ${fmtDuration(run.durationSec)}：${(run.segments || []).map(segmentText).join('、')}`
            : `${fmtDuration(run.durationSec)}、${fmtPace(run.distanceM ? run.durationSec / (run.distanceM / 1000) : NaN)}/km${run.source === 'manual' ? '（手入力）' : ''}`,
        })),
      h('span', { class: 'figure', text: `${fmtKm(run.distanceM)}km` }))))
      : h('p', { class: 'empty', text: 'スタートを押して走ると、ここに記録が残ります。' }),
    h('div', { style: { marginTop: '12px' } },
      h('button', { type: 'button', class: 'btn ghost small', onClick: manualRunSheet }, icon('plus'), '手入力で記録する'))));
  return frag;
}

function routeSketch(points) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 46 46');
  svg.setAttribute('class', 'route');
  svg.setAttribute('aria-hidden', 'true');
  if (!points || points.length < 2) return svg;
  const lats = points.map((p) => p[0]);
  const lngs = points.map((p) => p[1]);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const kx = Math.cos(((minLat + maxLat) / 2) * Math.PI / 180);
  const w = Math.max((maxLng - minLng) * kx, 1e-9);
  const hgt = Math.max(maxLat - minLat, 1e-9);
  const scale = 34 / Math.max(w, hgt);
  const ox = (46 - w * scale) / 2;
  const oy = (46 - hgt * scale) / 2;
  const d = points.map((p, i) => {
    const x = ox + (p[1] - minLng) * kx * scale;
    const y = oy + (maxLat - p[0]) * scale;
    return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', d);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'var(--blue)');
  path.setAttribute('stroke-width', '2');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

function gpsText() {
  if (runEngine.error) return runEngine.error;
  const r = state.activeRun;
  if (!r) return '';
  if (r.status !== 'running') return '一時停止中です。再開すると計測を続けます。';
  if (runEngine.accuracy == null) return 'GPSを探しています…';
  return `GPS 精度 ±${Math.round(runEngine.accuracy)}m`;
}

function currentPace() {
  const s = runEngine.samples;
  if (s.length < 2) return NaN;
  const a = s[0];
  const b = s[s.length - 1];
  const dd = b.d - a.d;
  const dt = (b.t - a.t) / 1000;
  if (dd < 20 || dt < 5) return NaN;
  return dt / (dd / 1000);
}

async function startRun() {
  if (!('geolocation' in navigator)) {
    toast('この端末では位置情報が使えません。');
    return;
  }
  unlockAudio();
  const now = Date.now();
  state.activeRun = { startedAt: now, accumulatedMs: 0, resumedAt: now, lastTickAt: now, distanceM: 0, points: [], status: 'running' };
  runEngine.error = '';
  runEngine.accuracy = null;
  save();
  beginWatch();
  acquireWake();
  startRunTick();
  render();
}

function beginWatch() {
  endWatch();
  runEngine.lastFix = null;
  runEngine.samples = [];
  runEngine.watchId = navigator.geolocation.watchPosition(onRunPosition, onRunError, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
}

function endWatch() {
  if (runEngine.watchId != null) navigator.geolocation.clearWatch(runEngine.watchId);
  runEngine.watchId = null;
}

function onRunPosition(pos) {
  const r = state.activeRun;
  if (!r || r.status !== 'running') return;
  runEngine.error = '';
  const { latitude: lat, longitude: lng, accuracy } = pos.coords;
  const t = pos.timestamp || Date.now();
  runEngine.accuracy = accuracy;
  if (accuracy > 35) { updateRunUi(); return; }
  if (!runEngine.lastFix) {
    runEngine.lastFix = { lat, lng, t };
    if (!r.points.length) r.points.push([round6(lat), round6(lng)]);
    updateRunUi();
    return;
  }
  const d = haversine(runEngine.lastFix.lat, runEngine.lastFix.lng, lat, lng);
  const dt = Math.max(0.5, (t - runEngine.lastFix.t) / 1000);
  if (d < Math.max(3, accuracy * 0.25)) { updateRunUi(); return; }
  if (d / dt > 9) { updateRunUi(); return; } // GPS spike: ignore this fix
  r.distanceM += d;
  runEngine.lastFix = { lat, lng, t };
  runEngine.samples.push({ t, d: r.distanceM });
  while (runEngine.samples.length > 2 && t - runEngine.samples[0].t > 40000) runEngine.samples.shift();
  const last = r.points[r.points.length - 1];
  if (!last || haversine(last[0], last[1], lat, lng) >= 15) r.points.push([round6(lat), round6(lng)]);
  save();
  updateRunUi();
}

function onRunError(err) {
  if (err.code === 1) {
    runEngine.error = '位置情報が許可されていません。iPhoneの設定 → プライバシーとセキュリティ → 位置情報サービスで、許可してください。';
  } else if (err.code === 3) {
    runEngine.error = 'GPSの電波を探しています。空の見える場所で少し待ってください。';
  } else {
    runEngine.error = '位置情報を取得できませんでした。';
  }
  updateRunUi();
}

function startRunTick() {
  clearInterval(runEngine.tickId);
  runEngine.tickId = setInterval(() => {
    const r = state.activeRun;
    if (!r) return;
    if (r.status === 'running') {
      r.lastTickAt = Date.now();
      save();
    }
    updateRunUi();
  }, 1000);
}

function updateRunUi() {
  const refs = runEngine.refs;
  const r = state.activeRun;
  if (!refs || !r || !refs.dial.el.isConnected) return;
  const sec = runElapsedMs(r) / 1000;
  refs.dial.bigEl.textContent = fmtDuration(sec);
  refs.dial.smallEl.textContent = r.status === 'running' ? '計測中' : '一時停止中';
  refs.dial.setProgress((r.distanceM % 1000) / 1000);
  refs.distEl.textContent = fmtKm(r.distanceM);
  refs.avgEl.textContent = fmtPace(r.distanceM > 30 ? sec / (r.distanceM / 1000) : NaN);
  refs.curEl.textContent = fmtPace(currentPace());
  refs.gpsEl.textContent = gpsText();
}

function pauseRun() {
  const r = state.activeRun;
  if (!r || r.status !== 'running') return;
  r.accumulatedMs += Date.now() - r.resumedAt;
  r.status = 'paused';
  endWatch();
  runEngine.lastFix = null;
  runEngine.samples = [];
  save();
  render();
}

function resumeRun() {
  const r = state.activeRun;
  if (!r || r.status === 'running') return;
  r.resumedAt = Date.now();
  r.lastTickAt = r.resumedAt;
  r.status = 'running';
  save();
  beginWatch();
  if (!wakeWanted) acquireWake();
  startRunTick();
  render();
}

function downsample(points, max) {
  if (points.length <= max) return points;
  const stepSize = points.length / max;
  const out = [];
  for (let i = 0; i < max; i += 1) out.push(points[Math.floor(i * stepSize)]);
  out.push(points[points.length - 1]);
  return out;
}

function finishRunSheet() {
  pauseRun();
  const r = state.activeRun;
  if (!r) return;
  const sec = r.accumulatedMs / 1000;
  openSheet((sheet, close) => {
    sheet.append(
      h('h2', { text: 'ランを終えますか？' }),
      h('div', { class: 'metrics', style: { marginTop: '12px' } },
        h('div', { class: 'metric' }, h('div', { class: 'v', text: fmtKm(r.distanceM) }), h('div', { class: 'l', text: '距離 km' })),
        h('div', { class: 'metric' }, h('div', { class: 'v', text: fmtDuration(sec) }), h('div', { class: 'l', text: '時間' })),
        h('div', { class: 'metric' }, h('div', { class: 'v', text: fmtPace(r.distanceM > 30 ? sec / (r.distanceM / 1000) : NaN) }), h('div', { class: 'l', text: 'ペース /km' }))),
      h('div', { class: 'sheet-actions' },
        h('button', { type: 'button', class: 'btn ghost', text: '走り続ける', onClick: () => { close(); resumeRun(); } }),
        h('button', {
          type: 'button',
          class: 'btn',
          style: domain('blue'),
          text: '保存する',
          onClick: () => {
            state.runs.unshift({
              id: uid(),
              date: dateKey(new Date(r.startedAt)),
              startedAt: r.startedAt,
              durationSec: Math.round(sec * 10) / 10,
              distanceM: Math.round(r.distanceM),
              points: downsample(r.points, 400),
              source: 'gps',
            });
            endRun();
            close();
            render();
            toast('ランを保存しました');
          },
        })),
      h('div', { style: { textAlign: 'center', marginTop: '14px' } },
        h('button', {
          type: 'button',
          class: 'link-btn',
          text: '保存しないで終える',
          onClick: () => { close(); endRun(); render(); toast('保存せずに終えました'); },
        })),
    );
  });
}

function endRun() {
  endWatch();
  clearInterval(runEngine.tickId);
  runEngine.samples = [];
  runEngine.lastFix = null;
  runEngine.accuracy = null;
  runEngine.error = '';
  state.activeRun = null;
  releaseWake();
  save();
}

function parseDurationText(text) {
  const t = normalizeDigits(text).trim().replace(/[：]/g, ':');
  if (!t) return NaN;
  if (t.includes(':')) {
    const parts = t.split(':').map((x) => parseInt(x, 10));
    if (parts.some((x) => Number.isNaN(x))) return NaN;
    return parts.reduce((acc, v) => acc * 60 + v, 0);
  }
  const min = parseFloat(t);
  return Number.isNaN(min) ? NaN : Math.round(min * 60);
}

// minutes and seconds in two boxes: the iPhone number pad has no ":" key
function durationField(label, sec) {
  const has = Number.isFinite(sec);
  const s = has ? Math.max(0, Math.round(sec)) : 0;
  const minInput = h('input', { type: 'text', inputmode: 'numeric', value: has ? String(Math.floor(s / 60)) : '', 'aria-label': `${label}（分）`, autocomplete: 'off' });
  const secInput = h('input', { type: 'text', inputmode: 'numeric', value: has ? String(s % 60) : '', 'aria-label': `${label}（秒）`, autocomplete: 'off' });
  const read = () => {
    const m = parseInt(normalizeDigits(minInput.value), 10);
    const x = parseInt(normalizeDigits(secInput.value), 10);
    if (Number.isNaN(m) && Number.isNaN(x)) return NaN;
    return (Number.isNaN(m) ? 0 : m) * 60 + (Number.isNaN(x) ? 0 : x);
  };
  const el = h('div', { class: 'field' }, h('span', { text: label }),
    h('div', { class: 'dur' }, minInput, h('span', { text: '分' }), secInput, h('span', { text: '秒' })));
  return { el, read, inputs: [minInput, secInput] };
}

function manualRunSheet() {
  openSheet((sheet, close) => {
    const dateInput = h('input', { type: 'date', value: dateKey() });
    const distInput = h('input', { type: 'number', inputmode: 'decimal', step: '0.01', min: '0', placeholder: '1.30' });
    const time = durationField('時間', NaN);
    const err = h('p', { class: 'error-text', hidden: true });
    sheet.append(
      h('h2', { text: 'ランを手入力で記録' }),
      h('label', { class: 'field' }, h('span', { text: '日付' }), dateInput),
      h('div', { class: 'field-row' },
        h('label', { class: 'field' }, h('span', { text: '距離（km）' }), distInput),
        time.el),
      err,
      h('div', { class: 'sheet-actions' },
        h('button', { type: 'button', class: 'btn ghost', text: 'やめる', onClick: close }),
        h('button', {
          type: 'button',
          class: 'btn',
          style: domain('blue'),
          text: '記録する',
          onClick: () => {
            const km = parseFloat(normalizeDigits(distInput.value));
            const sec = time.read();
            if (!(km > 0) || !(sec > 0) || !dateInput.value) {
              err.textContent = '距離と時間（分と秒）を入れてください。';
              err.hidden = false;
              return;
            }
            state.runs.unshift({ id: uid(), date: dateInput.value, startedAt: keyToDate(dateInput.value).getTime(), durationSec: sec, distanceM: Math.round(km * 1000), points: [], source: 'manual' });
            state.runs.sort((a, b) => (b.date === a.date ? b.startedAt - a.startedAt : b.date.localeCompare(a.date)));
            save();
            close();
            render();
            toast('ランを記録しました');
          },
        })),
    );
  });
}

/* treadmill at the gym: no GPS, so the run is kept as parts (intervals, walking, running) */
const SEG_LABEL = { interval: 'インターバル', walk: '歩く', run: '走る' };
const num0 = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function fmtMinSec(sec) {
  const s = Math.max(0, Math.round(num0(sec)));
  if (s < 60) return `${s}秒`;
  const m = Math.floor(s / 60);
  return s % 60 ? `${m}分${s % 60}秒` : `${m}分`;
}

// time and distance of one part; distance is speed × time, as the treadmill shows it
function segmentTotals(seg) {
  if (seg.type === 'interval') {
    const sets = num0(seg.sets);
    return {
      sec: sets * (num0(seg.runSec) + num0(seg.restSec)),
      meters: (sets * (num0(seg.runKmh) * num0(seg.runSec) + num0(seg.restKmh) * num0(seg.restSec))) / 3.6,
    };
  }
  return { sec: num0(seg.sec), meters: (num0(seg.kmh) * num0(seg.sec)) / 3.6 };
}

function treadmillTotals(segments) {
  return segments.reduce((acc, seg) => {
    const t = segmentTotals(seg);
    return { sec: acc.sec + t.sec, meters: acc.meters + t.meters };
  }, { sec: 0, meters: 0 });
}

function segmentText(seg) {
  const incline = num0(seg.inclinePct) ? `・傾斜${fmtNum(seg.inclinePct)}%` : '';
  if (seg.type === 'interval') {
    const rest = `休憩${fmtMinSec(seg.restSec)}${num0(seg.restKmh) ? ` ${fmtNum(seg.restKmh)}km/h` : ''}`;
    return `${fmtNum(seg.runKmh)}km/h ${fmtMinSec(seg.runSec)}×${seg.sets}セット（${rest}）${incline}`;
  }
  return `${SEG_LABEL[seg.type] || '歩く'} ${fmtNum(seg.kmh)}km/h ${fmtMinSec(seg.sec)}${incline}`;
}

// checks one part and returns it with clean numbers, or what is missing
function cleanSegment(seg, i) {
  const at = `${i + 1}つ目（${SEG_LABEL[seg.type]}）`;
  const pos = (v) => Number.isFinite(Number(v)) && Number(v) > 0;
  const round1 = (v) => Math.round(Number(v) * 10) / 10;
  const incline = clamp(round1(num0(seg.inclinePct)), 0, 40);
  if (seg.type === 'interval') {
    if (!pos(seg.runKmh)) return { error: `${at}の「走る速度」を入れてください。` };
    if (!pos(seg.runSec)) return { error: `${at}の「走る時間」を入れてください。` };
    if (!pos(seg.sets)) return { error: `${at}の「セット数」を入れてください。` };
    return {
      seg: {
        type: 'interval',
        sets: clamp(Math.round(seg.sets), 1, 50),
        runSec: Math.round(seg.runSec),
        runKmh: round1(seg.runKmh),
        restSec: Math.max(0, Math.round(num0(seg.restSec))),
        restKmh: Math.max(0, round1(num0(seg.restKmh))),
        inclinePct: incline,
      },
    };
  }
  if (!pos(seg.kmh)) return { error: `${at}の「速度」を入れてください。` };
  if (!pos(seg.sec)) return { error: `${at}の「時間」を入れてください。` };
  return { seg: { type: seg.type === 'run' ? 'run' : 'walk', sec: Math.round(seg.sec), kmh: round1(seg.kmh), inclinePct: incline } };
}

function numberField(label, value, unit, integer) {
  const input = h('input', { type: 'text', inputmode: integer ? 'numeric' : 'decimal', value: Number.isFinite(value) ? String(value) : '', 'aria-label': label, autocomplete: 'off' });
  const el = h('label', { class: 'field' }, h('span', { text: label }), h('div', { class: 'dur' }, input, h('span', { text: unit })));
  return { el, input, read: () => parseFloat(normalizeDigits(input.value)) };
}

async function aiParseTreadmill(text) {
  const out = await callClaude({
    model: state.settings.fastModel,
    // thinking counts toward this limit
    maxTokens: 2000,
    system: 'トレッドミル（ランニングマシン）でやった運動の文章を読み取り、JSONだけを返します。形式: {"segments":[{"type":"interval","sets":セット数,"runSec":1回に走った秒数,"runKmh":走った速度,"restSec":1回の休憩の秒数,"restKmh":休憩中の速度,"inclinePct":傾斜},{"type":"walkかrun","sec":秒数,"kmh":速度,"inclinePct":傾斜}]}。書かれた順に並べます。「13キロ」「13km」のような速度は時速(km/h)です。「1分」は60秒です。休憩中に止まった場合や、休憩中の速度が書かれていない場合、restKmhは0にします。傾斜はトレッドミルの表示の数字をそのまま入れます（「度」と書かれていても数字はそのまま）。傾斜が書かれていなければ0、それ以外の書かれていない値はnullにします。運動の内容が読み取れないときは {"segments":[]} を返します。',
    messages: [{ role: 'user', content: text }],
  });
  const json = extractJson(out);
  const val = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
  const segs = (Array.isArray(json?.segments) ? json.segments : []).map((s) => {
    if (!s || typeof s !== 'object') return null;
    if (s.type === 'interval') {
      return { type: 'interval', sets: val(s.sets), runSec: val(s.runSec), runKmh: val(s.runKmh), restSec: val(s.restSec) ?? 0, restKmh: val(s.restKmh) ?? 0, inclinePct: val(s.inclinePct) ?? 0 };
    }
    if (s.type === 'walk' || s.type === 'run') return { type: s.type, sec: val(s.sec), kmh: val(s.kmh), inclinePct: val(s.inclinePct) ?? 0 };
    return null;
  }).filter(Boolean);
  if (!segs.length) throw new Error('内容を読み取れませんでした。下のボタンから区間を追加して入れてください。');
  return segs.slice(0, 12);
}

function treadmillSheet() {
  openSheet((sheet, close) => {
    let segs = [];
    let busy = false;
    const dateInput = h('input', { type: 'date', value: dateKey() });
    const textBox = h('textarea', { rows: 3, placeholder: '例：13キロで1分走って1分休憩を5セット。そのあと傾斜15で4.5キロ、20分歩いた', 'aria-label': 'トレッドミルでやったこと' });
    const parseBtn = h('button', { type: 'button', class: 'btn ghost small', text: 'AIで読み取る' });
    const list = h('div', { class: 'segments' });
    const totalLine = h('p', { class: 'hint' });
    const err = h('p', { class: 'error-text', hidden: true });
    const showError = (msg) => {
      err.textContent = msg;
      err.hidden = !msg;
    };
    const drawTotal = () => {
      const t = treadmillTotals(segs);
      totalLine.textContent = segs.length ? `合計 ${fmtMinSec(t.sec)}・約${fmtKm(t.meters)}km（距離は速度×時間で計算）` : '下のボタンで区間を追加してください。';
    };
    const editor = (seg, i) => {
      const fields = [];
      const num = (label, key, unit, integer) => {
        const f = numberField(label, seg[key], unit, integer);
        f.input.addEventListener('input', () => {
          seg[key] = f.read();
          drawTotal();
        });
        fields.push(f.el);
      };
      const dur = (label, key) => {
        const f = durationField(label, seg[key]);
        f.inputs.forEach((x) => x.addEventListener('input', () => {
          seg[key] = f.read();
          drawTotal();
        }));
        fields.push(f.el);
      };
      if (seg.type === 'interval') {
        num('走る速度', 'runKmh', 'km/h');
        num('セット数', 'sets', 'セット', true);
        dur('走る時間', 'runSec');
        dur('休憩の時間', 'restSec');
        num('休憩中の速度', 'restKmh', 'km/h');
        num('傾斜', 'inclinePct', '%');
      } else {
        num('速度', 'kmh', 'km/h');
        num('傾斜', 'inclinePct', '%');
        dur('時間', 'sec');
      }
      return h('div', { class: 'segment' },
        h('div', { class: 'segment-head' },
          h('strong', { text: `${i + 1}. ${SEG_LABEL[seg.type]}` }),
          h('button', {
            type: 'button',
            class: 'link-btn',
            text: 'この区間を消す',
            onClick: () => {
              segs.splice(i, 1);
              drawList();
            },
          })),
        h('div', { class: 'segment-grid' }, fields),
        seg.type === 'interval' ? h('p', { class: 'hint', text: '休憩で止まったときは、休憩中の速度は0のままで大丈夫です。' }) : null);
    };
    const drawList = () => {
      list.replaceChildren(...segs.map(editor));
      drawTotal();
    };
    const addSeg = (type) => {
      segs.push(type === 'interval'
        ? { type, sets: null, runSec: 60, runKmh: null, restSec: 60, restKmh: 0, inclinePct: 0 }
        : { type, sec: null, kmh: null, inclinePct: 0 });
      drawList();
    };
    parseBtn.addEventListener('click', async () => {
      const text = textBox.value.trim();
      if (!text || busy) return;
      busy = true;
      parseBtn.disabled = true;
      parseBtn.textContent = '読み取り中…';
      showError('');
      try {
        segs = await aiParseTreadmill(text);
        drawList();
      } catch (e) {
        showError(e.message);
      }
      busy = false;
      parseBtn.disabled = false;
      parseBtn.textContent = 'AIで読み取る';
    });
    sheet.append(
      h('h2', { text: 'トレッドミルを記録' }),
      h('p', { class: 'hint', text: 'GPSは使いません。速度・時間・傾斜は、トレッドミルの表示の数字を入れてください（傾斜はふつう%表示です）。' }),
      h('label', { class: 'field' }, h('span', { text: '日付' }), dateInput),
      state.settings.apiKey
        ? h('div', { class: 'field' }, h('span', { text: '文章で入れる（AIが区間に分けます）' }), textBox, h('div', { style: { marginTop: '8px' } }, parseBtn))
        : null,
      list,
      h('div', { class: 'chips', style: { marginTop: '12px' } },
        h('button', { type: 'button', class: 'chip', text: '＋ インターバル', onClick: () => addSeg('interval') }),
        h('button', { type: 'button', class: 'chip', text: '＋ 歩く', onClick: () => addSeg('walk') }),
        h('button', { type: 'button', class: 'chip', text: '＋ 走る', onClick: () => addSeg('run') })),
      totalLine,
      err,
      h('div', { class: 'sheet-actions' },
        h('button', { type: 'button', class: 'btn ghost', text: 'やめる', onClick: close }),
        h('button', {
          type: 'button',
          class: 'btn',
          style: domain('blue'),
          text: '記録する',
          onClick: () => {
            if (!segs.length) {
              showError('区間を1つ以上追加してください。');
              return;
            }
            if (!dateInput.value) {
              showError('日付を入れてください。');
              return;
            }
            const clean = [];
            for (let i = 0; i < segs.length; i += 1) {
              const r = cleanSegment(segs[i], i);
              if (r.error) {
                showError(r.error);
                return;
              }
              clean.push(r.seg);
            }
            const t = treadmillTotals(clean);
            const startedAt = dateInput.value === dateKey() ? Date.now() : keyToDate(dateInput.value).getTime();
            state.runs.unshift({ id: uid(), date: dateInput.value, startedAt, durationSec: t.sec, distanceM: Math.round(t.meters), points: [], source: 'treadmill', segments: clean });
            state.runs.sort((a, b) => (b.date === a.date ? b.startedAt - a.startedAt : b.date.localeCompare(a.date)));
            save();
            close();
            render();
            toast('トレッドミルを記録しました');
          },
        })),
    );
    drawTotal();
  });
}

function runDetailSheet(run) {
  openSheet((sheet, close) => {
    const big = routeSketch(run.points);
    big.setAttribute('class', '');
    big.style.cssText = 'width:100%;height:auto;aspect-ratio:1;max-height:42vh;background:var(--ink);border-radius:16px;margin-top:10px';
    sheet.append(
      h('h2', { text: `${fmtDateJp(run.date)}のラン` }),
      run.points?.length > 1 ? big : null,
      h('div', { class: 'metrics', style: { marginTop: '12px' } },
        h('div', { class: 'metric' }, h('div', { class: 'v', text: fmtKm(run.distanceM) }), h('div', { class: 'l', text: '距離 km' })),
        h('div', { class: 'metric' }, h('div', { class: 'v', text: fmtDuration(run.durationSec) }), h('div', { class: 'l', text: '時間' })),
        run.source === 'treadmill'
          ? h('div', { class: 'metric' }, h('div', { class: 'v', text: fmtNum(Math.round((run.distanceM / Math.max(1, run.durationSec)) * 36) / 10) }), h('div', { class: 'l', text: '平均 km/h' }))
          : h('div', { class: 'metric' }, h('div', { class: 'v', text: fmtPace(run.distanceM ? run.durationSec / (run.distanceM / 1000) : NaN) }), h('div', { class: 'l', text: 'ペース /km' }))),
      run.source === 'treadmill' ? h('ol', { class: 'seg-list' }, (run.segments || []).map((s) => h('li', { text: segmentText(s) }))) : null,
      run.source === 'treadmill' ? h('p', { class: 'hint', text: 'トレッドミルの記録です。距離は速度×時間から計算した目安です。' }) : null,
      h('div', { class: 'sheet-actions' },
        h('button', {
          type: 'button',
          class: 'btn danger',
          text: 'この記録を消す',
          onClick: () => {
            close();
            confirmSheet({
              title: 'このランの記録を消しますか？',
              body: '消した記録は元に戻せません。',
              confirmLabel: '消す',
              danger: true,
              onConfirm: () => { state.runs = state.runs.filter((x) => x.id !== run.id); save(); render(); },
            });
          },
        }),
        h('button', { type: 'button', class: 'btn quiet', text: '閉じる', onClick: close })),
    );
  });
}

/* ------------------------------------------------------------------ */
/* FOOD                                                                */
/* ------------------------------------------------------------------ */
const photo = { file: null, previewUrl: '', memo: '', busy: false, result: null, error: '', fix: '', corrections: [] };

function foodScreen() {
  const today = dateKey();
  const frag = document.createDocumentFragment();
  frag.append(section('今日のたんぱく質', null, proteinBlock(today), quickFoodChips(),
    h('div', { style: { marginTop: '10px' } }, h('button', { type: 'button', class: 'link-btn', text: 'よく使う食品を編集', onClick: editQuickFoodsSheet }))));

  frag.append(section('写真・文字から推定', state.settings.apiKey ? null : 'APIキーが必要です', photoBlock()));

  // manual add
  const nameInput = h('input', { type: 'text', placeholder: '例：サラダチキン', 'aria-label': '食品名' });
  const gInput = h('input', { type: 'number', inputmode: 'decimal', step: '0.1', min: '0', placeholder: 'g', 'aria-label': 'たんぱく質のグラム数', style: { width: '84px', flex: 'none' } });
  frag.append(section('手で入力', null,
    h('div', { class: 'quick-add' }, nameInput, gInput,
      h('button', {
        type: 'button',
        class: 'btn small',
        text: '追加',
        onClick: () => {
          const g = parseFloat(normalizeDigits(gInput.value));
          const label = nameInput.value.trim();
          if (!label || !(g >= 0)) { toast('食品名とたんぱく質のグラム数を入れてください。'); return; }
          addFood({ label, proteinG: g, source: 'manual' });
        },
      }))));

  // today's entries
  const entries = state.foods.filter((f) => f.date === today);
  frag.append(section('今日の記録', entries.length ? `${entries.length}件` : null,
    entries.length
      ? h('div', { class: 'list' }, entries.map((f) => h('div', { class: 'row' },
        h('div', { class: 'grow' },
          h('div', { class: 'title', text: f.label }),
          h('div', { class: 'desc', text: `${new Date(f.at).getHours()}:${pad2(new Date(f.at).getMinutes())}${f.kcal ? `、約${Math.round(f.kcal)}kcal` : ''}${f.source === 'photo' ? '、写真から推定' : f.source === 'text' ? '、文字から推定' : ''}` })),
        h('span', { class: 'figure', text: `${fmtNum(f.proteinG)}g` }),
        h('button', {
          type: 'button',
          class: 'icon-btn',
          'aria-label': `${f.label}の記録を消す`,
          onClick: () => {
            state.foods = state.foods.filter((x) => x.id !== f.id);
            save();
            render();
            toast(`${f.label}を消しました`, { action: '元に戻す', onAction: () => { state.foods.unshift(f); save(); render(); } });
          },
        }, icon('close')))))
      : h('p', { class: 'empty', text: '上のボタンを押すと記録できます。' })));

  // last 7 days
  const target = Number(state.settings.proteinTargetG) || 110;
  frag.append(section('この7日間', `目標 ${fmtNum(target)}g`,
    h('div', { class: 'bars', role: 'img', 'aria-label': 'この7日間のたんぱく質' }, lastDays(7).map((key) => {
      const total = proteinOn(key);
      const height = Math.max(4, Math.round(clamp(total / target, 0, 1) * 70));
      return h('div', { class: 'bar' },
        h('span', { class: 'num', style: { color: 'var(--chalk)', fontSize: '0.8rem' }, text: fmtNum(total) }),
        h('i', { class: total >= target ? 'hit' : null, style: { height: `${height}px` } }),
        h('span', { text: WEEKDAYS[keyToDate(key).getDay()] }));
    }))));
  return frag;
}

function photoBlock() {
  const wrap = h('div');
  if (!state.settings.apiKey) {
    wrap.append(notice('写真の解析にはClaude APIのキーが必要です', '設定でキーを入れると、写真から料理ごとのたんぱく質とカロリーを推定できます。推定には誤差があるので、目安として使ってください。',
      h('div', { style: { marginTop: '10px' } }, h('button', { type: 'button', class: 'btn small', text: '設定を開く', onClick: openSettings }))));
    return wrap;
  }
  const fileInput = h('input', { type: 'file', accept: 'image/*', class: 'sr-only', 'aria-label': '食事の写真' });
  fileInput.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    if (!f) return;
    if (photo.previewUrl) URL.revokeObjectURL(photo.previewUrl);
    photo.file = f;
    photo.previewUrl = URL.createObjectURL(f);
    photo.result = null;
    photo.error = '';
    rerenderKeepScroll();
  });
  const memo = h('input', { type: 'text', value: photo.memo, placeholder: '例：りんご1個、白モンスター1本', 'aria-label': '食べたもの', onInput: (e) => { photo.memo = e.target.value; } });
  wrap.append(
    h('div', { class: 'photo-pick' },
      h('button', { type: 'button', class: 'btn quiet', onClick: () => fileInput.click() }, icon('camera'), photo.file ? '写真を変える' : '写真を撮る・選ぶ'),
      photo.previewUrl ? h('img', { src: photo.previewUrl, alt: '選んだ食事の写真', style: { width: '64px', height: '64px', objectFit: 'cover', borderRadius: '12px' } }) : null),
    fileInput,
    h('label', { class: 'field' }, h('span', { text: '食べたもの・メモ（写真なしでも推定できます）' }), memo));
  if (!photo.result) {
    wrap.append(h('div', { style: { marginTop: '12px' } },
      h('button', { type: 'button', class: 'btn', style: domain('yellow'), disabled: photo.busy, text: photo.busy ? '推定しています…' : '推定する', onClick: () => runPhotoEstimate() })));
  }
  if (photo.error) wrap.append(h('p', { class: 'error-text', text: photo.error }));
  if (photo.result) {
    const items = photo.result.items;
    const total = items.reduce((s, x) => s + (Number(x.proteinG) || 0), 0);
    const kcal = items.reduce((s, x) => s + (Number(x.kcal) || 0), 0);
    wrap.append(h('div', { class: 'estimate' },
      h('div', { class: 'list' }, items.map((it) => h('div', { class: 'row' },
        h('div', { class: 'grow' }, h('div', { class: 'title', text: it.name }), it.kcal ? h('div', { class: 'desc', text: `約${Math.round(it.kcal)}kcal` }) : null),
        h('span', { class: 'figure', text: `${fmtNum(it.proteinG)}g` })))),
      photo.result.note ? h('p', { class: 'hint', text: photo.result.note }) : null,
      photo.corrections.length ? h('p', { class: 'hint', text: `反映したコメント：${photo.corrections.join('／')}` }) : null,
      h('label', { class: 'field' },
        h('span', { text: '違うところがあれば、書いて推定し直せます' }),
        h('input', { type: 'text', value: photo.fix, placeholder: '例：マヨネーズは入っていない', 'aria-label': '直したいところ', onInput: (e) => { photo.fix = e.target.value; } })),
      h('div', { style: { marginTop: '10px' } },
        h('button', { type: 'button', class: 'btn ghost small', disabled: photo.busy, text: photo.busy ? '推定し直しています…' : 'コメントで推定し直す', onClick: reEstimate })),
      h('div', { class: 'sheet-actions', style: { marginTop: '12px' } },
        h('button', { type: 'button', class: 'btn ghost', disabled: photo.busy, text: 'やり直す', onClick: () => { photo.result = null; photo.corrections = []; photo.fix = ''; rerenderKeepScroll(); } }),
        h('button', {
          type: 'button',
          class: 'btn',
          style: domain('yellow'),
          disabled: photo.busy,
          text: `${fmtNum(total)}g を記録する`,
          onClick: () => {
            const label = items.map((x) => x.name).slice(0, 3).join('、') + (items.length > 3 ? 'ほか' : '');
            const source = photo.result.source;
            resetPhoto();
            addFood({ label: label || '食事', proteinG: Math.round(total * 10) / 10, kcal: kcal || null, source });
          },
        }))));
  }
  return wrap;
}

function resetPhoto() {
  if (photo.previewUrl) URL.revokeObjectURL(photo.previewUrl);
  Object.assign(photo, { file: null, previewUrl: '', memo: '', busy: false, result: null, error: '', fix: '', corrections: [] });
}

async function runPhotoEstimate(correction = '') {
  if (photo.busy) return;
  const memoText = photo.memo.trim();
  if (!photo.file && !memoText) {
    photo.error = '写真を撮るか、食べたものを書いてください。';
    rerenderKeepScroll();
    return;
  }
  photo.busy = true;
  photo.error = '';
  rerenderKeepScroll();
  try {
    // text alone is enough: "りんご1個" works without a photo
    const content = [];
    if (photo.file) {
      const data = await fileToJpegBase64(photo.file, 1024);
      content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } });
    }
    // a correction reuses the same photo and memo, and adds the comments to the previous estimate
    const corrections = correction ? [...photo.corrections, correction] : [];
    const lines = [`メモ: ${memoText || 'なし'}`];
    if (corrections.length && photo.result) {
      lines.push(`前回の推定: ${photo.result.items.map((it) => `${it.name} たんぱく質${fmtNum(it.proteinG)}g・${Math.round(it.kcal)}kcal`).join('、')}`);
      lines.push('修正コメント:', ...corrections.map((c) => `- ${c}`));
    }
    content.push({ type: 'text', text: lines.join('\n') });
    const text = await callClaude({
      model: state.settings.chatModel,
      maxTokens: 3000,
      system: 'あなたは管理栄養士のアシスタントです。食事の写真やメモ（食べた物を文字で書いただけの場合もあります）から、料理・食品ごとのたんぱく質(g)とエネルギー(kcal)を推定します。商品名があれば、その商品の一般的な栄養成分表示の値を使います。量の指定がなければ日本の一般的な1人前を基準にし、見えない量は控えめに見積もります。修正コメントがあれば、それを最優先して前回の推定を直します。出力はJSONだけにしてください。形式: {"items":[{"name":"料理名","proteinG":数値,"kcal":数値}],"note":"推定の前提を1文で"}',
      messages: [{ role: 'user', content }],
    });
    const json = extractJson(text);
    const items = Array.isArray(json?.items)
      ? json.items.filter((x) => x && x.name).map((x) => ({ name: String(x.name).slice(0, 40), proteinG: Math.max(0, Number(x.proteinG) || 0), kcal: Math.max(0, Number(x.kcal) || 0) }))
      : [];
    if (!items.length) {
      throw new Error(photo.file
        ? '写真から料理を読み取れませんでした。明るい場所で、料理全体が入るように撮り直してください。'
        : '食べたものを読み取れませんでした。「りんご1個」のように、食べたものと量を書いてください。');
    }
    photo.result = { items, note: typeof json.note === 'string' ? json.note.slice(0, 160) : '', source: photo.file ? 'photo' : 'text' };
    if (correction) {
      photo.corrections = corrections;
      photo.fix = '';
    }
  } catch (e) {
    photo.error = e.message || '推定できませんでした。';
  }
  photo.busy = false;
  rerenderKeepScroll();
}

function reEstimate() {
  const fix = photo.fix.trim();
  if (!fix) {
    photo.error = '直したいところを書いてください。';
    rerenderKeepScroll();
    return;
  }
  runPhotoEstimate(fix);
}

function fileToJpegBase64(file, maxSide) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.82).split(',')[1]);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('写真を読み込めませんでした。別の写真で試してください。'));
    };
    img.src = url;
  });
}

function editQuickFoodsSheet() {
  const draft = state.quickFoods.map((q) => ({ ...q }));
  openSheet((sheet, close) => {
    const listEl = h('div');
    const draw = () => {
      listEl.replaceChildren(...draft.map((q, i) => h('div', { class: 'field-row', style: { gridTemplateColumns: '1fr 84px auto', alignItems: 'end' } },
        h('label', { class: 'field' }, h('span', { text: '食品名' }), h('input', { type: 'text', value: q.label, onInput: (e) => { q.label = e.target.value; } })),
        h('label', { class: 'field' }, h('span', { text: 'g' }), h('input', { type: 'number', inputmode: 'decimal', step: '0.1', value: q.proteinG, onInput: (e) => { q.proteinG = parseFloat(e.target.value) || 0; } })),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': `${q.label}を消す`, onClick: () => { draft.splice(i, 1); draw(); } }, icon('close')))));
    };
    draw();
    sheet.append(
      h('h2', { text: 'よく使う食品' }),
      h('p', { class: 'hint', text: 'たんぱく質のグラム数は、パッケージの表示や食品成分表の値を入れてください。' }),
      listEl,
      h('div', { style: { marginTop: '12px' } },
        h('button', { type: 'button', class: 'btn ghost small', onClick: () => { draft.push({ label: '', proteinG: 0 }); draw(); } }, icon('plus'), '食品を追加')),
      h('div', { class: 'sheet-actions' },
        h('button', { type: 'button', class: 'btn ghost', text: 'やめる', onClick: close }),
        h('button', {
          type: 'button',
          class: 'btn',
          style: domain('yellow'),
          text: '保存する',
          onClick: () => {
            state.quickFoods = draft.filter((q) => q.label.trim()).map((q) => ({ label: q.label.trim(), proteinG: q.proteinG }));
            save();
            close();
            render();
          },
        })),
    );
  });
}

/* ------------------------------------------------------------------ */
/* COACH (Claude API, bring-your-own-key)                              */
/* ------------------------------------------------------------------ */
const coach = { busy: false, error: '' };

function coachScreen() {
  const frag = document.createDocumentFragment();
  if (!state.settings.apiKey) {
    frag.append(h('div', { class: 'sec' }, notice(
      'コーチを使うにはClaude APIのキーが必要です',
      '設定でキーを入れると、筋トレ・ラン・食事の記録を見ながら相談できます。キーはこの端末の中だけに保存されます。',
      h('div', { style: { marginTop: '10px' } }, h('button', { type: 'button', class: 'btn small', text: '設定を開く', onClick: openSettings })))));
    return frag;
  }

  const chat = h('div', { class: 'chat', 'aria-live': 'polite' });
  if (!state.chat.length) {
    chat.append(h('p', { class: 'empty', text: '記録をもとに答えます。下の例をタップするか、自由に質問してください。' }));
    chat.append(h('div', { class: 'chips', style: domain('green') },
      ['今日のトレーニングは何をすればいい？', 'たんぱく質、あと何で取ればいい？', '最近のランの調子はどう？'].map((q) => h('button', { type: 'button', class: 'chip', text: q, onClick: () => sendCoach(q) }))));
  }
  for (const m of state.chat) chat.append(h('div', { class: `msg ${m.role}`, text: m.text }));
  if (coach.busy) chat.append(h('div', { class: 'msg assistant pending', text: '考えています…' }));
  if (coach.error) chat.append(h('p', { class: 'error-text', text: coach.error }));
  frag.append(h('div', { class: 'sec' }, chat));

  const box = h('textarea', { rows: 1, placeholder: '質問を入力', 'aria-label': 'コーチへの質問', enterkeyhint: 'send' });
  box.addEventListener('input', () => { box.style.height = 'auto'; box.style.height = `${Math.min(120, box.scrollHeight)}px`; });
  const send = () => { const q = box.value.trim(); if (q) sendCoach(q); };
  frag.append(h('div', { class: 'composer' }, box,
    h('button', { type: 'button', class: 'icon-btn', style: { width: '44px', height: '44px', background: 'var(--green)', borderColor: 'var(--green)', color: 'var(--ink)' }, 'aria-label': '送信', disabled: coach.busy, onClick: send }, icon('send'))));
  if (state.chat.length) {
    frag.append(h('div', { style: { textAlign: 'center' } },
      h('button', { type: 'button', class: 'link-btn', text: '会話をリセット', onClick: () => { state.chat = []; coach.error = ''; save(); render(); } })));
  }
  requestAnimationFrame(() => { if (currentTab === 'coach') screenEl.scrollTop = screenEl.scrollHeight; });
  return frag;
}

async function sendCoach(question) {
  if (coach.busy) return;
  coach.error = '';
  state.chat.push({ role: 'user', text: question, at: Date.now() });
  coach.busy = true;
  save();
  render();
  try {
    const history = buildHistory(state.chat, 16);
    const answer = await callClaude({
      model: state.settings.chatModel,
      maxTokens: 4000,
      system: `あなたはこのユーザー専属のトレーニングコーチです。日本語で、やさしく、短めに答えます。数字は記録にもとづいて具体的に示し、記録にないことは推測だと伝えます。医学的な診断はしません。痛みやしびれ、体調不良の相談には、休むことと医療機関の受診をすすめます。\n\n# ユーザーの記録（今日は${fmtDateJp(dateKey())}）\n${buildContext()}`,
      messages: history,
    });
    state.chat.push({ role: 'assistant', text: answer || '（返答が空でした）', at: Date.now() });
    if (state.chat.length > 60) state.chat = state.chat.slice(-60);
  } catch (e) {
    coach.error = e.message;
  }
  coach.busy = false;
  save();
  if (currentTab === 'coach') render();
}

// the API wants the conversation to open with the user and to alternate roles
function buildHistory(chat, max) {
  const out = [];
  for (const m of chat.slice(-max)) {
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.content += `\n\n${m.text}`;
    else out.push({ role: m.role, content: m.text });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  return out;
}

// base: the last of the 7 days (today unless a past day is being summarised)
function buildContext(base = new Date()) {
  const s = state.settings;
  const lines = [];
  lines.push(`- 体重: 約${fmtNum(s.bodyWeightKg)}kg、たんぱく質の目標: 1日${fmtNum(s.proteinTargetG)}g`);
  lines.push(`- 登録メニュー: ${state.templates.map((t) => `${t.name}（${t.exercises.map((e) => `${e.name} ${fmtNum(e.weightKg)}kg×${e.reps}回×${e.sets}セット`).join('、') || '種目なし'}）`).join(' / ')}`);
  lines.push(`- 毎日のチェック項目: ${s.habits.join('、') || 'なし'}`);
  lines.push(`- 水の目安: ふだん${fmtL(s.waterTargetMl)}L、運動した日${fmtL(s.waterTrainingMl)}L`);
  lines.push('- 直近7日間:');
  for (const key of lastDays(7, base)) {
    const parts = [];
    const ws = workoutsOn(key);
    if (ws.length) parts.push(`筋トレ ${ws.map((w) => `${w.templateName}[${w.exercises.map((e) => `${e.name} ${setsSummary(e.sets, e)}`).join(' / ')}]`).join(' ')}`);
    const rs = runsOn(key);
    if (rs.length) parts.push(`ラン ${rs.map((r) => (r.source === 'treadmill' ? `トレッドミル ${fmtDuration(r.durationSec)}・約${fmtKm(r.distanceM)}km（${(r.segments || []).map(segmentText).join('、')}）` : `${fmtKm(r.distanceM)}km ${fmtDuration(r.durationSec)}`)).join('、')}`);
    const p = proteinOn(key);
    if (p) parts.push(`たんぱく質 ${fmtNum(p)}g`);
    const wml = waterOn(key);
    if (wml) parts.push(`水 ${fmtL(wml)}L`);
    const hl = state.habitLog[key];
    const doneHabits = hl ? Object.keys(hl).filter((k) => hl[k]) : [];
    if (doneHabits.length) parts.push(`チェック済み ${doneHabits.join('、')}`);
    lines.push(`  - ${fmtDateJp(key)}: ${parts.join('、') || '記録なし'}`);
  }
  return lines.join('\n');
}

async function aiParseWorkout(text) {
  const out = await callClaude({
    model: state.settings.fastModel,
    maxTokens: 1500,
    system: '筋トレの記録文を読み取り、JSONだけを返します。形式: {"name":"種目名","weightKg":数値,"reps":数値,"sets":数値}。重さが無ければ0、回数が無ければ0、セット数が無ければ0。種目名が読み取れない時は {"name":""} を返します。',
    messages: [{ role: 'user', content: text }],
  });
  const json = extractJson(out);
  if (!json || !json.name) throw new Error('種目名を読み取れませんでした。「種目名 重さ 回数」の順で入力してください。');
  return {
    name: String(json.name).slice(0, 40),
    weightKg: Math.max(0, Number(json.weightKg) || 0),
    reps: Math.max(0, parseInt(json.reps, 10) || 0),
    sets: clamp(parseInt(json.sets, 10) || 0, 0, 20),
  };
}

function extractJson(text) {
  if (!text) return null;
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function callClaude({ model, system, messages, maxTokens }) {
  const key = (state.settings.apiKey || '').trim();
  if (!key) throw new Error('Claude APIのキーが入っていません。設定から入力してください。');
  if (!navigator.onLine) throw new Error('オフラインです。電波のある場所でもう一度試してください。');
  let res;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ model, max_tokens: maxTokens, system, messages }),
    });
  } catch {
    throw new Error('Claudeにつながりませんでした。電波を確認して、もう一度試してください。');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || '';
    if (res.status === 401) throw new Error('APIキーが正しくありません。設定でキーを確認してください。');
    if (res.status === 429) throw new Error('リクエストが多すぎます。1分ほど待ってから試してください。');
    if (res.status === 400 && /credit|balance/i.test(msg)) throw new Error('APIの残高が足りません。Claude Consoleで残高を確認してください。');
    if (res.status === 404 || /model/i.test(msg)) throw new Error(`モデル「${model}」が使えません。設定でモデル名を確認してください。`);
    throw new Error(`Claudeからエラーが返りました（${res.status}）。${msg}`);
  }
  const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
  // thinking counts toward max_tokens, so a long think can end before any text
  if (!text && data.stop_reason === 'max_tokens') throw new Error('返事を作る途中で上限に達しました。もう一度試してください。');
  return text;
}

/* ------------------------------------------------------------------ */
/* SETTINGS & BACKUP                                                   */
/* ------------------------------------------------------------------ */
function openSettings() {
  const s = state.settings;
  openSheet((sheet, close) => {
    const weight = h('input', { type: 'number', inputmode: 'decimal', step: '0.1', value: s.bodyWeightKg });
    const target = h('input', { type: 'number', inputmode: 'numeric', step: '1', value: s.proteinTargetG });
    const waterBase = h('input', { type: 'number', inputmode: 'numeric', step: '100', min: '200', value: s.waterTargetMl });
    const waterTraining = h('input', { type: 'number', inputmode: 'numeric', step: '100', min: '200', value: s.waterTrainingMl });
    const restInput = h('input', { type: 'number', inputmode: 'numeric', step: '15', min: '15', value: s.restSec });
    const stepInput = h('input', { type: 'number', inputmode: 'decimal', step: '0.5', min: '0.5', value: s.weightStepKg });
    const dumbbellStepInput = h('input', { type: 'number', inputmode: 'decimal', step: '0.5', min: '0.5', value: s.dumbbellStepKg });
    let goal = GOAL_LABEL[s.trainingGoal] ? s.trainingGoal : 'hypertrophy';
    const goalChips = h('div', { class: 'chips' });
    const drawGoal = () => goalChips.replaceChildren(...Object.entries(GOAL_LABEL).map(([key, text]) => h('button', {
      type: 'button',
      class: key === goal ? 'chip on' : 'chip',
      'aria-pressed': key === goal ? 'true' : 'false',
      text,
      onClick: () => {
        goal = key;
        drawGoal();
      },
    })));
    drawGoal();
    const autoRest = h('input', { type: 'checkbox', checked: s.autoRest, style: { width: '22px', height: '22px', accentColor: 'var(--red)' } });
    const habits = h('textarea', { rows: 3, value: s.habits.join('\n') });
    const apiKey = h('input', { type: 'password', value: s.apiKey, autocomplete: 'off', placeholder: 'sk-ant-…', spellcheck: 'false' });
    const chatModel = h('input', { type: 'text', value: s.chatModel, autocapitalize: 'off', spellcheck: 'false' });
    const fastModel = h('input', { type: 'text', value: s.fastModel, autocapitalize: 'off', spellcheck: 'false' });
    const notifState = h('span', { class: 'hint', text: notificationLabel() });

    sheet.append(
      h('h2', { text: '設定' }),
      h('div', { class: 'field-row' },
        h('label', { class: 'field' }, h('span', { text: '体重（kg）' }), weight),
        h('label', { class: 'field' }, h('span', { text: 'たんぱく質の目標（g）' }), target)),
      h('button', {
        type: 'button',
        class: 'link-btn',
        text: '体重×1.6で目標を計算する',
        onClick: () => { target.value = Math.round((parseFloat(weight.value) || 0) * 1.6); },
      }),
      h('div', { class: 'field-row' },
        h('label', { class: 'field' }, h('span', { text: '水・ふだん（mL）' }), waterBase),
        h('label', { class: 'field' }, h('span', { text: '水・運動した日（mL）' }), waterTraining)),
      h('label', { class: 'field' }, h('span', { text: '休憩タイマー（秒）' }), restInput),
      h('label', { class: 'inline', style: { marginTop: '14px' } }, autoRest, h('span', { text: 'セットを完了したら休憩タイマーを始める' })),
      h('div', { class: 'field' }, h('span', { text: '筋トレの目的（重量アップの判定に使います）' }), goalChips),
      h('div', { class: 'field-row' },
        h('label', { class: 'field' }, h('span', { text: 'ダンベルの刻み（kg）' }), dumbbellStepInput),
        h('label', { class: 'field' }, h('span', { text: 'その他の器具の刻み（kg）' }), stepInput)),
      h('p', { class: 'hint', text: 'バーベルは2.5kg、マシンとケーブルは5kg刻みで計算します。種目ごとの刻みは、筋トレ中に種目名の下の説明をタップすると変えられます。' }),
      h('label', { class: 'field' }, h('span', { text: '毎日のチェック項目（1行に1つ）' }), habits),
      h('label', { class: 'field' }, h('span', { text: 'Claude APIのキー' }), apiKey),
      h('p', { class: 'hint' },
        'キーは ',
        h('a', { href: 'https://platform.claude.com/', target: '_blank', rel: 'noopener', style: { color: 'var(--chalk)' }, text: 'Claude Console' }),
        ' の Settings → API keys で作れます。この端末の中だけに保存され、Claude APIへの送信にだけ使います。書き出したバックアップには含まれません。'),
      h('div', { class: 'field-row' },
        h('label', { class: 'field' }, h('span', { text: '会話・写真のモデル' }), chatModel),
        h('label', { class: 'field' }, h('span', { text: '入力解析のモデル' }), fastModel)),
      h('div', { class: 'field' }, h('span', { text: '通知' }),
        h('div', { class: 'inline' },
          h('button', {
            type: 'button',
            class: 'btn quiet small',
            text: '通知を許可する',
            onClick: async () => {
              if (!('Notification' in window)) { notifState.textContent = 'この開き方では通知が使えません。ホーム画面のアイコンから開いてください。'; return; }
              await Notification.requestPermission();
              notifState.textContent = notificationLabel();
            },
          }),
          notifState)),
      h('div', { class: 'field' }, h('span', { text: 'バックアップ' }),
        h('div', { class: 'inline', style: { flexWrap: 'wrap' } },
          h('button', { type: 'button', class: 'btn quiet small', text: '記録を書き出す', onClick: exportData }),
          h('button', { type: 'button', class: 'btn quiet small', text: '記録を読み込む', onClick: importData }))),
      h('div', { class: 'sheet-actions' },
        h('button', { type: 'button', class: 'btn ghost', text: '閉じる', onClick: close }),
        h('button', {
          type: 'button',
          class: 'btn',
          style: domain('chalk'),
          text: '保存する',
          onClick: () => {
            s.bodyWeightKg = clamp(parseFloat(weight.value) || s.bodyWeightKg, 20, 300);
            s.proteinTargetG = clamp(parseFloat(target.value) || s.proteinTargetG, 10, 400);
            s.waterTargetMl = clamp(parseInt(waterBase.value, 10) || s.waterTargetMl, 200, 6000);
            s.waterTrainingMl = clamp(parseInt(waterTraining.value, 10) || s.waterTrainingMl, 200, 6000);
            s.restSec = clamp(parseInt(restInput.value, 10) || s.restSec, 15, 900);
            s.weightStepKg = clamp(parseFloat(stepInput.value) || s.weightStepKg, 0.25, 20);
            s.dumbbellStepKg = clamp(parseFloat(dumbbellStepInput.value) || s.dumbbellStepKg, 0.25, 20);
            s.trainingGoal = goal;
            s.autoRest = autoRest.checked;
            s.habits = habits.value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 12);
            s.apiKey = apiKey.value.trim();
            s.chatModel = chatModel.value.trim() || defaultState().settings.chatModel;
            s.fastModel = fastModel.value.trim() || defaultState().settings.fastModel;
            save();
            close();
            render();
            toast('設定を保存しました');
          },
        })),
      h('div', { style: { marginTop: '28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
        h('span', { class: 'hint', text: `KITAE ${APP_VERSION}` }),
        h('button', {
          type: 'button',
          class: 'link-btn',
          style: { color: 'var(--danger)' },
          text: '記録を全部消す',
          onClick: () => {
            close();
            confirmSheet({
              title: '記録を全部消しますか？',
              body: '筋トレ・ラン・食事・チェック・会話の記録がすべて消えます。先に「記録を書き出す」でバックアップを取っておくと安心です。',
              confirmLabel: '全部消す',
              danger: true,
              onConfirm: () => {
                const keep = { apiKey: state.settings.apiKey };
                state = defaultState();
                state.settings.apiKey = keep.apiKey;
                saveNow();
                render();
                toast('記録を全部消しました');
              },
            });
          },
        })),
    );
  });
}

function notificationLabel() {
  if (!('Notification' in window)) return 'ホーム画面のアイコンから開くと使えます';
  if (Notification.permission === 'granted') return '許可されています';
  if (Notification.permission === 'denied') return 'オフです。iPhoneの設定から変更できます';
  return 'まだ許可されていません';
}

async function exportData() {
  const copy = JSON.parse(JSON.stringify(state));
  copy.settings.apiKey = '';
  copy.exportedAt = new Date().toISOString();
  const name = `kitae-backup-${dateKey()}.json`;
  const blob = new Blob([JSON.stringify(copy, null, 2)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'KITAEのバックアップ' });
      return;
    }
  } catch (e) {
    if (e?.name === 'AbortError') return;
  }
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function importData() {
  layer.querySelector('input.import-file')?.remove();
  const input = h('input', { type: 'file', accept: 'application/json,.json', class: 'sr-only import-file', 'aria-hidden': 'true', tabindex: '-1' });
  layer.append(input);
  input.addEventListener('change', async () => {
    const f = input.files?.[0];
    input.remove();
    if (!f) return;
    let data = null;
    try {
      data = JSON.parse(await f.text());
    } catch {
      data = null;
    }
    if (!data || typeof data !== 'object' || !data.settings || !Array.isArray(data.workouts)) {
      toast('KITAEのバックアップファイルではないようです。');
      return;
    }
    confirmSheet({
      title: 'バックアップを読み込みますか？',
      body: '今の記録は、読み込んだ内容に置き換わります。',
      confirmLabel: '読み込む',
      onConfirm: () => {
        const key = state.settings.apiKey;
        state = mergeState(defaultState(), data);
        state.settings.apiKey = key;
        saveNow();
        render();
        toast('バックアップを読み込みました');
      },
    });
  });
  input.click();
}

/* ------------------------------------------------------------------ */
/* boot                                                                */
/* ------------------------------------------------------------------ */
const SCREENS = { home: homeScreen, lift: liftScreen, run: runScreen, food: foodScreen, coach: coachScreen };

// 1.0.2: both AI tasks run on Opus; move the old defaults over once
function migrateSettings() {
  const s = state.settings;
  if (s.opusMigrated) return;
  if (s.chatModel === 'claude-sonnet-5-5') s.chatModel = 'claude-opus-5-5';
  if (s.fastModel === 'claude-haiku-5-5') s.fastModel = 'claude-opus-5-5';
  s.opusMigrated = true;
  save();
}

function restoreActiveRun() {
  const r = state.activeRun;
  if (!r) return;
  if (r.status === 'running') {
    // the app was closed mid-run: keep the time up to the last tick and pause
    const last = Math.max(r.resumedAt, r.lastTickAt || r.resumedAt);
    r.accumulatedMs += last - r.resumedAt;
    r.status = 'paused';
    save();
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    saveNow();
    return;
  }
  refreshWake();
  checkForUpdate();
  if (state.activeRun?.status === 'running' && runEngine.watchId != null) {
    // restart the GPS watch after returning to the app; the gap is bridged in a straight line
    const keep = runEngine.lastFix;
    beginWatch();
    runEngine.lastFix = keep;
  }
  tickRest();
  if (!state.activeRun && !rest.el) render();
});
window.addEventListener('pagehide', saveNow);
document.addEventListener('pointerdown', unlockAudio, { once: true });

let swReg = null;
let lastUpdateCheck = 0;

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    swReg = reg;
    if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(worker);
      });
    });
  }).catch(() => {});
  // the first install only takes control of the page; later changes mean a new version
  let hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) {
      hadController = true;
      return;
    }
    if (reloading) return;
    reloading = true;
    saveNow();
    location.reload();
  });
}

// switch to a new version right away when nothing is in progress
function offerUpdate(worker) {
  if (state.activeRun || rest.el || coach.busy || photo.busy || daily.busy || library.busy) return; // try again the next time the app is opened
  const typing = document.activeElement?.matches?.('input, textarea');
  if (state.session || typing || layer.querySelector('.backdrop')) {
    toast('新しいバージョンがあります', { action: '更新する', duration: 6000, onAction: () => applyUpdate(worker) });
    return;
  }
  applyUpdate(worker);
}

function applyUpdate(worker) {
  try {
    sessionStorage.setItem('kitae.updated', '1');
  } catch {
    /* the notice after reloading is optional */
  }
  worker.postMessage('skipWaiting');
}

// look for a new version each time the app comes back to the screen
function checkForUpdate() {
  if (!swReg) return;
  if (swReg.waiting && navigator.serviceWorker.controller) {
    offerUpdate(swReg.waiting);
    return;
  }
  if (Date.now() - lastUpdateCheck < 60000) return;
  lastUpdateCheck = Date.now();
  swReg.update().catch(() => {});
}

function showUpdatedNotice() {
  try {
    if (!sessionStorage.getItem('kitae.updated')) return;
    sessionStorage.removeItem('kitae.updated');
  } catch {
    return;
  }
  toast(`新しいバージョン（${APP_VERSION}）にしました`);
}

migrateSettings();
restoreActiveRun();
// reopen straight into a run or workout that is still in progress
if (state.activeRun) currentTab = 'run';
else if (state.session) currentTab = 'lift';
render();
showUpdatedNotice();
registerServiceWorker();

// exposed for automated checks only
window.__kitae = { parseWorkoutText, parseDurationText, fmtPace, fmtDuration, haversine, buildContext, progressionFor, profileOf, repRangeFor, stepFor, get state() { return state; } };
