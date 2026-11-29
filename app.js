'use strict';
/* 띠아네룩북 — 언이 · 띠용이 · 아띠의 데일리룩 달력 */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

/* ---------------- 기본 정의 ---------------- */
const MEMBERS = [
  { id: 'eoni', name: '언이', color: '#2C2A25' },
  { id: 'ddiyong', name: '띠용이', color: '#F5C842' },
  { id: 'atti', name: '아띠', color: '#F4A6B8' }
];
const M = Object.fromEntries(MEMBERS.map(m => [m.id, m]));
const KIDS = ['ddiyong', 'atti'];
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const WEATHERS = [
  { id: 'clear', label: '맑음' },
  { id: 'cloudy', label: '구름' },
  { id: 'rain', label: '비' },
  { id: 'snow', label: '눈' }
];

/* WMO 날씨 코드 → 앱의 날씨 id */
const WMO_WEATHER = {
  0: 'clear',
  1: 'cloudy', 2: 'cloudy', 3: 'cloudy', 45: 'cloudy', 48: 'cloudy',
  51: 'rain', 53: 'rain', 55: 'rain', 56: 'rain', 57: 'rain',
  61: 'rain', 63: 'rain', 65: 'rain', 66: 'rain', 67: 'rain',
  71: 'snow', 73: 'snow', 75: 'snow', 77: 'snow',
  80: 'rain', 81: 'rain', 82: 'rain', 85: 'snow', 86: 'snow',
  95: 'rain', 96: 'rain', 99: 'rain'
};
const weatherOfCode = code => WMO_WEATHER[Number(code)] || 'cloudy';

const pad = n => String(n).padStart(2, '0');
const isoOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const todayISO = () => isoOf(new Date());
const monthKey = (y, m) => `${y}-${pad(m + 1)}`;

/* ---------------- 동네 날씨 (기기 위치 + Open-Meteo) ---------------- */
const LocalWeather = (() => {
  const SS_KEY = 'ddiane.weather.v1';
  const TTL = 20 * 60 * 1000;          // 같은 날·같은 동네는 20분 캐시
  const mem = new Map();
  let denied = false;
  try { denied = sessionStorage.getItem('ddiane.weather.denied') === '1'; } catch (e) { /* ignore */ }

  const roundTemp = v => {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return null;
    return n === 0 ? 0 : n;
  };
  /* 좌표는 소수점 둘째 자리까지 묶어 캐시 키로만 쓴다 (저장·노출하지 않음) */
  const cell = (lat, lon) => `${Number(lat).toFixed(2)},${Number(lon).toFixed(2)}`;

  function cacheRead() {
    try { return JSON.parse(sessionStorage.getItem(SS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function cacheWrite(obj) {
    try { sessionStorage.setItem(SS_KEY, JSON.stringify(obj)); } catch (e) { /* ignore */ }
  }

  function position() {
    return new Promise((res, rej) => {
      if (!navigator.geolocation) return rej({ reason: 'unsupported' });
      navigator.geolocation.getCurrentPosition(
        p => res(p.coords),
        err => rej({ reason: err && err.code === 1 ? 'denied' : 'unavailable' }),
        { enableHighAccuracy: false, timeout: 9000, maximumAge: 5 * 60 * 1000 }
      );
    });
  }

  async function get(dateStr, opts = {}) {
    const force = !!opts.force;
    if (denied && !force) return { ok: false, reason: 'denied' };

    let coords;
    try {
      coords = await position();
    } catch (e) {
      if (e && e.reason === 'denied') {
        denied = true;
        try { sessionStorage.setItem('ddiane.weather.denied', '1'); } catch (err) { /* ignore */ }
      }
      return { ok: false, reason: (e && e.reason) || 'unavailable' };
    }

    const key = `${dateStr}|${cell(coords.latitude, coords.longitude)}`;
    const now = Date.now();
    if (!force) {
      const hit = mem.get(key) || cacheRead()[key];
      if (hit && now - hit.at < TTL) return { ok: true, weather: hit.weather, tMin: hit.tMin, tMax: hit.tMax, at: hit.at, cached: true };
    }

    const url = 'https://api.open-meteo.com/v1/forecast'
      + `?latitude=${Number(coords.latitude).toFixed(3)}&longitude=${Number(coords.longitude).toFixed(3)}`
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto';

    let data;
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res || !res.ok) return { ok: false, reason: 'http' };
      data = await res.json();
    } catch (e) {
      return { ok: false, reason: 'network' };
    }

    const daily = (data && data.daily) || {};
    const times = daily.time || [];
    const i = times.indexOf(dateStr);
    if (i < 0) return { ok: false, reason: 'range' };

    const out = {
      weather: weatherOfCode(daily.weather_code && daily.weather_code[i]),
      tMin: roundTemp(daily.temperature_2m_min && daily.temperature_2m_min[i]),
      tMax: roundTemp(daily.temperature_2m_max && daily.temperature_2m_max[i]),
      at: now
    };
    mem.set(key, out);
    const c = cacheRead(); c[key] = out; cacheWrite(c);
    return { ok: true, ...out };
  }

  return { get, get denied() { return denied; } };
})();

const hasTemp = v => v !== null && v !== undefined && v !== '';
const AUTO_TRIED_KEY = 'ddiane.weather.autotried';
let weatherBusy = false;

async function permissionGranted() {
  try {
    if (!navigator.permissions || !navigator.permissions.query) return false;
    const st = await navigator.permissions.query({ name: 'geolocation' });
    return st.state === 'granted';
  } catch (e) { return false; }
}

/* 자동 입력은 이번 세션에서 한 번만 위치 권한을 묻고, 그 뒤에는 허용된 경우에만 시도한다 */
async function autofillWeatherIfEmpty() {
  const d = state.draft;
  if (!d || d.date !== todayISO()) return;
  if (d.weather || hasTemp(d.tMin) || hasTemp(d.tMax)) return;
  let tried = false;
  try { tried = sessionStorage.getItem(AUTO_TRIED_KEY) === '1'; } catch (e) { /* ignore */ }
  if (tried && !(await permissionGranted())) return;
  try { sessionStorage.setItem(AUTO_TRIED_KEY, '1'); } catch (e) { /* ignore */ }
  if (!state.draft || state.draft.date !== d.date) return;
  fillLocalWeather({ manual: false });
}

function applyWeather(d, w, force) {
  if (!d) return false;
  let filled = false;
  if (w.weather && (force || !d.weather)) { d.weather = w.weather; filled = true; }
  if (w.tMin != null && (force || !hasTemp(d.tMin))) { d.tMin = w.tMin; filled = true; }
  if (w.tMax != null && (force || !hasTemp(d.tMax))) { d.tMax = w.tMax; filled = true; }
  if (!filled) return false;

  $$('#weatherRow .wbtn').forEach(x => x.classList.toggle('on', x.dataset.w === d.weather));
  const mn = $('#tMin'), mx = $('#tMax');
  if (mn) mn.value = hasTemp(d.tMin) ? d.tMin : '';
  if (mx) mx.value = hasTemp(d.tMax) ? d.tMax : '';
  return true;
}

async function fillLocalWeather(opts = {}) {
  const manual = !!opts.manual;
  const d = state.draft;
  const btn = $('#localWeatherBtn');
  if (!d || weatherBusy) return false;

  weatherBusy = true;
  if (btn) {
    btn.classList.remove('ok');
    btn.classList.add('loading');
    btn.disabled = true;
    const lb = $('.wnow-t', btn);
    if (lb) lb.textContent = '불러오는 중…';
  }

  const target = d.date;
  const r = await LocalWeather.get(target, { force: manual });

  weatherBusy = false;
  if (btn) {
    btn.classList.remove('loading');
    btn.disabled = false;
    const lb = $('.wnow-t', btn);
    if (lb) lb.textContent = '내 동네 날씨';
  }
  if (!state.draft || state.draft.date !== target) return false;   // 다른 날짜로 넘어갔으면 버린다

  if (!r.ok) {
    if (manual) {
      const msg = r.reason === 'denied' || r.reason === 'unsupported'
        ? '위치 권한을 허용하면 동네 기온이 자동으로 들어가요'
        : r.reason === 'range'
          ? '이 날짜는 날씨 예보 범위 밖이에요'
          : '날씨를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요';
      toast(msg);
    }
    return false;
  }

  const filled = applyWeather(state.draft, r, manual);
  if (manual) {
    if (filled) toast('내 동네 날씨를 채웠어요');
  } else if (filled && btn) {
    btn.classList.add('ok');
    setTimeout(() => btn.classList.remove('ok'), 2400);
  }
  return filled;
}

const state = {
  view: 'kids',            // kids | eoni
  filter: 'both',          // kids 보기: both | ddiyong | atti
  y: 0, m: 0,
  sel: '',
  entries: new Map(),
  samples: false,
  sampleCache: new Map(),
  sampleReady: new Set(),  // 'YYYY-MM' 샘플 생성 완료
  draft: null,
  sheetMember: 'ddiyong',
  autoCut: true            // 사진을 넣으면 자동으로 누끼를 딸지 (설정에 저장)
};

const AUTO_CUT_KEY = 'ddiane.lookbook.autocut';

/* ---------------- 저장소 (IndexedDB) ---------------- */
const Store = (() => {
  const NAME = 'ddiane-lookbook', VER = 1, LSKEY = 'ddiane.lookbook.v1';
  let dbp = null, mode = 'idb';

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      let req;
      try { req = indexedDB.open(NAME, VER); } catch (e) { return rej(e); }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('entries')) db.createObjectStore('entries', { keyPath: 'date' });
      };
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
      req.onblocked = () => rej(new Error('blocked'));
    });
    return dbp;
  }
  const lsAll = () => { try { return JSON.parse(localStorage.getItem(LSKEY) || '{}'); } catch (e) { return {}; } };
  const lsSave = o => localStorage.setItem(LSKEY, JSON.stringify(o));

  return {
    get mode() { return mode; },
    async all() {
      try {
        const db = await open();
        return await new Promise((res, rej) => {
          const rq = db.transaction('entries', 'readonly').objectStore('entries').getAll();
          rq.onsuccess = () => res(rq.result || []);
          rq.onerror = () => rej(rq.error);
        });
      } catch (e) {
        mode = 'ls';
        return Object.values(lsAll());
      }
    },
    async put(entry) {
      if (mode === 'idb') {
        try {
          const db = await open();
          await new Promise((res, rej) => {
            const tx = db.transaction('entries', 'readwrite');
            tx.objectStore('entries').put(entry);
            tx.oncomplete = res; tx.onerror = () => rej(tx.error);
          });
          return true;
        } catch (e) {
          mode = 'ls';
        }
      }
      const o = lsAll(); o[entry.date] = entry; lsSave(o);
      return true;
    },
    async del(date) {
      if (mode === 'idb') {
        try {
          const db = await open();
          await new Promise((res, rej) => {
            const tx = db.transaction('entries', 'readwrite');
            tx.objectStore('entries').delete(date);
            tx.oncomplete = res; tx.onerror = () => rej(tx.error);
          });
          return true;
        } catch (e) { mode = 'ls'; }
      }
      const o = lsAll(); delete o[date]; lsSave(o);
    },
    async clear() {
      if (mode === 'idb') {
        try {
          const db = await open();
          await new Promise((res, rej) => {
            const tx = db.transaction('entries', 'readwrite');
            tx.objectStore('entries').clear();
            tx.oncomplete = res; tx.onerror = () => rej(tx.error);
          });
          return true;
        } catch (e) { mode = 'ls'; }
      }
      lsSave({});
    }
  };
})();

