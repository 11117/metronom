export function parseChordPro(text) {
  return text.split('\n').map((raw) => {
    const directive = /^\s*\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}\s*$/i.exec(raw);
    if (directive) return { type: 'directive', name: directive[1].toLowerCase(), value: directive[2] ?? '' };
    const parts = raw.split(/\[([^\]]*)\]/);
    const segments = parts[0] ? [{ chord: '', text: parts[0] }] : [];
    for (let i = 1; i < parts.length; i += 2) segments.push({ chord: parts[i], text: parts[i + 1] });
    return { type: 'line', segments };
  });
}
