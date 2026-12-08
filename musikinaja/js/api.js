/* MUSIKINAJA! - penyedia katalog: Jamendo (musik berlisensi Creative Commons).
   Metadata, streaming, dan unduhan dipisah: lagu hanya boleh diunduh jika Jamendo menandainya audiodownload_allowed. */
(() => {
const { data, DB } = M;
const BASE = 'https://api.jamendo.com/v3.0/';
const mem = new Map();
const clientId = () => (data.settings.clientId || (window.MUSIKINAJA_CONFIG || {}).jamendoClientId || '').trim();

async function call(path, params = {}) {
  const id = clientId();
  if (!id) throw Object.assign(new Error('Client ID Jamendo belum diisi'), { code: 'nokey' });
  const key = 'api:' + path + '?' + Object.entries(params).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => k + '=' + v).join('&');
  const hit = mem.get(key); if (hit && Date.now() - hit.t < 60000) return hit.p;
  const p = (async () => {
    try {
      if (!navigator.onLine) throw Object.assign(new Error('Kamu sedang offline'), { code: 'offline' });
      const q = new URLSearchParams({ client_id: id, format: 'json', ...params });
      const r = await fetch(BASE + path + '/?' + q);
      if (!r.ok) throw new Error('Server katalog menjawab ' + r.status);
      const j = await r.json();
      if (j.headers && j.headers.status === 'failed') throw Object.assign(new Error(j.headers.error_message || 'Katalog menolak permintaan'), { code: 'api' });
      DB.put('cache', { key, t: Date.now(), data: j.results }).catch(() => {});
      return j.results;
    } catch (e) {
      const c = await DB.get('cache', key).catch(() => null);
      if (c) return c.data;
      throw e;
    }
  })();
  mem.set(key, { t: Date.now(), p });
  p.catch(() => mem.delete(key));
  return p;
}

const mapTrack = (t, al) => ({
  id: 'j' + t.id, jid: t.id, title: t.name, artist: t.artist_name, artistId: t.artist_id,
  album: t.album_name || (al && al.name) || '', albumId: t.album_id || (al && al.id) || '',
  cover: t.album_image || t.image || (al && al.image) || '', audio: t.audio || '', dl: t.audiodownload_allowed ? t.audiodownload || '' : '',
  dur: t.duration || 0, src: 'jamendo', lic: t.license_ccurl || '', date: t.releasedate || '',
  tags: ((t.musicinfo && t.musicinfo.tags && t.musicinfo.tags.genres) || []).slice(0, 3),
});
const tracks = (p) => call('tracks', { limit: 20, imagesize: 300, include: 'musicinfo', audioformat: data.settings.quality, ...p }).then((a) => a.map((t) => mapTrack(t)));
const artistsOf = (a) => a.map((x) => ({ id: x.id, name: x.name, image: x.image || '', website: x.website || '' }));

M.GENRES = [['Pop', 'pop'], ['Rock', 'rock'], ['Hip-hop', 'hiphop'], ['R&B', 'rnb'], ['Jazz', 'jazz'], ['Klasik', 'classical'], ['Elektronik', 'electronic'], ['Indie', 'indie'], ['Dangdut', 'dangdut'], ['Reggae', 'reggae'], ['Alternative', 'alternative'], ['K-pop', 'kpop'], ['J-pop', 'jpop'], ['Lo-fi', 'lofi']];
M.MOODS = [['Happy', 'happy'], ['Sedih', 'sad'], ['Santai', 'relaxing'], ['Fokus', 'ambient'], ['Energik', 'energetic'], ['Romantis', 'romantic'], ['Chill', 'chillout'], ['Motivasi', 'motivational']];

M.api = {
  hasKey: () => !!clientId(),
  trending: (x = {}) => tracks({ order: 'popularity_week', ...x }),
  newReleases: (x = {}) => tracks({ order: 'releasedate_desc', ...x }),
  chartGlobal: (x = {}) => tracks({ order: 'popularity_total', ...x }),
  chartId: (x = {}) => tracks({ order: 'popularity_week', lang: 'id', ...x }),
  byTags: (tags, extra = {}) => tracks({ fuzzytags: tags, order: 'popularity_month', ...extra }),
  search: (q, extra = {}) => tracks({ search: q, order: 'relevance', ...extra }),
  byIds: (ids) => tracks({ id: ids.join('+'), limit: ids.length }),
  popularArtists: () => call('artists', { limit: 14, order: 'popularity_month', imagesize: 300 }).then(artistsOf),
  searchArtists: (q) => call('artists', { namesearch: q, limit: 12, imagesize: 300 }).then(artistsOf),
  searchAlbums: (q) => call('albums', { namesearch: q, limit: 12, imagesize: 300 }).then((a) => a.map(mapAlbum)),
  artist: (id) => call('artists', { id, imagesize: 500 }).then((a) => artistsOf(a)[0]),
  artistTracks: (id) => tracks({ artist_id: id, order: 'popularity_total', limit: 30 }),
  artistAlbums: (id) => call('albums', { artist_id: id, limit: 20, imagesize: 300, order: 'releasedate_desc' }).then((a) => a.map(mapAlbum)),
  album: (id) => call('albums/tracks', { id, imagesize: 300, audioformat: data.settings.quality }).then((r) => {
    const a = r[0]; if (!a) throw new Error('Album tidak ditemukan');
    return { ...mapAlbum(a), tracks: (a.tracks || []).map((t) => mapTrack({ ...t, artist_name: a.artist_name, artist_id: a.artist_id }, a)) };
  }),
};
function mapAlbum(a) { return { id: a.id, name: a.name, image: a.image || '', artist: a.artist_name, artistId: a.artist_id, date: a.releasedate || '' }; }
})();