/* ---------------- 작은 유틸 ---------------- */
let toastTimer = null;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function entryFor(date) {
  if (state.entries.has(date)) return state.entries.get(date);
  if (state.samples) return sampleEntry(date);
  return null;
}
function visibleIds() {
  if (state.view === 'eoni') return ['eoni'];
  if (state.filter === 'ddiyong') return ['ddiyong'];
  if (state.filter === 'atti') return ['atti'];
  return KIDS.slice();
}
function shownMembers(entry) {
  if (!entry || !entry.members) return [];
  return visibleIds()
    .map(id => ({ id, name: M[id].name, color: M[id].color, ...(entry.members[id] || {}) }))
    .filter(m => !!m.img);
}
function tempText(e) {
  if (!e) return '';
  const has = v => v !== null && v !== undefined && v !== '';
  if (!has(e.tMin) && !has(e.tMax)) return '';
  const a = has(e.tMin) ? `${e.tMin}°` : '–';
  const b = has(e.tMax) ? `${e.tMax}°` : '–';
  return `${a}/${b}`;
}
function dateLabel(date) {
  const d = parseISO(date);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`;
}
function shortDate(date) {
  const d = parseISO(date);
  return `${d.getMonth() + 1}.${d.getDate()}(${WEEK[d.getDay()]})`;
}

/* ---------------- 렌더 ---------------- */
function renderHeader() {
  $('#yearText').textContent = `${state.y}년`;
  $('#monthTitle').textContent = `${state.m + 1}월`;
  $$('#chips .chip').forEach(b => {
    const f = b.dataset.f;
    b.classList.toggle('on', state.filter === (f === 'all' ? 'both' : f));
  });
  const segKids = $('#segKids');
  const segEoni = $('#segEoni');
  if (segKids) { segKids.classList.toggle('on', state.view === 'kids'); segKids.setAttribute('aria-selected', String(state.view === 'kids')); }
  if (segEoni) { segEoni.classList.toggle('on', state.view === 'eoni'); segEoni.setAttribute('aria-selected', String(state.view === 'eoni')); }
  $('#chips').hidden = state.view !== 'kids';
}

function renderBanner() {
  const e = entryFor(state.sel);
  const d = parseISO(state.sel);
  const month = d.getMonth() + 1;
  const weather = (e && e.weather) || 'clear';
  $('#bannerSvg').innerHTML = ART.scene(month, weather);

  const kids = shownMembers(e);
  const stage = $('#bannerStage');
  stage.dataset.n = String(kids.length);
  stage.innerHTML = kids.map(k => `<figure class="bstk"><span class="bshadow"></span><img src="${k.img}" alt="${k.name} 룩"></figure>`).join('');

  const badge = $('#bannerBadge');
  const tt = tempText(e);
  const wl = weather && WEATHERS.find(w => w.id === weather);
  if (e || tt) {
    badge.hidden = false;
    badge.innerHTML = `${wl ? ART.weatherIcon(weather, 15) : ''}<span>${esc(dateLabel(state.sel))}</span>${tt ? `<span class="bt">${esc(tt)}</span>` : ''}`;
  } else {
    badge.hidden = false;
    badge.innerHTML = `<span>${esc(dateLabel(state.sel))}</span>`;
  }
  $('#sampleTag').hidden = !(state.samples && !state.entries.has(state.sel) && !!e);
}

function wavePath(w, h = 11) {
  const amp = 3.6, seg = 24;
  let d = `M0 ${h / 2}`;
  for (let x = 0; x < w + seg; x += seg) d += ` q ${seg / 4} ${-amp} ${seg / 2} 0 q ${seg / 4} ${amp} ${seg / 2} 0`;
  return d;
}
function renderWave() {
  const svg = $('#weekWave');
  const w = svg.clientWidth || 370;
  svg.setAttribute('viewBox', `0 0 ${w} 11`);
  svg.innerHTML = `<path d="${wavePath(w)}"/>`;
}

function renderCalendar() {
  const grid = $('#calGrid');
  const first = new Date(state.y, state.m, 1);
  const startDow = first.getDay();
  const days = new Date(state.y, state.m + 1, 0).getDate();
  const today = todayISO();
  let html = '';
  for (let i = 0; i < startDow; i++) html += `<div class="cell empty"></div>`;
  for (let d = 1; d <= days; d++) {
    const date = isoOf(new Date(state.y, state.m, d));
    const e = entryFor(date);
    const kids = shownMembers(e);
    const tt = tempText(e);
    const cls = ['cell'];
    if (date === state.sel) cls.push('sel');
    if (date === today) cls.push('today');
    const n = Math.min(kids.length, 3);
    html += `<div class="${cls.join(' ')}" data-date="${date}" role="button" tabindex="0" aria-label="${esc(dateLabel(date))} 기록">
      <div class="ctop">
        <span class="dnum">${d}</span>
        <span class="wcol">
          ${e && e.weather ? `<span class="wico">${ART.weatherIcon(e.weather, 15)}</span>` : ''}
          ${tt && !kids.length ? `<span class="ctemp">${esc(tt)}</span>` : ''}
        </span>
      </div>
      ${n ? `<div class="stk n${n}">${kids.slice(0, 3).map(k => `<img src="${k.img}" alt="">`).join('')}</div>` : ''}
    </div>`;
  }
  grid.innerHTML = html;
}

function render() {
  renderHeader();
  renderBanner();
  renderCalendar();
  requestAnimationFrame(renderWave);
  if (state.samples) ensureSampleMonth(state.y, state.m);
}

/* ---------------- 시트 (날짜 기록) ---------------- */
function slotsForView() {
  return state.view === 'eoni' ? ['eoni'] : KIDS.slice();
}

function buildSheet() {
  const d = state.draft;
  $('#sheetTitle').textContent = dateLabel(d.date);
  $('#sheetSub').textContent = state.view === 'eoni'
    ? '언이 오늘의 룩을 남겨 보세요'
    : '사진은 붙여넣기 또는 앨범에서 골라 주세요';

  $('#weatherRow').innerHTML = WEATHERS.map(w =>
    `<button class="wbtn ${d.weather === w.id ? 'on' : ''}" data-w="${w.id}">${ART.weatherIcon(w.id, 26)}<span>${w.label}</span></button>`).join('');

  $('#tMin').value = d.tMin === '' || d.tMin == null ? '' : d.tMin;
  $('#tMax').value = d.tMax === '' || d.tMax == null ? '' : d.tMax;

  const slots = slotsForView();
  const tabs = $('#mtabs');
  tabs.style.gridTemplateColumns = `repeat(${slots.length},1fr)`;
  tabs.innerHTML = slots.map(id => {
    const mem = d.members[id] || {};
    return `<button class="mtab ${slots.length === 1 || state.sheetMember === id ? 'on' : ''} ${mem.img ? 'filled' : ''}" data-tab="${id}">
      ${M[id].name}<i class="mdot" style="--c:${M[id].color}"></i></button>`;
  }).join('');

  $('#mpanels').innerHTML = slots.map(id => panelHTML(id)).join('');
  slots.forEach(id => {
    const memo = $(`.memo[data-memo="${id}"]`);
    if (memo) memo.value = (d.members[id] && d.members[id].memo) || '';
    renderPz(id);
  });
  bindPanels();
  showPanel(state.sheetMember);
  $('#delEntry').hidden = !state.entries.has(d.date);
}

function panelHTML(id) {
  const m = M[id];
  return `<div class="mpanel" data-m="${id}">
    <div class="pz-wrap">
      <div class="pz" data-pz="${id}" contenteditable="true" spellcheck="false" aria-label="${m.name} 사진 붙여넣기 영역">
        <div class="pz-load">사진 준비 중…</div>
        <div class="pz-hint">${m.name} 사진</div>
      </div>
      <div class="pz-tools">
        <label class="tool">앨범에서 선택<input type="file" accept="image/*" data-file="${id}" hidden></label>
        <button class="tool" data-clip="${id}">붙여넣기</button>
        <button class="tool danger" data-clear="${id}">지우기</button>
      </div>
      <div class="pz-cut" data-cut="${id}" hidden></div>
    </div>
    <textarea class="memo" data-memo="${id}" rows="3" placeholder="${m.name} 오늘의 옷 · 브랜드 / 사이즈 / 코디"></textarea>
  </div>`;
}

function renderPz(id) {
  const pz = $(`.pz[data-pz="${id}"]`);
  if (!pz) return;
  const mem = state.draft.members[id] || {};
  const has = !!mem.img;
  pz.classList.toggle('has', has);
  pz.innerHTML = `<div class="pz-load">사진 준비 중…</div><div class="pz-hint">${M[id].name} 사진</div>` +
    (has ? `<img src="${mem.img}" alt="${M[id].name} 사진">` : '');
  pz.setAttribute('contenteditable', has ? 'false' : 'true');
  updateCutBar(id);
}

/* ---------------- 자동 누끼 (배경 지우기) ---------------- */
const CUT_LIB_URL = 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm';
const CUT_MAX = 1024;          // 아이폰 메모리를 생각해 먼저 줄여 둔다
const CUT_FAIL_KEY = 'ddiane.cut.failed';
const cutBusy = {};
let cutLibPromise = null;

function loadCutLib() {
  if (!cutLibPromise) {
    cutLibPromise = import(CUT_LIB_URL).catch(e => { cutLibPromise = null; throw e; });
  }
  return cutLibPromise;
}

function cutBarHTML(id) {
  const mem = state.draft && state.draft.members[id];
  if (!mem || !mem.img || cutBusy[id]) return '';
  const canCut = mem.kind !== 'sticker';
  const canRestore = !!mem.raw;
  if (!canCut && !canRestore) return '';
  return (canCut ? `<button class="tool cut" data-cutout="${id}">✂️ 자동 누끼</button>` : '') +
    (canRestore ? `<button class="tool restore" data-restore="${id}">↩️ 원본으로</button>` : '');
}

function updateCutBar(id) {
  const box = $(`.pz-cut[data-cut="${id}"]`);
  if (!box) return;
  const html = cutBarHTML(id);
  box.innerHTML = html;
  box.hidden = !html;
}

function setPanelBusy(id, text) {
  const pz = $(`.pz[data-pz="${id}"]`);
  if (!pz) return;
  const load = $('.pz-load', pz);
  if (text) {
    if (load) load.textContent = text;
    pz.classList.add('loading');
  } else {
    pz.classList.remove('loading');
  }
}

/* 어떤 사진이든 최대 CUT_MAX 로 줄여 PNG 로 만든다 */
async function resizeToPng(src, max = CUT_MAX) {
  const bmp = await fileToBitmap(src);
  const sc = Math.min(1, max / Math.max(bmp.width || 1, bmp.height || 1));
  const w = Math.max(1, Math.round((bmp.width || 1) * sc));
  const h = Math.max(1, Math.round((bmp.height || 1) * sc));
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.drawImage(bmp, 0, 0, w, h);
  return await new Promise(res => cv.toBlob(b => res(b), 'image/png'));
}

/* 테두리가 거의 같은 색이어야 '단색 배경' 사진으로 보고 폴백을 시도한다
   (복잡한 배경은 캔버스 폴백이 엉뚱하게 잘리므로 시도하지 않는다) */
function borderUniform(px, w, h) {
  const step = Math.max(1, Math.floor(Math.min(w, h) / 40));
  const acc = [];
  let sr = 0, sg = 0, sb = 0, n = 0;
  const add = (x, y) => {
    const i = (y * w + x) * 4;
    if (px[i + 3] <= 8) return;
    acc.push(px[i], px[i + 1], px[i + 2]);
    sr += px[i]; sg += px[i + 1]; sb += px[i + 2]; n++;
  };
  for (let x = 0; x < w; x += step) { add(x, 0); add(x, h - 1); }
  for (let y = 0; y < h; y += step) { add(0, y); add(w - 1, y); }
  if (n < 8) return false;
  const mr = sr / n, mg = sg / n, mb = sb / n;
  let far = 0;
  for (let k = 0; k < n; k++) {
    const dr = acc[k * 3] - mr, dg = acc[k * 3 + 1] - mg, db = acc[k * 3 + 2] - mb;
    if (Math.sqrt(dr * dr + dg * dg + db * db) > 46) far++;
  }
  return far / n < 0.25;
}

/* 네트워크·메모리 문제로 모델을 못 쓰는 환경을 위한 캔버스 폴백:
   테두리에서 이어진 단색 배경을 지운다 (효과 없으면 실패로 돌린다) */
async function quickCutout(pngBlob) {
  const bmp = await fileToBitmap(pngBlob);
  const w = bmp.width, h = bmp.height;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.drawImage(bmp, 0, 0);
  const img = ctx.getImageData(0, 0, w, h);
  const px = img.data;
  if (!borderUniform(px, w, h)) throw new Error('busy-background');
  const TOL = 52 * 52 * 3;
  const seen = new Uint8Array(w * h);
  const queue = [];
  const push = (x, y, r, g, b) => {
    const i = y * w + x;
    if (seen[i]) return;
    seen[i] = 1;
    queue.push(x, y, r, g, b);
  };
  const seed = (x, y) => {
    const i = (y * w + x) * 4;
    push(x, y, px[i], px[i + 1], px[i + 2]);
  };
  for (let x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
  for (let y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }

  let removed = 0;
  for (let q = 0; q < queue.length; q += 5) {
    const x = queue[q], y = queue[q + 1], r = queue[q + 2], g = queue[q + 3], b = queue[q + 4];
    const i = (y * w + x) * 4;
    if (px[i + 3] > 0) { px[i + 3] = 0; removed++; }
    const nb = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
    for (const [nx, ny] of nb) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      if (seen[j]) continue;
      const k = j * 4;
      const d = (px[k] - r) ** 2 + (px[k + 1] - g) ** 2 + (px[k + 2] - b) ** 2;
      if (d > TOL) continue;
      push(nx, ny, r, g, b);
    }
  }

  const ratio = removed / (w * h);
  if (ratio < 0.08 || ratio > 0.92) throw new Error('cutout-weak');
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  out.getContext('2d').putImageData(img, 0, 0);
  return await new Promise(res => out.toBlob(b => res(b), 'image/png'));
}

/* 모델(지연 로딩) → 실패하면 캔버스 폴백 */
async function removeBackgroundBlob(src, onStage) {
  const png = await resizeToPng(src, CUT_MAX);
  if (!png) throw new Error('resize');
  try {
    const lib = await loadCutLib();
    const remove = lib.removeBackground || lib.default;
    if (typeof remove !== 'function') throw new Error('no-lib');
    onStage('누끼 따는 중…');
    const out = await remove(png, {
      model: 'isnet_quint8',
      output: { format: 'image/png' },
      progress: (key, current, total) => {
        if (/^fetch/.test(String(key))) {
          const pct = total ? Math.round((current / total) * 100) : 0;
          onStage(`누끼 모델 받는 중… ${pct}%`);
        } else {
          onStage('누끼 따는 중…');
        }
      }
    });
    if (out && out.size) return out;
  } catch (e) {
    console.warn('[cutout] model', e);
  }
  onStage('누끼 따는 중…');
  return await quickCutout(await resizeToPng(png, 640));
}

function cutoutSource(mem) {
  if (mem.srcBlob) return mem.srcBlob;
  return fetch(mem.img).then(r => r.blob());
}

async function runCutout(id) {
  const d = state.draft;
  if (!d || cutBusy[id]) return;
  const mem = d.members[id];
  if (!mem || !mem.img) return;

  cutBusy[id] = true;
  updateCutBar(id);
  setPanelBusy(id, '누끼 준비 중…');
  let ok = false;
  try {
    const src = await cutoutSource(mem);
    const cutBlob = await removeBackgroundBlob(src, txt => setPanelBusy(id, txt));
    const bmp = await fileToBitmap(cutBlob);
    const res = await processPhoto(bmp, M[id].color, { sharpen: true });
    if (res.kind !== 'sticker') throw new Error('cutout-empty');
    const cur = state.draft && state.draft.members[id];
    if (!cur) return;
    const raw = cur.raw || { img: cur.img, ar: cur.ar || null, kind: cur.kind || 'photo' };
    state.draft.members[id] = { ...cur, img: res.url, ar: res.w / res.h, kind: res.kind, raw };
    renderPz(id);
    toast('누끼를 따서 넣었어요');
    ok = true;
  } catch (e) {
    console.warn('[cutout]', e);
    try { sessionStorage.setItem(CUT_FAIL_KEY, '1'); } catch (err) { /* ignore */ }
    toast('자동 누끼를 못 따서 원본으로 넣었어요. 아이폰 사진 앱에서 꾹 눌러 붙여넣기도 가능해요!');
  } finally {
    cutBusy[id] = false;
    setPanelBusy(id, null);
    updateCutBar(id);
  }
  return ok;
}

function restoreOriginal(id) {
  const mem = state.draft && state.draft.members[id];
  if (!mem || !mem.raw) return;
  state.draft.members[id] = { ...mem, img: mem.raw.img, ar: mem.raw.ar, kind: mem.raw.kind };
  renderPz(id);
  toast('원본 사진으로 되돌렸어요');
}

function maybeAutoCutout(id) {
  if (!state.autoCut) return;
  let failed = false;
  try { failed = sessionStorage.getItem(CUT_FAIL_KEY) === '1'; } catch (e) { /* ignore */ }
  if (failed) return;
  const mem = state.draft.members[id];
  if (!mem || mem.kind !== 'photo') return;
  runCutout(id);
}

function showPanel(id) {
  state.sheetMember = id;
  $$('#mpanels .mpanel').forEach(p => p.classList.toggle('on', p.dataset.m === id));
  $$('#mtabs .mtab').forEach(b => b.classList.toggle('on', b.dataset.tab === id));
}

function bindPanels() {
  $$('#mpanels .mpanel').forEach(panel => {
    const id = panel.dataset.m;
    const pz = $('.pz', panel);
    const file = $('input[type=file]', panel);
    const memo = $('.memo', panel);

    pz.addEventListener('paste', ev => onPaste(ev, id));
    pz.addEventListener('input', () => { // 붙여넣기 외 텍스트 입력 방지
      if (!state.draft.members[id].img && pz.textContent.trim()) pz.textContent = '';
    });
    pz.addEventListener('dragover', ev => { ev.preventDefault(); pz.classList.add('drop'); });
    pz.addEventListener('dragleave', () => pz.classList.remove('drop'));
    pz.addEventListener('drop', ev => {
      ev.preventDefault(); pz.classList.remove('drop');
      const f = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
      if (f) setMemberPhoto(id, f);
    });
    file.addEventListener('change', () => {
      const f = file.files && file.files[0];
      if (f) setMemberPhoto(id, f);
      file.value = '';
    });
    $('[data-clear]', panel).addEventListener('click', () => {
      state.draft.members[id] = { ...(state.draft.members[id] || {}), img: null, ar: null, kind: null, raw: null, srcBlob: null };
      renderPz(id);
      const tab = $(`#mtabs .mtab[data-tab="${id}"]`);
      if (tab) tab.classList.remove('filled');
    });
    $('[data-clip]', panel).addEventListener('click', () => pasteFromClipboard(id));
    $('.pz-cut', panel).addEventListener('click', ev => {
      if (ev.target.closest('[data-cutout]')) { runCutout(id); return; }
      if (ev.target.closest('[data-restore]')) restoreOriginal(id);
    });
    memo.addEventListener('input', () => {
      state.draft.members[id].memo = memo.value;
    });
  });
}

