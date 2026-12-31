// Jogi szövegek. Magyar és angol; a magyar az irányadó. Egy tétel: [cím, ...bekezdések].
import { OPERATOR as o, EFFECTIVE } from './operator.js';

const name = (hu) => o.name || (hu ? '[TELJES NÉV – KITÖLTENDŐ]' : '[FULL NAME – TO BE FILLED IN]');
const address = (hu) => o.address || (hu ? '[POSTACÍM – KITÖLTENDŐ]' : '[POSTAL ADDRESS – TO BE FILLED IN]');
const GITHUB = 'GitHub, Inc., 88 Colin P Kelly Jr Street, San Francisco, CA 94107, USA (privacy@github.com)';
const NAIH = 'Nemzeti Adatvédelmi és Információszabadság Hatóság (NAIH), 1055 Budapest, Falk Miksa utca 9–11.; 1363 Budapest, Pf. 9.; +36 1 391 1400; ugyfelszolgalat@naih.hu; naih.hu';

export const DOCUMENTS = {
  privacy: {
    hu: ['Adatvédelmi irányelvek', [
      ['1. Az adatkezelő', `Adatkezelő: ${o.brand} (fantázianév, nem bejegyzett gazdasági társaság).`, `Képviselő és az adatkezelésért felelős személy: ${name(true)}`, `E-mail: ${o.email}`, `Levelezési cím: ${address(true)}`, 'Adatvédelmi tisztviselő kijelölésére nem vagyunk kötelesek.'],
      ['2. Röviden', 'A Cadenzia használatához nem kell regisztrálni. Nincs saját szerverünk a tartalmaid számára, nincs analitika, reklám, profilalkotás, automatizált döntéshozatal, és nem használunk sütiket.'],
      ['3. A készülékeden tárolt adatok', 'Dalok, kották (PDF is), set listek, a kottára rajzolt jegyzetek, hangoló- és metronómbeállítások, valamint az app fájljai (offline működéshez) kizárólag a böngésződ helyi tárhelyén (IndexedDB, localStorage, gyorsítótár) vannak. Ezekhez nem férünk hozzá. Törlésig maradnak meg; az appban vagy a böngésző webhelyadatainak törlésével bármikor eltávolíthatók. Ez a tárolás a kért szolgáltatás működéséhez feltétlenül szükséges, ezért nem igényel külön hozzájárulást.'],
      ['4. Mikrofon', 'Az app csak a hangoló elindításakor, a te engedélyeddel használja a mikrofont. A hangot a készüléked valós időben dolgozza fel; nem rögzítjük, nem tároljuk és nem küldjük el. Az engedélyt a készülék beállításaiban bármikor visszavonhatod.'],
      ['5. Megosztás és biztonsági mentés', 'Csak a te kezdeményezésedre történik. A megosztó link a # jel utáni részben hordozza a tartalmat, amelyet a böngésző nem küld el a tárhelyszolgáltatónak. Aki megkapja a linket, QR-kódot vagy fájlt, a tartalmat láthatja és megőrizheti. A küldéshez választott szolgáltatásra (pl. üzenetküldő) annak saját adatkezelése vonatkozik. Ne tegyél a kottákba mások személyes adatait jogalap nélkül.'],
      ['6. Tárhelyszolgáltató', `Az appot a GitHub Pages szolgálja ki: ${GITHUB}. A kiszolgáláshoz és a biztonsághoz a GitHub technikai adatokat (pl. IP-cím, időpont, kért fájl, böngészőtípus) naplózhat; a megőrzés idejét saját szabályai határozzák meg. A mi célunk az app elérhetővé tétele és védelme (jogos érdek, GDPR 6. cikk (1) f)). Az adatok az USA-ba kerülhetnek, az EU–USA Adatvédelmi Keretrendszer, illetve általános szerződési feltételek (SCC) garanciáival. Részletek: docs.github.com → GitHub General Privacy Statement.`],
      ['7. Ha írsz nekünk', 'Kezelt adatok: e-mail-címed, neved (ha megadod) és az üzenet tartalma. Cél: válaszadás és ügyintézés. Jogalap: jogos érdek (GDPR 6. cikk (1) f)), jogi kötelezettséghez kapcsolódó kérésnél annak teljesítése (6. cikk (1) c)). Megőrzés: az ügy lezárásától legfeljebb 1 évig, jogi igény esetén az elévülésig (általában 5 év). A levelezést a Google (Gmail) szolgáltatja, amely az adatokat az EU-n kívül is kezelheti a fenti garanciákkal.'],
      ['8. A jogaid', 'Kérhetsz tájékoztatást és hozzáférést, helyesbítést, törlést, az adatkezelés korlátozását, adathordozást, és tiltakozhatsz a jogos érdeken alapuló adatkezelés ellen. Hozzájáruláson alapuló kezelésnél a hozzájárulás bármikor visszavonható. Kérésedre legkésőbb 1 hónapon belül válaszolunk (indokolt esetben ez 2 hónappal meghosszabbítható, erről értesítünk). A kérelem díjmentes.'],
      ['9. Jogorvoslat', `Panaszt tehetsz a felügyeleti hatóságnál: ${NAIH}. Bírósághoz is fordulhatsz; a pert a lakóhelyed vagy tartózkodási helyed szerinti törvényszék előtt is megindíthatod.`],
      ['10. Gyermekek, biztonság, módosítás', 'Az app nem gyűjt tudatosan adatot gyermekektől. A kapcsolat titkosított (HTTPS); a készüléken lévő adatok védelme (képernyőzár, mentés) a te feladatod. A változásokat itt tesszük közzé.', `Hatályos: ${EFFECTIVE}`],
    ]],
    en: ['Privacy Policy', [
      ['1. Controller', `Controller: ${o.brand} (a trade name, not a registered company). Representative and responsible person: ${name()}. E-mail: ${o.email}. Postal address: ${address()}. We are not required to appoint a data protection officer.`],
      ['2. In short', 'No account is needed. We have no server for your content, no analytics, ads, profiling, automated decisions or cookies.'],
      ['3. Data on your device', 'Songs, sheet music (including PDF), set lists, drawings, tuner and metronome settings and the app files are kept only in your browser’s local storage (IndexedDB, localStorage, cache). We cannot access them. They remain until you delete them. This storage is strictly necessary for the service you request.'],
      ['4. Microphone', 'Used only when you start the tuner, with your permission. Audio is processed live on your device; it is not recorded, stored or sent. You can withdraw the permission in your device settings.'],
      ['5. Sharing and backups', 'Only when you start it. A share link carries the content after the # sign, which the browser does not send to the host. Anyone who receives the link, QR code or file can see and keep the content. The service you use to send it has its own privacy rules.'],
      ['6. Hosting', `The app is served by GitHub Pages: ${GITHUB}. GitHub may log technical data (IP address, time, requested file, browser) for delivery and security, under its own retention rules. Our purpose is to make the app available and protect it (legitimate interest, GDPR Art. 6(1)(f)). Data may be transferred to the USA under the EU–US Data Privacy Framework or Standard Contractual Clauses.`],
      ['7. If you contact us', 'We process your e-mail address, name (if given) and message to answer you (legitimate interest, Art. 6(1)(f); legal obligation, Art. 6(1)(c)), for up to 1 year after closing the matter, or until legal claims lapse (generally 5 years). E-mail is provided by Google (Gmail).'],
      ['8. Your rights', 'Access, rectification, erasure, restriction, portability, objection, and withdrawal of consent where applicable. We reply within 1 month (extendable by 2 months with notice), free of charge.'],
      ['9. Remedies', `You may complain to the Hungarian authority: ${NAIH}, or to your local supervisory authority, and you may go to court.`],
      ['10. Children, security, changes', `The app does not knowingly collect data from children. Connections use HTTPS; protecting your device is your responsibility. Changes are published here. Effective: ${EFFECTIVE}`],
    ]],
  },
  terms: {
    hu: ['Felhasználási feltételek (ÁFF)', [
      ['1. A szolgáltató', `Szolgáltató: ${o.brand} (fantázianév, nem bejegyzett gazdasági társaság).`, `Képviselő és felelős személy: ${name(true)}`, `Levelezési cím: ${address(true)}`, `E-mail: ${o.email}`, `Tárhelyszolgáltató: ${GITHUB}.`],
      ['2. A feltételek elfogadása', 'Az app használatával elfogadod ezeket a feltételeket. A szerződés ráutaló magatartással, magyar nyelven jön létre, nem minősül írásba foglaltnak, és nem iktatjuk; a szövegét az alábbi gombbal elmentheted. Magatartási kódexnek nem vetettük alá magunkat. Ha nem fogadod el, ne használd az appot. Kiskorú a törvényes képviselője hozzájárulásával használhatja, ahol ezt jogszabály megkívánja.'],
      ['3. A szolgáltatás', 'A Cadenzia zenészeknek szóló webalkalmazás: hangoló, metronóm, kottatár, set listek, megosztás. Ingyenes. Korszerű böngésző, az első betöltéshez és frissítéshez internet szükséges; a mikrofon csak a hangolóhoz kell. A funkciókat fejleszthetjük, módosíthatjuk vagy megszüntethetjük.'],
      ['4. A tartalmaid és a szerzői jog', 'A feltöltött tartalmak a tieid (vagy a jogosultjaikéi), és a készülékeden maradnak. Csak olyan kottát, dalszöveget és fájlt importálj és ossz meg, amelyre jogosultságod van. A kották másolása és megosztása a szerzői jogról szóló 1999. évi LXXVI. törvény szerint jellemzően a jogosult engedélyéhez kötött. A megosztásért te felelsz.'],
      ['5. Tilos', 'Jogsértő tartalom terjesztése; kártékony fájlok vagy linkek küldése; az app működésének vagy biztonságának szándékos zavarása.'],
      ['6. Jogsértés bejelentése', `A tartalmakat nem tároljuk és nem moderáljuk. Ha úgy látod, hogy az app vagy annak valamely eleme jogot sért, írj a(z) ${o.email} címre a sérelem és a helyének leírásával.`],
      ['7. Mentés', 'Az adatok a böngésződben vannak; törölheti őket a böngésző, az operációs rendszer vagy az app eltávolítása. Rendszeresen készíts biztonsági mentést (Beállítás).'],
      ['8. Szavatosság és felelősség', 'Az ingyenes appot „adott állapotában” biztosítjuk; nem garantáljuk a hibamentes, megszakítás nélküli működést, sem a hangoló és a metronóm pontosságát. Jogszabály által megengedett mértékben nem felelünk az adatvesztésért és a közvetett károkért. Nem korlátozzuk a szándékosan okozott, továbbá az emberi életet, testi épséget vagy egészséget megkárosító szerződésszegésért való felelősséget (Ptk. 6:152. §), és a fogyasztókat megillető kötelező jogokat sem. Hallásod védelmében mérsékelt hangerőt használj.'],
      ['9. Szellemi tulajdon', 'Az app megjelenése, neve és saját kódja a szolgáltatót illeti. Nyílt forráskódú összetevők: PDF.js (Apache 2.0, Mozilla), qrcode-generator (MIT, Kazuhiko Arase); ezekre saját licencük vonatkozik.'],
      ['10. Panaszkezelés és jogviták', `Panaszodat a(z) ${o.email} címen fogadjuk, és 30 napon belül írásban válaszolunk. Fogyasztóként fordulhatsz a lakóhelyed szerinti vármegyei (Budapesti) békéltető testülethez, a fogyasztóvédelmi hatósághoz vagy bírósághoz. A magyar jog irányadó; ez nem fosztja meg a fogyasztót a szokásos tartózkodási helye szerinti kötelező védelemtől.`],
      ['11. Megszűnés, módosítás', 'A használatot bármikor abbahagyhatod az app és a webhelyadatok törlésével. A feltételek módosítását itt tesszük közzé; a módosítás a közzétételtől, a jövőre nézve hatályos. Az adatkezelést az Adatvédelmi irányelvek írják le.', `Hatályos: ${EFFECTIVE}`],
    ]],
    en: ['Terms of Use', [
      ['1. Provider', `Provider: ${o.brand} (a trade name, not a registered company). Representative and responsible person: ${name()}. Postal address: ${address()}. E-mail: ${o.email}. Hosting: ${GITHUB}.`],
      ['2. Acceptance', 'By using the app you accept these terms. The contract is concluded by conduct and is not filed; you can save the text with the button below. No code of conduct applies. Minors need parental consent where the law requires it.'],
      ['3. The service', 'A free web app for musicians: tuner, metronome, sheet music, set lists, sharing. It needs a modern browser and internet for first load and updates. Features may change or be discontinued.'],
      ['4. Your content and copyright', 'Your content stays on your device. Import and share only material you are entitled to use; copying and sharing sheet music usually requires the rightholder’s permission. You are responsible for what you share.'],
      ['5. Prohibited use', 'Spreading unlawful content or malicious files or links; deliberately disrupting the app or its security.'],
      ['6. Reporting infringements', `We do not store or moderate your content. Report any infringement concerning the app to ${o.email}.`],
      ['7. Backups', 'Your data lives in your browser and may be erased by the browser, the system or by removing the app. Back it up regularly.'],
      ['8. Warranty and liability', 'The free app is provided “as is”, without a guarantee of error-free operation or tuner and metronome accuracy. To the extent permitted by law we are not liable for data loss or indirect damage. Liability for intentional breach or harm to life, body or health, and mandatory consumer rights, are not limited. Protect your hearing.'],
      ['9. Intellectual property', 'The app’s design, name and own code belong to the provider. Open-source components: PDF.js (Apache 2.0), qrcode-generator (MIT).'],
      ['10. Complaints and disputes', `Write to ${o.email}; we answer within 30 days. Consumers may turn to a conciliation board, the consumer protection authority or a court. Hungarian law applies, without depriving consumers of mandatory protection where they live.`],
      ['11. Ending and changes', `You may stop using the app at any time. Changes are published here and apply for the future. Effective: ${EFFECTIVE}`],
    ]],
  },
};
