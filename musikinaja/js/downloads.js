/* MUSIKINAJA! - manajer unduhan offline (benar-benar menyimpan file audio ke IndexedDB, bisa pause/resume) */
(() => {
const { DB, data, emit, toast } = M;
const D = (M.D = { ids: new Set(), queue: [], active: null });
D.has = (id) => D.ids.has(id);
D.init = async () => { try { (await DB.keys('downloads')).forEach((k) => D.ids.add(k)); } catch {} };
D.can = (t) => t && t.src === 'jamendo' && !!t.dl;
const urlFor = (t) => t.dl.replace(/\/download\/track\/(\d+)\/\w+\//, `/download/track/$1/${data.settings.dlQuality}/`);

D.add = (t, quiet) => {
  if (!D.can(t)) { if (!quiet) toast('Lagu ini tidak boleh diunduh (lisensi atau sumber)'); return false; }
  if (D.ids.has(t.id) || D.queue.some((q) => q.track.id === t.id)) { if (!quiet) toast('Sudah diunduh atau ada di antrean'); return false; }
  D.queue.push({ track: t, status: 'queued', loaded: 0, total: 0, chunks: [] }); emit('dl'); pump();
  if (!quiet) toast('Masuk antrean unduhan'); return true;
};
D.addMany = (ts) => {
  const n = ts.filter((t) => D.add(t, true)).length; const skipped = ts.length - n;
  toast(n ? `${n} lagu masuk antrean unduhan${skipped ? ` (${skipped} dilewati)` : ''}` : 'Tidak ada lagu baru yang bisa diunduh');
};
D.pause = (id) => { const q = D.queue.find((x) => x.track.id === id); if (!q) return; q.status = 'paused'; if (q.ctrl) q.ctrl.abort(); emit('dl'); };
D.resume = (id) => { const q = D.queue.find((x) => x.track.id === id); if (!q) return; q.status = 'queued'; emit('dl'); pump(); };
D.cancel = (id) => { const q = D.queue.find((x) => x.track.id === id); if (!q) return; q.status = 'cancelled'; if (q.ctrl) q.ctrl.abort(); D.queue = D.queue.filter((x) => x !== q); emit('dl'); };
D.remove = async (id) => { await DB.del('downloads', id).catch(() => {}); D.ids.delete(id); emit('dl'); };
D.clearAll = async () => { await DB.clear('downloads').catch(() => {}); D.ids.clear(); emit('dl'); };
D.list = () => DB.all('downloads').catch(() => []);
D.usage = async () => {
  const items = await D.list(); const used = items.reduce((a, d) => a + (d.size || 0), 0); let quota = 0;
  try { const e = await navigator.storage.estimate(); quota = e.quota || 0; } catch {}
  return { used, quota, count: items.length };
};

async function pump() {
  if (D.active) return;
  const q = D.queue.find((x) => x.status === 'queued'); if (!q) return;
  D.active = q; q.status = 'downloading'; emit('dl');
  try {
    if (!navigator.onLine) throw new Error('Kamu sedang offline');
    q.ctrl = new AbortController();
    const headers = q.loaded ? { Range: `bytes=${q.loaded}-` } : {};
    const r = await fetch(urlFor(q.track), { headers, signal: q.ctrl.signal });
    if (!r.ok && r.status !== 206) throw new Error('Server menjawab ' + r.status);
    if (q.loaded && r.status === 200) { q.chunks = []; q.loaded = 0; }
    const len = +r.headers.get('content-length') || 0; q.total = len + q.loaded;
    const rd = r.body.getReader(); let last = 0;
    for (;;) {
      const { done, value } = await rd.read(); if (done) break;
      q.chunks.push(value); q.loaded += value.length;
      if (Date.now() - last > 250) { last = Date.now(); emit('dl'); }
    }
    const blob = new Blob(q.chunks, { type: r.headers.get('content-type') || 'audio/mpeg' });
    if (!blob.size) throw new Error('File kosong');
    await DB.put('downloads', { id: q.track.id, track: q.track, blob, size: blob.size, t: Date.now(), q: data.settings.dlQuality });
    D.ids.add(q.track.id); D.queue = D.queue.filter((x) => x !== q); toast('Selesai diunduh: ' + q.track.title);
  } catch (e) {
    if (q.status === 'paused' || q.status === 'cancelled') { /* dihentikan pengguna */ }
    else {
      q.status = 'error'; q.err = e.name === 'TypeError' ? 'Gagal terhubung ke server unduhan (koneksi terputus atau diblokir browser)' : e.name === 'QuotaExceededError' ? 'Penyimpanan perangkat penuh' : e.message;
      q.chunks = []; q.loaded = 0;
    }
  } finally { D.active = null; emit('dl'); pump(); }
}
D.retry = (id) => { const q = D.queue.find((x) => x.track.id === id); if (!q) return; q.status = 'queued'; q.err = ''; emit('dl'); pump(); };
window.addEventListener('offline', () => { if (D.active) { D.active.status = 'paused'; if (D.active.ctrl) D.active.ctrl.abort(); } });
})();