async function onPaste(ev, id) {
  const items = (ev.clipboardData && ev.clipboardData.items) || [];
  let file = null;
  for (const it of items) {
    if (it.kind === 'file' && /^image\//.test(it.type)) { file = it.getAsFile(); break; }
  }
  ev.preventDefault();
  if (!file) { toast('사진이 아니라 글자가 복사된 것 같아요'); return; }
  await setMemberPhoto(id, file);
}

async function pasteFromClipboard(id) {
  try {
    if (!navigator.clipboard || !navigator.clipboard.read) throw new Error('no api');
    const items = await navigator.clipboard.read();
    for (const it of items) {
      const type = it.types.find(t => t.startsWith('image/'));
      if (type) {
        const blob = await it.getType(type);
        await setMemberPhoto(id, blob);
        return;
      }
    }
    toast('클립보드에 사진이 없어요');
  } catch (e) {
    toast('사진을 길게 눌러 붙여넣어 주세요');
  }
}

async function setMemberPhoto(id, file, opts = {}) {
  const pz = $(`.pz[data-pz="${id}"]`);
  if (pz) pz.classList.add('loading');
  try {
    const bmp = await fileToBitmap(file);
    const res = await processPhoto(bmp, M[id].color);
    const prev = state.draft.members[id] || {};
    state.draft.members[id] = {
      ...prev,
      img: res.url, ar: res.w / res.h, kind: res.kind,
      srcBlob: file,          // 누끼를 다시 딸 때 쓰는 원본 (이 기기 메모리에만 있음)
      raw: null
    };
    renderPz(id);
    const tab = $(`#mtabs .mtab[data-tab="${id}"]`);
    if (tab) tab.classList.add('filled');
    if (opts.auto !== false) maybeAutoCutout(id);
  } catch (e) {
    console.error(e);
    toast('사진을 읽지 못했어요. 다른 사진으로 해 보세요');
  } finally {
    const p2 = $(`.pz[data-pz="${id}"]`);
    if (p2 && !cutBusy[id]) p2.classList.remove('loading');
  }
}

function openSheet(date) {
  const e = state.entries.get(date) || null;   // 샘플은 보기 전용 — 편집 시에는 실제 기록만 불러온다
  state.sel = date;
  state.draft = {
    date,
    weather: (e && e.weather) || '',
    tMin: e && e.tMin != null ? e.tMin : '',
    tMax: e && e.tMax != null ? e.tMax : '',
    members: {
      eoni: { ...((e && e.members && e.members.eoni) || { memo: '' }) },
      ddiyong: { ...((e && e.members && e.members.ddiyong) || { memo: '' }) },
      atti: { ...((e && e.members && e.members.atti) || { memo: '' }) }
    }
  };
  state.sheetMember = state.view === 'eoni' ? 'eoni' : (state.filter === 'atti' ? 'atti' : 'ddiyong');
  buildSheet();
  render();
  $('#sheet').classList.add('open');
  $('#backdrop').classList.add('show');
  document.body.style.overflow = 'hidden';
  autofillWeatherIfEmpty();
}

function closeSheet() {
  $('#sheet').classList.remove('open');
  if (!$('#settings').classList.contains('open')) {
    $('#backdrop').classList.remove('show');
    document.body.style.overflow = '';
  }
  state.draft = null;
}

async function saveEntry() {
  const d = state.draft;
  if (!d) return;
  const members = {};
  let hasContent = false;
  ['eoni', 'ddiyong', 'atti'].forEach(id => {
    const s = d.members[id] || {};
    const img = s.img || null;
    const memo = (s.memo || '').trim();
    if (img || memo) hasContent = true;
    members[id] = { img, memo, ar: s.ar || null, kind: s.kind || null };
  });
  const tMin = d.tMin === '' ? null : Number(d.tMin);
  const tMax = d.tMax === '' ? null : Number(d.tMax);
  if (d.weather || tMin != null || tMax != null) hasContent = true;

  if (!hasContent) {
    if (state.entries.has(d.date)) {
      await Store.del(d.date);
      state.entries.delete(d.date);
    }
    closeSheet(); render(); toast('기록을 지웠어요');
    return;
  }

  const entry = { date: d.date, weather: d.weather || '', tMin, tMax, members, updatedAt: Date.now() };
  try {
    await Store.put(entry);
    state.entries.set(entry.date, entry);
    closeSheet(); render(); toast('오늘의 룩을 저장했어요');
  } catch (err) {
    console.error(err);
    toast('저장 공간이 부족해요. 사진을 줄여 다시 시도해 주세요');
  }
}

/* ---------------- 사진 처리 (누끼 → 유색 스티커) ---------------- */
async function fileToBitmap(file) {
  if ('createImageBitmap' in window) {
    try { return await createImageBitmap(file); } catch (e) { /* fallback */ }
  }
  return await new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); res(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('decode')); };
    img.src = url;
  });
}

function rrPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/* 모델이 남기는 낮은 알파의 번짐을 지우고 가장자리만 남긴다 */
function sharpenCutoutAlpha(px) {
  const LO = 96, HI = 176, span = HI - LO;
  for (let i = 3; i < px.length; i += 4) {
    const a = px[i];
    if (a <= LO) px[i] = 0;
    else if (a >= HI) px[i] = 255;
    else px[i] = Math.round(((a - LO) / span) * 255);
  }
}

/* 누끼 알파의 작은 자국(점)을 지워 테두리가 사진 주변에 흩날리지 않게 한다 */
function denoiseAlpha(px, w, h) {
  const n = w * h;
  const labels = new Int32Array(n).fill(-1);
  const stack = new Int32Array(n);
  const areas = [];
  let next = 0;
  for (let i = 0; i < n; i++) {
    if (labels[i] !== -1 || px[i * 4 + 3] <= 24) continue;
    const lab = next++;
    let sp = 0, area = 0;
    stack[sp++] = i; labels[i] = lab;
    while (sp > 0) {
      const p = stack[--sp];
      area++;
      const x = p % w, y = (p - x) / w;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const q = ny * w + nx;
          if (labels[q] !== -1 || px[q * 4 + 3] <= 24) continue;
          labels[q] = lab; stack[sp++] = q;
        }
      }
    }
    areas.push(area);
  }
  if (!areas.length) return 0;
  let maxArea = 0;
  for (const a of areas) if (a > maxArea) maxArea = a;
  const minArea = Math.max(60, maxArea * 0.004);
  const keep = areas.map(a => a >= minArea);
  let removed = 0;
  for (let i = 0; i < n; i++) {
    const lab = labels[i];
    if (lab >= 0 && !keep[lab]) { px[i * 4 + 3] = 0; removed++; }
  }
  return removed;
}

