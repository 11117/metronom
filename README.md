# Zenész

Local-first hangoló, set list, metronóm és kottatár. Nincs build lépés és külső függőség.

- Helyi futtatás: `python -m http.server 8000`, majd `http://localhost:8000/`
- Kiadás: töltsd fel HTTPS-tárhelyre (`tests/`, `docs/`, `package.json` nem kell).
- Minden módosítás után növeld a `VERSION` értékét a `sw.js`-ben.
- Tesztek (Node.js): `node --test tests/*.test.mjs`
- Android: `docs/TWA.md`; felépítés: `docs/ARCHITECTURE.md`
