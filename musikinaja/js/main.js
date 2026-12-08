/* MUSIKINAJA! - inisialisasi, penangan aksi, berkas lokal, PWA */
(() => {
const { $, $$, esc, ic, data, P, D, V, DB, emit, toast } = M;
const A = M.A;
const cur = () => P.cur;

Object.assign(A, {
  'fp-open': () => M.UI.openFp(''), 'fp-close': () => M.UI.closeFp(), 'fp-tab': (el) => M.UI.fpTab(el.dataset.tab),
  'like-cur': () => cur() && V.like(cur()), 'menu-cur': () => cur() && V.trackMenu(cur()),
  shuffle: () => P.toggleShuffle(), prev: () => P.prev(), next: () => P.next(), toggle: () => P.toggle(), repeat: () => P.cycleRepeat(),
  'panel-lyrics': () => (!$('#fp').hidden ? M.UI.fpTab('lyrics') : M.UI.openPanel('lyrics')),
  'panel-queue': () => (!$('#fp').hidden ? M.UI.fpTab('queue') : M.UI.openPanel('queue')),
  'dl-cur': () => { const t = cur(); if (!t) return; if (D.has(t.id)) toast('Sudah diunduh'); else D.add(t); },
  sleep: () => V.sleepMenu(),
  'q-jump': (el) => P.jump(+el.dataset.i), 'q-up': (el) => P.move(+el.dataset.i, -1), 'q-dn': (el) => P.move(+el.dataset.i, 1), 'q-rm': (el) => P.removeAt(+el.dataset.i),
  'lyr-edit': async (el, t) => {
    t = t || cur(); if (!t) return;
    const v = await M.ask({ title: 'Lirik: ' + t.title, label: 'Tempel lirik (teks biasa, atau format LRC agar tersinkron). Pastikan kamu berhak memakainya.', value: data.lyrics[t.id] || '', multi: true, ph: '[00:12.50] Baris pertama...' });
    if (v === null) return; if (v.trim()) data.lyrics[t.id] = v; else delete data.lyrics[t.id]; M.save('lyrics'); M.UI.render(); toast('Lirik disimpan');
  },
  'add-local': () => $('#localFile').click(),
});

/* delegasi klik */
document.addEventListener('click', (e) => {
  if (e.target === $('#sheetWrap')) { M.closeSheet(); return; }
  const el = e.target.closest('[data-act]'); if (!el) return; const f = A[el.dataset.act]; if (!f) return;
  if (el.tagName !== 'A') e.preventDefault(); f(el, e);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (!$('#sheetWrap').hidden) M.closeSheet(); else if (!$('#fp').hidden) M.UI.closeFp(); return; }
  if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT|BUTTON|A/.test(document.activeElement.tagName) && P.cur) { e.preventDefault(); P.toggle(); }
});

/* pengaturan generik */
const onSet = (e) => {
  const el = e.target.closest('[data-set]'); if (!el) return; const k = el.dataset.set;
  const v = el.type === 'checkbox' ? el.checked : el.hasAttribute('data-num') ? +el.value : el.value;
  if (k === 'speed') P.setSpeed(v); else { data.settings[k] = v; M.save('settings'); }
  if (k === 'theme') M.applyTheme(); if (['bass', 'treble', 'normalize'].includes(k)) P.applyEQ();
  if (k === 'fade' && !v) M.audio.volume = data.settings.lastVolume;
  const lab = $(`[data-for=${k}]`); if (lab) lab.textContent = (v > 0 ? '+' : '') + v + ' dB';
  if (el.type === 'range') el.style.setProperty('--pct', ((v - +el.min) / (+el.max - +el.min)) * 100 + '%');
};
document.addEventListener('change', onSet); document.addEventListener('input', (e) => e.target.type === 'range' && onSet(e));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => data.settings.theme === 'system' && M.applyTheme());

/* berkas musik lokal */
const probe = (blob) => new Promise((res) => { const a = new Audio(), u = URL.createObjectURL(blob); const done = (d) => { URL.revokeObjectURL(u); res(d); }; a.preload = 'metadata'; a.onloadedmetadata = () => done(isFinite(a.duration) ? Math.round(a.duration) : 0); a.onerror = () => done(-1); a.src = u; setTimeout(() => done(0), 6000); });
$('#localFile').addEventListener('change', async (e) => {
  const files = [...e.target.files]; e.target.value = ''; let n = 0, bad = 0;
  for (const f of files) {
    const dur = await probe(f); if (dur < 0) { bad++; continue; }
    const id = 'l' + M.uid(); const t = { id, title: f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' '), artist: 'File milikmu', album: '', cover: '', dur, src: 'local', tags: [] };
    try { await DB.put('files', { id, blob: f, track: t, t: Date.now() }); n++; } catch { toast('Penyimpanan perangkat penuh'); break; }
  }
  if (n) toast(`${n} file ditambahkan ke Musikku`); if (bad) toast(`${bad} file bukan audio yang bisa diputar`); emit('lib');
  if (n && V.cur.name !== 'library') location.hash = '#/library?tab=local';
});
$('#coverFile').addEventListener('change', (e) => {
  const f = e.target.files[0]; e.target.value = ''; const p = V.pl.get(M.coverTarget); if (!f || !p) return;
  const img = new Image(), u = URL.createObjectURL(f);
  img.onload = () => { const s = 400, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'), m = Math.min(img.width, img.height); x.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, s, s); p.cover = c.toDataURL('image/jpeg', 0.8); URL.revokeObjectURL(u); V.pl.save(); toast('Cover diperbarui'); };
  img.onerror = () => { URL.revokeObjectURL(u); toast('Gambar tidak bisa dibaca'); }; img.src = u;
});
$('#restoreFile').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const j = JSON.parse(await f.text()); if (j.app !== 'musikinaja') throw new Error('Bukan file cadangan MUSIKINAJA!');
    if (!(await M.confirm('Pulihkan cadangan?', 'Data saat ini (playlist, suka, riwayat, pengaturan) akan diganti isi cadangan.', 'Pulihkan'))) return;
    ['settings', 'likes', 'playlists', 'albums', 'artists', 'history', 'recent', 'searches', 'lyrics'].forEach((k) => { if (j[k] !== undefined) { data[k] = k === 'settings' ? { ...M.DEF, ...j[k] } : j[k]; M.save(k); } });
    toast('Cadangan dipulihkan'); setTimeout(() => location.reload(), 700);
  } catch (err) { toast('Gagal memulihkan: ' + err.message); }
});

/* mulai */
async function start() {
  M.applyTheme(); await D.init(); V.render(); V.netChange();
  const sp = $('#splash'); setTimeout(() => { sp.classList.add('out'); setTimeout(() => sp.remove(), 600); }, 700);
  if (!data.settings.onboarded) setTimeout(onboard, 1000);
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
function onboard() {
  M.openSheet(`<h3>Selamat datang di MUSIKINAJA!</h3><p class="mut" style="margin-bottom:12px">Your Music, Your World. Pemutar musik dengan playlist, unduhan offline, equalizer, dan lirik. Katalog online dari Jamendo (musik berlisensi Creative Commons), plus file musikmu sendiri.</p><form id="obF"><div class="field"><label for="obN">Siapa namamu?</label><input class="inp" id="obN" name="v" placeholder="Nama panggilan" autocomplete="off"></div><div class="row end"><button class="btn pri">Mulai</button></div></form>`, () => { data.settings.onboarded = true; M.save('settings'); });
  $('#obF').onsubmit = (e) => { e.preventDefault(); data.settings.name = $('#obN').value.trim().slice(0, 30); M.closeSheet(); V.render(); };
}
start();
})();