async function processPhoto(bmp, color, opts = {}) {
  const MAX = 1000;
  const sc = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * sc));
  const h = Math.max(1, Math.round(bmp.height * sc));
  const src = document.createElement('canvas');
  src.width = w; src.height = h;
  const sx = src.getContext('2d');
  sx.drawImage(bmp, 0, 0, w, h);

  const px = sx.getImageData(0, 0, w, h).data;
  let transparent = 0, sampled = 0;
  for (let i = 3; i < px.length; i += 4 * 11) { sampled++; if (px[i] < 245) transparent++; }
  const alphaRatio = transparent / Math.max(1, sampled);
  const corners = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]
    .filter(([x, y]) => px[(y * w + x) * 4 + 3] < 30).length;
  const isCutout = alphaRatio > 0.06 || corners >= 3;

  if (!isCutout) return photoFrame(src, color);

  /* --- 알파 다듬기 → 경계 찾기 --- */
  if (opts.sharpen) sharpenCutoutAlpha(px);   // 모델이 남긴 번짐만 정리 (직접 만든 누끼 PNG 는 그대로)
  denoiseAlpha(px, w, h);
  sx.putImageData(new ImageData(px, w, h), 0, 0);
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (px[(y * w + x) * 4 + 3] > 22) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return photoFrame(src, color);

  const bw = maxX - minX + 1, bh = maxY - minY + 1;
  const fit = Math.min(820 / bw, 820 / bh, 2.2);
  const dw = Math.max(24, Math.round(bw * fit)), dh = Math.max(24, Math.round(bh * fit));

  const art = document.createElement('canvas');
  art.width = dw; art.height = dh;
  const ac = art.getContext('2d');
  ac.imageSmoothingQuality = 'high';
  ac.drawImage(src, minX, minY, bw, bh, 0, 0, dw, dh);

  /* --- 실루엣(테두리 색) --- */
  const mask = document.createElement('canvas');
  mask.width = dw; mask.height = dh;
  const mc = mask.getContext('2d');
  mc.drawImage(art, 0, 0);
  mc.globalCompositeOperation = 'source-in';
  mc.fillStyle = color;
  mc.fillRect(0, 0, dw, dh);

  const outline = Math.max(5, Math.round(Math.min(dw, dh) * 0.032));
  const margin = outline + Math.round(outline * 0.9) + 6;
  const out = document.createElement('canvas');
  out.width = dw + margin * 2;
  out.height = dh + margin * 2 + Math.round(outline * 0.5);
  const oc = out.getContext('2d');

  /* 부드러운 그림자 */
  const sil = document.createElement('canvas');
  sil.width = mask.width; sil.height = mask.height;
  const sc2 = sil.getContext('2d');
  sc2.filter = 'blur(' + Math.round(outline * 0.5) + 'px)';
  sc2.drawImage(mask, 0, 0);
  sc2.filter = 'none';
  sc2.globalCompositeOperation = 'source-in';
  sc2.fillStyle = 'rgba(46,58,80,0.55)';
  sc2.fillRect(0, 0, sil.width, sil.height);
  oc.globalAlpha = 0.5;
  oc.drawImage(sil, margin, margin + Math.round(outline * 0.55));
  oc.globalAlpha = 1;

  /* 테두리 팽창(dilation) */
  const steps = 28;
  for (let ring = 0; ring < 2; ring++) {
    const r = ring === 0 ? outline : outline * 0.55;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      oc.drawImage(mask, margin + Math.cos(a) * r, margin + Math.sin(a) * r);
    }
  }
  oc.drawImage(art, margin, margin);

  return { url: out.toDataURL('image/png'), w: out.width, h: out.height, kind: 'sticker' };
}

