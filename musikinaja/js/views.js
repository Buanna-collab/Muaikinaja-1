/* MUSIKINAJA! - router, komponen bersama, dialog, Beranda, Jelajah, Cari, Genre/Mood, Chart */
(() => {
const { $, $$, esc, fmt, ic, data, P, D, api, emit, toast } = M;
const V = (M.V = { lists: {}, n: 0, jobs: [], watch: null, tok: 0, routes: {}, cur: {} });
M.A = {}; /* aksi data-act, diisi oleh berkas lain */

/* ---------- util ---------- */
V.reg = (arr) => { const k = 'l' + ++V.n; V.lists[k] = arr; return k; };
V.liked = (id) => data.likes.some((t) => t.id === id);
V.cssUrl = (u) => "url('" + String(u || '').replace(/['"\\\n\r]/g, '') + "')";
V.dur = (ts) => ts.reduce((a, t) => a + (t.dur || 0), 0);
V.back = () => (history.length > 1 ? history.back() : (location.hash = '#/home'));
V.share = async (title, url) => {
  try { if (navigator.share) { await navigator.share({ title, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Tautan disalin'); } catch { prompt('Salin tautan ini:', url); }
};
V.dedupe = (arr) => { const s = new Set(); return arr.filter((t) => (s.has(t.id) ? false : s.add(t.id))); };
V.uniqueTags = () => {
  const c = {}; [...data.history.slice(-200), ...data.likes].forEach((t) => (t.tags || []).forEach((g) => (c[g] = (c[g] || 0) + 1)));
  return Object.entries(c).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
};
/* gabung hasil beberapa tag secara bergantian (tanpa mengandalkan semantik multi-tag API) */
V.byTagsMix = async (tags, limit = 30) => {
  const res = (await Promise.allSettled(tags.map((g) => api.byTags(g, { limit })))).filter((r) => r.status === 'fulfilled').map((r) => r.value);
  if (!res.length) throw new Error('Tidak ada hasil dari katalog');
  const out = []; for (let i = 0; i < limit; i++) res.forEach((l) => l[i] && out.push(l[i]));
  return V.dedupe(out).slice(0, limit);
};

/* ---------- komponen ---------- */
V.row = (t, k, i, o = {}) => {
  const lk = V.liked(t.id), dl = D.has(t.id), na = !navigator.onLine && !(dl || t.src === 'local');
  const a = `data-ctx="${k}" data-i="${i}"`;
  return `<div class="trow${na ? ' na' : ''}" data-tid="${esc(t.id)}"><button class="trow-main" data-act="play-ctx" ${a} aria-label="Putar ${esc(t.title)}">${o.num ? `<span class="tnum">${i + 1}</span>` : ''}<span class="eqbars"><i></i><i></i><i></i></span>${M.cover(t, 'xs')}<span class="tmeta"><b>${esc(t.title)}</b><small>${esc(t.artist)}${o.album && t.album ? ' · ' + esc(t.album) : ''}</small></span></button>
  <span class="tdur">${t.dur ? fmt(t.dur) : ''}</span><span class="dlm">${dl ? ic('check', 'xs') : ''}</span>
  <button class="icon-btn like${lk ? ' on' : ''}" data-act="like" ${a} aria-label="Suka">${ic('heart', lk ? 'fill' : '')}</button><button class="icon-btn" data-act="menu" ${a} aria-label="Menu lagu">${ic('more')}</button></div>`;
};
V.list = (ts, o = {}) => {
  if (!ts.length) return `<div class="empty">${ic('music')}<b>${esc(o.emptyT || 'Belum ada lagu')}</b>${o.empty || ''}</div>`;
  const k = o.ctx || V.reg(ts); if (o.ctx) V.lists[k] = ts;
  return `<div class="tlist">${ts.map((t, i) => V.row(t, k, i, o)).join('')}</div>`;
};
V.tcard = (t, k, i) => `<button class="card" data-act="play-ctx" data-ctx="${k}" data-i="${i}" aria-label="Putar ${esc(t.title)}">${M.cover(t)}<b>${esc(t.title)}</b><small>${esc(t.artist)}</small><span class="playfab">${ic('play')}</span></button>`;
V.tcards = (ts) => { const k = V.reg(ts); return `<div class="hscroll">${ts.map((t, i) => V.tcard(t, k, i)).join('')}</div>`; };
V.acard = (a) => `<a class="card" href="#/artist/${esc(a.id)}">${M.cover({ title: a.name, image: a.image }, 'round')}<b>${esc(a.name)}</b><small>Artis</small></a>`;
V.albcard = (a) => `<a class="card" href="#/album/${esc(a.id)}">${M.cover({ title: a.name, image: a.image })}<b>${esc(a.name)}</b><small>${esc(a.artist || 'Album')}</small></a>`;
V.plcard = (p) => `<a class="card" href="#/playlist/${esc(p.id)}">${V.plCover(p)}<b>${esc(p.name)}</b><small>${p.tracks.length} lagu</small></a>`;
V.plCover = (p) => M.cover({ title: p.name, cover: p.cover || (p.tracks[0] && p.tracks[0].cover) || '' });
V.tiles = (arr, kind) => `<div class="tiles">${arr.map(([l, tag]) => `<a class="tile" style="background:${M.gradFor(l)}" href="#/tag/${encodeURIComponent(tag)}?n=${encodeURIComponent(l)}&k=${kind}">${esc(l)}</a>`).join('')}</div>`;
V.acts = (k, extra = '') => `<div class="row" style="margin:6px 0 18px"><button class="btn pri" data-act="play-all" data-ctx="${k}">${ic('play', 'sm')} Putar</button><button class="btn" data-act="play-all" data-ctx="${k}" data-shuf="1">${ic('shuffle', 'sm')} Acak</button><button class="btn" data-act="dl-all" data-ctx="${k}">${ic('download', 'sm')} Unduh semua</button>${extra}</div>`;
V.skCards = () => `<div class="hscroll sk">${'<div class="card"><div class="cover"></div><b></b><small></small></div>'.repeat(6)}</div>`;
V.skRows = () => '<div class="sk">' + '<div class="skrow"></div>'.repeat(6) + '</div>';
V.err = (e) => {
  if (e && e.code === 'nokey') return V.setupBox();
  if (e && e.code === 'offline') return `<div class="empty">${ic('wifioff')}<b>Kamu sedang offline</b>Bagian ini butuh koneksi. Lagu yang sudah diunduh tetap bisa diputar.<div style="margin-top:14px"><a class="btn" href="#/downloads">Buka Unduhan</a></div></div>`;
  return `<div class="empty">${ic('close')}<b>Gagal memuat</b>${esc((e && e.message) || 'Terjadi kesalahan')}<div style="margin-top:14px"><button class="btn" data-act="reload">Coba lagi</button></div></div>`;
};
V.setupBox = () => `<div class="panelbox glass setup"><svg class="ic"><use href="#i-logo"/></svg><div><h3>Hubungkan katalog musik</h3><p class="mut">Katalog online memakai Jamendo (musik berlisensi Creative Commons). Buat Client ID gratis di <b>devportal.jamendo.com</b>, lalu tempel di sini. Client ID bersifat publik, bukan kata sandi. Tanpa itu, kamu tetap bisa memutar file musik milikmu sendiri.</p></div><div class="row"><button class="btn pri" data-act="set-client">Masukkan Client ID</button><button class="btn" data-act="add-local">${ic('upload', 'sm')} Tambah musikku</button></div></div>`;

/* bagian yang dimuat malas dengan skeleton + penanganan galat */
V.sec = (title, fn, render, o = {}) => {
  const id = 'z' + ++V.n;
  V.jobs.push(() => {
    const box = document.getElementById(id); if (!box) return; const tok = V.tok;
    box.innerHTML = o.rows ? V.skRows() : V.skCards();
    Promise.resolve().then(fn).then((r) => {
      if (tok !== V.tok) return; const h = render(r);
      if (!h) { box.parentElement.hidden = true; return; } box.innerHTML = h;
    }).catch((e) => { if (tok !== V.tok) return; if (o.quiet) { box.parentElement.hidden = true; return; } box.innerHTML = V.err(e); });
  });
  return `<section class="sec">${title ? `<div class="sec-h"><h2>${title}</h2>${o.more ? `<a href="${o.more}">Lihat semua</a>` : ''}</div>` : ''}<div id="${id}"></div></section>`;
};

/* ---------- dialog & sheet ---------- */
const wrap = $('#sheetWrap'), sheet = $('#sheet'); let onClose = null;
M.openSheet = (html, close) => {
  if (!wrap.hidden) { const c = onClose; onClose = null; c && c(); }
  sheet.innerHTML = html; wrap.hidden = false; onClose = close || null; document.body.classList.add('noscroll');
  const f = sheet.querySelector('input:not([type=range]),textarea'); if (f) setTimeout(() => f.focus(), 60);
};
M.closeSheet = () => {
  if (wrap.hidden) return; wrap.hidden = true; if ($('#fp').hidden) document.body.classList.remove('noscroll');
  const c = onClose; onClose = null; c && c();
};
M.ask = ({ title, label = '', value = '', ok = 'Simpan', multi = false, ph = '' }) => new Promise((res) => {
  let done = false; const fin = (v) => { if (done) return; done = true; M.closeSheet(); res(v); };
  M.openSheet(`<h3>${esc(title)}</h3><form id="askF"><div class="field">${label ? `<label for="askV">${esc(label)}</label>` : ''}${multi ? `<textarea class="inp" id="askV" name="v" rows="9" placeholder="${esc(ph)}">${esc(value)}</textarea>` : `<input class="inp" id="askV" name="v" value="${esc(value)}" placeholder="${esc(ph)}" autocomplete="off">`}</div><div class="row end"><button type="button" class="btn" data-x>Batal</button><button class="btn pri">${esc(ok)}</button></div></form>`, () => fin(null));
  const f = $('#askF'); f.onsubmit = (e) => { e.preventDefault(); fin(f.elements.v.value); }; f.querySelector('[data-x]').onclick = () => fin(null);
});
M.confirm = (title, msg, ok = 'Ya', danger = false) => new Promise((res) => {
  let done = false; const fin = (v) => { if (done) return; done = true; M.closeSheet(); res(v); };
  M.openSheet(`<h3>${esc(title)}</h3><p class="mut" style="margin-bottom:18px">${esc(msg)}</p><div class="row end"><button class="btn" data-n>Batal</button><button class="btn ${danger ? 'danger' : 'pri'}" data-y>${esc(ok)}</button></div>`, () => fin(false));
  sheet.querySelector('[data-n]').onclick = () => fin(false); sheet.querySelector('[data-y]').onclick = () => fin(true);
});
V.menu = (head, items) => {
  M.openSheet(`${head ? `<div class="sh-head">${head.cover || ''}<div><b>${esc(head.title)}</b><small>${esc(head.sub || '')}</small></div></div>` : ''}${items.map((it) => `<button class="sh-item ${it.danger ? 'danger' : ''}">${ic(it.ic || 'more')}<span>${esc(it.label)}</span></button>`).join('')}`);
  $$('.sh-item', sheet).forEach((b, i) => (b.onclick = () => { M.closeSheet(); items[i].fn(); }));
};

/* ---------- operasi data bersama ---------- */
V.like = (t) => {
  const i = data.likes.findIndex((x) => x.id === t.id);
  if (i >= 0) { data.likes.splice(i, 1); toast('Dihapus dari Lagu Disukai'); } else { data.likes.unshift(t); toast('Ditambahkan ke Lagu Disukai'); }
  M.save('likes'); emit('likes');
};
V.pl = {
  get: (id) => data.playlists.find((p) => p.id === id),
  save: () => { M.save('playlists'); emit('lib'); },
  create: (name, tracks = []) => { const p = { id: M.uid(), name: name.trim() || 'Playlist baru', desc: '', cover: '', pub: false, created: Date.now(), tracks: V.dedupe(tracks) }; data.playlists.unshift(p); V.pl.save(); return p; },
  add: (p, ts) => { const have = new Set(p.tracks.map((t) => t.id)); const n = ts.filter((t) => !have.has(t.id)); p.tracks.push(...n); V.pl.save(); return n.length; },
};
V.pickPlaylist = (ts) => {
  ts = [].concat(ts);
  M.openSheet(`<h3>Tambah ke playlist</h3><button class="sh-item" data-new>${ic('plus')}<span>Playlist baru</span></button>${data.playlists.map((p, i) => `<button class="sh-item" data-i="${i}">${V.plCover(p).replace('class="cover ', 'class="cover xs ')}<span>${esc(p.name)} <small class="mut">· ${p.tracks.length} lagu</small></span></button>`).join('')}`);
  sheet.querySelector('[data-new]').onclick = async () => { const n = await M.ask({ title: 'Playlist baru', label: 'Nama playlist', ok: 'Buat' }); if (n === null) return; const p = V.pl.create(n, ts); toast(`Dibuat: ${p.name}`); };
  $$('[data-i]', sheet).forEach((b) => (b.onclick = () => { const p = data.playlists[+b.dataset.i]; const n = V.pl.add(p, ts); M.closeSheet(); toast(n ? `${n} lagu masuk ke ${p.name}` : 'Sudah ada di playlist itu'); }));
};
V.trackMenu = (t, o = {}) => {
  const isJ = t.src === 'jamendo', dl = D.has(t.id);
  const it = [
    { ic: 'next', label: 'Putar berikutnya', fn: () => P.addNext(t) },
    { ic: 'queue', label: 'Tambah ke antrean', fn: () => P.addEnd(t) },
    { ic: 'heart', label: V.liked(t.id) ? 'Hapus dari Lagu Disukai' : 'Suka', fn: () => V.like(t) },
    { ic: 'plus', label: 'Tambah ke playlist', fn: () => V.pickPlaylist(t) },
  ];
  if (t.src === 'local') it.push({ ic: 'check', label: 'Tersimpan di perangkatmu', fn: () => {} });
  else if (dl) it.push({ ic: 'trash', label: 'Hapus dari unduhan', fn: () => { D.remove(t.id); toast('Unduhan dihapus'); } });
  else if (D.can(t)) it.push({ ic: 'download', label: 'Unduh untuk offline', fn: () => D.add(t) });
  else it.push({ ic: 'download', label: 'Tidak boleh diunduh (lisensi)', fn: () => toast('Pemegang hak tidak mengizinkan unduhan lagu ini') });
  if (isJ && t.artistId) it.push({ ic: 'user', label: 'Lihat artis', fn: () => (location.hash = '#/artist/' + t.artistId) });
  if (isJ && t.albumId) it.push({ ic: 'disc', label: 'Lihat album', fn: () => (location.hash = '#/album/' + t.albumId) });
  it.push({ ic: 'mic', label: M.lyricsFor(t) ? 'Ubah lirik' : 'Tambah lirik', fn: () => M.A['lyr-edit'](null, t) });
  if (isJ) it.push({ ic: 'share', label: 'Bagikan', fn: () => V.share(t.title + ' - ' + t.artist, 'https://www.jamendo.com/track/' + t.jid) });
  if (isJ && t.lic) it.push({ ic: 'star', label: 'Lihat lisensi', fn: () => window.open(t.lic, '_blank', 'noopener') });
  if (t.src === 'local') {
    it.push({ ic: 'edit', label: 'Ubah judul & artis', fn: async () => { const a = await M.ask({ title: 'Judul lagu', value: t.title }); if (a === null) return; const b = await M.ask({ title: 'Nama artis', value: t.artist }); if (b === null) return; t.title = a.trim() || t.title; t.artist = b.trim() || t.artist; const f = await M.DB.get('files', t.id); if (f) { f.track = t; await M.DB.put('files', f); } emit('lib'); emit('player'); toast('Info lagu diperbarui'); } });
    it.push({ ic: 'trash', label: 'Hapus file dari perangkat', danger: true, fn: async () => { if (!(await M.confirm('Hapus file ini?', `"${t.title}" akan dihapus dari perangkat ini.`, 'Hapus', true))) return; await M.DB.del('files', t.id); emit('lib'); toast('File dihapus'); } });
  }
  if (o.removeFn) it.push({ ic: 'trash', label: o.removeLabel || 'Hapus dari daftar ini', danger: true, fn: o.removeFn });
  V.menu({ cover: M.cover(t, 'xs'), title: t.title, sub: t.artist }, it);
};
V.sleepMenu = () => V.menu({ title: 'Sleep timer', sub: P.sleepAt ? 'Aktif sampai ' + new Date(P.sleepAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : 'Musik berhenti otomatis' }, [15, 30, 45, 60, 90].map((m) => ({ ic: 'clock', label: m + ' menit', fn: () => P.setSleep(m) })).concat([{ ic: 'close', label: 'Matikan', fn: () => P.setSleep(0) }]));

/* ---------- router ---------- */
V.parse = () => {
  const h = location.hash.replace(/^#\/?/, ''); const [path, qs] = h.split('?'); const [name, ...rest] = path.split('/');
  let arg = rest.join('/'); try { arg = decodeURIComponent(arg); } catch {}
  return { name: name || 'home', arg, q: new URLSearchParams(qs || '') };
};
const NAV = { home: 'home', explore: 'explore', tag: 'explore', chart: 'explore', artist: 'explore', search: 'search', library: 'library', playlist: 'library', album: 'library', shared: 'library', profile: 'profile', stats: 'profile', downloads: 'downloads', audio: 'audio', settings: 'settings' };
V.render = () => {
  const r = V.parse(); V.cur = r; V.tok++; V.lists = {}; V.jobs = []; V.watch = null;
  const view = $('#view'); const fn = V.routes[r.name] || V.routes.home; let html;
  try { html = fn(r.arg, r.q); } catch (e) { console.error(e); html = V.err(e); }
  view.innerHTML = html; const nav = NAV[V.routes[r.name] ? r.name : 'home'];
  $$('[data-nav]').forEach((a) => { const on = a.dataset.nav === nav; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  window.scrollTo(0, 0); const jobs = V.jobs; V.jobs = []; jobs.forEach((j) => { try { j(); } catch (e) { console.error(e); } });
  $$('.trow').length && refreshRows(); P.cur && M.emit('player');
};
V.rerender = () => V.render();
function refreshRows() {
  $$('.trow[data-tid]').forEach((r) => {
    const id = r.dataset.tid, lk = V.liked(id), b = r.querySelector('.like'); if (b) { b.classList.toggle('on', lk); b.innerHTML = ic('heart', lk ? 'fill' : ''); }
    const d = r.querySelector('.dlm'); if (d) d.innerHTML = D.has(id) ? ic('check', 'xs') : '';
  });
}
['likes', 'dl', 'lib'].forEach((e) => M.on(e, () => { refreshRows(); if (V.watch && V.watch.ev.includes(e)) V.watch.fn(); }));
window.addEventListener('hashchange', () => V.render());
const netChange = () => { const b = $('#offlineBar'); b.hidden = navigator.onLine; $$('.trow[data-tid]').forEach((r) => { const id = r.dataset.tid; const ok = D.has(id) || id[0] === 'l'; r.classList.toggle('na', !navigator.onLine && !ok); }); };
window.addEventListener('online', () => { netChange(); toast('Kembali online'); }); window.addEventListener('offline', () => { netChange(); toast('Kamu offline'); });
V.netChange = netChange;

/* ---------- BERANDA ---------- */
V.routes.home = () => {
  const name = data.settings.name, key = api.hasKey(), rec = data.recent;
  let h = `<div class="vh"><h1>${M.greet()}${name ? ', ' + esc(name) : ''}</h1><p>Your Music, Your World.</p></div>`;
  if (!key) h += V.setupBox();
  if (rec[0]) {
    const k = V.reg(rec);
    h += `<div class="hero" style="--hbg:${esc(V.cssUrl(rec[0].cover))}">${M.cover(rec[0])}<div><div class="kick">Lanjutkan mendengarkan</div><h2>${esc(rec[0].title)}</h2><p>${esc(rec[0].artist)}</p><button class="btn pri" data-act="play-ctx" data-ctx="${k}" data-i="0">${ic('play', 'sm')} Putar</button></div></div>`;
  } else h += `<div class="hero"><div><div class="kick">Selamat datang</div><h2>Musik apa aja, kapan aja!</h2><p>Jelajahi musik, simpan untuk offline, dan buat playlist-mu sendiri.</p><a class="btn pri" href="#/explore">Mulai jelajah</a></div></div>`;
  h += `<div class="tiles" style="margin-bottom:30px">
    <a class="tile" style="background:linear-gradient(135deg,#ff4d8d,#713BFF)" href="#/library?tab=likes">Lagu Disukai · ${data.likes.length}</a>
    <a class="tile" style="background:linear-gradient(135deg,#287BFF,#00D9D0)" href="#/downloads">Unduhan · ${D.ids.size}</a>
    <a class="tile" style="background:linear-gradient(135deg,#f7971e,#ff4d8d)" href="#/library?tab=local">Musikku</a>
    <a class="tile" style="background:linear-gradient(135deg,#11998e,#287BFF)" href="#/stats">Statistik</a></div>`;
  if (rec.length > 1) h += `<section class="sec"><div class="sec-h"><h2>Terakhir diputar</h2></div>${V.tcards(rec.slice(0, 20))}</section>`;
  if (key) {
    const tags = V.uniqueTags().slice(0, 3);
    if (tags.length) h += V.sec('Rekomendasi untuk kamu', () => V.byTagsMix(tags, 24), (r) => (r.length ? V.tcards(r) + '<p class="note">Dihitung di perangkatmu dari genre lagu yang kamu dengar dan sukai (aturan sederhana, bukan AI cloud).</p>' : ''), { quiet: true });
    h += V.sec('Lagi populer minggu ini', () => api.trending(), (r) => (r.length ? V.tcards(r) : ''), { more: '#/chart/trending' });
    h += V.sec('Rilis terbaru', () => api.newReleases(), (r) => (r.length ? V.tcards(r) : ''), { more: '#/chart/new' });
    h += V.sec('Chart Indonesia', () => api.chartId(), (r) => (r.length ? V.tcards(r) : '<p class="mut">Belum ada lagu berbahasa Indonesia yang ditandai di katalog.</p>'), { more: '#/chart/id', quiet: true });
    h += V.sec('Artis populer', () => api.popularArtists(), (r) => (r.length ? `<div class="hscroll">${r.map(V.acard).join('')}</div>` : ''), { quiet: true });
  }
  h += `<section class="sec"><div class="sec-h"><h2>Genre</h2><a href="#/explore">Lihat semua</a></div>${V.tiles(M.GENRES.slice(0, 8), 'genre')}</section>`;
  h += `<section class="sec"><div class="sec-h"><h2>Suasana</h2></div>${V.tiles(M.MOODS, 'mood')}</section>`;
  return h;
};

/* ---------- JELAJAH ---------- */
V.routes.explore = () => {
  let h = `<div class="vh"><h1>Jelajah</h1><p>Temukan musik berdasarkan chart, genre, dan suasana hati.</p></div>`;
  h += `<section class="sec"><div class="sec-h"><h2>Chart</h2></div><div class="tiles">${[['Lagi Populer', 'trending'], ['Chart Dunia', 'global'], ['Chart Indonesia', 'id'], ['Rilis Baru', 'new']].map(([l, k]) => `<a class="tile" style="background:${M.gradFor(l)}" href="#/chart/${k}">${l}</a>`).join('')}</div></section>`;
  h += `<section class="sec"><div class="sec-h"><h2>Genre</h2></div>${V.tiles(M.GENRES, 'genre')}</section><section class="sec"><div class="sec-h"><h2>Suasana</h2></div>${V.tiles(M.MOODS, 'mood')}</section>`;
  if (api.hasKey()) h += V.sec('Artis populer', () => api.popularArtists(), (r) => (r.length ? `<div class="hscroll">${r.map(V.acard).join('')}</div>` : ''), { quiet: true });
  return h;
};
V.routes.tag = (arg, q) => {
  const label = q.get('n') || arg, kind = q.get('k') === 'mood' ? 'Suasana' : 'Genre';
  return `<button class="icon-btn back" data-act="back" aria-label="Kembali">${ic('back')}</button><div class="detail-h"><div class="cover" style="background:${M.gradFor(label)}">${ic('music', 'cv-ic')}</div><div><div class="kick">${kind}</div><h1>${esc(label)}</h1><p class="mut">Dari katalog Jamendo</p></div></div>` +
    V.sec(null, () => api.byTags(arg, { limit: 40 }), (r) => (r.length ? (() => { const k = V.reg(r); return V.acts(k) + V.list(r, { ctx: k }); })() : `<div class="empty">${ic('music')}<b>Belum ada lagu</b>Katalog Jamendo belum punya lagu untuk tag "${esc(arg)}". Genre tertentu (misalnya Dangdut, K-pop, J-pop) memang sedikit di Jamendo, dan kami tidak mengarang isinya.</div>`), { rows: true });
};
const CH = { trending: ['Lagi Populer', 'trending'], global: ['Chart Dunia', 'chartGlobal'], id: ['Chart Indonesia', 'chartId'], new: ['Rilis Baru', 'newReleases'] };
V.routes.chart = (arg) => {
  const c = CH[arg] || CH.trending;
  return `<button class="icon-btn back" data-act="back" aria-label="Kembali">${ic('back')}</button><div class="vh"><h1>${c[0]}</h1></div>` + V.sec(null, () => api[c[1]]({ limit: 50 }), (r) => (r.length ? (() => { const k = V.reg(r); return V.acts(k) + V.list(r, { ctx: k, num: true }); })() : `<div class="empty">${ic('music')}<b>Belum ada lagu</b>Katalog belum mengembalikan hasil untuk chart ini.</div>`), { rows: true });
};

/* ---------- CARI ---------- */
V.routes.search = (arg, q) => {
  const init = q.get('q') || '';
  V.jobs.push(() => initSearch(init));
  return `<div class="vh"><h1>Cari</h1></div><div class="searchbox">${ic('search')}<input id="sq" class="inp" type="search" placeholder="Lagu, artis, album, playlist..." value="${esc(init)}" autocomplete="off" enterkeyhint="search" aria-label="Cari musik"><div id="sg" class="suggest glass" hidden></div></div><div id="sres" style="margin-top:18px"></div>`;
};
function initSearch(init) {
  const inp = $('#sq'), sg = $('#sg'), res = $('#sres'); let seq = 0, tab = 'all', timer = 0, last = null;
  const remember = (q) => { q = q.trim(); if (q.length < 2) return; data.searches = [q, ...data.searches.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 12); M.save('searches'); };
  const idle = () => {
    res.innerHTML = (data.searches.length ? `<section class="sec"><div class="sec-h"><h2>Pencarian terakhir</h2><button data-clr>Hapus</button></div><div class="chips">${data.searches.map((s) => `<button class="chip" data-sq="${esc(s)}">${esc(s)}</button>`).join('')}</div></section>` : '') + `<section class="sec"><div class="sec-h"><h2>Telusuri genre</h2></div>${V.tiles(M.GENRES, 'genre')}</section>`;
  };
  const localMatch = async (q) => {
    const s = q.toLowerCase(), hit = (t) => (t.title + ' ' + t.artist + ' ' + (t.album || '')).toLowerCase().includes(s);
    const dls = (await D.list()).map((d) => d.track), loc = (await M.DB.all('files').catch(() => [])).map((f) => f.track);
    return { tracks: V.dedupe([...data.likes, ...dls, ...loc, ...data.recent].filter(hit)).slice(0, 15), pls: data.playlists.filter((p) => p.name.toLowerCase().includes(s)) };
  };
  const draw = () => {
    if (!last) return; const { q, loc, tr, ar, al } = last;
    const tabs = [['all', 'Semua'], ['tracks', 'Lagu'], ['artists', 'Artis'], ['albums', 'Album'], ['pls', 'Playlist']];
    let h = `<div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-st="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    const show = (k) => tab === 'all' || tab === k;
    let any = false;
    if (show('tracks') && loc.tracks.length) { any = true; h += `<section class="sec"><div class="sec-h"><h2>Di koleksimu</h2></div>${V.list(loc.tracks)}</section>`; }
    if (show('tracks') && tr.ok && tr.v.length) { any = true; const l = V.dedupe(tr.v).filter((t) => !loc.tracks.some((x) => x.id === t.id)); if (l.length) h += `<section class="sec"><div class="sec-h"><h2>Lagu</h2></div>${V.list(l, { album: true })}</section>`; }
    if (show('artists') && ar.ok && ar.v.length) { any = true; h += `<section class="sec"><div class="sec-h"><h2>Artis</h2></div><div class="hscroll">${ar.v.map(V.acard).join('')}</div></section>`; }
    if (show('albums') && al.ok && al.v.length) { any = true; h += `<section class="sec"><div class="sec-h"><h2>Album</h2></div><div class="hscroll">${al.v.map(V.albcard).join('')}</div></section>`; }
    if (show('pls') && loc.pls.length) { any = true; h += `<section class="sec"><div class="sec-h"><h2>Playlist-mu</h2></div><div class="hscroll">${loc.pls.map(V.plcard).join('')}</div></section>`; }
    const failed = [tr, ar, al].filter((x) => !x.ok);
    if (!any) h += failed.length === 3 ? V.err(failed[0].e) : `<div class="empty">${ic('search')}<b>Tidak ada hasil untuk "${esc(q)}"</b>Coba kata kunci lain atau periksa ejaannya.</div>`;
    else if (failed.length === 3) h += `<p class="note">Katalog online tidak bisa dijangkau, jadi hanya koleksimu yang ditampilkan.</p>`;
    res.innerHTML = h;
  };
  const run = async (q) => {
    q = q.trim(); const my = ++seq;
    if (!q) { last = null; idle(); return; }
    history.replaceState(null, '', '#/search?q=' + encodeURIComponent(q));
    res.innerHTML = V.skRows();
    const wrap = (p) => p.then((v) => ({ ok: true, v }), (e) => ({ ok: false, e }));
    const [loc, tr, ar, al] = await Promise.all([localMatch(q).catch(() => ({ tracks: [], pls: [] })), wrap(api.search(q, { limit: 30 })), wrap(api.searchArtists(q)), wrap(api.searchAlbums(q))]);
    if (my !== seq) return; last = { q, loc, tr, ar, al }; draw();
  };
  const suggest = () => {
    const v = inp.value.trim().toLowerCase(); const hist = data.searches.filter((s) => s.toLowerCase().includes(v) && s.toLowerCase() !== v).slice(0, 5);
    const items = (v ? [`<button data-sg="${esc(inp.value.trim())}">${ic('search', 'sm')}<span>Cari "${esc(inp.value.trim())}"</span></button>`] : []).concat(hist.map((s) => `<button data-sg="${esc(s)}">${ic('clock', 'sm')}<span>${esc(s)}</span></button>`));
    sg.innerHTML = items.join(''); sg.hidden = !items.length;
  };
  inp.addEventListener('input', () => { suggest(); clearTimeout(timer); timer = setTimeout(() => run(inp.value), 450); });
  inp.addEventListener('focus', suggest); inp.addEventListener('blur', () => setTimeout(() => (sg.hidden = true), 180));
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(timer); remember(inp.value); sg.hidden = true; run(inp.value); inp.blur(); } });
  sg.addEventListener('mousedown', (e) => e.preventDefault());
  sg.addEventListener('click', (e) => { const b = e.target.closest('[data-sg]'); if (!b) return; inp.value = b.dataset.sg; remember(inp.value); sg.hidden = true; run(inp.value); });
  res.addEventListener('click', (e) => {
    const c = e.target.closest('[data-sq]'); if (c) { inp.value = c.dataset.sq; run(inp.value); return; }
    if (e.target.closest('[data-clr]')) { data.searches = []; M.save('searches'); idle(); return; }
    const t = e.target.closest('[data-st]'); if (t) { tab = t.dataset.st; draw(); return; }
    if (e.target.closest('.trow-main,.card')) remember(inp.value);
  });
  if (init) run(init); else idle();
}

/* ---------- aksi umum ---------- */
const trackOf = (el) => { const l = V.lists[el.dataset.ctx]; return l && l[+el.dataset.i]; };
V.trackOf = trackOf;
Object.assign(M.A, {
  'play-ctx': (el) => { const l = V.lists[el.dataset.ctx]; if (l) P.play(l, +el.dataset.i); },
  'play-all': (el) => { const l = V.lists[el.dataset.ctx]; if (l && l.length) P.play(l, 0, !!el.dataset.shuf); },
  'dl-all': (el) => { const l = V.lists[el.dataset.ctx]; if (l) D.addMany(l); },
  like: (el) => { const t = trackOf(el); if (t) V.like(t); },
  menu: (el) => { const t = trackOf(el); if (t) V.trackMenu(t, V.menuOpts ? V.menuOpts(el, t) : {}); },
  back: () => V.back(), reload: () => V.render(),
  'set-client': async () => {
    const v = await M.ask({ title: 'Client ID Jamendo', label: 'Tempel Client ID (publik) dari devportal.jamendo.com', value: data.settings.clientId, ph: 'contoh: 1a2b3c4d' }); if (v === null) return;
    data.settings.clientId = v.trim(); M.save('settings'); toast(v.trim() ? 'Client ID disimpan' : 'Client ID dihapus'); V.render();
  },
});
})();
