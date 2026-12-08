/* MUSIKINAJA! - mesin pemutar: antrean, shuffle/repeat, equalizer, fade, sleep timer, Media Session */
(() => {
const { data, DB, toast, emit } = M;
const audio = (M.audio = new Audio());
audio.preload = 'auto';
audio.volume = data.settings.lastVolume ?? 0.8;
const P = (M.P = { queue: [], orig: null, index: -1, shuffle: false, repeat: 'off', cur: null, playing: false, ctx: null, acc: 0, sleepAt: 0, errs: 0 });
let objUrl = null, lastT = 0, sleepT = 0;

M.EQ_PRESETS = {
  normal: [0, 0, 0, 0, 0], bass: [6, 4, 0, -1, -1], pop: [-1, 2, 4, 2, -1], rock: [4, 2, -2, 2, 4],
  jazz: [3, 1, -1, 2, 3], classical: [4, 2, -1, 2, 3], electronic: [5, 3, 0, 2, 4], vocal: [-2, 0, 4, 3, 1],
};
const EQF = [60, 230, 910, 3600, 14000];
const eqActive = () => { const s = data.settings; return s.eq !== 'normal' || s.bass !== 0 || s.treble !== 0 || s.normalize; };
const isOfflineTrack = (t) => t && (t.src === 'local' || (M.D && M.D.has(t.id)));

async function corsOk(url) {
  try { const r = await fetch(url, { headers: { Range: 'bytes=0-1' } }); return r.ok || r.status === 206; } catch { return false; }
}
function buildGraph() {
  if (P.ctx) return;
  const C = window.AudioContext || window.webkitAudioContext; if (!C) throw new Error('AudioContext tidak didukung');
  const ctx = new C(); const src = ctx.createMediaElementSource(audio);
  const fs = EQF.map((f, i) => { const b = ctx.createBiquadFilter(); b.type = i === 0 ? 'lowshelf' : i === EQF.length - 1 ? 'highshelf' : 'peaking'; b.frequency.value = f; b.Q.value = 1; return b; });
  const comp = ctx.createDynamicsCompressor(); let n = src; fs.forEach((f) => { n.connect(f); n = f; }); n.connect(comp); comp.connect(ctx.destination);
  P.ctx = ctx; P.fs = fs; P.comp = comp;
}
function setGains() {
  if (!P.ctx) return; const s = data.settings, g = [...(M.EQ_PRESETS[s.eq] || M.EQ_PRESETS.normal)]; g[0] += s.bass; g[4] += s.treble;
  P.fs.forEach((f, i) => (f.gain.value = g[i])); P.comp.threshold.value = s.normalize ? -24 : 0; P.comp.ratio.value = s.normalize ? 6 : 1;
  if (P.ctx.state === 'suspended') P.ctx.resume();
}
/* dipanggil saat pengguna mengubah pengaturan EQ */
P.applyEQ = async () => {
  if (!P.ctx) {
    if (!eqActive()) return;
    const t = P.cur;
    if (t && !isOfflineTrack(t)) {
      if (!(await corsOk(t.audio))) { toast('Equalizer belum bisa dipakai untuk lagu streaming ini. Unduh lagunya dulu untuk memakai EQ.'); return; }
      const was = !audio.paused, pos = audio.currentTime;
      audio.crossOrigin = 'anonymous'; audio.src = t.audio; buildGraph();
      audio.addEventListener('loadedmetadata', function f() { audio.removeEventListener('loadedmetadata', f); audio.currentTime = pos; if (was) audio.play().catch(() => {}); });
    } else { try { buildGraph(); } catch (e) { toast(e.message); return; } }
  }
  setGains();
};

async function resolve(t) {
  if (t.src === 'local') { const f = await DB.get('files', t.id); if (!f) throw new Error('File tidak ditemukan di perangkat'); return { url: URL.createObjectURL(f.blob), blob: true }; }
  if (M.D && M.D.has(t.id)) { const d = await DB.get('downloads', t.id); if (d) return { url: URL.createObjectURL(d.blob), blob: true }; }
  if (!navigator.onLine) throw new Error('Kamu offline dan lagu ini belum diunduh');
  if (!t.audio) throw new Error('Lagu ini tidak tersedia untuk diputar');
  return { url: t.audio, blob: false };
}
function pushRecent(t) {
  const r = data.recent.filter((x) => x.id !== t.id); r.unshift(t); data.recent = r.slice(0, 30); M.save('recent'); emit('recent');
}
function flush() {
  const t = P.cur;
  if (t && P.acc >= 10) {
    data.history.push({ id: t.id, title: t.title, artist: t.artist, artistId: t.artistId, cover: t.cover, tags: t.tags || [], t: Date.now(), sec: Math.round(P.acc) });
    if (data.history.length > 800) data.history.splice(0, data.history.length - 800);
    M.save('history'); emit('history');
  }
  P.acc = 0;
}
async function load(t) {
  flush(); P.cur = t; lastT = 0; emit('player');
  let r;
  try { r = await resolve(t); } catch (e) { toast(e.message); P.playing = false; emit('player'); return false; }
  if (objUrl) { URL.revokeObjectURL(objUrl); objUrl = null; }
  if (r.blob) { objUrl = r.url; audio.removeAttribute('crossorigin'); } else if (P.ctx) audio.crossOrigin = 'anonymous'; else audio.removeAttribute('crossorigin');
  audio.src = r.url; audio.playbackRate = data.settings.speed || 1;
  pushRecent(t); mediaSession(t);
  if (!P.ctx && eqActive()) P.applyEQ();
  try { await audio.play(); } catch (e) { if (e.name !== 'AbortError') { P.playing = false; emit('player'); toast('Ketuk tombol play untuk memulai'); } }
  return true;
}
function mediaSession(t) {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.album || '', artwork: t.cover ? [{ src: t.cover, sizes: '300x300', type: 'image/jpeg' }] : [] });
    const h = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch {} };
    h('play', () => P.toggle()); h('pause', () => P.toggle()); h('previoustrack', () => P.prev()); h('nexttrack', () => P.next());
    h('seekto', (d) => P.seek(d.seekTime));
  } catch {}
}
const shuf = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

