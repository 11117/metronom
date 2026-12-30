// ékezet- és kisbetű-független keresés
const fold = (text) => String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// akkordok és {utasítás:} jelölések nélkül, hogy a „Ke[C]gyelem” is megtalálható legyen
const plain = (content) => content.replace(/\{\s*[a-z_]+\s*:?([^}]*)\}/gi, '$1').replace(/\[[^\]]*\]/g, '');

export function searchSongs(songs, versions, query, { title = true, content = true } = {}) {
  const wanted = fold(query.trim());
  return songs.flatMap((song) => {
    if (!wanted) return [{ song, snippet: '' }];
    let snippet = '';
    if (content) {
      for (const v of versions) {
        if (v.songId !== song.id || !['text', 'chordpro'].includes(v.format)) continue;
        const line = plain(v.content).split('\n').find((l) => fold(l).includes(wanted));
        if (line) { snippet = line.trim().slice(0, 80); break; }
      }
    }
    return snippet || (title && fold(song.title).includes(wanted)) ? [{ song, snippet }] : [];
  }).sort((a, b) => a.song.title.localeCompare(b.song.title, 'hu'));
}
