// ékezet- és kisbetű-független keresés
const fold = (text) => String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// akkordok és {utasítás:} jelölések nélkül, hogy a „Ke[C]gyelem” is megtalálható legyen
const plain = (content) => content.replace(/\{\s*[a-z_]+\s*:?([^}]*)\}/gi, '$1').replace(/\[[^\]]*\]/g, '');

// kottából származó PDF-ben a szöveg gyakran szótagolt: „ke - gye - lem”
const joined = (text) => fold(text).replace(/[\s\-–—_]+/g, '');

// „C D E”, „cde”, „F# G A”: legalább 3 hang; a B a H leszállítottja
export function parseNotes(query) {
  const text = query.replace(/[\s,-]+/g, '');
  if (!/^(?:[a-h][#♯♭]?){3,}$/i.test(text)) return null;
  return text.match(/[a-h][#♯♭]?/gi).map((n) => {
    const letter = n[0].toUpperCase();
    return letter === 'B' ? { letter: 'H', acc: '♭' } : { letter, acc: n.slice(1).replace('#', '♯') };
  });
}

// módosítójel nélkül beírt hang bármilyen módosítással egyezik
function hasNotes(content, wanted) {
  let notes;
  try { notes = JSON.parse(content).notes.filter((n) => n.pitch); } catch { return false; }
  return notes.some((_, start) => wanted.every((w, i) => {
    const note = notes[start + i];
    return note && note.pitch[0] === w.letter && (!w.acc || note.acc === w.acc);
  }));
}

function match(version, wanted, notes) {
  if (version.format === 'staff') return notes && hasNotes(version.content, notes) ? '♪' : '';
  const text = version.format === 'pdf' ? version.text ?? '' : plain(version.content);
  const line = text.split('\n').find((l) => fold(l).includes(wanted));
  if (line) return line.trim().slice(0, 80);
  // sortörésen átnyúló vagy szótagolt találat
  const squashed = joined(wanted);
  return squashed.length >= 4 && joined(text).includes(squashed) ? '…' : '';
}

export function searchSongs(songs, versions, query, { title = true, content = true } = {}) {
  const wanted = fold(query.trim());
  const notes = parseNotes(query.trim());
  return songs.flatMap((song) => {
    if (!wanted) return [{ song, snippet: '' }];
    let snippet = '';
    if (content) {
      for (const v of versions) {
        if (v.songId === song.id && (snippet = match(v, wanted, notes))) break;
      }
    }
    return snippet || (title && fold(song.title).includes(wanted)) ? [{ song, snippet }] : [];
  }).sort((a, b) => a.song.title.localeCompare(b.song.title, 'hu'));
}
