---
name: abduh-articles
description: Zařadí články z Obsidian Web Clipperu (abduh-data/Clippings/) do sbírky Abduh – doplní kapely, země, styly, nástroje a tagy, napíše veřejné shrnutí a zašifruje plný text. Použij na „zařaď články", „zpracuj Clippings", „/abduh-articles".
---

# abduh-articles

Zpracuje složku `abduh-data/Clippings/` (články uložené Obsidian Web Clipperem) a zařadí je jako entity `article`. Nic necommituj. Soubory nikdy nepiš ručně, jen přes `scripts/add-article.js`.

**Plný text je cizí autorské dílo a repo je veřejné.** Skript text zašifruje (včetně obrázků a videí, viz níže) (klíč z gesta v `.env`) a čitelný originál uloží do gitignorované složky `abduh-data/articles-text/`. Nikdy nevypisuj, necommituj ani nevkládej do shrnutí delší citace z textu a nikdy neukazuj gesto (`ABDUH_ARTICLE_KEY`).

## Postup

1. **Předpoklady:** existuje `.env` s `ABDUH_ARTICLE_KEY` (vzor `.env.example`). Chybí-li, zastav a řekni to uživateli (gesto si vybírá on, nevymýšlej ho).
2. **Seznam:** `ls abduh-data/Clippings/*.md`. Prázdná složka = hotovo.
3. **U každého článku** (nejdřív zjisti, zda už není ve sbírce: `grep -l '<source>' abduh-data/articles/*.md`; pak stačí `{"clipping":"…"}`; čti clipping `parseClipping`, nebo přímo soubor):
   - **Kapely:** najdi v textu jména kapel/umělců a porovnej s `ls abduh-data/bands` (bez diakritiky, velikosti písmen). Zařaď jen ty, které ve sbírce jsou. Neexistující vypiš uživateli (neměj je v `bands`), nezakládej je.
   - **Země, styly, nástroje, tagy:** jen z existujících (`ls abduh-data/countries abduh-data/styles abduh-data/instruments abduh-data/tags`). Článek nemusí být o kapele: **zařaď i vazbu na zemi, styl, nástroj nebo tag, o kterém text je** (článek se pak zobrazí na jejich detailu); nástroj jen když je hlavním tématem nebo prominentně zmíněný, ne při každé zmínce kytary. Nápověda: rubriky článku (řádek „Rubriky"), země zařazených kapel. Co nenajdeš, vynech.
   - **Video:** je-li článek video s transkriptem (`source` na youtube.com / youtu.be nebo text začíná `![](https://www.youtube.com/watch?v=…)` a obsahuje sekci `## Transcript`), přidej do `tags` tag `video`. Neexistuje-li, nejdřív ho založ: `{"type":"tag","fields":{"name":"video"}}` přes `add-entity.js`. U už zařazeného článku ho doplň přes `node scripts/add-entity.js --merge` (`{"type":"article","id":"…","fields":{"name":"<název>","tags":["video"]}}`). Totéž platí pro doplnění `bands`, `countries`, `styles` a `instruments` u už zařazeného článku: `--merge` je u článků připojí k existujícím.
   - **Shrnutí (u nového článku povinné, veřejné; u už zařazeného nech stávající):** 2–4 věty česky, vlastními slovy, bez citací a bez spoilerů celého textu.
4. **Zařaď:**
   ```
   node scripts/add-article.js <<'JSON'
   {"clipping":"Sam Lee.md","summary":"Krátké shrnutí česky.","bands":["sam-lee"],"countries":["uk"],"styles":[],"instruments":[],"tags":[]}
   JSON
   ```
   Vypíše `{id, created}`. Má-li už článek se stejným `source` ve sbírce, skript ho **přegeneruje**: zachová ID, nově zašifruje text, obnoví titulek, autora a datum, přepíše čitelný originál a clipping smaže (`{id, created:false, regenerated:true}`). Vazby a shrnutí zůstanou, pokud je ve vstupu nepošleš; pošli je jen když se mají změnit (u přegenerování je `summary` nepovinné). Skript odebere tag `clippings`, vloží zašifrovaný text do `abduh-data/articles/<id>.md` a čitelný originál přesune do `abduh-data/articles-text/<id>.md`.
5. **Ověř:** `npm run build` (bez chyby), `git status` nesmí ukazovat `Clippings/`, `articles-text/` ani `.env`; `grep` věty z článku v `public/data.json` nesmí nic najít.
6. **Shrň:** co bylo zařazeno (ID, vazby), které kapely se nenašly, co se přeskočilo.

## Obrázky a videa

- Obrázky z clippingu zůstávají v textu jako `![popisek](https://…)` (jen vzdálený odkaz, **nic se nestahuje do repa**; adresy jsou uvnitř zašifrovaného textu).
- YouTube (`<iframe>`, odkaz, náhled v odkazu, holý odkaz na řádku) se přepíše na `![](https://www.youtube.com/watch?v=ID)`; aplikace z toho udělá přehrávač (`youtube-nocookie`, načte se až po kliknutí). Ostatní iframe se zahazují.
- Změní-li se pravidla v `scripts/lib/clipping.js`, přešifruj už zařazené články z originálů: `node scripts/reencrypt-articles.js`.
