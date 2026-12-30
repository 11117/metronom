# Architektúra (1. lépés)

## Döntések
- Vanilla JS (ES modulok), nincs build lépés, nincs függőség.
- Hash-alapú útvonalak (`#/tuner`), csak relatív URL-ek: alkönyvtárban is fut, rewrite szabály nélkül.
- Rétegek: `ui -> features -> core/audio/db`. A UI nem nyúl közvetlenül az IndexedDB-hez.
- IndexedDB: minden felhasználói adat (PDF is, `blobs`). Cache Storage: csak az app fájljai.
- Csoport = `workspace` (`type: personal | band | church`); a `groupId` szerepét a `workspaceId` tölti be.
- Törlés = `deletedAt` jelölés, hogy később szinkronizálható legyen.
- A szerepkörök helyben csak UI-jelzések; valódi jogosultságot később a szervernek kell ellenőriznie.

## Mappastruktúra (a jövőbeli fájlokkal)
    index.html  manifest.webmanifest  sw.js          (2.)
    assets/icons/                                    (2.)
    styles/tokens.css  styles/app.css                (2.)
    src/app.js  src/router.js  src/ui/               (2.)
    src/db/schema.js                                 (1.)
    src/core/adapters.js                             (1.)
    src/audio/                                       (3., 5.)
    src/features/{tuner,setlist,metronome,charts}/   (4-8.)
    src/features/backup/  src/import/                (9.)
    tests/

## Annotációk
- A kotta rögzített logikai szélességű lapra törik (1000 egység), a nagyítás csak CSS transzformáció, így a rajz nem csúszik el.
- A pontok `[x, y, nyomás]`; x és y is a lapszélességgel osztva.
- `contentHash`: ha a kotta szövege változott, figyelmeztetünk az elcsúszásra.

## Webtárhely checklist
- [ ] HTTPS (mikrofon és Service Worker csak biztonságos kontextusban; localhost is jó)
- [ ] MIME: `.js` = text/javascript, `.webmanifest` = application/manifest+json
- [ ] CSP: `default-src 'self'`, nincs inline script; `frame-ancestors` csak HTTP fejlécben működik
- [ ] `sw.js` az app gyökerében, rövid cache-idővel
- [ ] Felhasználói tartalom csak `textContent`-tel kerül a DOM-ba

## TWA checklist
- [ ] Manifest: `id`, `start_url`, `scope`, `display: standalone`, 192 és 512 px + maskable ikon
- [ ] `/.well-known/assetlinks.json` a **domain gyökerében** (alkönyvtárba nem tehető!)
- [ ] Aláíró kulcs biztonságos mentése; Play App Signing esetén a Play SHA-256 ujjlenyomata is
- [ ] Android mikrofon-engedély tesztelése valódi eszközön

## Ismert korlátok
- A böngésző törölheti a helyi adatot (főleg iOS Safari, nem telepített oldalnál): `navigator.storage.persist()` + rendszeres export.
- A zajszűrés/AGC kikapcsolása csak kérés, nem minden eszköz tartja be.
