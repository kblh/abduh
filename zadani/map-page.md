# MAP

Nová stránka /map pro zobrazení kapel na mapě.

- jako mapové podklady použij https://www.openstreetmap.org/ nebo něco podobného
	- čím "lehčí", tím lepší
- kapela bude mít nově nepovinné pole pro polohu na mapě
- poloha se bude určovat podle země
	- pokud bude mít kapela více zemí, bude se zobrazovat pouze v hlavní (první) zemi
- vymysli způsob, jak zajistit, že kapely z jedné země nebudou úplně na stejném místě, ale budou rozmístěné po mapě země, pokud bude země malá nebo kapel bude hodně, můžeme si pomoct, že kolečko kapely může ležet i mimo zemi a z kolečka povede čerchovaná čára do domovské země
- bude potřeba také zajistit groupování při odzoomování
- pro testování na začátek přidej polohu podle země do posledních 10 záznamů kapel
