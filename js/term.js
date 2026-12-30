/* The night porter: an invented terminal behind "sudo" (or five taps on the
   copyright line). Nothing in it is a real shell, it never shows how the site
   is built and it sends nothing anywhere: links and a mailto are all it opens.
   Everything a visitor types is only ever written back as text. */
(function () {
  'use strict';
  var root = document.documentElement, MAIL = 'business@richardatkari.hu';
  var SVG = 'http://www.w3.org/2000/svg';
  var past = []; /* the typed commands survive closing, until the page is left */

  /* ---- Words --------------------------------------------------------------- */
  /* id: every accepted spelling; the first one is what the language shows. */
  var SAME = {
    help: ['help', 'segítség', 'súgó', '?', 'man', 'commands', 'parancsok'], ls: ['ls', 'dir'], cd: ['cd'], cat: ['cat', 'less', 'more'], tree: ['tree', 'fa'],
    projects: ['projects', 'projektek', 'munkák', 'work'], open: ['open', 'nyisd', 'nyisd ki', 'megnyit', 'play'], whoami: ['whoami', 'ki vagyok', 'kivagyok'],
    about: ['about', 'rólam', 'about richard'], skills: ['skills', 'készségek'], contact: ['contact', 'kapcsolat', 'email', 'e-mail', 'mail'],
    hire: ['hire richard', 'felveszem richardot', 'hire', 'felveszem'], date: ['date', 'idő', 'time', 'dátum', 'óra'],
    neofetch: ['neofetch', 'fastfetch', 'gép'], matrix: ['matrix', 'mátrix', 'eső', 'rain'],
    hole: ['blackhole', 'feketelyuk', 'black hole', 'fekete lyuk'], dark: ['lights off', 'villany le', 'villanyt le', 'light off'],
    hints: ['secrets', 'titkok', 'hints'], history: ['history', 'előzmények'], clear: ['clear', 'tiszta', 'cls', 'töröld'],
    echo: ['echo', 'visszhang'], exit: ['exit', 'kilépés', 'quit', 'logout', 'bye', 'kilép', 'pá'], sudo: ['sudo'], rm: ['rm', 'del'],
    pwd: ['pwd'], vim: ['vim', 'vi', 'nano', 'emacs'], coffee: ['coffee', 'kávé'], hello: ['hello', 'szia', 'hi', 'helló', 'hey', 'csá', 'szevasz'],
    git: ['git'], ping: ['ping']
  };
  var LINKS = ['https://8bit.richardatkari.hu/', 'https://game.richardatkari.hu/', 'https://vendordeb.hu/', 'https://ps2.vendordeb.hu/'];
  var TITLES = ['Debrecen 8 Bit', 'Apex Udvar', 'VENDORDEB', 'AfterHours: Debrecen'];

  var HU = {
    user: 'vendég', title: 'Az éjszakai portás', tag: 'RA/OS 4.2', label: 'Parancs', hint: 'írj be valamit, pl. segítség', brief: 'pl. segítség', log: 'A terminál kimenete', close: 'Terminál bezárása', chips: 'Gyors parancsok', run: 'Futtatás',
    show: { help: 'segítség', projects: 'projektek', open: 'nyisd', about: 'rólam', skills: 'készségek', contact: 'kapcsolat', hire: 'felveszem richardot', date: 'idő', matrix: 'mátrix', hole: 'feketelyuk', dark: 'villany le', hints: 'titkok', history: 'előzmények', clear: 'tiszta', exit: 'kilépés', coffee: 'kávé', hello: 'szia' },
    boot: [['RA/OS 4.2 „Cívis”', ''], ['processzor', '1 mag (napraforgó)'], ['memória', 'volt, de elfelejtette'], ['portás', 'felébresztve, morcos']],
    knock: 'Kopogtál?', hi: 'A sudo itt nem jogosultság, hanem kopogás. Na, gyere be, és töröld meg a kurzorod.', hi2: ['Ha nem tudod, mit keresel: ', '. Ha azt sem tudod, hogy kerültél ide: ', '.'],
    helpHead: 'Ezekre hallgatok. A többire csak nézek.',
    help: [['projects', 'négy igazi játék, ki is lehet próbálni'], ['open 1', 'megnyitja az elsőt új lapon (2, 3, 4 is megy)'], ['about', 'ki az a Richard'], ['skills', 'mihez ért'], ['contact', 'hol éred el'], ['hire', 'a legjobb parancs a gépen'],
      ['ls', 'mi van ebben a mappában'], ['cd', 'átmész egy másik mappába'], ['cat', 'felolvas egy fájlt (nem dorombol)'], ['tree', 'az egész gép, ágakra bontva'],
      ['whoami', 'ha elbizonytalanodnál'], ['date', 'debreceni idő szerint'], ['neofetch', 'dicsekvés a hardverrel'], ['matrix', 'csapadék, helyenként jelekkel'], ['hole', 'csak saját felelősségre'], ['dark', 'spórolunk'],
      ['hints', 'mit rejt még az oldal'], ['history', 'amit eddig rám írtál'], ['echo', 'a gép, amelyik mindig egyetért'], ['clear', 'fátylat rá'], ['exit', 'kifelé mindig könnyebb']],
    helpFoot: 'Tab: kiegészít. Fel és le nyíl: előzmények. Ctrl+C: elég volt. Esc: ajtó.',
    projHead: 'Ez a rész nem vicc, ezek tényleg működnek:', projFoot: ['Indítás: ', ' (vagy 2, 3, 4)'],
    proj: [['böngészős játék, 2D', 'Felülnézetes, pixel art séta a debreceni Kossuth téren és a Nagytemplom körül. A grafika, a zene és a betűtípus is kódból készül, egyetlen kép- vagy hangfájl nélkül.', 'JavaScript, Canvas, Web Audio'],
      ['többjátékos, 2D és 3D', 'Egy világ két nézetben, a játékosok valós időben látják egymást. Saját fizika, fegyverek, járművek és robothullámok. Belépés nélkül indul.', 'Three.js, Realtime multiplayer, Physics'],
      ['szimuláció, 3D', 'Debrecen főtere a böngészőben: sétálj, fuss vagy ülj autóba, keress meg tizenkét valódi nevezetességet. Számítógépre készült.', 'Three.js, TypeScript, Blender'],
      ['driftelős játék, 3D', 'Éjszakai driftelés Debrecen utcáin, PS2-es hangulatban. Tizenöt jármű, garázs, nedves aszfalt, lámpafény.', 'Three.js, React, Rapier']],
    opening: 'Nyitom új lapon: ', blocked: 'Ha a böngésződ nem engedte, itt a kilincs: ', openWhat: 'Melyiket? 1-től 4-ig számozva vannak, ennél tovább a portás se tud számolni.',
    whoami: ['vendég', 'Rang: kíváncsi. Jogosultság: mindenhez, ami nem számít.', 'Többet nem tudok rólad, és ez így van jól.'],
    about: ['Richard Atkari', 'Junior Front-End Developer & UI Designer, IT rendszergazda technikus.', 'Olyan felületeket és játékokat épít a böngészőbe, amelyek nemcsak működnek, hanem szépek is.', 'A rendszerek felől érkezett: hálózatok, szerverek, és a hibák okának módszeres feltárása. Előbb megérti a problémát, aztán megoldja.', 'Junior frontend pozíciót keres, magyar cégeknél és távmunkában is.', 'Nyelvek: magyar (anyanyelv), angol (kb. B2). A géppel is beszél, az néha válaszol.'],
    skills: [['Frontend', 'HTML, CSS, JavaScript, Canvas, Three.js, Web Audio'], ['Egyéb nyelvek', 'Python, Lua'], ['IT', 'hálózatüzemeltetés, szerverek, rendszerüzemeltetés, adatbázis-alapok'], ['Kreatív, irodai', 'After Effects, Vegas Pro, CapCut, Microsoft 365']],
    skillsFoot: 'Gyakorlati alapismeretek, folyamatos fejlesztéssel. Hiányzik a listáról: a nyomtató megjavítása. Azt senki sem tudja.',
    contact: ['A leggyorsabb út az e-mail:', 'Postagalambot a portás nem vesz át, legutóbb is megette a szendvicsét.'],
    hire: ['Kérelem beérkezett.', 'Portás véleménye ........ támogatja', 'Ellenérv ................. nem található', 'Jóváhagyva. Hozom a konfettit, te írd a levelet.'], hireWho: 'Kit? Egyetlen jelöltem van, viszont az jó: ', hireLink: 'Ha nem nyílt meg a leveleződ: ', hireSudo: 'Ehhez nem is kell sudo.',
    date: 'Debrecenben most ', quips: ['Ilyenkor már csak a szerverek vannak ébren. Meg te.', 'Jó reggelt. A portásnak még nem az.', 'Délelőtt van, a világ még javítható.', 'Ebédidő. A portás nincs itt. Ezt egy kifli írja.', 'Délután. A kávé hatása elmúlt, a határidőé nem.', 'Este van. Ez az oldal ilyenkor van otthon.', 'Későre jár. A sötét téma nem helyettesíti az alvást.'],
    sudo: ['Nem.', 'A sudo szó varázsereje itt az ajtónyitásig tartott.', 'Megnéztem a listát. Nem vagy rajta. Én se.', 'Rendszergazda? Persze. Én meg a debreceni villamos vagyok.', 'Az eset jelentve lett. A jelentést is én olvasom, úgyhogy nyugi.', 'Kérj szépen. … Nem, így se.', 'A jelszó helyes lenne, ha lenne jelszó.', 'Ezt a kérést továbbítottam a kukába, ott gyorsan intézik.', 'Ötödik próbálkozás után jár egy matrica. Matrica nincs.'],
    sudoBare: 'sudo, de mit? Így magában ez csak hangulat.', sandwich: 'Jó. De a kenyér végét te kapod.',
    rmWhat: 'Mit töröljek? Pontosítsd, mielőtt a hétfőt választom.', rmFile: 'Kidobtam. Visszamászott. Itt minden fájl macska.',
    rm: [['/bin/gravitáció', 'ok'], ['/etc/türelem', 'ok'], ['/home/vendég/önbizalom', 'nem található'], ['/usr/debrecen/páros-virsli', 'ok (ez fájt)'], ['/dev/hétfő', 'ok (szívesen)'], ['/var/log/bizonyítékok', 'ok, ok, ok'], ['/', 'jaj']], rmVerb: 'törlés: ', rmBar: 'Univerzum törlése',
    rmDark: ['…', 'Halló?', 'Te tényleg megnyomtad.'], rmEnd: ['Na jó. Van biztonsági mentés: a portás minden este lefotózza a monitort.', 'Törölt fájlok: 0. Ijedtség: remélhetőleg közepes.'],
    neo: function (s) { return [['Rendszer', 'RA/OS 4.2 „Cívis”'], ['Gép', 'a böngésződ, köszönöm a kölcsönt'], ['Üzemidő', s < 60 ? s + ' másodperc, máris fáradt' : Math.floor(s / 60) + ' perc, máris fáradt'], ['Csomagok', '0 (a futár szerint nem voltál otthon)'], ['Shell', 'portás-sh 0.9, morcos kiadás'], ['CPU', '1 mag (napraforgó), kb. kettőn'], ['GPU', 'két zsírkréta, párhuzamosan'], ['Memória', '640 K, ebből 639 K dalszöveg'], ['Hűtés', 'nyitva hagyott ablak'], ['Téma', 'sötét, mint a hétfő']]; },
    rain: 'Piros vagy kék kapszula nincs, csak cukorka. Bármelyik billentyűtől vagy koppintástól eláll.', rainEnd: 'Elállt. Az esernyőt a tartóba, légy szíves.', rainStill: 'Az animációk ki vannak kapcsolva, úgyhogy a mátrix most tapéta. Szép tapéta.',
    away: 'Ehhez mozgás kell, az animációk viszont ki vannak kapcsolva. Az oldal alján visszakapcsolod, én addig leülök.', failed: { hole: 'A fekete lyuk ezen a gépen nem fért be az ajtón. Videokártya-ügy, ne vedd magadra.', dark: 'A villanykapcsoló a kezemben maradt. Próbáld később.' },
    hole: 'Kapaszkodj. A portás a padlót fogja.', dark: 'Lekapcsolom. Ne menj neki semminek.',
    hintHead: 'Én nem mondtam semmit. De ha mondtam volna, akkor ezt:',
    hints: ['A legtetején is van feljebb. Aki nem hiszi, húzza tovább.', 'Az oldal alja csak a türelmetleneknek az alja.', 'A két betű a sarokban nem szereti, ha fogva tartják. Hát tartsd.', 'Csinálj semmit, de azt rendesen, úgy negyven másodpercig.', 'Az út végén egy szobában ég egy monitor. Valaki igazán rákattinthatna.', 'Fel, fel, le, le. A többit a hüvelykujjad tudja, ha elég régen született.', 'Tévedj el szándékosan. Rossz címen is laknak.'],
    hintFoot: 'A nyolcadikban épp benne ülsz.', histNone: 'Még semmit nem írtál. Tiszta múlt, irigyellek.',
    exit: 'Pá. A lámpát hagyd.', unknown: 'Ilyet nem ismerek: ', maybe: 'Talán erre gondoltál: ', lost: ['Hasonlót se. Próbáld így: ', ''],
    noFile: 'Nincs ilyen: ', noDir: 'Ilyen mappa nincs: ', isFile: 'Ez egy fájl, nem folyosó. Abba nem lehet bemenni.', isDir: 'Ez egy mappa. A cat mappát nem eszik.', up: 'Feljebb már csak az űr van. Oda görgetni kell.', cat: 'Ez egy macska. Adhatsz neki fájlnevet is.', empty: '(üres)', more: 'Ha a rejtett dolgok érdekelnek: ls -a',
    pwd: '/home/vendég', vim: 'Beléptél a vimbe. Kilépni még senkinek sem… na jó, kiengedlek. De csak most.', coffee: ['   ( (', '    ) )', '  ........', '  |      |]', '  \\      /', '   `----\'', 'Kész. Lassan idd, ez az egyetlen kávé a gépen.'], hello: 'Szia. A portás biccentett, ez nála ölelés.', git: 'fatal: ez nem repó, ez egy portásfülke.', ping: ['ping → pong (0 ms)', 'Nem mentem messzire érte.'], stop: '^C',
    fs: { projektek: null, titkos: { 'ne-nyisd-ki.txt': 'Kinyitottad.\nPersze, hogy kinyitottad.\n\nA nevedet felírtam volna, de nem tudom, és ez a terminál\nsemmit nem küld sehova. Úgyhogy csak csúnyán nézek.', 'kave.log': '07:58  kávé: 0   hiba: 4\n08:10  kávé: 1   hiba: 2\n09:30  kávé: 2   hiba: 0\n11:00  kávé: 6   hiba: 31\n11:01  az összefüggés nem bizonyított, de a billentyűzet rezeg', '.jelszavak': 'wifi        kérdezd a szomszédot, ő is tőlünk lopja\nbankkártya  szép próbálkozás\nadmin       ******** (ezek tényleg csillagok)' }, kuka: { 'vegleges-v2-tenyleg-vegleges.txt': 'Ez nem a végleges.\nA végleges a vegleges-v7-na-ez-az.txt, azt viszont töröltük,\nmert azt hittük, hogy az a v6.', 'majd-holnap.txt': 'Utoljára módosítva: tegnap.\nMindig tegnap.' }, 'olvass-el.txt': 'Szia! Ez egy kitalált gép egy valódi oldalon.\nA fájlok kamuk, a projektek igaziak.\nHa eltévedsz: segítség. Ha nagyon eltévedsz: kilépés.', 'teendok.txt': '[x] terminált építeni\n[x] elrejteni, hogy senki ne találja meg\n[ ] kitalálni, hogy akkor minek\n[x] örülni, hogy valaki mégis megtalálta\n[ ] középre igazítani egy dobozt (folyamatban, harmadik hét)', 'villamos.txt': 'következő villamos:  most ment el\nutána:               az is\najánlott útvonal:    séta, közben szidni a villamost' }
  };

  var EN = {
    user: 'guest', title: 'The night porter', tag: 'RA/OS 4.2', label: 'Command', hint: 'type something, e.g. help', brief: 'e.g. help', log: 'Terminal output', close: 'Close terminal', chips: 'Quick commands', run: 'Run',
    show: {},
    boot: [['RA/OS 4.2 "Night Shift"', ''], ['processor', '1 core (apple)'], ['memory', 'had some, forgot where'], ['porter', 'awake, grumpy about it']],
    knock: 'You knocked?', hi: 'Around here sudo is not a permission, it is a knock. Come in, and wipe your cursor.', hi2: ['If you do not know what you are looking for: ', '. If you do not know how you got here: ', '.'],
    helpHead: 'I answer to these. At anything else I just stare.',
    help: [['projects', 'four real games you can actually play'], ['open 1', 'opens the first one in a new tab (2, 3, 4 work too)'], ['about', 'who is this Richard'], ['skills', 'what he can do'], ['contact', 'where to reach him'], ['hire', 'the best command on this machine'],
      ['ls', 'what is in this folder'], ['cd', 'walk into another folder'], ['cat', 'reads a file aloud (does not purr)'], ['tree', 'the whole machine, in branches'],
      ['whoami', 'in case you are having doubts'], ['date', 'the time in Debrecen'], ['neofetch', 'showing off the hardware'], ['matrix', 'rain, with symbols in places'], ['hole', 'at your own risk'], ['dark', 'we are saving electricity'],
      ['hints', 'what else the site is hiding'], ['history', 'everything you have said to me'], ['echo', 'the machine that always agrees'], ['clear', 'let us never speak of it'], ['exit', 'out is always easier']],
    helpFoot: 'Tab: complete. Up and down: history. Ctrl+C: enough. Esc: the door.',
    projHead: 'This part is not a joke, they really work:', projFoot: ['Start one: ', ' (or 2, 3, 4)'],
    proj: [['browser game, 2D', 'A top-down pixel art walk around Kossuth tér and the Great Church in Debrecen. Graphics, music and font are all generated in code, without a single image or sound file.', 'JavaScript, Canvas, Web Audio'],
      ['multiplayer, 2D and 3D', 'One world in two views, where players see each other in real time. Custom physics, weapons, vehicles and waves of robots. No sign-in needed.', 'Three.js, Realtime multiplayer, Physics'],
      ['simulation, 3D', 'The main square of Debrecen in the browser: walk, run or drive, and find twelve real landmarks. Made for desktop, interface in Hungarian.', 'Three.js, TypeScript, Blender'],
      ['drifting game, 3D', 'Night-time drifting through Debrecen with a PS2-era look. Fifteen vehicles, a garage, wet tarmac, lamplight.', 'Three.js, React, Rapier']],
    opening: 'Opening in a new tab: ', blocked: 'If your browser said no, here is the handle: ', openWhat: 'Which one? They are numbered 1 to 4, which is as far as the porter can count.',
    whoami: ['guest', 'Rank: curious. Permissions: everything that does not matter.', 'That is all I know about you, and that is how it should be.'],
    about: ['Richard Atkari', 'Junior Front-End Developer & UI Designer, IT Administration Technician.', 'He builds interfaces and games for the browser that do not just work, they look good too.', 'He came from the systems side: networks, servers, and methodically tracing the cause of faults. He understands the problem first, then solves it.', 'Looking for a junior front-end position, with Hungarian companies or remote.', 'Languages: Hungarian (native), English (about B2). Also talks to the computer, which sometimes answers.'],
    skills: [['Frontend', 'HTML, CSS, JavaScript, Canvas, Three.js, Web Audio'], ['Other languages', 'Python, Lua'], ['IT', 'networks, servers, systems administration, database basics'], ['Creative, office', 'After Effects, Vegas Pro, CapCut, Microsoft 365']],
    skillsFoot: 'Practical working knowledge, improving all the time. Not on the list: fixing the printer. Nobody can.',
    contact: ['Email is the fastest way:', 'The porter no longer accepts carrier pigeons. The last one ate his sandwich.'],
    hire: ['Request received.', "Porter's opinion ........ in favour", 'Objections .............. not found', 'Approved. I will get the confetti, you write the email.'], hireWho: 'Hire whom? I only have one candidate, but a good one: ', hireLink: 'If your mail app did not open: ', hireSudo: 'You do not even need sudo for that.',
    date: 'In Debrecen it is ', quips: ['Only the servers are awake at this hour. And you.', 'Good morning. Not for the porter, yet.', 'Still morning. The world can be fixed.', 'Lunch break. The porter is out. A sandwich is typing this.', 'Afternoon. The coffee has worn off, the deadline has not.', 'Evening. This is when the site feels at home.', 'It is late. Dark mode is not a substitute for sleep.'],
    sudo: ['No.', 'The magic of that word ran out at the door.', 'I checked the list. You are not on it. Neither am I.', 'An administrator? Sure. And I am the Debrecen tram.', 'This incident has been reported. I also read the reports, so relax.', 'Say please. … No, still no.', 'The password would be correct, if there were a password.', 'I forwarded your request to the bin. They are quick down there.', 'There is a sticker after the fifth attempt. There is no sticker.'],
    sudoBare: 'sudo what? On its own it is just a mood.', sandwich: 'Okay. But you get the end of the loaf.',
    rmWhat: 'Delete what? Be specific, before I pick Monday.', rmFile: 'Threw it out. It climbed back in. Every file here is a cat.',
    rm: [['/bin/gravity', 'ok'], ['/etc/patience', 'ok'], ['/home/guest/confidence', 'not found'], ['/usr/debrecen/sausages', 'ok (that one hurt)'], ['/dev/monday', 'ok (you are welcome)'], ['/var/log/evidence', 'ok, ok, ok'], ['/', 'oh no']], rmVerb: 'deleting: ', rmBar: 'Deleting the universe',
    rmDark: ['…', 'Hello?', 'You actually pressed it.'], rmEnd: ['Fine. There is a backup: the porter takes a photo of the screen every night.', 'Files deleted: 0. Fright: medium, I hope.'],
    neo: function (s) { return [['System', 'RA/OS 4.2 "Night Shift"'], ['Machine', 'your browser, thanks for the loan'], ['Uptime', s < 60 ? s + ' seconds, tired already' : Math.floor(s / 60) + ' min, tired already'], ['Packages', '0 (courier says you were out)'], ['Shell', 'porter-sh 0.9, grumpy edition'], ['CPU', '1 core (apple), at about two'], ['GPU', 'two crayons in parallel'], ['Memory', '640 K, 639 K of it song lyrics'], ['Cooling', 'a window left open'], ['Theme', 'dark, like a Monday']]; },
    rain: 'No red pill or blue pill, only mints. Any key or tap stops the rain.', rainEnd: 'It has stopped. Umbrella in the stand, please.', rainStill: 'Animations are off, so the matrix is wallpaper for now. Nice wallpaper.',
    away: 'That one needs motion, and animations are switched off. Turn them on at the bottom of the page, I will sit down meanwhile.', failed: { hole: 'The black hole did not fit through the door on this machine. A graphics card thing, nothing personal.', dark: 'The light switch came off in my hand. Try again later.' },
    hole: 'Hold on to something. The porter has the floor.', dark: 'Lights off. Mind the furniture.',
    hintHead: 'I said nothing. But if I had, it would be this:',
    hints: ['Even the very top has an up. If in doubt, keep pulling.', 'The bottom is only the bottom for impatient people.', 'The two letters in the corner hate being held. So hold them.', 'Do nothing, but do it properly, for about forty seconds.', 'At the end of the way there is a room with a monitor on. Somebody really should click it.', 'Up, up, down, down. Your thumbs know the rest, if they are old enough.', 'Get lost on purpose. Somebody lives at the wrong address too.'],
    hintFoot: 'You are sitting in the eighth.', histNone: 'You have not typed anything yet. A clean past, I envy you.',
    exit: 'Bye. Leave the light.', unknown: 'Never heard of it: ', maybe: 'Did you mean: ', lost: ['Nothing close either. Try: ', ''],
    noFile: 'No such thing: ', noDir: 'No such folder: ', isFile: 'That is a file, not a corridor. You cannot walk in.', isDir: 'That is a folder. This cat does not eat folders.', up: 'Above this there is only space. You have to scroll there.', cat: 'This is a cat. You can also give it a file name.', empty: '(empty)', more: 'If hidden things interest you: ls -a',
    pwd: '/home/guest', vim: 'You have entered vim. Nobody has ever… fine, I will let you out. Just this once.', coffee: HU.coffee.slice(0, -1).concat('Done. Sip it, there is only one coffee on this machine.'), hello: 'Hello. The porter nodded. For him that is a hug.', git: 'fatal: not a repository, just a porter\'s booth.', ping: ['ping → pong (0 ms)', 'I did not have to go far for it.'], stop: '^C',
    fs: { projects: null, secret: { 'do-not-open.txt': 'You opened it.\nOf course you opened it.\n\nI would write down your name, but I do not know it, and this\nterminal sends nothing anywhere. So I will just frown.', 'coffee.log': '07:58  coffee: 0   bugs: 4\n08:10  coffee: 1   bugs: 2\n09:30  coffee: 2   bugs: 0\n11:00  coffee: 6   bugs: 31\n11:01  correlation unproven, but the keyboard is vibrating', '.passwords': 'wifi         ask the neighbour, he steals it from us\ncredit card  nice try\nadmin        ******** (those are actual asterisks)' }, bin: { 'final-v2-really-final.txt': 'This is not the final one.\nThe final one is final-v7-this-is-it.txt, which we deleted\nbecause we thought it was v6.', 'tomorrow.txt': 'Last modified: yesterday.\nAlways yesterday.' }, 'readme.txt': 'Hi! This is an invented machine on a real website.\nThe files are fake, the projects are real.\nIf you get lost: help. If you get very lost: exit.', 'todo.txt': '[x] build a terminal\n[x] hide it so nobody finds it\n[ ] work out why, in that case\n[x] be happy that somebody found it anyway\n[ ] centre a box (in progress, week three)', 'tram.txt': 'next tram:        just left\nafter that:       that one too\nsuggested route:  walk, complain about the tram' }
  };

  function plain(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function moving() { return root.classList.contains('fx'); }
  /* children are nodes or strings, and strings can only ever become text */
  function el(tag, cls) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    for (var i = 2; i < arguments.length; i++) if (arguments[i] != null) e.append(arguments[i]);
    return e;
  }

  /* spelling -> id, longest first so "lights off" wins over a single word */
  var WORDS = {}, ORDER = [];
  Object.keys(SAME).forEach(function (id) { SAME[id].forEach(function (w) { WORDS[plain(w)] = id; }); });
  ORDER = Object.keys(WORDS).sort(function (a, b) { return b.length - a.length; });
  function parse(text) {
    var t = text.trim().replace(/\s+/g, ' '), p = plain(t);
    for (var i = 0; i < ORDER.length; i++) {
      if (p === ORDER[i] || p.indexOf(ORDER[i] + ' ') === 0) return { id: WORDS[ORDER[i]], word: ORDER[i], rest: t.split(' ').slice(ORDER[i].split(' ').length).join(' ') };
    }
    return { id: '', word: t.split(' ')[0], rest: t.split(' ').slice(1).join(' ') };
  }
  /* edit distance where two swapped letters count as one slip */
  function apart(a, b) {
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; for (j = 1; j <= b.length; j++) d[i][j] = i ? 0 : j; }
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }

  /* ---- Rain of signs nobody can read ------------------------------------------ */
  /* Every sign is made of a few random strokes. The last drops leave two
     letters standing. Calls end() when it is over. */
  function rainfall(canvas, end) {
    var c = canvas.getContext('2d'), CW = 12, CH = 16, N = 56, TONES = ['#fff6ea', '#f0a06a', '#b0683d', '#6b3d25'];
    var W, H, cols, rows, light, sign, keep, mask, drops, dpr, atlas, raf = 0, t0 = 0, before = 0, over = false;
    function signs() {
      atlas = document.createElement('canvas'); atlas.width = N * CW * dpr; atlas.height = TONES.length * CH * dpr;
      var a = atlas.getContext('2d'), shapes = [], i, k;
      for (i = 0; i < N; i++) {
        var s = [], n = 2 + Math.floor(Math.random() * 3);
        for (k = 0; k < n; k++) s.push([Math.floor(Math.random() * 5), Math.floor(Math.random() * 3), Math.floor(Math.random() * 4)]);
        shapes.push(s);
      }
      a.scale(dpr, dpr); a.lineWidth = 1.35; a.lineCap = 'round';
      TONES.forEach(function (tone, row) {
        a.strokeStyle = a.fillStyle = tone;
        shapes.forEach(function (s, x) {
          a.save(); a.translate(x * CW + 2.5, row * CH + 3);
          s.forEach(function (q) {
            var px = q[1] * 3.5, py = q[2] * 3.2;
            a.beginPath();
            if (q[0] === 0) { a.moveTo(px, 0); a.lineTo(px, 10); }
            else if (q[0] === 1) { a.moveTo(0, py); a.lineTo(7, py); }
            else if (q[0] === 2) { a.moveTo(px, py); a.lineTo(7 - px, 10 - py * 0.4); }
            else if (q[0] === 3) a.arc(3.5, 5, 1.6 + q[1], q[2], q[2] + 3.6);
            else a.arc(px, py, 0.5, 0, 7);
            a.stroke();
          });
          a.restore();
        });
      });
    }
    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return;
      canvas.width = W * dpr; canvas.height = H * dpr;
      cols = Math.ceil(W / CW); rows = Math.ceil(H / CH);
      light = new Float32Array(cols * rows); keep = new Uint8Array(cols * rows); sign = new Uint8Array(cols * rows).map(function () { return Math.random() * N; });
      var m = document.createElement('canvas'), g; m.width = cols; m.height = rows; g = m.getContext('2d', { willReadFrequently: true });
      /* drawn in cells, which are narrower than tall */
      var tall = Math.min(rows * 0.92, cols * CW / CH * 0.62);
      g.translate(cols / 2, rows / 2); g.scale(CH / CW, 1); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = tall * 1.15 + 'px "Instrument Serif", serif'; g.fillText('RA', 0, tall * 0.04); g.lineWidth = 0.7; g.strokeText('RA', 0, tall * 0.04);
      var px = g.getImageData(0, 0, cols, rows).data;
      mask = new Uint8Array(cols * rows).map(function (_, i) { return px[i * 4 + 3] > 110 ? 1 : 0; });
      drops = [];
      for (var x = 0; x < cols; x++) for (var k = 0; k < 2; k++) drops.push({ x: x, y: -Math.random() * rows * 1.6 - k * rows * 0.7, v: 14 + Math.random() * 22 });
      signs();
    }
    function frame(now) {
      if (over) return;
      if (!t0) t0 = before = now;
      var dt = Math.min((now - before) / 1000, 0.1), t = (now - t0) / 1000, i, tone, v; before = now;
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, canvas.width, canvas.height);
      if (t > 8.4 || !W) { stop(); end(); return; }
      var fall = Math.exp(-dt * (t > 4.6 ? 3.4 : 1.9)), out = clamp((8.4 - t) / 0.8, 0, 1);
      for (i = 0; i < light.length; i++) {
        light[i] *= fall;
        if (Math.random() < dt * 0.5) sign[i] = Math.random() * N;
        if (mask[i] && t > 5.4) keep[i] = 1;
        if (keep[i]) light[i] = Math.max(light[i], 0.66 + 0.1 * Math.sin(t * 5 + i * 0.7));
      }
      drops.forEach(function (d) {
        var from = Math.floor(d.y); d.y += d.v * dt;
        for (var y = Math.max(0, from + 1); y <= d.y && y < rows; y++) { i = y * cols + d.x; light[i] = 1; if (mask[i] && t > 2.2) keep[i] = 1; }
        /* no new drops at the end: the letters stay alone in the dark */
        if (d.y > rows + 4 && t < 3.6) { d.y = -Math.random() * rows * 0.6; d.v = 14 + Math.random() * 22; }
      });
      for (i = 0; i < light.length; i++) {
        v = light[i]; if (v < 0.04) continue;
        tone = v > 0.93 ? 0 : v > 0.5 ? 1 : v > 0.22 ? 2 : 3;
        c.globalAlpha = out * (tone === 3 ? v * 4.5 : tone === 2 ? 0.5 + v : 1);
        c.drawImage(atlas, Math.floor(sign[i]) * CW * dpr, tone * CH * dpr, CW * dpr, CH * dpr, (i % cols) * CW * dpr, Math.floor(i / cols) * CH * dpr, CW * dpr, CH * dpr);
      }
      raf = requestAnimationFrame(frame);
    }
    function stop() { if (over) return; over = true; cancelAnimationFrame(raf); window.removeEventListener('resize', size); }
    size(); window.addEventListener('resize', size); raf = requestAnimationFrame(frame);
    return stop;
  }

  /* ---- Paper ------------------------------------------------------------------- */
  /* Two cannons in the lower corners. Flat paper falls slowly, on its edge it
     falls fast and slides sideways, which is what makes it look like paper. */
  function confetti(canvas, end) {
    var c = canvas.getContext('2d'), INK = [[240, 160, 106], [242, 239, 233], [201, 111, 58], [255, 208, 170], [122, 68, 42], [214, 196, 172]];
    var W, H, dpr, raf = 0, before = 0, t0 = 0, over = false, bits = [];
    function size() { dpr = Math.min(window.devicePixelRatio || 1, 2); W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * dpr; canvas.height = H * dpr; }
    function R(a, b) { return a + Math.random() * (b - a); }
    size();
    var n = clamp(Math.round(W * H / 5200), 90, 220);
    for (var i = 0; i < n; i++) {
      var left = i % 2, lift = R(0.6, 1.1) * Math.sqrt(H) * 58, lean = R(0.1, 1.05) * Math.min(1, W / 900 + 0.1), kind = i % 13 === 0 ? 2 : i % 5 === 0 ? 1 : 0;
      bits.push({ x: left ? -10 : W + 10, y: H * R(0.86, 1), vx: (left ? 1 : -1) * lift * lean * 1.25, vy: -lift, wait: R(0, 0.22) + (i % 3 === 0 ? 0.35 : 0), a: R(0, 7), va: R(-3, 3), p: R(0, 7), vp: R(5, 12) * (Math.random() < 0.5 ? -1 : 1), w: kind === 1 ? R(7, 10) : R(6, 10), h: kind === 2 ? R(46, 80) : kind === 1 ? 0 : R(9, 16), ink: INK[Math.floor(Math.random() * INK.length)], kind: kind, gone: false });
    }
    function tint(k, m) { return 'rgb(' + k.map(function (v) { return Math.round(clamp(v * m, 0, 255)); }).join(',') + ')'; }
    function frame(now) {
      if (over) return;
      if (!before) before = t0 = now;
      var dt = Math.min((now - before) / 1000, 0.04), t = (now - t0) / 1000, alive = 0; before = now;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height); c.globalAlpha = clamp((9 - t) / 0.8, 0, 1);
      bits.forEach(function (b) {
        if (b.gone) return;
        alive++;
        if ((b.wait -= dt) > 0) return;
        if (b.born == null) b.born = t;
        var flat = Math.abs(Math.cos(b.p)), sp = Math.hypot(b.vx, b.vy), age = t - b.born,
          /* shot out as one packed bunch, it only opens up on the way */
          drag = (0.0009 + 0.0042 * flat) * sp * clamp(0.12 + age * 0.9, 0.12, 1);
        b.vx += (-b.vx * drag + Math.sin(b.p) * flat * 420) * dt;
        b.vy += (820 - b.vy * drag) * dt;
        b.x += b.vx * dt; b.y += b.vy * dt; b.p += b.vp * dt; b.a += b.va * dt; b.vp *= 1 - 0.12 * dt;
        if (b.y > H + 90 && b.vy > 0) { b.gone = true; return; }
        var s = Math.cos(b.p), shade = s > 0 ? 0.86 + 0.24 * s : 0.62 + 0.14 * -s;
        c.setTransform(dpr, 0, 0, dpr, b.x * dpr, b.y * dpr); c.rotate(b.a);
        c.fillStyle = tint(b.ink, shade);
        if (b.kind === 2) { /* a curled ribbon, front and back in turn */
          var half = 0.9, step = 4;
          for (var y = -b.h / 2; y < b.h / 2; y += step) {
            var x1 = Math.sin(y * 0.16 + b.p) * 7, x2 = Math.sin((y + step + half) * 0.16 + b.p) * 7, turn = Math.cos(y * 0.16 + b.p);
            c.fillStyle = tint(b.ink, turn > 0 ? 0.8 + 0.3 * turn : 0.55 - 0.1 * turn);
            c.beginPath(); c.moveTo(x1 - 2.4, y); c.lineTo(x1 + 2.4, y); c.lineTo(x2 + 2.4, y + step + half); c.lineTo(x2 - 2.4, y + step + half); c.fill();
          }
          return;
        }
        c.scale(1, Math.max(0.06, Math.abs(s)));
        if (b.kind === 1) { c.beginPath(); c.arc(0, 0, b.w / 2, 0, 7); c.fill(); } else c.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      });
      if (!alive || t > 9) { stop(); end(); return; }
      raf = requestAnimationFrame(frame);
    }
    function stop() { if (over) return; over = true; cancelAnimationFrame(raf); window.removeEventListener('resize', size); }
    window.addEventListener('resize', size); raf = requestAnimationFrame(frame);
    return stop;
  }

  /* ---- The terminal -------------------------------------------------------------- */
  window.raSecrets.term = function (opts) {
    opts = opts || {};
    if (document.querySelector('.term')) return false;
    var T = opts.en ? EN : HU, prompt = plain(T.user) + '@debrecen';
    var touch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
    var was = document.activeElement, cwd = [], job = null, paper = null, closing = false, turn = Math.floor(Math.random() * T.sudo.length), nth = past.length, draft = '';
    function name(id) { return T.show[id] || SAME[id][0]; }

    /* the project files are the same facts the page tells */
    var disk = {};
    Object.keys(T.fs).forEach(function (k) { disk[k] = T.fs[k]; });
    var PDIR = Object.keys(T.fs)[0]; disk[PDIR] = {};
    ['debrecen-8-bit', 'apex-udvar', 'vendordeb', 'afterhours'].forEach(function (f, i) {
      disk[PDIR][(i + 1) + '-' + f + '.txt'] = TITLES[i] + '\n' + T.proj[i][0] + '\n\n' + T.proj[i][1] + '\n' + T.proj[i][2] + '\n\n' + name('open') + ' ' + (i + 1);
    });

    /* -- the box -- */
    var id = 'term-title', log = el('div', 'term-log'), input = el('input', 'term-in'), where = el('span', 'term-ps'), chips = el('div', 'term-chips'), form = el('form', 'term-line'), shut = el('button', 'term-x');
    log.setAttribute('role', 'log'); log.setAttribute('aria-label', T.log); log.setAttribute('aria-live', 'polite'); log.tabIndex = 0;
    input.type = 'text'; input.id = 'term-in'; input.placeholder = window.innerWidth < 720 ? T.brief : T.hint;
    [['autocomplete', 'off'], ['autocapitalize', 'none'], ['autocorrect', 'off'], ['spellcheck', 'false'], ['enterkeyhint', 'go'], ['maxlength', '200']].forEach(function (a) { input.setAttribute(a[0], a[1]); });
    var label = el('label', 'term-sr', T.label); label.htmlFor = input.id;
    where.setAttribute('aria-hidden', 'true');
    var go = el('button', 'term-go', '↵'); go.type = 'submit'; go.setAttribute('aria-label', T.run);
    form.append(label, where, input, go);
    shut.type = 'button'; shut.setAttribute('aria-label', T.close);
    var key = el('kbd', '', 'Esc'), cross = document.createElementNS(SVG, 'svg'), path = document.createElementNS(SVG, 'path');
    cross.setAttribute('viewBox', '0 0 12 12'); path.setAttribute('d', 'M2 2l8 8M10 2l-8 8'); cross.append(path); cross.setAttribute('aria-hidden', 'true'); key.setAttribute('aria-hidden', 'true');
    shut.append(key, cross);
    var title = el('h2', 'term-title', T.title); title.id = id;
    var mark = el('span', 'term-mark', 'RA'), tag = el('span', 'term-tag', T.tag); mark.setAttribute('aria-hidden', 'true');
    chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', T.chips);
    var glass = el('div', 'term-glass'); glass.setAttribute('aria-hidden', 'true');
    var screen = el('div', 'term-screen', log, form, chips), panel = el('div', 'term-panel', el('div', 'term-bar', mark, title, tag, shut), screen, glass), box = el('div', 'term', panel);
    panel.tabIndex = -1;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', id); box.lang = opts.en ? 'en' : 'hu';

    /* -- printing -- */
    var fresh = 0;
    function put(node) {
      node.classList.add('term-row');
      node.style.setProperty('--n', Math.min(fresh++, 24));
      log.append(node);
      while (log.childElementCount > 400) log.firstElementChild.remove();
      return node;
    }
    function say(cls) { return put(el.apply(null, ['p', cls || ''].concat([].slice.call(arguments, 1)))); }
    function bottom() { log.scrollTop = log.scrollHeight; }
    /* a long answer starts at its first line, a short one ends at the bottom */
    function settle(first) {
      var top = first ? first.offsetTop - 6 : 0;
      log.scrollTop = Math.min(log.scrollHeight, first ? top : log.scrollHeight);
    }
    /* the word can be clicked; typing it does the same, so Tab skips it */
    function cmd(text, cls) {
      var b = el('button', 'term-cmd' + (cls ? ' ' + cls : ''), text);
      b.type = 'button'; b.tabIndex = -1;
      b.addEventListener('click', function () { run(text); });
      return b;
    }
    function link(href, text, ext) {
      var a = el('a', 'term-a', text); a.href = href;
      if (ext) { a.target = '_blank'; a.rel = 'noopener'; }
      return a;
    }
    function table(rows, cls) {
      var dl = el('dl', 'term-table' + (cls ? ' ' + cls : ''));
      rows.forEach(function (r) { dl.append(el('div', '', el('dt', '', r[0]), el('dd', '', r[1]))); });
      return dl;
    }
    function art(lines) { var p = el('pre', 'term-art', lines.join('\n')); p.setAttribute('aria-hidden', 'true'); return p; }
    function here() { return prompt + ':~' + (cwd.length ? '/' + cwd.join('/') : '') + '$'; }
    function paint() { where.textContent = here(); }
    function offer(list) {
      chips.textContent = '';
      list.forEach(function (c) { var b = cmd(c, 'term-chip'); b.tabIndex = 0; chips.append(b); });
      chips.scrollLeft = 0;
    }
    var USUAL = [name('help'), name('projects'), name('hire'), name('neofetch'), name('matrix'), name('hints'), name('hole'), 'sudo', 'rm -rf /', name('date'), 'ls', name('dark'), name('exit')];

    /* -- something that takes time; the next command or Ctrl+C ends it -- */
    function start(undo) { var j = { timers: [], undo: undo || function () {} }; job = j; return j; }
    function finish(j) { if (job !== j) return; j.timers.forEach(clearTimeout); job = null; j.undo(); }
    function steps(j, list) {
      if (!moving()) { list.forEach(function (s) { s[1](); }); bottom(); return; }
      var at = 0;
      list.forEach(function (s) { at += s[0]; j.timers.push(setTimeout(function () { if (job !== j) return; fresh = 0; s[1](); bottom(); }, at)); });
    }

    /* -- the invented disk -- */
    function walk(text) {
      var at = /^[~/]/.test(text) ? [] : cwd.slice(), node = disk, above = false;
      text.replace(/^~/, '').split('/').forEach(function (s) { if (!s || s === '.') return; if (s === '..') { if (!at.length) above = true; at.pop(); } else at.push(s); });
      if (/^\/home\/[^/]+/.test(plain(text))) at.splice(0, 2);
      for (var i = 0; i < at.length; i++) {
        if (!node || typeof node === 'string') return null;
        var want = plain(at[i]), k = Object.keys(node).filter(function (n) { return plain(n) === want; })[0] || Object.keys(node).filter(function (n) { return plain(n).replace(/\.\w+$/, '') === want; })[0];
        if (!k) return null;
        at[i] = k; node = node[k];
      }
      return { at: at, node: node, above: above };
    }
    function names(node, all) { return Object.keys(node).filter(function (n) { return all || n[0] !== '.'; }); }
    function file(n, node, at) {
      var full = at.concat(n).join('/'), dir = typeof node[n] !== 'string';
      /* absolute from home, so a click still works after moving away */
      var b = el('button', 'term-cmd ' + (dir ? 'term-dir' : 'term-file'), n + (dir ? '/' : '')); b.type = 'button'; b.tabIndex = -1;
      b.addEventListener('click', function () { run((dir ? 'ls ~/' : 'cat ~/') + full); });
      return b;
    }

    function leave(which) {
      if (!moving()) { say('', T.away); return; }
      say('term-warm', T[which]);
      var j = start();
      steps(j, [[650, function () {
        finish(j);
        close(function () {
          var o = {};
          if (which === 'hole') {
            var brand = document.querySelector('.brand'), m = brand && brand.querySelector('.brand-mark'), r = brand && (m && m.offsetWidth ? m : brand).getBoundingClientRect();
            o = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
          }
          /* where it cannot run the porter comes back to say so */
          Promise.resolve(window.raSecrets.open(which, o)).then(function (ok) { if (ok === false) window.raSecrets.open('term', { sorry: which }); });
        });
      }]]);
    }

    function rmAll() {
      var rows = [], j = start(function () { box.classList.remove('term-dead'); [].forEach.call(log.children, function (r) { r.classList.remove('term-gone'); }); }), list = [];
      T.rm.forEach(function (r, i) {
        list.push([i ? 260 - i * 14 : 200, function () { rows.push(say('term-del', T.rmVerb + r[0] + ' ... ', el('b', '', r[1]))); }]);
      });
      if (moving()) {
        var bar = null, fill = null;
        list.push([420, function () { fill = el('i'); bar = el('p', 'term-load', T.rmBar, el('span', '', fill)); put(bar); }]);
        list.push([1250, function () {
          box.classList.add('term-dead');
          [].slice.call(log.children).forEach(function (r) { r.style.setProperty('--g', (Math.random() * 0.7).toFixed(2) + 's'); r.classList.add('term-gone'); });
        }]);
      }
      T.rmDark.forEach(function (w, i) { list.push([i ? 1000 : 1500, function () { say(i ? 'term-warm' : '', w); }]); });
      list.push([1500, function () { box.classList.remove('term-dead'); [].forEach.call(log.children, function (r) { r.classList.remove('term-gone'); }); say('term-ok', T.rmEnd[0]); }]);
      list.push([300, function () { say('term-dim', T.rmEnd[1]); finish(j); }]);
      steps(j, list);
    }

    function hireHim(sudo) {
      if (sudo) say('term-dim', T.hireSudo);
      say('', T.hire[0]); say('term-dim', T.hire[1]); say('term-dim', T.hire[2]); say('term-ok', T.hire[3]);
      say('term-dim', T.hireLink, link('mailto:' + MAIL, MAIL));
      function write() { var a = link('mailto:' + MAIL, ''); a.hidden = true; box.append(a); a.click(); a.remove(); }
      if (!moving()) { write(); return; }
      if (paper) paper();
      var cv = el('canvas', 'term-paper'); cv.setAttribute('aria-hidden', 'true'); box.append(cv);
      var halt = confetti(cv, function () { paper(); });
      paper = function () { halt(); cv.remove(); paper = null; };
      /* the paper gets its moment before a mail window covers it */
      var j = start(); j.timers.push(setTimeout(function () { finish(j); write(); }, 1500));
    }

    function matrix() {
      if (!moving()) { say('', T.rainStill); return; }
      say('', T.rain);
      var cv = el('canvas', 'term-rain'), halt = null; cv.setAttribute('aria-hidden', 'true');
      var j = start(function () { if (halt) halt(); cv.remove(); say('term-dim', T.rainEnd); bottom(); });
      j.brief = true; /* any key or tap ends it */
      cv.addEventListener('pointerdown', function () { finish(j); });
      log.after(cv);
      halt = rainfall(cv, function () { finish(j); });
    }

    function clock() {
      var now = new Date(), h = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Europe/Budapest' }).format(now));
      var text = new Intl.DateTimeFormat(opts.en ? 'en-GB' : 'hu-HU', { dateStyle: 'full', timeStyle: 'medium', timeZone: 'Europe/Budapest' }).format(now);
      say('', T.date, el('b', '', text));
      say('term-dim', T.quips[h < 5 ? 0 : h < 9 ? 1 : h < 12 ? 2 : h < 14 ? 3 : h < 18 ? 4 : h < 22 ? 5 : 6]);
    }

    var DO = {
      help: function () {
        say('term-warm', T.helpHead);
        put(table(T.help.map(function (r) { var p = r[0].split(' '), n = name(p[0]) + (p[1] ? ' ' + p[1] : ''); return [cmd(n), r[1]]; }), 'term-help'));
        say('term-dim', T.helpFoot);
      },
      ls: function (rest) {
        var all = /(^|\s)-\w*a/.test(rest), arg = rest.replace(/(^|\s)-\S+/g, '').trim(), got = walk(arg || '.');
        if (!got) { say('term-bad', T.noFile + arg); return; }
        if (typeof got.node === 'string') { say('', got.at[got.at.length - 1]); return; }
        var p = el('p', 'term-ls'), list = names(got.node, all);
        list.forEach(function (n) { p.append(file(n, got.node, got.at), ' '); });
        if (!list.length) p.append(T.empty);
        put(p);
        if (!all && list.length < Object.keys(got.node).length) say('term-dim', T.more);
      },
      cd: function (rest) {
        var got = walk(rest || '~');
        if (!got) say('term-bad', T.noDir + rest);
        else if (typeof got.node === 'string') say('term-bad', T.isFile);
        else { if (got.above) say('term-dim', T.up); cwd = got.at; paint(); }
      },
      cat: function (rest) {
        if (!rest) { put(art([' /\\_/\\', '( o.o )', ' > ^ <'])); say('term-dim', T.cat); return; }
        var got = walk(rest);
        if (!got) say('term-bad', T.noFile + rest);
        else if (typeof got.node !== 'string') say('term-bad', T.isDir);
        else say('term-text', got.node);
      },
      tree: function () {
        var p = el('p', 'term-tree', '~\n');
        (function limb(node, at, pad) {
          var l = names(node, true);
          l.forEach(function (n, i) {
            var last = i === l.length - 1;
            p.append(el('span', 'term-dim', pad + (last ? '`-- ' : '|-- ')), file(n, node, at), '\n');
            if (typeof node[n] !== 'string') limb(node[n], at.concat(n), pad + (last ? '    ' : '|   '));
          });
        })(disk, [], '');
        put(p);
      },
      projects: function () {
        say('term-warm', T.projHead);
        TITLES.forEach(function (t, i) { put(el('div', 'term-proj', cmd(name('open') + ' ' + (i + 1)), el('div', '', el('b', '', t), el('span', 'term-dim', ' ' + T.proj[i][0]), el('p', '', T.proj[i][1]), el('p', 'term-dim', T.proj[i][2])))); });
        offer([1, 2, 3, 4].map(function (n) { return name('open') + ' ' + n; }).concat(USUAL));
      },
      open: function (rest) {
        var want = plain(rest), num = /^\D*([1-4])\D*$/.exec(want), n = num ? Number(num[1]) - 1 : -1;
        if (n < 0 && want.length > 2) TITLES.forEach(function (t, i) { if (plain(t).indexOf(want) >= 0 || plain(t).replace(/\W/g, '').indexOf(want.replace(/^\d-|\.txt$|\W/g, '')) >= 0) n = n < 0 ? i : n; });
        if (n < 0) { say('', T.openWhat); offer([1, 2, 3, 4].map(function (k) { return name('open') + ' ' + k; }).concat(USUAL)); return; }
        say('term-ok', T.opening + TITLES[n]);
        say('term-dim', T.blocked, link(LINKS[n], LINKS[n].replace(/^https:\/\/|\/$/g, ''), true));
        var a = link(LINKS[n], '', true); a.hidden = true; box.append(a); a.click(); a.remove();
      },
      whoami: function () { say('term-warm', T.whoami[0]); say('', T.whoami[1]); say('term-dim', T.whoami[2]); },
      about: function () { say('term-big', T.about[0]); T.about.slice(1).forEach(function (l, i) { say(i ? '' : 'term-warm', l); }); offer([name('hire'), name('skills'), name('projects'), name('contact')].concat(USUAL.slice(3))); },
      skills: function () { put(table(T.skills)); say('term-dim', T.skillsFoot); },
      contact: function () { say('', T.contact[0] + ' ', link('mailto:' + MAIL, MAIL)); say('term-dim', T.contact[1]); },
      hire: function (rest, sudo, word) {
        if (/^(hire|felveszem)$/.test(word) && plain(rest).indexOf('richard') !== 0) { say('', T.hireWho, cmd(name('hire'))); return; }
        hireHim(sudo);
      },
      date: clock,
      neofetch: function () {
        var dots = el('p', 'term-dots'); dots.setAttribute('aria-hidden', 'true');
        for (var i = 0; i < 6; i++) dots.append(el('i'));
        put(el('div', 'term-neo', art(['    ____  ___', '   / __ \\/   |', '  / /_/ / /| |', ' / _, _/ ___ |', '/_/ |_/_/  |_|']), el('div', '', el('p', 'term-warm', prompt), table(T.neo(Math.max(1, Math.round(performance.now() / 1000)))), dots)));
      },
      matrix: matrix,
      hole: function () { leave('hole'); },
      dark: function () { leave('dark'); },
      hints: function () {
        say('term-warm', T.hintHead);
        var ol = el('ol', 'term-hints'); T.hints.forEach(function (h) { ol.append(el('li', '', h)); });
        put(ol); say('term-dim', T.hintFoot);
      },
      history: function () { if (past.length < 2) { say('term-dim', T.histNone); return; } say('term-text', past.map(function (h, i) { return String(i + 1).padStart(3) + '  ' + h; }).join('\n')); },
      clear: function () { log.textContent = ''; },
      echo: function (rest) { say('term-text', rest || ' '); },
      exit: function () { say('term-dim', T.exit); var j = start(); steps(j, [[360, function () { finish(j); close(); }]]); },
      sudo: function (rest) {
        if (!rest) { say('', T.sudoBare); return; }
        var p = parse(rest);
        if (p.id === 'rm' && /(^|\s)-\w*r/.test(p.rest)) { DO.rm(p.rest); return; }
        if (p.id === 'hire') { DO.hire(p.rest, true, p.word); return; }
        if (/sandwich|szendvics/.test(plain(rest))) { say('term-ok', T.sandwich); return; }
        say('term-bad', T.sudo[turn++ % T.sudo.length]);
      },
      rm: function (rest) {
        if (!rest) say('', T.rmWhat);
        else if (/(^|\s)-(\w*r\w*f|\w*f\w*r)|-r\w* -f|-f\w* -r/.test(rest) && /(^|\s)[/~]\/?(\*|$|\s)|(^|\s)\*/.test(rest)) rmAll();
        else say('', T.rmFile);
      },
      pwd: function () { say('', T.pwd + (cwd.length ? '/' + cwd.join('/') : '')); },
      vim: function () { say('', T.vim); },
      coffee: function () { put(art(T.coffee.slice(0, -1))); say('term-warm', T.coffee[T.coffee.length - 1]); },
      hello: function () { say('', T.hello); },
      git: function () { say('term-bad', T.git); },
      ping: function () { say('', T.ping[0]); say('term-dim', T.ping[1]); }
    };

    function nearest(word) {
      var best = null, low = 99, w = plain(word);
      ORDER.forEach(function (o) {
        var d = apart(w, o);
        /* on a tie the name this language shows wins */
        if (d < low || (d === low && plain(name(WORDS[o])) === o)) { low = d; best = o; }
      });
      return low <= (w.length < 4 ? 1 : w.length < 8 ? 2 : 3) && low < w.length ? WORDS[best] : null;
    }
    function run(text) {
      if (closing) return;
      if (job) finish(job);
      fresh = 0;
      var head = put(el('p', 'term-echo', el('span', 'term-ps', here()), ' ' + text));
      text = text.trim();
      nth = past.length; draft = '';
      if (!text) { bottom(); return; }
      if (past[past.length - 1] !== text) past.push(text);
      if (past.length > 100) past.shift();
      nth = past.length;
      var c = parse(text);
      offer(USUAL);
      if (c.id) DO[c.id](c.rest, false, c.word);
      else {
        /* the whole line first: "vilany le" is nearer to a two-word command */
        var guess = (c.rest && nearest(text)) || nearest(c.word);
        say('term-bad', T.unknown + c.word);
        if (guess) say('', T.maybe, cmd(name(guess))); else say('', T.lost[0], cmd(name('help')), T.lost[1]);
      }
      settle(head);
    }

    /* -- Tab -- */
    function complete() {
      var v = input.value, lead = /^\s*sudo\s+/i.exec(v), pre = lead ? lead[0] : '', t = v.slice(pre.length), sp = t.search(/\s\S*$/), list, stem, base = '';
      var c = parse(t), pathy = { ls: 1, cd: 1, cat: 1, rm: 1 }[c.id] && t.indexOf(' ') > 0;
      if (pathy || (c.id === 'open' && /\s/.test(t))) {
        base = t.slice(0, sp + 1); stem = t.slice(sp + 1);
        if (pathy) {
          var cut = stem.lastIndexOf('/') + 1, got = walk(stem.slice(0, cut) || '.');
          base += stem.slice(0, cut); stem = stem.slice(cut);
          list = got && typeof got.node !== 'string' ? names(got.node, stem[0] === '.').filter(function (n) { return c.id !== 'cd' || typeof got.node[n] !== 'string'; }).map(function (n) { return n + (typeof got.node[n] === 'string' ? '' : '/'); }) : [];
        } else list = ['1', '2', '3', '4'];
      } else {
        stem = t.replace(/^\s+/, '');
        /* what this language shows first, any other spelling after that */
        list = Object.keys(SAME).map(name); var p0 = plain(stem);
        if (!list.some(function (n) { return plain(n).indexOf(p0) === 0; })) list = [].concat.apply([], Object.keys(SAME).map(function (k) { return SAME[k]; }));
      }
      var p = plain(stem), hit = list.filter(function (n) { return plain(n).indexOf(p) === 0; });
      if (!hit.length) return;
      if (hit.length === 1) { input.value = pre + base + hit[0] + (/\/$/.test(hit[0]) ? '' : ' '); return; }
      var common = hit[0];
      hit.forEach(function (n) { while (plain(n).indexOf(plain(common)) !== 0) common = common.slice(0, -1); });
      if (common.length > stem.length) { input.value = pre + base + common; return; }
      fresh = 0;
      say('term-ls term-dim', hit.join('  ')); bottom();
    }

    /* -- keys -- */
    function onKey(e) {
      if (closing) { if (box.contains(e.target)) e.preventDefault(); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (job && job.brief && !/^(Shift|Control|Alt|Meta)$/.test(e.key)) { finish(job); if (e.key === 'Enter') { e.preventDefault(); return; } }
      if (e.key !== 'Tab') return;
      if (e.target === input && !e.shiftKey && input.value.trim()) { e.preventDefault(); complete(); return; }
      var all = [].filter.call(box.querySelectorAll('button, input, a[href], [tabindex="0"]'), function (n) { return n.tabIndex >= 0 && n.offsetWidth; }), first = all[0], last = all[all.length - 1], at = document.activeElement;
      if (!box.contains(at) || at === panel || (e.shiftKey ? at === first : at === last)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    }
    input.addEventListener('keydown', function (e) {
      if (e.isComposing) return;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        if (nth === past.length) draft = input.value;
        nth = clamp(nth + (e.key === 'ArrowUp' ? -1 : 1), 0, past.length);
        input.value = nth === past.length ? draft : past[nth];
        input.setSelectionRange(input.value.length, input.value.length);
      } else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); log.scrollTop += (e.key === 'PageUp' ? -0.8 : 0.8) * log.clientHeight; }
      else if (e.ctrlKey && e.key.toLowerCase() === 'l') { e.preventDefault(); log.textContent = ''; }
      else if (e.ctrlKey && e.key.toLowerCase() === 'c' && input.selectionStart === input.selectionEnd && String(window.getSelection()) === '') {
        e.preventDefault(); fresh = 0;
        say('term-dim', here() + ' ' + input.value + T.stop); input.value = ''; if (job) finish(job); bottom();
      }
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); var v = input.value; input.value = ''; run(v); });
    /* what is typed here is not meant for the page (its own codes and scrolling) */
    ['keydown', 'wheel', 'touchstart', 'touchmove', 'pointerdown'].forEach(function (n) { box.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
    /* a click beside the text goes to the input, unless something was selected */
    panel.addEventListener('click', function (e) { if (!touch && !e.target.closest('a, input') && String(window.getSelection()) === '') input.focus({ preventScroll: true }); });
    var down = null;
    box.addEventListener('pointerdown', function (e) { down = e.target; });
    box.addEventListener('click', function (e) { if (e.target === box && down === box) close(); });
    shut.addEventListener('click', function () { close(); });

    /* -- the keyboard of a phone covers the lower half: stay above it -- */
    var vv = window.visualViewport;
    function fit() {
      if (!vv || vv.scale > 1.05) return;
      /* whoever scrolled back to read stays where they were */
      var end = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
      box.style.setProperty('--vh', vv.height + 'px'); box.style.setProperty('--vt', vv.offsetTop + 'px');
      box.classList.toggle('term-low', vv.height < 430);
      if (end) bottom();
    }
    function onMotion() {
      if (moving()) return;
      /* let a drama finish at once instead of leaving it half told */
      if (job) finish(job);
      if (paper) paper();
    }

    /* -- opening and closing -- */
    var asleep = [];
    function close(then) {
      if (closing) return;
      closing = true;
      if (job) { job.timers.forEach(clearTimeout); var u = job; job = null; u.undo(); }
      if (paper) paper();
      box.classList.add('term-out');
      function gone() {
        document.removeEventListener('keydown', onKey, true);
        document.removeEventListener('ra:motion', onMotion);
        if (vv) { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); }
        box.remove();
        asleep.forEach(function (n) { n.inert = false; });
        root.classList.remove('term-open'); root.style.removeProperty('--term-gap');
        if (was && was !== document.body && was.isConnected && was.focus) was.focus({ preventScroll: true });
        if (opts.done) opts.done();
        if (then) then();
      }
      if (moving()) setTimeout(gone, 260); else gone();
    }

    root.style.setProperty('--term-gap', Math.max(0, window.innerWidth - root.clientWidth) + 'px');
    root.classList.add('term-open');
    [].forEach.call(document.body.children, function (n) { if (!n.inert && !/^(SCRIPT|STYLE)$/.test(n.tagName)) { n.inert = true; asleep.push(n); } });
    document.body.append(box);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('ra:motion', onMotion);
    if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
    fit(); paint(); offer(USUAL);
    /* on a phone the keyboard would cover the porter before he said a word */
    if (touch) panel.focus({ preventScroll: true }); else input.focus({ preventScroll: true });

    if (opts.sorry && T.failed[opts.sorry]) say('term-bad', T.failed[opts.sorry]);
    else {
      say('term-warm', T.boot[0][0]);
      put(table(T.boot.slice(1), 'term-post'));
      say('term-knock', T.knock);
      say('', T.hi);
      say('term-dim', T.hi2[0], cmd(name('help')), T.hi2[1], cmd(name('exit')), T.hi2[2]);
      var row = el('p', 'term-ls term-try');
      ['projects', 'hire', 'neofetch', 'matrix', 'hints'].forEach(function (k) { row.append(cmd(name(k)), ' '); });
      row.append(cmd('rm -rf /')); put(row);
      box.classList.add('term-first');
    }
    return true;
  };
})();
