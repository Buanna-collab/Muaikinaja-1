/* MUSIKINAJA! - Koleksi, Playlist, Album, Artis, Profil, Unduhan, Pengaturan, Audio, Statistik, Tautan bersama */
(() => {
const { $, $$, esc, fmt, fmtLong, fmtSize, ic, data, P, D, api, emit, toast, V, DB } = M;
const notFound = (t = 'Tidak ditemukan') => `<button class="icon-btn back" data-act="back" aria-label="Kembali">${ic('back')}</button><div class="empty">${ic('music')}<b>${t}</b>Halaman ini tidak ada atau sudah dihapus.<div style="margin-top:14px"><a class="btn" href="#/home">Ke beranda</a></div></div>`;
const backBtn = `<button class="icon-btn back" data-act="back" aria-label="Kembali">${ic('back')}</button>`;

/* ---------- KOLEKSI ---------- */
const LIB = { sort: 'added', f: '' };
const TABS = [['playlists', 'Playlist'], ['likes', 'Disukai'], ['albums', 'Album'], ['artists', 'Artis'], ['downloads', 'Diunduh'], ['local', 'Musikku'], ['recent', 'Terakhir']];
async function libTracks(tab) {
  if (tab === 'likes') return [...data.likes];
  if (tab === 'recent') return [...data.recent];
  if (tab === 'downloads') return (await D.list()).sort((a, b) => b.t - a.t).map((d) => d.track);
  if (tab === 'local') return (await DB.all('files').catch(() => [])).sort((a, b) => (b.t || 0) - (a.t || 0)).map((f) => f.track);
  return [];
}
const EMPTY = {
  likes: ['Belum ada lagu disukai', 'Ketuk ikon hati pada lagu mana pun.'], recent: ['Belum ada riwayat', 'Lagu yang kamu putar akan muncul di sini.'],
  downloads: ['Belum ada lagu diunduh', 'Pilih "Unduh" dari menu lagu untuk memutarnya tanpa internet.'], local: ['Belum ada musikmu sendiri', 'Tambahkan file audio dari perangkatmu, tersimpan di browser dan bisa diputar offline.'],
};
V.routes.library = (arg, q) => {
  const tab = TABS.some((t) => t[0] === q.get('tab')) ? q.get('tab') : 'playlists';
  let h = `<div class="vh"><h1>Koleksi</h1></div><div class="tabs" role="tablist">${TABS.map(([k, l]) => `<button role="tab" class="${k === tab ? 'on' : ''}" data-act="go" data-href="#/library?tab=${k}">${l}</button>`).join('')}</div>`;
  if (tab === 'playlists') {
    h += `<div class="row" style="margin-bottom:18px"><button class="btn pri" data-act="pl-new">${ic('plus', 'sm')} Playlist baru</button><button class="btn" data-act="pl-smart">${ic('star', 'sm')} Playlist pintar</button></div>`;
    h += data.playlists.length ? `<div class="grid">${data.playlists.map(V.plcard).join('')}</div>` : `<div class="empty">${ic('library')}<b>Belum ada playlist</b>Buat playlist sendiri atau biarkan Playlist pintar memilihkan lagu dari genre favoritmu.</div>`;
    V.watch = { ev: ['lib'], fn: () => V.render() };
  } else if (tab === 'albums') {
    h += data.albums.length ? `<div class="grid">${data.albums.map(V.albcard).join('')}</div>` : `<div class="empty">${ic('disc')}<b>Belum ada album tersimpan</b>Buka halaman album lalu ketuk "Simpan album".</div>`;
  } else if (tab === 'artists') {
    h += data.artists.length ? `<div class="grid">${data.artists.map(V.acard).join('')}</div>` : `<div class="empty">${ic('user')}<b>Belum mengikuti artis</b>Buka halaman artis lalu ketuk "Ikuti".</div>`;
  } else {
    h += `<div class="tools"><input class="inp" id="lf" type="search" placeholder="Filter judul atau artis" value="${esc(LIB.f)}" aria-label="Filter"><select class="inp" id="ls" aria-label="Urutkan"><option value="added">Terbaru</option><option value="title">Judul A-Z</option><option value="artist">Artis A-Z</option></select>${tab === 'local' ? `<button class="btn" data-act="add-local">${ic('upload', 'sm')} Tambah musikku</button>` : ''}${tab === 'downloads' ? '<a class="btn" href="#/downloads">Kelola unduhan</a>' : ''}</div><div id="libList"></div>`;
    const fill = async () => {
      const box = $('#libList'); if (!box) return; let ts = await libTracks(tab);
      if (LIB.f) { const s = LIB.f.toLowerCase(); ts = ts.filter((t) => (t.title + ' ' + t.artist).toLowerCase().includes(s)); }
      if (LIB.sort !== 'added') ts.sort((a, b) => String(a[LIB.sort]).localeCompare(String(b[LIB.sort]), 'id'));
      if (!$('#libList')) return; const k = V.reg(ts); const e = EMPTY[tab];
      box.innerHTML = ts.length ? V.acts(k) + V.list(ts, { ctx: k, album: true }) : `<div class="empty">${ic('music')}<b>${LIB.f ? 'Tidak ada yang cocok' : e[0]}</b>${LIB.f ? '' : e[1]}</div>`;
      if (typeof P.cur === 'object' && P.cur) M.emit('player');
    };
    V.jobs.push(() => {
      const s = $('#ls'), f = $('#lf'); s.value = LIB.sort; s.onchange = () => { LIB.sort = s.value; fill(); }; f.oninput = () => { LIB.f = f.value; fill(); }; fill();
    });
    V.watch = { ev: ['likes', 'lib', 'dl'], fn: fill };
  }
  return h;
};

/* ---------- PLAYLIST ---------- */
let plEdit = null;
V.routes.playlist = (id) => {
  const p = V.pl.get(id); if (!p) return notFound('Playlist tidak ditemukan');
  if (plEdit !== id) plEdit = null; V.watch = { ev: ['lib'], fn: () => V.render() };
  const k = V.reg(p.tracks), edit = plEdit === id;
  V.menuOpts = (el, t) => ({ removeLabel: 'Hapus dari playlist ini', removeFn: () => { p.tracks = p.tracks.filter((x) => x.id !== t.id); V.pl.save(); } });
  let list;
  if (!p.tracks.length) list = `<div class="empty">${ic('music')}<b>Playlist masih kosong</b>Tambahkan lagu lewat menu titik tiga pada lagu mana pun.<div style="margin-top:14px"><a class="btn pri" href="#/explore">Cari lagu</a></div></div>`;
  else if (!edit) list = V.acts(k) + V.list(p.tracks, { ctx: k, num: true, album: true });
  else list = `<div class="tlist reorder">${p.tracks.map((t, i) => `<div class="trow" data-tid="${esc(t.id)}"><span class="trow-main">${M.cover(t, 'xs')}<span class="tmeta"><b>${esc(t.title)}</b><small>${esc(t.artist)}</small></span></span><span class="tdur">${fmt(t.dur)}</span><span class="rowbtns"><button class="icon-btn" data-act="pl-up" data-i="${i}" aria-label="Naik">${ic('up', 'sm')}</button><button class="icon-btn" data-act="pl-dn" data-i="${i}" aria-label="Turun">${ic('down', 'sm')}</button><button class="icon-btn" data-act="pl-rm" data-i="${i}" aria-label="Hapus">${ic('close', 'sm')}</button></span></div>`).join('')}</div>`;
  return `${backBtn}<div class="detail-h"><button data-act="pl-cover" aria-label="Ganti cover" style="width:190px;max-width:42vw">${V.plCover(p)}</button><div><div class="kick">Playlist · ${p.pub ? 'Bisa dibagikan' : 'Pribadi'}</div><h1>${esc(p.name)}</h1>${p.desc ? `<p class="mut">${esc(p.desc)}</p>` : ''}<p class="mut small">${p.tracks.length} lagu${p.tracks.length ? ' · ' + fmtLong(V.dur(p.tracks)) : ''}</p>
    <div class="row" style="margin-top:12px"><button class="btn" data-act="pl-menu" data-id="${esc(p.id)}">${ic('more', 'sm')} Kelola</button>${p.tracks.length > 1 ? `<button class="btn" data-act="pl-edit" data-id="${esc(p.id)}">${ic('sliders', 'sm')} ${edit ? 'Selesai' : 'Atur urutan'}</button>` : ''}</div></div></div>${list}`;
};
const cur = () => V.pl.get(V.cur.arg);
Object.assign(M.A, {
  go: (el) => { location.hash = el.dataset.href; },
  'pl-new': async () => { const n = await M.ask({ title: 'Playlist baru', label: 'Nama playlist', ok: 'Buat' }); if (n === null) return; const p = V.pl.create(n); location.hash = '#/playlist/' + p.id; },
  'pl-edit': (el) => { plEdit = plEdit === el.dataset.id ? null : el.dataset.id; V.render(); },
  'pl-up': (el) => { const p = cur(); const i = +el.dataset.i; if (!p || i < 1) return; [p.tracks[i - 1], p.tracks[i]] = [p.tracks[i], p.tracks[i - 1]]; V.pl.save(); },
  'pl-dn': (el) => { const p = cur(); const i = +el.dataset.i; if (!p || i >= p.tracks.length - 1) return; [p.tracks[i + 1], p.tracks[i]] = [p.tracks[i], p.tracks[i + 1]]; V.pl.save(); },
  'pl-rm': (el) => { const p = cur(); if (!p) return; p.tracks.splice(+el.dataset.i, 1); V.pl.save(); },
  'pl-cover': () => { const p = cur(); if (!p) return; M.coverTarget = p.id; $('#coverFile').click(); },
  'pl-menu': () => {
    const p = cur(); if (!p) return;
    V.menu({ cover: V.plCover(p).replace('class="cover ', 'class="cover xs '), title: p.name, sub: p.tracks.length + ' lagu' }, [
      { ic: 'edit', label: 'Ubah nama & deskripsi', fn: async () => { const n = await M.ask({ title: 'Nama playlist', value: p.name }); if (n === null) return; const d = await M.ask({ title: 'Deskripsi (boleh kosong)', value: p.desc, ok: 'Selesai' }); p.name = n.trim() || p.name; if (d !== null) p.desc = d.trim(); V.pl.save(); } },
      { ic: 'upload', label: 'Ganti gambar cover', fn: () => M.A['pl-cover']() },
      ...(p.cover ? [{ ic: 'close', label: 'Hapus gambar cover', fn: () => { p.cover = ''; V.pl.save(); } }] : []),
      { ic: 'user', label: p.pub ? 'Jadikan pribadi' : 'Izinkan dibagikan lewat tautan', fn: () => { p.pub = !p.pub; V.pl.save(); } },
      { ic: 'share', label: 'Bagikan tautan', fn: () => {
        if (!p.pub) return toast('Aktifkan "Izinkan dibagikan lewat tautan" dulu');
        const js = p.tracks.filter((t) => t.src === 'jamendo'); if (!js.length) return toast('Hanya lagu dari katalog Jamendo yang bisa dibagikan');
        if (js.length < p.tracks.length) toast('Lagu dari file milikmu tidak ikut dibagikan');
        V.share(p.name, location.href.split('#')[0] + '#/shared?n=' + encodeURIComponent(p.name) + '&ids=' + js.map((t) => t.jid).join('+'));
      } },
      { ic: 'download', label: 'Unduh semua lagu', fn: () => D.addMany(p.tracks) },
      { ic: 'trash', label: 'Hapus playlist', danger: true, fn: async () => { if (!(await M.confirm('Hapus playlist?', `"${p.name}" akan dihapus. Lagunya sendiri tidak terhapus.`, 'Hapus', true))) return; data.playlists = data.playlists.filter((x) => x !== p); V.pl.save(); location.hash = '#/library'; toast('Playlist dihapus'); } },
    ]);
  },
  'pl-smart': () => {
    if (!api.hasKey()) { toast('Isi Client ID Jamendo dulu untuk memakai katalog'); return M.A['set-client'](); }
    const mine = V.uniqueTags().slice(0, 3), all = [...M.GENRES, ...M.MOODS];
    M.openSheet(`<h3>Playlist pintar</h3><p class="mut" style="margin-bottom:12px">Pilih genre atau suasana. Lagu dipilih dari katalog Jamendo dengan aturan sederhana di perangkatmu, bukan AI cloud.</p>
      ${mine.length ? `<button class="btn sm" id="spMine" style="margin-bottom:12px">Pakai kebiasaan dengarku (${esc(mine.join(', '))})</button>` : ''}
      <div class="chips" id="spC" style="margin-bottom:14px">${all.map(([l, t]) => `<button class="chip" data-t="${esc(t)}" aria-pressed="false">${esc(l)}</button>`).join('')}</div>
      <div class="field"><label for="spN">Nama (opsional)</label><input class="inp" id="spN" placeholder="Mix pilihanku"></div><div class="row end"><button class="btn" id="spX">Batal</button><button class="btn pri" id="spOk">Buat</button></div>`);
    const chips = $$('#spC .chip'); chips.forEach((c) => (c.onclick = () => c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') === 'true' ? 'false' : 'true')));
    const mineBtn = $('#spMine'); if (mineBtn) mineBtn.onclick = () => chips.forEach((c) => c.setAttribute('aria-pressed', mine.includes(c.dataset.t)));
    $('#spX').onclick = () => M.closeSheet();
    $('#spOk').onclick = async () => {
      let tags = chips.filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.dataset.t); if (!tags.length) tags = mine; if (!tags.length) return toast('Pilih minimal satu genre atau suasana');
      const btn = $('#spOk'); btn.disabled = true; btn.textContent = 'Memilih lagu...';
      try {
        const ts = await V.byTagsMix(tags.slice(0, 4), 30); if (!ts.length) throw new Error('Katalog tidak punya lagu untuk pilihan itu');
        const nm = $('#spN').value.trim() || 'Mix ' + tags.slice(0, 3).join(' + '); const p = V.pl.create(nm, ts); M.closeSheet(); location.hash = '#/playlist/' + p.id;
      } catch (e) { btn.disabled = false; btn.textContent = 'Buat'; toast(e.message); }
    };
  },
  'alb-save': () => {
    const a = V.cur.album; if (!a) return; const i = data.albums.findIndex((x) => x.id === a.id);
    if (i >= 0) data.albums.splice(i, 1); else data.albums.unshift({ id: a.id, name: a.name, image: a.image, artist: a.artist, artistId: a.artistId });
    M.save('albums'); emit('lib'); toast(i >= 0 ? 'Album dihapus dari koleksi' : 'Album disimpan'); V.render();
  },
  follow: () => {
    const a = V.cur.artist; if (!a) return; const i = data.artists.findIndex((x) => x.id === a.id);
    if (i >= 0) data.artists.splice(i, 1); else data.artists.unshift({ id: a.id, name: a.name, image: a.image });
    M.save('artists'); emit('lib'); toast(i >= 0 ? 'Berhenti mengikuti' : 'Kamu mengikuti ' + a.name); V.render();
  },
  'shared-save': () => { const s = V.cur.shared; if (!s) return; const p = V.pl.create(s.name, s.tracks); toast('Disimpan ke playlist-mu'); location.hash = '#/playlist/' + p.id; },
});

/* ---------- ALBUM ---------- */
V.routes.album = (id) => backBtn + V.sec(null, () => api.album(id), (a) => {
  V.cur.album = a; const saved = data.albums.some((x) => x.id === a.id), k = V.reg(a.tracks);
  return `<div class="detail-h">${M.cover({ title: a.name, image: a.image })}<div><div class="kick">Album</div><h1>${esc(a.name)}</h1><p class="mut"><a href="#/artist/${esc(a.artistId)}" style="font-weight:700">${esc(a.artist)}</a>${a.date ? ' · ' + esc(String(a.date).slice(0, 4)) : ''} · ${a.tracks.length} lagu</p><div class="row" style="margin-top:12px"><button class="btn ${saved ? '' : 'pri'}" data-act="alb-save">${ic(saved ? 'check' : 'plus', 'sm')} ${saved ? 'Tersimpan' : 'Simpan album'}</button></div></div></div>` +
    (a.tracks.length ? V.acts(k) + V.list(a.tracks, { ctx: k, num: true }) : `<div class="empty">${ic('music')}<b>Album kosong</b></div>`);
}, { rows: true });

/* ---------- ARTIS ---------- */
V.routes.artist = (id) => backBtn + V.sec(null, () => Promise.all([api.artist(id), api.artistTracks(id), api.artistAlbums(id).catch(() => [])]), ([a, ts, albs]) => {
  if (!a) return notFound('Artis tidak ditemukan'); V.cur.artist = a; const fol = data.artists.some((x) => x.id === a.id), k = V.reg(ts);
  let web = ''; try { const u = new URL(a.website); if (/^https?:$/.test(u.protocol)) web = `<a class="btn sm" href="${esc(u.href)}" target="_blank" rel="noopener noreferrer">Situs artis</a>`; } catch {}
  return `<div class="detail-h">${M.cover({ title: a.name, image: a.image }, 'round')}<div><div class="kick">Artis</div><h1>${esc(a.name)}</h1><div class="row" style="margin-top:12px"><button class="btn ${fol ? '' : 'pri'}" data-act="follow">${ic(fol ? 'check' : 'plus', 'sm')} ${fol ? 'Mengikuti' : 'Ikuti'}</button>${web}</div></div></div>` +
    (ts.length ? `<section class="sec"><div class="sec-h"><h2>Lagu populer</h2></div>${V.acts(k)}${V.list(ts, { ctx: k, num: true, album: true })}</section>` : `<div class="empty">${ic('music')}<b>Belum ada lagu</b></div>`) +
    (albs.length ? `<section class="sec"><div class="sec-h"><h2>Album</h2></div><div class="hscroll">${albs.map(V.albcard).join('')}</div></section>` : '');
}, { rows: true });

/* ---------- TAUTAN BERSAMA ---------- */
V.routes.shared = (arg, q) => {
  const name = q.get('n') || 'Playlist bersama', ids = (q.get('ids') || '').split(/[+\s]/).map((x) => x.replace(/^j/, '')).filter((x) => /^\d+$/.test(x)).slice(0, 50);
  if (!ids.length) return notFound('Tautan tidak valid');
  return backBtn + `<div class="vh"><h1>${esc(name)}</h1><p>Playlist yang dibagikan lewat tautan. Ini salinan statis, bukan playlist kolaboratif.</p></div>` +
    V.sec(null, () => api.byIds(ids), (r) => { V.cur.shared = { name, tracks: r }; const k = V.reg(r); return V.acts(k, `<button class="btn" data-act="shared-save">${ic('plus', 'sm')} Simpan ke koleksiku</button>`) + V.list(r, { ctx: k, num: true }); }, { rows: true });
};

/* ---------- PROFIL ---------- */
const COLORS = ['#713BFF', '#287BFF', '#00D9D0', '#ff4d8d', '#f7971e', '#11998e', '#e94057', '#8e9eab'];
V.routes.profile = () => {
  const s = data.settings, nm = s.name || 'Pendengar', col = COLORS[s.color] || COLORS[0], secs = data.history.reduce((a, h) => a + (h.sec || 0), 0);
  return `<div class="vh"><h1>Profil</h1></div>
  <div class="panelbox glass"><div class="row" style="gap:18px;flex-wrap:nowrap"><div class="avatar" style="background:linear-gradient(135deg,${col},#00D9D0)">${esc(nm[0].toUpperCase())}</div><div style="min-width:0"><h3 style="font-size:22px;overflow:hidden;text-overflow:ellipsis">${esc(nm)}</h3><p class="mut small">Data tersimpan di browser ini</p><button class="btn sm" data-act="prof-name" style="margin-top:10px">${ic('edit', 'sm')} Ubah nama</button></div></div>
    <div class="color-pick" style="margin-top:16px" role="group" aria-label="Warna avatar">${COLORS.map((c, i) => `<button class="${s.color === i ? 'on' : ''}" style="background:${c}" data-act="prof-color" data-i="${i}" aria-label="Warna ${i + 1}"></button>`).join('')}</div></div>
  <div class="stat-grid"><div class="stat glass"><b>${data.likes.length}</b><span>Lagu disukai</span></div><div class="stat glass"><b>${data.playlists.length}</b><span>Playlist</span></div><div class="stat glass"><b>${D.ids.size}</b><span>Diunduh</span></div><div class="stat glass"><b>${fmtLong(secs)}</b><span>Total waktu dengar</span></div></div>
  <div class="panelbox glass"><a class="setrow" href="#/stats"><div><b>Statistik mendengarkan</b><small>Lagu, artis, dan genre teratas</small></div>${ic('chart')}</a><a class="setrow" href="#/downloads"><div><b>Unduhan & penyimpanan</b><small>Kelola lagu offline</small></div>${ic('download')}</a><a class="setrow" href="#/settings"><div><b>Pengaturan</b><small>Tema, kualitas, Client ID</small></div>${ic('star')}</a></div>
  <div class="panelbox glass"><h3>Cadangan & pindah perangkat</h3><p class="mut small">Belum ada akun atau login. Data tersimpan di browser ini. Pakai cadangan untuk memindahkannya (file musik yang diunduh atau diunggah tidak ikut dicadangkan).</p><div class="row" style="margin-top:12px"><button class="btn" data-act="backup">${ic('download', 'sm')} Simpan cadangan</button><button class="btn" data-act="restore">${ic('upload', 'sm')} Pulihkan cadangan</button></div></div>
  <div class="panelbox glass"><h3>Belum tersedia di versi ini</h3><p class="mut small">Login, sinkronisasi antar perangkat, teman, aktivitas, dan playlist kolaboratif memerlukan server (backend) yang belum ada. Yang tersedia: bagikan playlist lewat tautan.</p></div>`;
};
Object.assign(M.A, {
  'prof-name': async () => { const n = await M.ask({ title: 'Nama kamu', value: data.settings.name, ph: 'Nama panggilan' }); if (n === null) return; data.settings.name = n.trim().slice(0, 30); M.save('settings'); V.render(); },
  'prof-color': (el) => { data.settings.color = +el.dataset.i; M.save('settings'); V.render(); },
  backup: () => {
    const out = { app: 'musikinaja', v: 1, at: new Date().toISOString() }; ['settings', 'likes', 'playlists', 'albums', 'artists', 'history', 'recent', 'searches', 'lyrics'].forEach((k) => (out[k] = data[k]));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' })); a.download = 'musikinaja-cadangan-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Cadangan disimpan');
  },
  restore: () => $('#restoreFile').click(),
  'reset-all': async () => {
    if (!(await M.confirm('Hapus semua data?', 'Playlist, suka, riwayat, pengaturan, lagu unduhan, dan file musikmu di browser ini akan dihapus permanen.', 'Hapus semua', true))) return;
    try { Object.keys(localStorage).filter((k) => k.startsWith('mkj:')).forEach((k) => localStorage.removeItem(k)); } catch {}
    await Promise.all(['files', 'downloads', 'cache'].map((s) => DB.clear(s).catch(() => {}))); try { (await caches.keys()).forEach((k) => caches.delete(k)); } catch {} location.hash = '#/home'; location.reload();
  },
});

/* ---------- UNDUHAN ---------- */
V.routes.downloads = () => {
  V.jobs.push(() => {
    let cnt = -1; const q = $('#dlQ'), done = $('#dlDone'), store = $('#dlStore');
    const drawQ = () => {
      if (!q) return; q.hidden = !D.queue.length; if (!D.queue.length) return;
      q.innerHTML = `<h3 style="margin-bottom:6px">Antrean unduhan</h3>` + D.queue.map((x) => {
        const pc = x.total ? Math.round((x.loaded / x.total) * 100) : 0, st = { queued: 'Menunggu', downloading: `Mengunduh ${pc}% (${fmtSize(x.loaded)}${x.total ? ' / ' + fmtSize(x.total) : ''})`, paused: 'Dijeda', error: 'Gagal: ' + (x.err || '') }[x.status] || x.status;
        const btns = x.status === 'downloading' || x.status === 'queued' ? `<button class="icon-btn" data-act="dl-pause" data-id="${esc(x.track.id)}" aria-label="Jeda">${ic('pausec')}</button>` : x.status === 'paused' ? `<button class="icon-btn" data-act="dl-resume" data-id="${esc(x.track.id)}" aria-label="Lanjutkan">${ic('play')}</button>` : `<button class="icon-btn" data-act="dl-retry" data-id="${esc(x.track.id)}" aria-label="Coba lagi">${ic('repeat')}</button>`;
        return `<div class="list-item">${M.cover(x.track, 'xs')}<div class="grow"><b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.track.title)}</b><small>${esc(st)}</small><div class="progress" style="margin-top:6px"><i style="width:${pc}%"></i></div></div>${btns}<button class="icon-btn" data-act="dl-cancel" data-id="${esc(x.track.id)}" aria-label="Batalkan">${ic('close')}</button></div>`;
      }).join('');
    };
    const drawDone = async () => {
      const items = (await D.list()).sort((a, b) => String(a.track.album).localeCompare(String(b.track.album), 'id') || b.t - a.t); const ts = items.map((d) => d.track), k = V.reg(ts); let last = null, h = '';
      ts.forEach((t, i) => { const al = t.album || 'Single'; if (al !== last) { h += `<div class="dl-grp">${esc(al)}</div>`; last = al; } h += V.row(t, k, i); });
      done.innerHTML = ts.length ? `<div class="row" style="margin-bottom:6px"><button class="btn pri" data-act="play-all" data-ctx="${k}">${ic('play', 'sm')} Putar semua</button><button class="btn danger" data-act="dl-clear">${ic('trash', 'sm')} Hapus semua unduhan</button></div><div class="tlist">${h}</div>` : `<div class="empty">${ic('download')}<b>Belum ada lagu offline</b>Buka menu titik tiga pada lagu lalu pilih "Unduh untuk offline". Hanya lagu yang diizinkan pemegang hak yang bisa diunduh.</div>`;
      const u = await D.usage(); const pc = u.quota ? Math.min(100, (u.used / u.quota) * 100) : 0;
      store.innerHTML = `<h3>Penyimpanan</h3><p class="mut small" style="margin:4px 0 10px">${u.count} lagu · ${fmtSize(u.used)} dipakai${u.quota ? ' dari perkiraan ' + fmtSize(u.quota) + ' yang tersedia untuk browser' : ''}</p><div class="progress"><i style="width:${Math.max(pc, u.used ? 2 : 0)}%"></i></div><div class="row" style="margin-top:12px"><button class="btn sm" data-act="persist">Minta penyimpanan permanen</button><a class="btn sm" href="#/settings">Kualitas unduhan</a></div>`;
      if (P.cur) M.emit('player');
    };
    const upd = () => { drawQ(); if (D.ids.size !== cnt) { cnt = D.ids.size; drawDone(); } };
    V.watch = { ev: ['dl', 'lib'], fn: upd }; cnt = -1; upd();
  });
  return `<div class="vh"><h1>Unduhan</h1><p>Lagu yang tersimpan di perangkat dan bisa diputar tanpa internet.</p></div><div class="panelbox glass" id="dlStore"></div><div class="panelbox glass" id="dlQ" hidden></div><div id="dlDone"></div>`;
};
const dl = (el) => el.dataset.id;
Object.assign(M.A, {
  'dl-pause': (el) => D.pause(dl(el)), 'dl-resume': (el) => D.resume(dl(el)), 'dl-cancel': (el) => D.cancel(dl(el)), 'dl-retry': (el) => D.retry(dl(el)),
  'dl-clear': async () => { if (await M.confirm('Hapus semua unduhan?', 'Lagu offline akan dihapus dari perangkat ini. File musikmu sendiri tidak ikut terhapus.', 'Hapus', true)) { await D.clearAll(); toast('Semua unduhan dihapus'); } },
  persist: async () => { try { const ok = await navigator.storage.persist(); toast(ok ? 'Penyimpanan dijadikan permanen' : 'Browser belum mengizinkan (biasanya setelah aplikasi dipasang)'); } catch { toast('Tidak didukung browser ini'); } },
});

/* ---------- PENGATURAN ---------- */
const opt = (v, cur, l) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${l}</option>`;
V.routes.settings = () => {
  const s = data.settings;
  return `<div class="vh"><h1>Pengaturan</h1></div>
  <div class="panelbox glass"><h3>Tampilan</h3><div class="setrow"><div><b>Tema</b><small>Gelap, terang, atau ikuti perangkat</small></div><select class="inp" style="width:auto" data-set="theme" aria-label="Tema">${opt('dark', s.theme, 'Gelap')}${opt('light', s.theme, 'Terang')}${opt('system', s.theme, 'Ikuti perangkat')}</select></div></div>
  <div class="panelbox glass"><h3>Kualitas audio</h3><div class="setrow"><div><b>Streaming</b><small>Kualitas saat memutar online</small></div><select class="inp" style="width:auto" data-set="quality" aria-label="Kualitas streaming">${opt('mp31', s.quality, 'Normal (hemat data)')}${opt('mp32', s.quality, 'Tinggi')}</select></div>
    <div class="setrow"><div><b>Unduhan</b><small>Berlaku untuk unduhan berikutnya</small></div><select class="inp" style="width:auto" data-set="dlQuality" aria-label="Kualitas unduhan">${opt('mp31', s.dlQuality, 'Normal (file kecil)')}${opt('mp32', s.dlQuality, 'Tinggi')}</select></div></div>
  <div class="panelbox glass"><h3>Katalog Jamendo</h3><p class="mut small" style="margin:4px 0 12px">Client ID bersifat publik (bukan kata sandi). Buat gratis di devportal.jamendo.com.</p><div class="field"><label for="cid">Client ID</label><input class="inp" id="cid" value="${esc(s.clientId)}" autocomplete="off" placeholder="mis. 1a2b3c4d"></div><div class="row"><button class="btn pri" data-act="cid-save">Simpan</button><button class="btn" data-act="cid-test">Uji koneksi</button><button class="btn" data-act="cache-clear">Bersihkan cache katalog</button></div></div>
  <div class="panelbox glass"><h3>Tentang & hukum</h3><p class="mut small" style="margin-top:6px">MUSIKINAJA! v1.0 · Your Music, Your World.<br>Katalog online berasal dari Jamendo dan berlisensi Creative Commons; tiap lagu menampilkan tautan lisensinya. Lagu hanya bisa diunduh bila pemegang hak mengizinkan. Lirik tidak disediakan katalog, jadi hanya lirik yang kamu tambahkan sendiri yang tampil. Aplikasi ini tidak menyalin lagu berhak cipta.</p><div class="row" style="margin-top:14px"><button class="btn danger" data-act="reset-all">${ic('trash', 'sm')} Hapus semua data</button></div></div>`;
};
Object.assign(M.A, {
  'cid-save': () => { data.settings.clientId = $('#cid').value.trim(); M.save('settings'); toast(data.settings.clientId ? 'Client ID disimpan' : 'Client ID dihapus'); },
  'cid-test': async () => { M.A['cid-save'](); if (!api.hasKey()) return toast('Isi Client ID dulu'); toast('Menguji...'); try { const r = await api.trending({ limit: 1 }); toast(r.length ? 'Terhubung ke Jamendo' : 'Terhubung, tetapi katalog kosong'); } catch (e) { toast('Gagal: ' + e.message); } },
  'cache-clear': async () => { await DB.clear('cache').catch(() => {}); toast('Cache katalog dibersihkan'); },
});

/* ---------- AUDIO ---------- */
const EQN = { normal: 'Normal', bass: 'Bass boost', pop: 'Pop', rock: 'Rock', jazz: 'Jazz', classical: 'Klasik', electronic: 'Elektronik', vocal: 'Vokal' };
V.routes.audio = () => {
  const s = data.settings;
  return `<div class="vh"><h1>Audio</h1><p>Equalizer, kecepatan, dan sleep timer.</p></div>
  <div class="panelbox glass"><h3>Equalizer</h3><div class="chips" style="margin:10px 0" role="group" aria-label="Preset equalizer">${Object.keys(M.EQ_PRESETS).map((k) => `<button class="chip ${s.eq === k ? 'on' : ''}" data-act="eq-preset" data-v="${k}">${EQN[k]}</button>`).join('')}</div>
    <div class="eqrange"><label for="bass">Bass <span data-for="bass">${s.bass > 0 ? '+' : ''}${s.bass} dB</span></label><input type="range" id="bass" min="-10" max="10" step="1" value="${s.bass}" data-set="bass" data-num style="--pct:${(s.bass + 10) * 5}%"></div>
    <div class="eqrange"><label for="treble">Treble <span data-for="treble">${s.treble > 0 ? '+' : ''}${s.treble} dB</span></label><input type="range" id="treble" min="-10" max="10" step="1" value="${s.treble}" data-set="treble" data-num style="--pct:${(s.treble + 10) * 5}%"></div>
    <p class="note">Equalizer aktif untuk lagu yang sudah diunduh, file milikmu, dan streaming bila server mengizinkan. Bila tidak, unduh lagunya dulu.</p></div>
  <div class="panelbox glass"><div class="setrow"><div><b>Ratakan volume</b><small>Kompresor sederhana agar bagian keras dan pelan lebih seimbang</small></div><label class="switch"><input type="checkbox" data-set="normalize" ${s.normalize ? 'checked' : ''} aria-label="Ratakan volume"><i></i></label></div>
    <div class="setrow"><div><b>Fade in/out</b><small>Volume naik di awal dan turun di akhir lagu (bukan crossfade penuh)</small></div><select class="inp" style="width:auto" data-set="fade" data-num aria-label="Fade">${[0, 2, 4, 6, 8, 12].map((v) => opt(v, s.fade, v ? v + ' detik' : 'Mati')).join('')}</select></div>
    <div class="setrow"><div><b>Kecepatan putar</b></div><select class="inp" style="width:auto" data-set="speed" data-num aria-label="Kecepatan">${[0.75, 1, 1.25, 1.5, 2].map((v) => opt(v, s.speed, v + 'x')).join('')}</select></div>
    <div class="setrow"><div><b>Sleep timer</b><small>${P.sleepAt ? 'Aktif sampai ' + new Date(P.sleepAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : 'Musik berhenti otomatis'}</small></div><button class="btn sm" data-act="sleep">Atur</button></div></div>`;
};
M.A['eq-preset'] = (el) => { data.settings.eq = el.dataset.v; M.save('settings'); $$('[data-act=eq-preset]').forEach((c) => c.classList.toggle('on', c === el)); P.applyEQ(); };

/* ---------- STATISTIK ---------- */
V.routes.stats = () => {
  const h = data.history; const head = `${backBtn}<div class="vh"><h1>Statistik</h1><p>Dihitung dari lagu yang kamu dengar minimal 10 detik, tersimpan di perangkat ini.</p></div>`;
  if (!h.length) return head + `<div class="empty">${ic('chart')}<b>Belum ada data</b>Putar beberapa lagu dulu, lalu statistikmu muncul di sini.</div>`;
  const secs = h.reduce((a, x) => a + (x.sec || 0), 0), group = (fn) => { const m = new Map(); h.forEach((x) => fn(x).forEach(([k, label]) => { const e = m.get(k) || { label, n: 0, sec: 0 }; e.n++; e.sec += x.sec || 0; m.set(k, e); })); return [...m.values()].sort((a, b) => b.n - a.n || b.sec - a.sec); };
  const tt = group((x) => [[x.id, x.title + ' · ' + x.artist]]), ta = group((x) => [[x.artist, x.artist]]), tg = group((x) => (x.tags || []).map((g) => [g, g]));
  const rank = (a, unit = 'x') => (a.length ? `<div class="rank">${a.slice(0, 5).map((e, i) => `<div><span class="n">${i + 1}</span><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(e.label)}</span><span class="mut small">${e.n}${unit}</span></div>`).join('')}</div>` : '<p class="mut small">Belum cukup data.</p>');
  const days = []; for (let i = 6; i >= 0; i--) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i); const e = new Date(d); e.setDate(e.getDate() + 1); days.push({ l: d.toLocaleDateString('id-ID', { weekday: 'short' }), m: Math.round(h.filter((x) => x.t >= +d && x.t < +e).reduce((a, x) => a + (x.sec || 0), 0) / 60) }); }
  const mx = Math.max(1, ...days.map((d) => d.m)), yr = new Date().getFullYear(), hy = h.filter((x) => new Date(x.t).getFullYear() === yr), ya = (() => { const m = {}; hy.forEach((x) => (m[x.artist] = (m[x.artist] || 0) + 1)); return Object.entries(m).sort((a, b) => b[1] - a[1])[0]; })();
  return head + `<div class="stat-grid"><div class="stat glass"><b>${fmtLong(secs)}</b><span>Total waktu dengar</span></div><div class="stat glass"><b>${h.length}</b><span>Putaran lagu</span></div><div class="stat glass"><b>${new Set(h.map((x) => x.id)).size}</b><span>Lagu berbeda</span></div><div class="stat glass"><b>${new Set(h.map((x) => x.artist)).size}</b><span>Artis berbeda</span></div></div>
  <div class="panelbox glass"><h3>7 hari terakhir (menit)</h3><div class="bars">${days.map((d) => `<div><i style="height:${Math.max(4, (d.m / mx) * 80)}%" title="${d.m} menit"></i><span>${esc(d.l)}<br>${d.m}</span></div>`).join('')}</div></div>
  <div class="panelbox glass"><h3>Lagu teratas</h3>${rank(tt)}</div><div class="panelbox glass"><h3>Artis teratas</h3>${rank(ta)}</div><div class="panelbox glass"><h3>Genre teratas</h3>${rank(tg)}</div>
  <div class="panelbox glass"><h3>Rekap ${yr}</h3><p class="mut">${hy.length ? `Kamu mendengarkan <b>${fmtLong(hy.reduce((a, x) => a + (x.sec || 0), 0))}</b> musik tahun ini${ya ? `, paling sering <b>${esc(ya[0])}</b> (${ya[1]}x)` : ''}.` : 'Belum ada putaran tahun ini.'}</p></div>`;
};
})();
