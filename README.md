Agenteeq, veřejné 83719ab. Přesná CSS z produkce odpovídá základu SHA-256 6482c72fc4568e092c1e2c2b3af5f0726ef865ad87b5544d2c31cab237600900.
Při výchozím stavu bez motion-entered se v druhém kroku ukáže počáteční nula. Pouze výchozí CSS poloha pásu se změní na konečný údaj; animace má vlastní from/to, reduced motion zůstává stejné.
Ověření přes replay layoutu ze stejného webu v Chromiu při 390 px a 1280 px, i s vypnutou animací. Soukromá oprava, žádné nasazení.
