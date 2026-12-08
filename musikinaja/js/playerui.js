/* MUSIKINAJA! - antarmuka pemutar: bar desktop, mini player HP, pemutar layar penuh, panel antrean & lirik */
(() => {
const { $, $$, esc, fmt, ic, data, P, D } = M;
const audio = M.audio;
const bar = $('#bar'), mini = $('#mini'), fp = $('#fp'), panel = $('#panel'), app = $('#app');
const liked = (id) => data.likes.some((t) => t.id === id);
M.UI = { panelTab: 'queue' };

/* ----- markup ----- */
bar.innerHTML = `
  <div class="bar-l"><div id="bCover"></div><button class="meta tmeta" data-act="fp-open" aria-label="Buka pemutar"><b id="bTitle">-</b><small id="bArtist">-</small></button>
    <button class="icon-btn like" id="bLike" data-act="like-cur" aria-label="Suka"></button></div>
  <div class="bar-c"><div class="ctl">
    <button class="icon-btn" data-act="shuffle" id="bShuf" aria-label="Acak">${ic('shuffle', 'sm')}</button>
    <button class="icon-btn" data-act="prev" aria-label="Sebelumnya">${ic('prev')}</button>
    <button class="play" data-act="toggle" id="bPlay" aria-label="Putar atau jeda"></button>
    <button class="icon-btn" data-act="next" aria-label="Berikutnya">${ic('next')}</button>
    <button class="icon-btn" data-act="repeat" id="bRep" aria-label="Ulang">${ic('repeat', 'sm')}</button></div>
    <div class="seek"><span id="bCur">0:00</span><input type="range" id="bSeek" min="0" max="1000" value="0" aria-label="Posisi lagu"><span id="bDur">0:00</span></div></div>
  <div class="bar-r"><button class="icon-btn" data-act="panel-lyrics" aria-label="Lirik">${ic('mic', 'sm')}</button>
    <button class="icon-btn" data-act="panel-queue" id="bQ" aria-label="Antrean">${ic('queue', 'sm')}</button>
    <span class="vol">${ic('volume', 'sm')}</span><input type="range" id="bVol" min="0" max="100" aria-label="Volume">
    <button class="icon-btn" data-act="fp-open" aria-label="Layar penuh">${ic('disc', 'sm')}</button></div>`;
mini.innerHTML = `<button class="meta" data-act="fp-open" aria-label="Buka pemutar"><span id="mCover"></span><span class="tmeta"><b id="mTitle">-</b><small id="mArtist">-</small></span></button>
  <button class="icon-btn" data-act="toggle" id="mPlay" aria-label="Putar atau jeda"></button><button class="icon-btn" data-act="next" aria-label="Berikutnya">${ic('next')}</button><div class="mp"><i id="mProg"></i></div>`;
fp.innerHTML = `<div class="fp-bg" id="fBg"></div>
  <div class="fp-top"><button class="icon-btn" data-act="fp-close" aria-label="Tutup">${ic('down')}</button><span>Sedang diputar</span><button class="icon-btn" data-act="menu-cur" aria-label="Menu lagu">${ic('more')}</button></div>
  <div class="fp-main">
    <div class="fp-art" id="fArt"></div>
    <div class="fp-info"><div><h2 id="fTitle">-</h2><p id="fArtist">-</p></div><button class="icon-btn like" id="fLike" data-act="like-cur" aria-label="Suka"></button></div>
    <div class="fp-panel" id="fPanel"></div>
    <div><div class="seek"><span id="fCur">0:00</span><input type="range" id="fSeek" min="0" max="1000" value="0" aria-label="Posisi lagu"><span id="fDur">0:00</span></div><p class="fp-qual" id="fQual"></p></div>
    <div class="fp-ctl"><button class="icon-btn" data-act="shuffle" id="fShuf" aria-label="Acak">${ic('shuffle')}</button><button class="icon-btn" data-act="prev" aria-label="Sebelumnya">${ic('prev')}</button>
      <button class="play" data-act="toggle" id="fPlay" aria-label="Putar atau jeda"></button><button class="icon-btn" data-act="next" aria-label="Berikutnya">${ic('next')}</button><button class="icon-btn" data-act="repeat" id="fRep" aria-label="Ulang">${ic('repeat')}</button></div>
    <div class="fp-extra"><button class="icon-btn" data-act="fp-tab" data-tab="lyrics" id="fLyr" aria-label="Lirik">${ic('mic')}</button><button class="icon-btn" data-act="fp-tab" data-tab="queue" id="fQ" aria-label="Antrean">${ic('queue')}</button>
      <button class="icon-btn" data-act="dl-cur" id="fDl" aria-label="Unduh">${ic('download')}</button><button class="icon-btn" data-act="sleep" id="fSleep" aria-label="Sleep timer">${ic('clock')}</button><a class="icon-btn" href="#/audio" data-act="fp-close" aria-label="Pengaturan audio">${ic('sliders')}</a></div>
  </div>`;
const el = (id) => document.getElementById(id);
const pct = (inp) => inp.style.setProperty('--pct', (inp.value / (inp.max || 100)) * 100 + '%');
el('bVol').value = Math.round((data.settings.lastVolume ?? 0.8) * 100); pct(el('bVol'));

/* ----- update ----- */
function update() {
  const t = P.cur, has = !!t;
  bar.hidden = !has; mini.hidden = !has;
  document.body.classList.toggle('is-playing', P.playing);
  document.body.classList.toggle('has-player', has);
  if (!has) { document.title = 'MUSIKINAJA! - Your Music, Your World.'; return; }
  const key = t.id + '|' + (t.cover || ''); const changed = M.UI.key !== key; M.UI.key = key;
  const pl = ic(P.playing ? 'pause' : 'play');
  ['bPlay', 'fPlay', 'mPlay'].forEach((i) => (el(i).innerHTML = pl));
  if (changed) {
    el('bCover').innerHTML = M.cover(t); el('mCover').innerHTML = M.cover(t, 'xs'); el('fArt').innerHTML = M.cover(t);
    ['bTitle', 'mTitle', 'fTitle'].forEach((i) => (el(i).textContent = t.title)); ['bArtist', 'mArtist', 'fArtist'].forEach((i) => (el(i).textContent = t.artist));
    el('fBg').style.setProperty('--fpbg', t.cover ? `url("${t.cover}")` : M.gradFor(t.title));
    el('fBg').style.background = t.cover ? `url("${t.cover.replace(/"/g, '')}") center/cover` : M.gradFor(t.title);
    el('bDur').textContent = el('fDur').textContent = fmt(t.dur);
    const q = t.src === 'local' ? 'File milikmu' : D.has(t.id) ? 'Diunduh (offline)' : data.settings.quality === 'mp32' ? 'Streaming kualitas tinggi' : 'Streaming kualitas normal';
    el('fQual').textContent = q + (t.lic ? ' · Lisensi Creative Commons' : '');
    renderPanels();
  }
  const lk = liked(t.id); ['bLike', 'fLike'].forEach((i) => { el(i).innerHTML = ic('heart', lk ? 'fill' : ''); el(i).classList.toggle('on', lk); });
  ['bShuf', 'fShuf'].forEach((i) => el(i).classList.toggle('on', P.shuffle));
  ['bRep', 'fRep'].forEach((i) => { el(i).classList.toggle('on', P.repeat !== 'off'); el(i).innerHTML = ic('repeat', i === 'bRep' ? 'sm' : '') + (P.repeat === 'one' ? '<b style="position:absolute;font-size:9px;margin:-2px 0 0 -2px">1</b>' : ''); el(i).style.position = 'relative'; });
  el('fDl').innerHTML = ic(D.has(t.id) ? 'check' : 'download'); el('fDl').classList.toggle('on', D.has(t.id));
  el('fSleep').classList.toggle('on', !!P.sleepAt);
  $$('.trow, .qrow').forEach((r) => r.classList.toggle('on', r.dataset.tid === t.id));
  document.title = (P.playing ? '▶ ' : '') + t.title + ' · ' + t.artist;
  timeUpdate();
}
let raf = 0;
function timeUpdate() {
  if (raf) return; raf = requestAnimationFrame(() => {
    raf = 0; const d = audio.duration || (P.cur && P.cur.dur) || 0, t = audio.currentTime || 0, v = d ? Math.round((t / d) * 1000) : 0;
    ['bSeek', 'fSeek'].forEach((i) => { const s = el(i); if (!s.dataset.drag) { s.value = v; pct(s); } });
    el('bCur').textContent = el('fCur').textContent = fmt(t); if (d) el('bDur').textContent = el('fDur').textContent = fmt(d);
    el('mProg').style.width = d ? (t / d) * 100 + '%' : '0';
    syncLyrics(t);
  });
}
['bSeek', 'fSeek'].forEach((i) => {
  const s = el(i);
  s.addEventListener('input', () => { s.dataset.drag = '1'; pct(s); });
  s.addEventListener('change', () => { delete s.dataset.drag; const d = audio.duration || (P.cur && P.cur.dur) || 0; P.seek((s.value / 1000) * d); });
});
el('bVol').addEventListener('input', (e) => { pct(e.target); P.setVol(e.target.value / 100); });

/* ----- lirik ----- */
function parseLrc(txt) {
  const lines = []; let synced = false;
  String(txt || '').split(/\r?\n/).forEach((ln) => {
    const m = [...ln.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)]; const text = ln.replace(/\[[^\]]*\]/g, '').trim();
    if (m.length) { synced = true; m.forEach((x) => lines.push({ t: +x[1] * 60 + parseFloat(x[2]), text })); } else if (text && !/^\[\w+:/.test(ln)) lines.push({ t: -1, text });
  });
  if (synced) lines.sort((a, b) => a.t - b.t);
  return { lines: synced ? lines.filter((l) => l.t >= 0) : lines, synced };
}
M.lyricsFor = (t) => (t && data.lyrics[t.id]) || '';
function lyricsHTML() {
  const t = P.cur; const txt = M.lyricsFor(t);
  if (!txt) return `<div class="empty">${ic('mic')}<b>Lirik belum tersedia</b>Katalog Jamendo tidak menyertakan lirik, jadi kami tidak mengarang. Kamu bisa menempelkan lirik sendiri (teks biasa atau format LRC agar tersinkron).<div style="margin-top:14px"><button class="btn pri" data-act="lyr-edit">Tambah lirik</button></div></div>`;
  const { lines, synced } = parseLrc(txt);
  return `<div class="lyr ${synced ? '' : 'plain'}" id="lyrBox">${lines.map((l, i) => `<p data-i="${i}" ${synced ? `data-t="${l.t}"` : ''}>${esc(l.text)}</p>`).join('')}</div><div style="text-align:center;padding-bottom:20px"><button class="btn sm" data-act="lyr-edit">Ubah lirik</button></div>`;
}
let lyrIdx = -1;
function syncLyrics(t) {
  const box = document.getElementById('lyrBox'); if (!box || box.classList.contains('plain')) return;
  const ps = [...box.querySelectorAll('p[data-t]')]; let idx = -1; ps.forEach((p, i) => { if (+p.dataset.t <= t + 0.2) idx = i; });
  if (idx !== lyrIdx) { lyrIdx = idx; ps.forEach((p, i) => p.classList.toggle('on', i === idx)); if (ps[idx]) ps[idx].scrollIntoView({ block: 'center', behavior: 'smooth' }); }
}

/* ----- antrean ----- */
function queueHTML() {
  if (!P.queue.length) return `<div class="empty">${ic('queue')}<b>Antrean kosong</b>Putar lagu atau tambahkan dari menu titik tiga.</div>`;
  const row = (t, i) => `<div class="qrow ${i === P.index ? 'on' : ''}" data-tid="${esc(t.id)}"><button class="trow-main" data-act="q-jump" data-i="${i}">${M.cover(t, 'xs')}<span class="tmeta"><b>${esc(t.title)}</b><small>${esc(t.artist)}</small></span></button>
    <span style="display:flex">${i === P.index ? '' : `<button class="icon-btn" data-act="q-up" data-i="${i}" aria-label="Naik">${ic('up', 'sm')}</button><button class="icon-btn" data-act="q-dn" data-i="${i}" aria-label="Turun">${ic('down', 'sm')}</button><button class="icon-btn" data-act="q-rm" data-i="${i}" aria-label="Hapus dari antrean">${ic('close', 'sm')}</button>`}</span></div>`;
  const cur = P.queue[P.index], next = P.queue.slice(P.index + 1);
  return `${cur ? `<h4>Sedang diputar</h4>${row(cur, P.index)}` : ''}${next.length ? `<h4>Berikutnya (${next.length})</h4>${next.map((t, k) => row(t, P.index + 1 + k)).join('')}` : ''}${P.queue.slice(0, P.index).length ? `<h4>Sebelumnya</h4>${P.queue.slice(0, P.index).map((t, k) => row(t, k)).join('')}` : ''}`;
}
function panelInner(tab) { return tab === 'lyrics' ? lyricsHTML() : queueHTML(); }
function renderPanels() {
  lyrIdx = -1;
  if (!panel.hidden) panel.innerHTML = `<div class="pn-tabs"><button data-act="panel-queue" class="${M.UI.panelTab === 'queue' ? 'on' : ''}">Antrean</button><button data-act="panel-lyrics" class="${M.UI.panelTab === 'lyrics' ? 'on' : ''}">Lirik</button></div><div class="pn-body">${panelInner(M.UI.panelTab)}</div>`;
  const tab = fp.dataset.tab; if (!fp.hidden && (tab === 'queue' || tab === 'lyrics')) el('fPanel').innerHTML = `<div class="pn-body">${panelInner(tab)}</div>`;
}
M.UI.render = renderPanels;
M.UI.openPanel = (tab) => {
  if (!panel.hidden && M.UI.panelTab === tab) { panel.hidden = true; app.classList.remove('has-panel'); return; }
  M.UI.panelTab = tab; panel.hidden = false; app.classList.add('has-panel'); renderPanels();
};
M.UI.openFp = (tab) => { fp.hidden = false; fp.dataset.tab = tab || ''; document.body.classList.add('noscroll'); update(); renderPanels(); };
M.UI.closeFp = () => { fp.hidden = true; document.body.classList.remove('noscroll'); };
M.UI.fpTab = (tab) => { fp.dataset.tab = fp.dataset.tab === tab ? '' : tab; renderPanels(); };

M.on('player', update); M.on('time', timeUpdate); M.on('queue', () => { renderPanels(); update(); }); M.on('dl', () => { if (P.cur) update(); });
M.on('likes', () => { if (P.cur) update(); });
update();
})();
