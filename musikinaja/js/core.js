/* MUSIKINAJA! - core: util, penyimpanan lokal, IndexedDB, event bus */
(() => {
const M = (window.M = window.M || {});
M.$ = (s, r = document) => r.querySelector(s);
M.$$ = (s, r = document) => [...r.querySelectorAll(s)];
M.esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
M.fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
M.fmtLong = (s) => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h} jam ${m} mnt` : `${m} mnt`; };
M.fmtSize = (b) => (b < 1048576 ? Math.max(1, Math.round(b / 1024)) + ' KB' : b < 1073741824 ? (b / 1048576).toFixed(1) + ' MB' : (b / 1073741824).toFixed(2) + ' GB');
M.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
M.ic = (n, c = '') => `<svg class="ic ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
M.greet = () => { const h = new Date().getHours(); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; };

/* event bus */
const L = {};
M.on = (e, f) => (L[e] = L[e] || []).push(f);
M.emit = (e, a) => (L[e] || []).forEach((f) => { try { f(a); } catch (x) { console.error(e, x); } });

/* toast */
let tt;
M.toast = (msg) => { const t = M.$('#toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 3200); };

/* localStorage */
const LS = {
  get(k, d) { try { const v = localStorage.getItem('mkj:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('mkj:' + k, JSON.stringify(v)); return true; } catch { M.toast('Penyimpanan perangkat penuh'); return false; } },
};
const DEF = { theme: 'dark', quality: 'mp31', dlQuality: 'mp32', clientId: '', name: '', color: 0, eq: 'normal', bass: 0, treble: 0, normalize: false, fade: 0, speed: 1, onboarded: false, lastVolume: 0.8 };
M.data = {
  settings: { ...DEF, ...LS.get('settings', {}) },
  likes: LS.get('likes', []), playlists: LS.get('playlists', []), albums: LS.get('albums', []), artists: LS.get('artists', []),
  history: LS.get('history', []), recent: LS.get('recent', []), searches: LS.get('searches', []), lyrics: LS.get('lyrics', {}), queueState: LS.get('queueState', null),
};
M.save = (k) => LS.set(k, M.data[k]);
M.DEF = DEF;
M.LS = LS;

/* tema */
M.applyTheme = () => {
  const t = M.data.settings.theme; const dark = t === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : t === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = dark ? '#090912' : '#eef0ff';
};
M.applyTheme();

/* IndexedDB */
let dbp;
const open = () => dbp || (dbp = new Promise((res, rej) => {
  if (!window.indexedDB) return rej(new Error('IndexedDB tidak tersedia'));
  const r = indexedDB.open('musikinaja', 1);
  r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('files', { keyPath: 'id' }); d.createObjectStore('downloads', { keyPath: 'id' }); d.createObjectStore('cache', { keyPath: 'key' }); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
const run = (store, mode, fn) => open().then((db) => new Promise((res, rej) => {
  const t = db.transaction(store, mode); const q = fn(t.objectStore(store));
  t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abort'));
}));
M.DB = {
  put: (s, v) => run(s, 'readwrite', (o) => o.put(v)), get: (s, k) => run(s, 'readonly', (o) => o.get(k)),
  all: (s) => run(s, 'readonly', (o) => o.getAll()), keys: (s) => run(s, 'readonly', (o) => o.getAllKeys()),
  del: (s, k) => run(s, 'readwrite', (o) => o.delete(k)), clear: (s) => run(s, 'readwrite', (o) => o.clear()),
};

/* cover */
M.gradFor = (s) => { let h = 0; for (const c of String(s || 'x')) h = (h * 31 + c.charCodeAt(0)) % 360; return `linear-gradient(135deg,hsl(${h} 75% 52%),hsl(${(h + 70) % 360} 80% 38%))`; };
M.cover = (t, cls = '') => {
  const src = t && (t.cover || t.image); const nm = (t && (t.title || t.name)) || '';
  const img = src ? `<img src="${M.esc(src)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : '';
  return `<div class="cover ${cls}" style="background:${M.gradFor(nm)}">${M.ic('music', 'cv-ic')}${img}</div>`;
};
})();