function photoFrame(src, color) {
  const ratio = 1 / 1.18;
  let cw = src.width, ch = Math.round(cw / ratio);
  if (ch > src.height) { ch = src.height; cw = Math.round(ch * ratio); }
  const cx = Math.round((src.width - cw) / 2);
  const cy = Math.round((src.height - ch) * 0.38);

  const maxH = 680;
  const sc = Math.min(1, maxH / ch);
  const w = Math.round(cw * sc), h = Math.round(ch * sc);

  const border = Math.max(5, Math.round(Math.min(w, h) * 0.012)) + 3;
  const pad = 12;
  const out = document.createElement('canvas');
  out.width = w + (border + pad) * 2;
  out.height = h + (border + pad) * 2;
  const oc = out.getContext('2d');
  const x = border + pad, y = border + pad, r = Math.round(Math.min(w, h) * 0.11);

  oc.save();
  oc.shadowColor = 'rgba(44,54,74,.22)';
  oc.shadowBlur = 12;
  oc.shadowOffsetY = 6;
  oc.fillStyle = color;
  rrPath(oc, x - border, y - border, w + border * 2, h + border * 2, r + border);
  oc.fill();
  oc.restore();

  oc.save();
  rrPath(oc, x, y, w, h, r);
  oc.clip();
  oc.drawImage(src, cx, cy, cw, ch, x, y, w, h);
  oc.restore();

  return { url: out.toDataURL('image/png'), w: out.width, h: out.height, kind: 'photo' };
}

/* ---------------- 카드 생성 ---------------- */
function loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}
function drawFit(ctx, img, x, y, w, h, align = 'end') {
  const r = Math.min(w / img.width, h / img.height);
  const dw = img.width * r, dh = img.height * r;
  const dx = x + (w - dw) / 2;
  const dy = align === 'end' ? y + h - dh : y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
  return { dx, dy, dw, dh };
}
function drawGroup(ctx, imgs, x0, cellW, top, hMax, inset, overlap) {
  const n = imgs.length;
  const total = cellW - inset * 2;
  const eachW = (total + overlap * (n - 1)) / n;
  imgs.forEach((im, i) => {
    const x = x0 + inset + i * (eachW - overlap);
    drawFit(ctx, im, x, top, eachW, hMax);
  });
}

function wave(ctx, x, y, w, amp = 4, seg = 26, color = '#F6D24D', lw = 7) {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x, y);
  for (let i = 0; i < w + seg; i += seg) {
    ctx.quadraticCurveTo(x + i + seg / 4, y - amp, x + i + seg / 2, y);
    ctx.quadraticCurveTo(x + i + seg * 0.75, y + amp, x + i + seg, y);
  }
  ctx.stroke();
  ctx.restore();
}
function roundRectFill(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  rrPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

const FONT = (size, family = 'Gaegu', weight = 400) => `${weight} ${size}px "${family}", "Apple SD Gothic Neo", sans-serif`;

async function ensureFonts() {
  if (!document.fonts) return;
  try {
    await Promise.all([
      document.fonts.load('400 54px Jua'),
      document.fonts.load('400 40px Gaegu'),
      document.fonts.load('700 40px Gaegu')
    ]);
  } catch (e) { /* ignore */ }
}

function weekOf(dateISO) {
  const d = parseISO(dateISO);
  const start = new Date(d);
  start.setDate(d.getDate() - d.getDay());
  return [...Array(7)].map((_, i) => {
    const x = new Date(start); x.setDate(start.getDate() + i);
    return isoOf(x);
  });
}

async function buildImage(kind) {
  await ensureFonts();
  const ink = '#2E4E7E';
  const selEntry = entryFor(state.sel);
  const weather = (selEntry && selEntry.weather) || 'clear';
  const tt = tempText(selEntry);
  const wIcon = await loadImage(ART.iconURL(weather, 128, ink));

  if (kind === 'week') {
    const W = 1080, H = 700;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#FFF8EE';
    ctx.fillRect(0, 0, W, H);

    const cx = 26, cy = 22, cw = W - 52, chh = 566;
    ctx.save();
    ctx.shadowColor = 'rgba(60,55,40,.16)';
    ctx.shadowBlur = 26; ctx.shadowOffsetY = 12;
    roundRectFill(ctx, cx, cy, cw, chh, 52, '#fff');
    ctx.restore();

    const d = parseISO(state.sel);
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.font = FONT(52, 'Jua');
    ctx.fillText(`${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`, 74, 122);

    // 날씨 + 기온
    const iconW = 62;
    const tempStr = tt || '';
    ctx.font = FONT(40, 'Gaegu', 700);
    const tempW = tempStr ? ctx.measureText(tempStr).width : 0;
    const rightEdge = W - 74;
    if (tempStr) {
      ctx.fillStyle = ink;
      ctx.textAlign = 'right';
      ctx.fillText(tempStr, rightEdge, 122);
    }
    ctx.drawImage(wIcon, rightEdge - tempW - iconW - 10, 70, iconW, iconW);

    // 요일
    const innerX = 74, innerW = W - 148;
    const colW = innerW / 7;
    ctx.textAlign = 'center';
    ctx.fillStyle = ink;
    ctx.font = FONT(34, 'Jua');
    WEEK.forEach((wd, i) => ctx.fillText(wd, innerX + colW * (i + 0.5), 196));
    wave(ctx, innerX, 214, innerW, 3.4, 26, '#F6D24D', 6.5);

    // 이번 주 스티커
    const week = weekOf(state.sel);
    const numY = 250, top = 262, footY = 556;
    const areaH = footY - top;
    for (let i = 0; i < 7; i++) {
      const date = week[i];
      const x0 = innerX + colW * i;
      const e = entryFor(date);
      const mems = shownMembers(e);
      if (date === state.sel && mems.length) {
        roundRectFill(ctx, x0 + 7, 224, colW - 14, 348, 26, '#FBE9A4');
      }
      if (date === state.sel && !mems.length) {
        roundRectFill(ctx, x0 + colW / 2 - 26, numY + 20, 52, 7, 3.5, '#FBE9A4');
      }
      ctx.save();
      ctx.fillStyle = date === state.sel ? '#2E4E7E' : '#AEB9CC';
      ctx.font = FONT(25, 'Gaegu', date === state.sel ? 700 : 400);
      ctx.textAlign = 'center';
      ctx.fillText(String(parseISO(date).getDate()), x0 + colW / 2, numY);
      ctx.restore();

      if (mems.length) {
        const imgs = await Promise.all(mems.map(m => loadImage(m.img)));
        const n = imgs.length;
        const hMax = n === 1 ? areaH : n === 2 ? areaH - 18 : areaH - 60;
        drawGroup(ctx, imgs, x0, colW, top, hMax, n === 1 ? 8 : 4, n === 2 ? 18 : 14);
      }
    }

    ctx.fillStyle = '#C6B9A3';
    ctx.font = FONT(27, 'Jua');
    ctx.textAlign = 'center';
    ctx.fillText('띠아네룩북', W / 2, 646);
    return cv;
  }

  /* --- 오늘의 룩 --- */
  const W = 900, H = 900;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#FFF8EE';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.shadowColor = 'rgba(60,55,40,.16)';
  ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
  roundRectFill(ctx, 24, 24, W - 48, H - 48, 56, '#fff');
  ctx.restore();

  ctx.fillStyle = ink;
  ctx.font = FONT(58, 'Jua');
  ctx.textAlign = 'left';
  ctx.fillText(shortDate(state.sel), 70, 120);

  const iconW = 76;
  ctx.drawImage(wIcon, W - 70 - iconW, 58, iconW, iconW);
  if (tt) {
    ctx.fillStyle = '#6B82A6';
    ctx.font = FONT(34, 'Gaegu', 700);
    ctx.textAlign = 'right';
    ctx.fillText(tt, W - 70, 172);
  }

  const mems = shownMembers(selEntry);
  if (!mems.length) {
    ctx.fillStyle = '#C9C1B0';
    ctx.font = FONT(38, 'Gaegu');
    ctx.textAlign = 'center';
    ctx.fillText('아직 오늘의 룩이 없어요', W / 2, 450);
    ctx.font = FONT(30, 'Gaegu');
    ctx.fillText('달력에서 날짜를 눌러 사진을 남겨 보세요', W / 2, 500);
  } else {
    const imgs = await Promise.all(mems.map(m => loadImage(m.img)));
    const n = imgs.length;
    const areaTop = 206, areaBottom = 720;
    const areaH = areaBottom - areaTop;
    const hMax = n === 1 ? areaH : n === 2 ? areaH - 20 : areaH - 70;
    const inset = 18, overlap = n === 2 ? 22 : 16;
    drawGroup(ctx, imgs, 46, W - 92, areaTop, hMax, inset, overlap);

    const total = W - 92 - inset * 2;
    const eachW = (total + overlap * (n - 1)) / n;
    mems.forEach((mm, i) => {
      const x = 46 + inset + i * (eachW - overlap);
      ctx.fillStyle = '#7F8FA8';
      ctx.font = FONT(26, 'Jua');
      ctx.textAlign = 'center';
      ctx.fillText(mm.name, x + eachW / 2, areaBottom + 52);
    });
  }

  ctx.fillStyle = '#C6B9A3';
  ctx.font = FONT(26, 'Jua');
  ctx.textAlign = 'center';
  ctx.fillText('띠아네룩북', W / 2, H - 52);
  return cv;
}

function canvasBlob(cv) {
  return new Promise(res => cv.toBlob(b => res(b), 'image/png'));
}

let previewEl = null;
function showPreview(blob, filename) {
  if (!previewEl) {
    previewEl = document.createElement('div');
    previewEl.className = 'preview';
    previewEl.innerHTML = `<img alt="룩 카드 미리보기">
      <div class="pacts">
        <button class="btn primary" data-act="save">저장</button>
        <button class="btn ghost" data-act="share">공유</button>
        <button class="btn ghost" data-act="close">닫기</button>
      </div>`;
    document.body.appendChild(previewEl);
    previewEl.addEventListener('click', async ev => {
      const act = ev.target.dataset && ev.target.dataset.act;
      if (!act) {
        if (ev.target === previewEl) closePreview();
        return;
      }
      const cur = previewEl._blob, name = previewEl._name;
      if (act === 'close') return closePreview();
      if (act === 'save') return downloadBlob(cur, name);
      if (act === 'share') {
        const file = new File([cur], name, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file] }); return; } catch (e) { /* 취소 */ return; }
        }
        downloadBlob(cur, name);
      }
    });
  }
  const url = URL.createObjectURL(blob);
  const img = $('img', previewEl);
  if (previewEl._url) URL.revokeObjectURL(previewEl._url);
  previewEl._url = url;
  previewEl._blob = blob;
  previewEl._name = filename;
  img.src = url;
  previewEl.classList.add('show');
}
function closePreview() {
  if (!previewEl) return;
  previewEl.classList.remove('show');
}
function downloadBlob(blob, name) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('이미지를 저장했어요');
}

