# Android (TWA) csomagolás

1. Töltsd fel az appot HTTPS-tárhelyre (a `tests/`, `docs/`, `package.json` nem kell).
2. Gépeden (Node.js kell; ez fejlesztői eszköz, nem az app függősége):
       npm i -g @bubblewrap/cli
       bubblewrap init --manifest https://DOMAIN/UTVONAL/manifest.webmanifest
       bubblewrap build
3. A domain GYÖKERÉBE: `/.well-known/assetlinks.json`
       [{ "relation": ["delegate_permission/common.handle_all_urls"],
          "target": { "namespace": "android_app", "package_name": "A_CSOMAGNEVED",
                      "sha256_cert_fingerprints": ["FELTOLTO_KULCS_SHA256", "PLAY_ALAIRO_KULCS_SHA256"] } }]
   A Play-es ujjlenyomat: Play Console, alkalmazás-aláírás oldal.
4. Telepítsd valódi eszközre. Ellenőrizd: nincs címsor, a mikrofon engedélyezhető, offline is indul, a mentés letöltődik.
5. Az `.aab` fájlt töltsd fel a Play Console-ba; a tesztelési követelményeket ott ellenőrizd.

A webes tartalom frissítéséhez nem kell új `.aab` (csak a `sw.js` VERSION növelése). Ikon, név vagy csomagbeállítás változásakor kell.
Az aláíró kulcsot és jelszavát mentsd biztonságos helyre.