P.play = (list, i = 0, shuffleOn) => {
  if (!list || !list[i]) return;
  if (shuffleOn !== undefined) P.shuffle = shuffleOn;
  P.queue = [...list]; P.orig = null; P.index = i;
  if (P.shuffle) { P.orig = [...P.queue]; const cur = P.queue[i]; P.queue = [cur, ...shuf(P.queue.filter((_, k) => k !== i))]; P.index = 0; }
  P.errs = 0; load(P.queue[P.index]); emit('player');
};
P.playOne = (t) => P.play([t], 0);
P.toggle = () => {
  if (!P.cur) return;
  if (!audio.src || audio.ended) { load(P.cur); return; }
  audio.paused ? audio.play().catch(() => {}) : audio.pause();
};
P.next = (auto) => {
  if (!P.queue.length) return;
  if (auto && P.repeat === 'one') { audio.currentTime = 0; audio.play().catch(() => {}); return; }
  let i = P.index + 1;
  if (i >= P.queue.length) { if (P.repeat === 'all' || !auto) i = 0; else { audio.pause(); audio.currentTime = 0; emit('player'); return; } }
  P.index = i; load(P.queue[i]); emit('player');
};
P.prev = () => {
  if (!P.queue.length) return;
  if (audio.currentTime > 3) { audio.currentTime = 0; return; }
  let i = P.index - 1; if (i < 0) i = P.repeat === 'all' ? P.queue.length - 1 : 0;
  P.index = i; load(P.queue[i]); emit('player');
};
P.jump = (i) => { if (!P.queue[i]) return; P.index = i; load(P.queue[i]); emit('player'); };
P.seek = (t) => { if (isFinite(t)) audio.currentTime = Math.max(0, Math.min(t, audio.duration || t)); };
P.setVol = (v) => { data.settings.lastVolume = v; audio.volume = v; M.save('settings'); };
P.toggleShuffle = () => {
  P.shuffle = !P.shuffle;
  if (P.shuffle) { P.orig = [...P.queue]; const cur = P.queue[P.index]; P.queue = cur ? [cur, ...shuf(P.queue.filter((_, k) => k !== P.index))] : P.queue; P.index = cur ? 0 : -1; }
  else if (P.orig) { const cur = P.queue[P.index]; P.queue = P.orig; P.index = Math.max(0, P.queue.findIndex((t) => cur && t.id === cur.id)); P.orig = null; }
  emit('player'); emit('queue');
};
P.cycleRepeat = () => { P.repeat = P.repeat === 'off' ? 'all' : P.repeat === 'all' ? 'one' : 'off'; emit('player'); };
P.addNext = (t) => { if (!P.queue.length) return P.playOne(t); P.queue.splice(P.index + 1, 0, t); emit('queue'); toast('Diputar berikutnya'); };
P.addEnd = (t) => { if (!P.queue.length) return P.playOne(t); P.queue.push(t); emit('queue'); toast('Ditambahkan ke antrean'); };
P.removeAt = (i) => { if (i === P.index) return toast('Lagu yang sedang diputar tidak bisa dihapus'); P.queue.splice(i, 1); if (i < P.index) P.index--; emit('queue'); };
P.move = (i, d) => {
  const j = i + d; if (j < 0 || j >= P.queue.length) return;
  [P.queue[i], P.queue[j]] = [P.queue[j], P.queue[i]]; if (P.index === i) P.index = j; else if (P.index === j) P.index = i; emit('queue');
};
P.setSleep = (min) => {
  clearTimeout(sleepT); P.sleepAt = 0;
  if (min > 0) { P.sleepAt = Date.now() + min * 60000; sleepT = setTimeout(() => { audio.pause(); P.sleepAt = 0; toast('Sleep timer: musik dihentikan'); emit('player'); }, min * 60000); toast(`Sleep timer ${min} menit aktif`); } else toast('Sleep timer dimatikan');
  emit('player');
};
P.setSpeed = (x) => { data.settings.speed = x; audio.playbackRate = x; M.save('settings'); emit('player'); };
P.flush = flush;

audio.addEventListener('play', () => { P.playing = true; P.errs = 0; emit('player'); });
audio.addEventListener('pause', () => { P.playing = false; emit('player'); });
audio.addEventListener('ended', () => P.next(true));
audio.addEventListener('timeupdate', () => {
  const t = audio.currentTime, d = t - lastT; if (d > 0 && d < 2 && !audio.paused) P.acc += d; lastT = t;
  const f = data.settings.fade, dur = audio.duration;
  if (f > 0 && dur) { const k = Math.min(1, t / f, (dur - t) / f); audio.volume = (data.settings.lastVolume ?? 0.8) * Math.max(0.04, k); } else if (f === 0 && audio.volume !== data.settings.lastVolume) audio.volume = data.settings.lastVolume;
  emit('time');
});
audio.addEventListener('error', () => {
  if (!audio.src || audio.src === location.href) return;
  P.errs++; toast('Lagu ini tidak bisa diputar');
  if (P.errs < 3 && P.queue.length > 1) setTimeout(() => P.next(true), 900); else { P.playing = false; emit('player'); }
});
window.addEventListener('pagehide', flush);
})();