async function makeCard(kind) {
  try {
    const cv = await buildImage(kind);
    const blob = await canvasBlob(cv);
    const d = state.sel.replace(/-/g, '');
    const name = `띠아네룩북_${kind === 'week' ? '주간룩' : '오늘룩'}_${d}.png`;
    showPreview(blob, name);
  } catch (e) {
    console.error(e);
    toast('카드를 만들지 못했어요');
  }
}

/* ---------------- 샘플 미리보기 ---------------- */
function sampleFigure(id, palette) {
  const hair = id === 'eoni' ? '#4C3A2E' : '#57433A';
  const outfit = palette.outfit, pants = palette.pants;
  const bun = id === 'atti';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="440" viewBox="0 0 260 440">
    <g stroke="#2C2A25" stroke-width="0" >
      ${bun ? `<circle cx="86" cy="52" r="17" fill="${hair}"/><circle cx="176" cy="52" r="17" fill="${hair}"/>` : ''}
      <ellipse cx="130" cy="96" rx="52" ry="56" fill="#FFE0C8"/>
      <path d="M78 88c0-38 24-58 52-58s52 20 52 58c-10-18-24-26-52-26s-42 8-52 26Z" fill="${hair}"/>
      <ellipse cx="108" cy="100" rx="5.4" ry="6.6" fill="#3A2F2A"/>
      <ellipse cx="152" cy="100" rx="5.4" ry="6.6" fill="#3A2F2A"/>
      <ellipse cx="96" cy="116" rx="9" ry="5.6" fill="#F2B3A8" opacity=".75"/>
      <ellipse cx="164" cy="116" rx="9" ry="5.6" fill="#F2B3A8" opacity=".75"/>
      <path d="M124 118c4 4 8 4 12 0" stroke="#B5766A" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M130 150c-34 0-56 22-58 58l-5 84c0 14 10 22 24 22h78c14 0 24-8 24-22l-5-84c-2-36-24-58-58-58Z" fill="${outfit}"/>
      <path d="M86 200c-14 12-18 34-14 56 2 10 12 12 18 4" fill="${outfit}"/>
      <path d="M174 200c14 12 18 34 14 56-2 10-12 12-18 4" fill="${outfit}"/>
      <ellipse cx="84" cy="262" rx="12" ry="13" fill="#FFE0C8"/>
      <ellipse cx="176" cy="262" rx="12" ry="13" fill="#FFE0C8"/>
      <path d="M108 314h18l-2 74h-16Z" fill="${pants}"/>
      <path d="M134 314h18l2 74h-16Z" fill="${pants}"/>
      <rect x="88" y="386" width="42" height="24" rx="11" fill="#F4F1EA"/>
      <rect x="130" y="386" width="42" height="24" rx="11" fill="#F4F1EA"/>
      <circle cx="106" cy="398" r="4" fill="#2C2A25" opacity=".15"/>
      <circle cx="148" cy="398" r="4" fill="#2C2A25" opacity=".15"/>
    </g>
  </svg>`;
}

async function makeSampleSticker(id) {
  const palettes = {
    eoni: { outfit: '#C7D3C0', pants: '#5D6B7C' },
    ddiyong: { outfit: '#FFC9A8', pants: '#D98C78' },
    atti: { outfit: '#DCCBF2', pants: '#9C86C6' }
  };
  const svg = sampleFigure(id, palettes[id]);
  const bmp = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  const res = await processPhoto(bmp, M[id].color);
  state.sampleCache.set(id, res.url);
  return res.url;
}

const SAMPLE_WEATHER = ['clear', 'cloudy', 'rain', 'snow', 'clear', 'cloudy'];

function sampleEntry(date) {
  if (!state.samples) return null;
  const d = parseISO(date);
  const key = monthKey(d.getFullYear(), d.getMonth());
  if (!state.sampleReady.has(key)) return null;
  const seed = (d.getDate() * 37 + d.getMonth() * 11 + 7) % 100;
  if (seed % 10 < 3) return null;      // 30% 는 비어 있는 날
  const weather = SAMPLE_WEATHER[(d.getDate() + d.getMonth()) % SAMPLE_WEATHER.length];
  const baseMin = [ -3, 0, 4, 10, 15, 20, 24, 25, 20, 12, 5, -1 ][d.getMonth()];
  const tMin = baseMin + (d.getDate() % 4) - 1;
  const tMax = tMin + 7 + (d.getDate() % 5);
  const members = {
    eoni: { img: null, memo: '' },
    ddiyong: { img: null, memo: '' },
    atti: { img: null, memo: '' }
  };
  const pick = (seed * 7 + d.getDate()) % 10;
  const useEoni = pick > 4;
  const useKids = d.getDate() % 7 !== 0;
  if (useEoni && state.sampleCache.has('eoni')) members.eoni.img = state.sampleCache.get('eoni');
  if (useKids) {
    if (state.sampleCache.has('ddiyong')) members.ddiyong.img = state.sampleCache.get('ddiyong');
    if (d.getDate() % 3 !== 0 && state.sampleCache.has('atti')) members.atti.img = state.sampleCache.get('atti');
  }
  return { date, weather, tMin, tMax, members, sample: true };
}

async function ensureSampleMonth(y, m) {
  const key = monthKey(y, m);
  if (!state.samples || state.sampleReady.has(key)) return;
  try {
    for (const id of ['eoni', 'ddiyong', 'atti']) {
      if (!state.sampleCache.has(id)) await makeSampleSticker(id);
    }
    state.sampleReady.add(key);
    render();
  } catch (e) { console.error(e); }
}

/* ---------------- 설정 ---------------- */
function openSettings() {
  $('#recordCount').textContent = `저장된 기록 ${state.entries.size}일`;
  $('#settings').classList.add('open');
  $('#backdrop').classList.add('show');
  document.body.style.overflow = 'hidden';
  $('#sampleSwitch').setAttribute('aria-checked', String(state.samples));
  $('#autoCutSwitch').setAttribute('aria-checked', String(state.autoCut));
}
function closeSettings() {
  $('#settings').classList.remove('open');
  if (!$('#sheet').classList.contains('open')) {
    $('#backdrop').classList.remove('show');
    document.body.style.overflow = '';
  }
}

async function exportJSON() {
  const entries = await Store.all();
  const payload = { app: '띠아네룩북', version: 1, exportedAt: new Date().toISOString(), entries };
  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
  downloadBlob(blob, `띠아네룩북_백업_${todayISO().replace(/-/g, '')}.json`);
}

async function importJSON(file) {
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.entries)) throw new Error('format');
    if (!confirm(`기록 ${data.entries.length}일을 복원할까요?\n지금 기기에 있는 기록은 이 백업으로 바뀝니다.`)) return;
    await Store.clear();
    state.entries.clear();
    for (const e of data.entries) {
      if (!e || !e.date) continue;
      await Store.put(e);
      state.entries.set(e.date, e);
    }
    render();
    openSettings();
    toast('백업을 복원했어요');
  } catch (e) {
    toast('백업 파일을 읽지 못했어요');
  }
}

/* ---------------- 이벤트 ---------------- */
function bind() {
  $('#prevMonth').addEventListener('click', () => changeMonth(-1));
  $('#nextMonth').addEventListener('click', () => changeMonth(1));
  $('#shareBtn').addEventListener('click', () => makeCard('week'));
  $('#weeklyBtn').addEventListener('click', () => makeCard('week'));
  $('#todayBtn').addEventListener('click', () => { state.sel = todayISO(); render(); makeCard('today'); });
  $('#settingsBtn').addEventListener('click', openSettings);
  $('#setClose').addEventListener('click', closeSettings);
  $('#backdrop').addEventListener('click', () => { closeSheet(); closeSettings(); closePreview(); });

  // 보기 세그먼트
  $('#segKids').addEventListener('click', () => switchView('kids'));
  $('#segEoni').addEventListener('click', () => switchView('eoni'));

  // 아이들 필터 칩
  $('#chips').addEventListener('click', ev => {
    const b = ev.target.closest('.chip');
    if (!b) return;
    const f = b.dataset.f;
    state.filter = f === 'all' ? 'both' : f;
    render();
  });

  $('#calGrid').addEventListener('click', ev => {
    const cell = ev.target.closest('.cell');
    if (!cell || !cell.dataset.date) return;
    openSheet(cell.dataset.date);
  });
  $('#calGrid').addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const cell = ev.target.closest('.cell');
    if (cell && cell.dataset.date) { ev.preventDefault(); openSheet(cell.dataset.date); }
  });

  $('#sheetClose').addEventListener('click', closeSheet);
  $('#saveEntry').addEventListener('click', saveEntry);
  $('#delEntry').addEventListener('click', async () => {
    if (!state.draft) return;
    if (!confirm(`${dateLabel(state.draft.date)} 기록을 지울까요?`)) return;
    await Store.del(state.draft.date);
    state.entries.delete(state.draft.date);
    closeSheet(); render(); toast('기록을 지웠어요');
  });

  $('#weatherRow').addEventListener('click', ev => {
    const b = ev.target.closest('.wbtn');
    if (!b || !state.draft) return;
    state.draft.weather = state.draft.weather === b.dataset.w ? '' : b.dataset.w;
    $$('#weatherRow .wbtn').forEach(x => x.classList.toggle('on', x.dataset.w === state.draft.weather));
  });
  $('#tMin').addEventListener('input', ev => { if (state.draft) state.draft.tMin = ev.target.value.replace(/[^0-9-]/g, ''); });
  $('#tMax').addEventListener('input', ev => { if (state.draft) state.draft.tMax = ev.target.value.replace(/[^0-9-]/g, ''); });

  $('#localWeatherBtn').addEventListener('click', () => fillLocalWeather({ manual: true }));
  $('#autoCutSwitch').addEventListener('click', () => {
    state.autoCut = !state.autoCut;
    $('#autoCutSwitch').setAttribute('aria-checked', String(state.autoCut));
    try { localStorage.setItem(AUTO_CUT_KEY, state.autoCut ? '1' : '0'); } catch (e) { /* ignore */ }
    toast(state.autoCut ? '이제 사진을 넣으면 자동으로 누끼를 딸게요' : '자동 누끼를 껐어요. 사진 칸의 ✂️ 버튼으로 따로 딸 수 있어요');
  });

  $('#mtabs').addEventListener('click', ev => {
    const b = ev.target.closest('.mtab');
    if (b) showPanel(b.dataset.tab);
  });

  // 샘플 토글
  $('#sampleSwitch').addEventListener('click', async () => {
    state.samples = !state.samples;
    $('#sampleSwitch').setAttribute('aria-checked', String(state.samples));
    if (state.samples) await ensureSampleMonth(state.y, state.m);
    render();
    toast(state.samples ? '샘플 미리보기를 켰어요' : '샘플 미리보기를 껐어요');
  });

  $('#exportBtn').addEventListener('click', exportJSON);
  $('#importFile').addEventListener('change', ev => {
    const f = ev.target.files && ev.target.files[0];
    if (f) importJSON(f);
    ev.target.value = '';
  });
  $('#clearBtn').addEventListener('click', async () => {
    if (!confirm('저장된 룩 기록을 모두 지울까요? 되돌릴 수 없어요.')) return;
    await Store.clear();
    state.entries.clear();
    $('#recordCount').textContent = '저장된 기록 0일';
    render();
    toast('모든 기록을 지웠어요');
  });

  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') { closeSheet(); closeSettings(); closePreview(); }
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'v' && state.draft) {
      // 시트가 열려 있을 때, 포커스가 메모가 아니면 사진 붙여넣기 시도
      const ae = document.activeElement;
      if (ae && ae.tagName === 'TEXTAREA') return;
      if (navigator.clipboard && navigator.clipboard.read) pasteFromClipboard(state.sheetMember);
    }
  });

  // 달력 좌우 스와이프
  let tx = 0, ty = 0;
  $('#calGrid').addEventListener('touchstart', ev => {
    tx = ev.touches[0].clientX; ty = ev.touches[0].clientY;
  }, { passive: true });
  $('#calGrid').addEventListener('touchend', ev => {
    const dx = (ev.changedTouches[0].clientX - tx);
    const dy = (ev.changedTouches[0].clientY - ty);
    if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.6) changeMonth(dx < 0 ? 1 : -1);
  });

  window.addEventListener('resize', () => renderWave());
}

function switchView(v) {
  if (state.view === v) return;
  state.view = v;
  if (v === 'eoni') state.filter = 'both';
  render();
}

function changeMonth(delta) {
  const d = new Date(state.y, state.m + delta, 1);
  state.y = d.getFullYear();
  state.m = d.getMonth();
  const now = new Date();
  if (state.y === now.getFullYear() && state.m === now.getMonth()) state.sel = todayISO();
  else state.sel = isoOf(new Date(state.y, state.m, 1));
  render();
}

/* ---------------- 시작 ---------------- */
async function init() {
  try {
    const saved = localStorage.getItem(AUTO_CUT_KEY);
    if (saved === '0') state.autoCut = false;
    else if (saved === '1') state.autoCut = true;
  } catch (e) { /* ignore */ }

  const now = new Date();
  state.y = now.getFullYear();
  state.m = now.getMonth();
  state.sel = todayISO();

  try {
    const all = await Store.all();
    all.forEach(e => { if (e && e.date) state.entries.set(e.date, e); });
  } catch (e) { console.warn(e); }

  bind();
  render();
  requestAnimationFrame(() => { renderWave(); });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
}

init();
