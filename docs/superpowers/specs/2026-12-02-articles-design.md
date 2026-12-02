# Články (articles) – návrh

## Záměr

Do sbírky Abduh přibude nový typ entity **článek**. Články se sbírají Obsidian Web Clipperem do `abduh-data/Clippings/` a ručně spuštěný skill `/abduh-articles` je zařadí: doplní vazby (země, styly, tagy, kapely), odebere tag `clippings` a uloží je jako entity. Odkaz na článek se ukazuje v detailu kapely, ve vyhledávání a ve vlastní sekci Články (jako poličky nebo tagy). Plný text je cizí autorské dílo, takže v aplikaci je za gestem (9bodová mřížka) a na veřejném webu i v repu je **zašifrovaný**.

## Cíle

- Nová entita `article`, seznam `#/articles`, detail `#/articles/<id>`.
- Články v detailu kapely (sekce „Články“) a ve vyhledávání (název, popis, shrnutí).
- Plný text se zobrazí až po nakreslení správného gesta.
- Skill `/abduh-articles` zpracuje celou složku Clippings.

## Nejsou cílem

- Silná ochrana. Gesto má asi 390 tisíc kombinací; šifrování brání běžnému čtenáři a automatickému sběru, odhodlaný útočník by gesto offline prolomil.
- Články na detailech zemí, stylů, tagů a nástrojů a na homepage (jen dlaždice s počtem a položka v navigaci). Vazby se ale ukládají, takže jdou doplnit později.
- Zakládání nových kapel ze skillu `/abduh-articles` (jen se nahlásí).

## Ochrana a práva (omezení)

- Repo `kblh/abduh` je **veřejné**, proto se čitelný plný text nesmí nikdy dostat do gitu ani do `public/`.
- Čitelný originál zůstane jen lokálně v gitignorované složce `abduh-data/articles-text/<id>.md` (Obsidian ho čte). `abduh-data/Clippings/` je rovněž gitignorovaná.
- Do repa jde jen frontmatter a zašifrovaný text. CI nepotřebuje žádný secret, šifruje se při zařazení.
- Veřejně je i krátké **shrnutí** článku (2–3 věty česky, vlastními slovy), titulek, autor, zdrojová URL a vazby.

## Přístupy (zvolen B)

- A) Jen UI zámek s gestem v kódu: text čitelný v `data.json`, obejde se, autorská práva neřeší.
- **B) Šifrovaný text, klíč z gesta: zvoleno.** Název, zdroj, vazby a shrnutí veřejné, text AES-GCM.
- C) Bez plného textu, jen odkaz a shrnutí: bez zámku, ale uživatel chce text číst.

Odchylka od původního zadání („gesto napevno zadrátované v aplikaci“): gesto v kódu aplikace nebude, protože by šifrování zničilo. Je v lokálním gitignorovaném `.env` (`ABDUH_ARTICLE_KEY`, např. `0-1-2-5-8`, čísla políček 0–8 po řádcích, v pořadí kreslení). Šifruje se při zařazení; v aplikaci je jen mřížka na zadání.

## Návrh

### Data

- Soubor `abduh-data/articles/<id>.md`, ID = slug titulku (neunikátní/obsazené ID řeší `add-entity` jako u ostatních typů).
- Frontmatter: `name`, `aliases`, `source` (URL), `author`, `published`, `bands`, `countries`, `styles`, `tags`, `text` (zašifrovaný blok `v1.<salt>.<iv>.<ciphertext>` base64), `links` nepoužito, `added`/`modified` z gitu jako u ostatních. Tělo souboru = veřejné shrnutí.
- Šifrování: PBKDF2-SHA256 (300 000 iterací, náhodná sůl) → AES-256-GCM, WebCrypto v Node i v prohlížeči. Klíč odvozen z kanonického zápisu gesta (`0-1-2-5-8`). Špatné gesto = selhání ověření GCM.
- Odkazy z Web Clipperu: `author` může být seznam s wikilinky (`[[UNI]]`) → vyčistí se na text; prázdné `published` se vynechá; řádek `| Rubriky: …` na začátku se z textu odstraní a slouží jen jako nápověda pro tagy.
- Deduplikace podle `source`.

### Skripty

- `scripts/add-article.js`: vstup JSON (cesta ke clippingu, vazby, shrnutí). Načte clipping, vyčistí text, zašifruje, zapíše `articles/<id>.md` (přes sdílené jádro `add-entity`), přesune originál do `articles-text/<id>.md` bez tagu `clippings`. Nikdy `--force`.
- `scripts/lib/article-crypto.js`: `encrypt(text, gesture)`, `decrypt(blob, gesture)` (sdílený s testy; stejné parametry jako v prohlížeči).
- `entity-file.js` (TYPES, DIRS `articles`, KEY_ORDER `source`, `author`, `published`, `text`, REF_FIELDS už pokrývá `bands`, `countries`, `styles`, `tags`), `validate.js` (povinné `name`, `source`, `text` ve formátu v1, existence odkazů), `build-data.js` (skupina `articles`).

### Aplikace

- `router.js`: seznam `articles`, detail `article`.
- `store.js`: index článků podle kapely; `search.js`: články v hledání (název, shrnutí, autor).
- Views: `articles.js` (seznam), `article.js` (hlavička, shrnutí, odkaz na zdroj, tlačítko „Číst text“ → mřížka s gestem → dešifrovaný text; po úspěchu se text drží v paměti do obnovení stránky, nikdy v `localStorage`), `band.js` (sekce „Články“).
- Gesto: 3×3 mřížka, pointer events (myš i dotyk), minimálně 4 body, čára mezi body, při chybě zatřesení; bez prozrazení kolik je správných bodů.
- Text se vykreslí z Markdownu malým bezpečným převodníkem (nadpisy, odstavce, tučné, kurzíva, odkazy, citace, obrázky), bez surového HTML. Obrázky jsou jen vzdálené odkazy uvnitř zašifrovaného textu (nic se nestahuje do repa). YouTube (`![](watch url)`) je přehrávač `youtube-nocookie`, který se načte až po kliknutí.
- Navigace: položka „Články“ v desktopové navigaci, dlaždice s počtem na homepage, ne v mobilní liště (je plná).

### Obsidian a skill

- `_templates/article.md`, `_views/Clanky.base`, `.gitignore` (`abduh-data/Clippings/`, `abduh-data/articles-text/`, `.env`).
- `.claude/skills/abduh-articles/SKILL.md`: projde `Clippings/`, u každého článku určí z existujících seznamů země, styly, tagy a kapely (co nenajde, nevymýšlí), napíše shrnutí, zařadí přes `add-article.js`, nahlásí neexistující kapely. Před každým zápisem ověří, že `ABDUH_ARTICLE_KEY` je nastaven. Nic necommituje.
- Aktualizace `docs/jak-to-funguje.md`.

## Rozhodnutí na straně realizátora (moje volby)

- ID z titulku, shrnutí povinné (veřejné), obrázky z textu se vypouštějí, minimálně 4 body gesta, 300 000 iterací.
- Mobilní lišta beze změny.
- Ukládání odemčeného textu jen do paměti stránky.

## Testy

Unit: šifra (round-trip, špatné gesto selže, stejné parametry Node/prohlížeč), parsování clippingu (wikilink v `author`, prázdné `published`, řádek Rubriky), validace, build skupiny `articles`, router, sekce v detailu kapely. Kontrola v prohlížeči: seznam, detail, gesto (správné i špatné, myš i dotyk), mobil.
