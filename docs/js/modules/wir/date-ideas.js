// Date-Ideen für Ulm, Memmingen und das Allgäu.
// Felder: key, t (Titel), e (Emoji), p (Ort), ll ([lat, lon] oder null = zu Hause / überall), c (Art),
// m (Monate, null = ganzjährig), i (drinnen), b (Budget 0–3), h (Dauer in Std.), x (Beschreibung), q (Suche für Google Maps)
// Arten: aktiv, natur, kultur, genuss, wellness, abenteuer, zuhause, sport
const SUMMER = [5, 6, 7, 8, 9];
const WARM = [4, 5, 6, 7, 8, 9, 10];
const WINTER = [12, 1, 2, 3];
const ADVENT = [11, 12];

export const IDEAS = [
  // ---------- Ulm & Neu-Ulm ----------
  { key: 'ulmer-muenster', t: 'Aufs Ulmer Münster steigen', e: '⛪', p: 'Ulm', ll: [48.3985, 9.9916], c: 'kultur', m: null, i: false, b: 1, h: 2, x: '768 Stufen auf den höchsten Kirchturm der Welt – oben Blick bis zu den Alpen. Danach Kaffee am Münsterplatz.', q: 'Ulmer Münster' },
  { key: 'fischerviertel', t: 'Fischer- und Gerberviertel bummeln', e: '🏘️', p: 'Ulm', ll: [48.3962, 9.9887], c: 'genuss', m: null, i: false, b: 1, h: 2, x: 'Fachwerk, Blau-Kanäle und das Schiefe Haus. In einem der kleinen Lokale einkehren.', q: 'Fischerviertel Ulm' },
  { key: 'donau-picknick', t: 'Picknick an der Donau zum Sonnenuntergang', e: '🧺', p: 'Ulm', ll: [48.3935, 10.0012], c: 'natur', m: SUMMER, i: false, b: 0, h: 2, x: 'Decke, Wein, Käse aus dem Kühlregal – am Donauufer zwischen Ulm und Neu-Ulm den Abend genießen.', q: 'Donauufer Ulm' },
  { key: 'kloster-wiblingen', t: 'Bibliothekssaal Kloster Wiblingen', e: '📚', p: 'Ulm-Wiblingen', ll: [48.3600, 9.9862], c: 'kultur', m: null, i: true, b: 1, h: 2, x: 'Einer der schönsten Barock-Bibliothekssäle Süddeutschlands. Perfekt für einen Regentag.', q: 'Kloster Wiblingen Bibliothekssaal' },
  { key: 'roxy', t: 'Konzert oder Comedy im Roxy', e: '🎤', p: 'Ulm', ll: [48.3897, 9.9811], c: 'kultur', m: null, i: true, b: 2, h: 3, x: 'Schaut ins Programm des Roxy – von Indie-Konzert bis Stand-up. Vorher Essen in der Weststadt.', q: 'Roxy Ulm' },
  { key: 'theater-ulm', t: 'Abend im Theater Ulm', e: '🎭', p: 'Ulm', ll: [48.4007, 9.9858], c: 'kultur', m: [9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7], i: true, b: 2, h: 3, x: 'Schauspiel, Oper oder Ballett – Studierende bekommen oft günstige Restkarten an der Abendkasse.', q: 'Theater Ulm' },
  { key: 'kunsthalle-weishaupt', t: 'Kunsthalle Weishaupt', e: '🖼️', p: 'Ulm', ll: [48.3978, 9.9935], c: 'kultur', m: null, i: true, b: 1, h: 2, x: 'Moderne Kunst in heller Architektur direkt an der Neuen Mitte. Danach in ein Café am Hans-und-Sophie-Scholl-Platz.', q: 'Kunsthalle Weishaupt Ulm' },
  { key: 'museum-brot-kunst', t: 'Museum Brot und Kunst', e: '🥨', p: 'Ulm', ll: [48.3971, 9.9878], c: 'kultur', m: null, i: true, b: 1, h: 2, x: 'Ungewöhnliches Museum über Ernährung und Kunst – danach zusammen beim Bäcker das beste Laugengebäck testen.', q: 'Museum Brot und Kunst Ulm' },
  { key: 'botanischer-garten', t: 'Botanischer Garten der Uni Ulm', e: '🌺', p: 'Ulm', ll: [48.4226, 9.9468], c: 'natur', m: WARM, i: false, b: 0, h: 2, x: 'Weitläufig, ruhig und kostenlos – mit Gewächshäusern für kühlere Tage.', q: 'Botanischer Garten Universität Ulm' },
  { key: 'boulder-ulm', t: 'Zusammen bouldern', e: '🧗', p: 'Ulm / Neu-Ulm', ll: [48.3950, 9.9960], c: 'sport', m: null, i: true, b: 1, h: 2, x: 'Keine Ausrüstung nötig, Schuhe gibt es zum Leihen. Gemeinsam Probleme knacken macht Spaß – auch als Anfänger.', q: 'Boulderhalle Ulm' },
  { key: 'sup-donau', t: 'Stand-up-Paddling auf der Donau', e: '🏄', p: 'Ulm', ll: [48.3920, 10.0040], c: 'sport', m: [6, 7, 8, 9], i: false, b: 2, h: 3, x: 'Boards ausleihen und gemütlich flussabwärts paddeln. An heißen Tagen das perfekte Date.', q: 'SUP Verleih Ulm' },
  { key: 'blautopf', t: 'Blautopf in Blaubeuren', e: '💙', p: 'Blaubeuren', ll: [48.4166, 9.7848], c: 'natur', m: null, i: false, b: 0, h: 3, x: 'Die tiefblaue Karstquelle mit Rundweg und Kloster. Danach Kaffee und Kuchen im Städtle.', q: 'Blautopf Blaubeuren' },
  { key: 'ulmer-weihnachtsmarkt', t: 'Ulmer Weihnachtsmarkt', e: '🎄', p: 'Ulm', ll: [48.3985, 9.9916], c: 'genuss', m: ADVENT, i: false, b: 1, h: 2, x: 'Vor dem Münster, mit Glühwein und Schupfnudeln. Unter der Woche abends ist es entspannter.', q: 'Weihnachtsmarkt Ulm Münsterplatz' },
  { key: 'escape-room', t: 'Escape Room zu zweit', e: '🔐', p: 'Ulm', ll: [48.3990, 9.9900], c: 'abenteuer', m: null, i: true, b: 2, h: 2, x: '60 Minuten Rätseln unter Zeitdruck – zeigt, wie gut ihr als Team funktioniert.', q: 'Escape Room Ulm' },
  { key: 'lautertal', t: 'Großes Lautertal mit Burgruinen', e: '🏰', p: 'Schwäbische Alb', ll: [48.3260, 9.5220], c: 'natur', m: WARM, i: false, b: 0, h: 5, x: 'Wanderung entlang der Lauter mit mehreren Burgruinen und Wacholderheiden. Unterwegs einkehren.', q: 'Großes Lautertal Wanderung' },
  { key: 'ssv-ulm', t: 'Heimspiel des SSV Ulm 1846', e: '⚽', p: 'Donaustadion Ulm', ll: [48.4040, 10.0110], c: 'sport', m: [8, 9, 10, 11, 12, 2, 3, 4, 5], i: false, b: 2, h: 3, x: 'Stadionatmosphäre statt Sofa: Bratwurst, Gesänge und 90 Minuten mitfiebern. Spielplan vorher checken.', q: 'Donaustadion Ulm' },
  { key: 'donaubad', t: 'Saunaabend im Donaubad', e: '🧖', p: 'Neu-Ulm', ll: [48.3772, 10.0153], c: 'wellness', m: [10, 11, 12, 1, 2, 3, 4], i: true, b: 2, h: 4, x: 'Schwimmen, Sauna, Ruhe – ein Abend nur zum Abschalten.', q: 'Donaubad Neu-Ulm' },

  // ---------- Memmingen & Unterallgäu ----------
  { key: 'memmingen-altstadt', t: 'Memminger Altstadt am Abend', e: '🏛️', p: 'Memmingen', ll: [47.9867, 10.1813], c: 'genuss', m: null, i: false, b: 1, h: 2, x: 'Marktplatz, Siebendächerhaus und Stadtbach – danach in eine der Weinstuben oder Biergärten.', q: 'Altstadt Memmingen' },
  { key: 'fischertag', t: 'Memminger Fischertag', e: '🐟', p: 'Memmingen', ll: [47.9880, 10.1800], c: 'genuss', m: [7], i: false, b: 1, h: 4, x: 'Einmal im Jahr springen hunderte Fischer in den Stadtbach – Volksfeststimmung in der ganzen Stadt. Termin vorher prüfen.', q: 'Memminger Fischertag' },
  { key: 'buxheim', t: 'Kartause Buxheim', e: '🕍', p: 'Buxheim', ll: [47.9985, 10.1365], c: 'kultur', m: [4, 5, 6, 7, 8, 9, 10], i: true, b: 1, h: 2, x: 'Ehemaliges Kartäuserkloster mit berühmtem Chorgestühl, direkt bei Memmingen. Danach an die Iller spazieren.', q: 'Kartause Buxheim' },
  { key: 'ottobeuren', t: 'Basilika Ottobeuren & Klostercafé', e: '⛪', p: 'Ottobeuren', ll: [47.9413, 10.2994], c: 'kultur', m: null, i: true, b: 1, h: 2, x: 'Eine der prächtigsten Barockkirchen Europas – überwältigend, auch wenn man nicht gläubig ist. Danach Kuchen im Ort.', q: 'Basilika Ottobeuren' },
  { key: 'kneippen', t: 'Kneippen im Kurpark Bad Wörishofen', e: '🦶', p: 'Bad Wörishofen', ll: [48.0058, 10.5968], c: 'wellness', m: WARM, i: false, b: 0, h: 2, x: 'Barfußpfad, Wassertreten und Kurpark – kostenlos und erstaunlich erfrischend.', q: 'Kurpark Bad Wörishofen' },
  { key: 'therme-woerishofen', t: 'Therme Bad Wörishofen', e: '🌴', p: 'Bad Wörishofen', ll: [48.0219, 10.5797], c: 'wellness', m: null, i: true, b: 3, h: 5, x: 'Südsee-Feeling mit Palmen, warmen Becken und Saunawelt – ideal im Winter.', q: 'Therme Bad Wörishofen' },
  { key: 'skyline-park', t: 'Achterbahn im Skyline Park', e: '🎢', p: 'Rammingen', ll: [48.0446, 10.5871], c: 'abenteuer', m: [4, 5, 6, 7, 8, 9, 10], i: false, b: 3, h: 6, x: 'Freizeitpark mit Achterbahnen für Adrenalin – eher für einen ganzen Tag.', q: 'Allgäu Skyline Park' },
  { key: 'iller-radtour', t: 'Radtour am Iller-Radweg', e: '🚲', p: 'Memmingen – Illertissen', ll: [48.0600, 10.1300], c: 'sport', m: WARM, i: false, b: 0, h: 4, x: 'Flach, ruhig, am Fluss entlang. Mittags im Biergarten Pause machen.', q: 'Iller-Radweg' },
  { key: 'memmingen-eishockey', t: 'Eishockey: Memmingen Indians', e: '🏒', p: 'Memmingen', ll: [47.9770, 10.1950], c: 'sport', m: [10, 11, 12, 1, 2, 3], i: true, b: 1, h: 3, x: 'Schnell, laut und günstig – die Stimmung im Eisstadion ist ein Erlebnis, auch ohne Eishockey-Fan zu sein.', q: 'Eisstadion Memmingen' },
  { key: 'memmingen-eislaufen', t: 'Zusammen Schlittschuh laufen', e: '⛸️', p: 'Memmingen / Kempten', ll: [47.9770, 10.1950], c: 'sport', m: [11, 12, 1, 2], i: false, b: 1, h: 2, x: 'Öffentlicher Lauf im Eisstadion – Händchenhalten erlaubt, Hinfallen auch.', q: 'Eisstadion öffentlicher Lauf Memmingen' },

  // ---------- Oberallgäu ----------
  { key: 'breitachklamm', t: 'Breitachklamm', e: '🏞️', p: 'Oberstdorf', ll: [47.3960, 10.2470], c: 'natur', m: [5, 6, 7, 8, 9, 10], i: false, b: 1, h: 3, x: 'Eine der tiefsten Felsschluchten Mitteleuropas. Morgens früh hin, dann ist es leer.', q: 'Breitachklamm' },
  { key: 'eisklamm', t: 'Breitachklamm im Winter', e: '🧊', p: 'Oberstdorf', ll: [47.3960, 10.2470], c: 'natur', m: WINTER, i: false, b: 1, h: 3, x: 'Gefrorene Wasserfälle und Eisvorhänge – nur geöffnet, wenn es die Lage erlaubt. Vorher Website prüfen.', q: 'Breitachklamm Winter' },
  { key: 'nebelhorn', t: 'Nebelhorn & Gipfelblick', e: '🏔️', p: 'Oberstdorf', ll: [47.4219, 10.3389], c: 'natur', m: [5, 6, 7, 8, 9, 10], i: false, b: 3, h: 5, x: 'Mit der Bahn hoch, oben der Blick auf über 400 Gipfel. Fitte wandern ein Stück runter.', q: 'Nebelhornbahn Oberstdorf' },
  { key: 'christlessee', t: 'Christlessee im Trettachtal', e: '💎', p: 'Oberstdorf', ll: [47.3850, 10.2895], c: 'natur', m: null, i: false, b: 0, h: 3, x: 'Kristallklarer, türkiser See – schöner Spaziergang ab Oberstdorf, auch im Winter.', q: 'Christlessee' },
  { key: 'alpsee-rodeln', t: 'Sommerrodelbahn Alpsee Bergwelt', e: '🛷', p: 'Bühl am Alpsee', ll: [47.5560, 10.1700], c: 'abenteuer', m: [4, 5, 6, 7, 8, 9, 10, 11], i: false, b: 2, h: 3, x: 'Die lange Rodelbahn macht süchtig – danach am Großen Alpsee entspannen.', q: 'Alpsee Bergwelt' },
  { key: 'grosser-alpsee', t: 'Baden im Großen Alpsee', e: '🏊', p: 'Immenstadt', ll: [47.5650, 10.1800], c: 'natur', m: [6, 7, 8, 9], i: false, b: 0, h: 4, x: 'Größter Natursee im Allgäu – Badetuch, Bücher, Brotzeit und abends Sonnenuntergang.', q: 'Großer Alpsee Badeplatz' },
  { key: 'mittag', t: 'Mit der Mittagbahn auf den Gipfel', e: '🚡', p: 'Immenstadt', ll: [47.5420, 10.2160], c: 'natur', m: [5, 6, 7, 8, 9, 10], i: false, b: 2, h: 4, x: 'Kurze Bahnfahrt, toller Blick über den Alpsee. Oben Brotzeit, runter evtl. zu Fuß.', q: 'Mittagbahn Immenstadt' },
  { key: 'gruenten', t: 'Wanderung auf den Grünten', e: '🥾', p: 'Rettenberg', ll: [47.5440, 10.3410], c: 'sport', m: [5, 6, 7, 8, 9, 10], i: false, b: 0, h: 5, x: '„Wächter des Allgäus“ – sportliche Tour mit Panorama. Danach ins Brauereigasthaus.', q: 'Grünten Wanderung' },
  { key: 'zoetler', t: 'Brauereigasthof in Rettenberg', e: '🍺', p: 'Rettenberg', ll: [47.5740, 10.2960], c: 'genuss', m: null, i: true, b: 2, h: 3, x: 'Allgäuer Brauereitradition – deftig essen und das frische Bier probieren. Fahrer vorher klären.', q: 'Zötler Brauerei Rettenberg' },
  { key: 'starzlachklamm', t: 'Starzlachklamm', e: '💧', p: 'Sonthofen', ll: [47.5290, 10.3120], c: 'natur', m: [5, 6, 7, 8, 9, 10], i: false, b: 1, h: 3, x: 'Wilde Klamm mit Stegen und Tunneln – kürzer und abenteuerlicher als die Breitachklamm.', q: 'Starzlachklamm' },
  { key: 'buchenegger', t: 'Buchenegger Wasserfälle', e: '🌊', p: 'Oberstaufen', ll: [47.5320, 10.0180], c: 'natur', m: [6, 7, 8, 9], i: false, b: 0, h: 3, x: 'Wasserfälle mit Gumpen zum Abkühlen. Bei Hitze ein Traum – feste Schuhe!', q: 'Buchenegger Wasserfälle' },
  { key: 'eistobel', t: 'Eistobel', e: '🪨', p: 'Maierhöfen / Grünenbach', ll: [47.6320, 9.9720], c: 'natur', m: [4, 5, 6, 7, 8, 9, 10, 11], i: false, b: 1, h: 3, x: 'Schlucht der Oberen Argen mit Wasserfällen und glatt geschliffenem Fels.', q: 'Eistobel' },
  { key: 'nagelfluh', t: 'Gratwanderung Nagelfluhkette', e: '⛰️', p: 'Oberstaufen', ll: [47.4950, 10.0790], c: 'sport', m: [6, 7, 8, 9, 10], i: false, b: 2, h: 7, x: 'Mit der Hochgratbahn hoch und über den Grat wandern – anspruchsvoll, aber einer der schönsten Wege im Allgäu.', q: 'Hochgratbahn' },
  { key: 'wonnemar', t: 'Badetag im wonnemar Sonthofen', e: '🌊', p: 'Sonthofen', ll: [47.5160, 10.2770], c: 'wellness', m: null, i: true, b: 2, h: 4, x: 'Rutschen, Wellenbad und Sauna – gut für einen verregneten Sonntag.', q: 'wonnemar Sonthofen' },
  { key: 'aquaria', t: 'Aquaria Oberstaufen', e: '🫧', p: 'Oberstaufen', ll: [47.5560, 10.0230], c: 'wellness', m: null, i: true, b: 2, h: 4, x: 'Erlebnisbad mit Saunalandschaft und Bergblick aus dem Außenbecken.', q: 'Aquaria Oberstaufen' },
  { key: 'ski-grasgehren', t: 'Skitag am Riedberger Horn', e: '⛷️', p: 'Grasgehren', ll: [47.4710, 10.1290], c: 'sport', m: [12, 1, 2, 3], i: false, b: 3, h: 7, x: 'Familiäres Skigebiet mit Hütteneinkehr. Unter der Woche ist kaum etwas los.', q: 'Skigebiet Grasgehren' },
  { key: 'langlauf', t: 'Langlaufen auf gespurten Loipen', e: '🎿', p: 'Oberstdorf / Nesselwang', ll: [47.4100, 10.2790], c: 'sport', m: [12, 1, 2, 3], i: false, b: 1, h: 3, x: 'Ausrüstung leihen, Schnupperkurs buchen – Ausdauer-Date mit Kakao danach.', q: 'Langlauf Oberstdorf' },
  { key: 'schneeschuh', t: 'Schneeschuh-Tour', e: '❄️', p: 'Allgäu', ll: [47.5000, 10.2500], c: 'natur', m: [12, 1, 2, 3], i: false, b: 2, h: 4, x: 'Geführte Tour durch verschneite Wälder – leise, magisch und auch ohne Skierfahrung.', q: 'Schneeschuhwanderung geführt Allgäu' },
  { key: 'rodeln-winter', t: 'Rodeln auf einer Naturrodelbahn', e: '🛷', p: 'Allgäu', ll: [47.5500, 10.1500], c: 'abenteuer', m: [12, 1, 2, 3], i: false, b: 1, h: 3, x: 'Hochstapfen, runtersausen, Hüttenwirt besuchen. Schlitten kann man oft leihen.', q: 'Naturrodelbahn Allgäu' },
  { key: 'alpe', t: 'Einkehr auf einer Alpe', e: '🧀', p: 'Allgäu', ll: [47.5300, 10.2200], c: 'genuss', m: [6, 7, 8, 9], i: false, b: 1, h: 4, x: 'Wandern bis zur bewirtschafteten Alpe, dort Käsespätzle oder Brotzeit mit Bergkäse.', q: 'Alpe Einkehr Allgäu' },
  { key: 'sennerei', t: 'Schausennerei besuchen', e: '🐄', p: 'Allgäu', ll: [47.5200, 10.1500], c: 'genuss', m: null, i: true, b: 1, h: 2, x: 'Zuschauen, wie Bergkäse entsteht, probieren und für den nächsten Raclette-Abend einkaufen.', q: 'Schausennerei Allgäu' },
  { key: 'sonnenaufgang', t: 'Sonnenaufgang auf einem Gipfel', e: '🌄', p: 'Allgäu', ll: [47.5440, 10.3410], c: 'sport', m: [6, 7, 8, 9], i: false, b: 0, h: 5, x: 'Mit Stirnlampe hoch, oben Thermoskanne Kaffee und der Moment, wenn die Sonne kommt.', q: 'Grünten Gipfel' },

  // ---------- Ostallgäu & Füssen ----------
  { key: 'neuschwanstein', t: 'Neuschwanstein & Marienbrücke', e: '🏰', p: 'Schwangau', ll: [47.5576, 10.7498], c: 'kultur', m: null, i: false, b: 2, h: 5, x: 'Der Klassiker – Tickets vorab online reservieren. Der Blick von der Marienbrücke lohnt sich auch ohne Führung.', q: 'Schloss Neuschwanstein' },
  { key: 'tegelberg', t: 'Tegelberg: Bahn & Sommerrodelbahn', e: '🚠', p: 'Schwangau', ll: [47.5650, 10.7760], c: 'abenteuer', m: [5, 6, 7, 8, 9, 10], i: false, b: 2, h: 4, x: 'Hoch mit der Bergbahn, Paraglider beobachten und unten auf die Rodelbahn.', q: 'Tegelbergbahn' },
  { key: 'alatsee', t: 'Alatsee bei Füssen', e: '🌲', p: 'Füssen', ll: [47.5740, 10.6410], c: 'natur', m: null, i: false, b: 0, h: 2, x: 'Mystischer Waldsee mit schönem Rundweg – im Herbst besonders stimmungsvoll.', q: 'Alatsee' },
  { key: 'forggensee', t: 'Schifffahrt auf dem Forggensee', e: '⛴️', p: 'Füssen', ll: [47.5900, 10.7200], c: 'natur', m: [6, 7, 8, 9, 10], i: false, b: 2, h: 3, x: 'Große Rundfahrt mit Blick auf Schlösser und Alpen – entspannter geht es nicht.', q: 'Forggensee Schifffahrt' },
  { key: 'fuessen', t: 'Füssen Altstadt & Lechfall', e: '🏞️', p: 'Füssen', ll: [47.5707, 10.7006], c: 'genuss', m: null, i: false, b: 1, h: 3, x: 'Bunte Gassen, Hohes Schloss und der rauschende Lechfall. Eis oder Kaffee am Brotmarkt.', q: 'Lechfall Füssen' },
  { key: 'hopfensee', t: 'Sonnenuntergang am Hopfensee', e: '🌅', p: 'Hopfen am See', ll: [47.5970, 10.6770], c: 'natur', m: [5, 6, 7, 8, 9], i: false, b: 1, h: 3, x: 'Promenade, Bergpanorama und Abendessen mit Seeblick.', q: 'Hopfensee' },
  { key: 'kristalltherme', t: 'Kristall-Therme Schwangau', e: '♨️', p: 'Schwangau', ll: [47.5830, 10.7330], c: 'wellness', m: null, i: true, b: 3, h: 4, x: 'Thermalwasser mit Blick auf die Königsschlösser – besonders schön, wenn draußen Schnee liegt.', q: 'Kristall Therme Schwangau' },

  // ---------- Kempten & Westallgäu & Bodensee ----------
  { key: 'kempten', t: 'Kempten: Residenz & Römer', e: '🏺', p: 'Kempten', ll: [47.7267, 10.3168], c: 'kultur', m: null, i: true, b: 1, h: 3, x: 'Prunkräume der Residenz und der Archäologische Park Cambodunum – eine der ältesten Städte Deutschlands.', q: 'Residenz Kempten' },
  { key: 'wangen', t: 'Altstadt Wangen im Allgäu', e: '🎨', p: 'Wangen', ll: [47.6860, 9.8340], c: 'genuss', m: null, i: false, b: 1, h: 3, x: 'Eine der schönsten Altstädte Süddeutschlands – bemalte Häuser, kleine Läden, gutes Eis.', q: 'Altstadt Wangen im Allgäu' },
  { key: 'lindau', t: 'Lindau: Hafen & Sonnenuntergang', e: '⛵', p: 'Lindau', ll: [47.5456, 9.6847], c: 'genuss', m: null, i: false, b: 1, h: 4, x: 'Inselstadt mit Löwe und Leuchtturm, abends Sonne über dem Bodensee. Danach essen auf der Insel.', q: 'Lindau Hafen' },
  { key: 'isny', t: 'Isny & Schwarzer Grat', e: '🌄', p: 'Isny', ll: [47.6920, 10.0390], c: 'natur', m: WARM, i: false, b: 0, h: 5, x: 'Kleine Altstadt, dann auf den Schwarzen Grat mit Aussichtsturm – höchster Punkt Württembergs.', q: 'Schwarzer Grat Isny' },

  // ---------- Überall in der Region ----------
  { key: 'kochkurs', t: 'Kochkurs zu zweit', e: '👩‍🍳', p: 'Ulm / Memmingen', ll: [48.2000, 10.1000], c: 'genuss', m: null, i: true, b: 2, h: 3, x: 'Thai, Pasta oder Sushi – gemeinsam lernen und danach zusammen essen. Volkshochschule ist oft günstig.', q: 'Kochkurs' },
  { key: 'toepfern', t: 'Töpfer- oder Keramik-Workshop', e: '🏺', p: 'Ulm / Memmingen', ll: [48.2000, 10.1000], c: 'kultur', m: null, i: true, b: 2, h: 3, x: 'Tassen füreinander machen – in ein paar Wochen holt ihr sie glasiert ab.', q: 'Töpferkurs' },
  { key: 'tanzkurs', t: 'Tanzkurs (Salsa oder Discofox)', e: '💃', p: 'Ulm / Memmingen', ll: [48.2000, 10.1000], c: 'sport', m: null, i: true, b: 2, h: 2, x: 'Schnupperstunde in einer Tanzschule – peinlich wird es nur am Anfang.', q: 'Tanzschule Schnupperkurs' },
  { key: 'cocktailkurs', t: 'Cocktailkurs', e: '🍸', p: 'Ulm', ll: [48.3990, 9.9900], c: 'genuss', m: null, i: true, b: 2, h: 3, x: 'Shaken, rühren, probieren – und das Rezept fürs nächste Mal zu Hause mitnehmen.', q: 'Cocktailkurs Ulm' },
  { key: 'pubquiz', t: 'Pub-Quiz als Team', e: '🧠', p: 'Ulm', ll: [48.3990, 9.9900], c: 'genuss', m: null, i: true, b: 1, h: 3, x: 'Wer weiß mehr über Fußball, wer über Biologie? Gemeinsam unschlagbar.', q: 'Pub Quiz Ulm' },
  { key: 'kletterwald', t: 'Kletterwald / Hochseilgarten', e: '🌳', p: 'Allgäu', ll: [47.7000, 10.2000], c: 'abenteuer', m: WARM, i: false, b: 2, h: 3, x: 'Parcours in den Baumwipfeln – Mutprobe mit Teamwork.', q: 'Kletterwald Allgäu' },
  { key: 'kanu', t: 'Kanutour auf der Iller', e: '🛶', p: 'Illertal', ll: [47.9000, 10.1800], c: 'sport', m: [6, 7, 8, 9], i: false, b: 2, h: 4, x: 'Mit Anbieter und Rücktransport – unterwegs Picknick auf einer Kiesbank.', q: 'Kanutour Iller' },
  { key: 'beachvolleyball', t: 'Beachvolleyball am Baggersee', e: '🏐', p: 'Region', ll: [48.2000, 10.1000], c: 'sport', m: [6, 7, 8], i: false, b: 0, h: 3, x: 'Ball einpacken, Feld suchen, danach ins Wasser springen.', q: 'Beachvolleyball Baggersee' },
  { key: 'padel', t: 'Padel ausprobieren', e: '🎾', p: 'Region', ll: [48.2000, 10.1000], c: 'sport', m: null, i: true, b: 2, h: 2, x: 'Der Trendsport zwischen Tennis und Squash – schnell gelernt, macht sofort Spaß.', q: 'Padel' },
  { key: 'lauf-brunch', t: 'Morgenlauf & Brunch', e: '🏃', p: 'zu Hause', ll: null, c: 'sport', m: null, i: false, b: 1, h: 3, x: 'Eine gemütliche Runde zusammen laufen (oder sie läuft, du radelst), danach ausgiebig brunchen.', q: '' },
  { key: 'flohmarkt', t: 'Flohmarkt-Challenge', e: '🛍️', p: 'Region', ll: [48.2000, 10.1000], c: 'genuss', m: [4, 5, 6, 7, 8, 9, 10], i: false, b: 1, h: 3, x: 'Jede/r hat 10 € und 30 Minuten: Wer findet das schönste (oder schrägste) Geschenk für den anderen?', q: 'Flohmarkt' },
  { key: 'minigolf', t: 'Minigolf mit Wetteinsatz', e: '⛳', p: 'Region', ll: [48.2000, 10.1000], c: 'genuss', m: WARM, i: false, b: 1, h: 2, x: 'Verlierer zahlt das Eis danach.', q: 'Minigolf' },
  { key: 'bowling', t: 'Bowling & Burger', e: '🎳', p: 'Region', ll: [48.2000, 10.1000], c: 'genuss', m: null, i: true, b: 1, h: 3, x: 'Retro-Date, das immer funktioniert.', q: 'Bowling' },
  { key: 'kino', t: 'Kino mit Überraschungsfilm', e: '🎬', p: 'Ulm / Memmingen', ll: [48.2000, 10.1000], c: 'kultur', m: null, i: true, b: 1, h: 3, x: 'Abwechselnd darf eine/r den Film aussuchen – ohne Veto-Recht.', q: 'Kino' },
  { key: 'sportsbar', t: 'Fußballabend in der Sportsbar', e: '📺', p: 'Ulm / Memmingen', ll: [48.2000, 10.1000], c: 'genuss', m: [8, 9, 10, 11, 12, 2, 3, 4, 5], i: true, b: 1, h: 3, x: 'Großes Spiel, Burger und Stimmung – und beim nächsten Date sucht sie das Programm aus 😉', q: 'Sportsbar' },
  { key: 'sterne', t: 'Sterne gucken', e: '🌌', p: 'draußen', ll: null, c: 'natur', m: [8, 9, 10, 11, 12, 1, 2], i: false, b: 0, h: 2, x: 'Decke, Tee, Sternenkarten-App – raus aus der Stadt, wo es richtig dunkel ist. Im August gibt es Sternschnuppen.', q: '' },

  // ---------- Zu Hause ----------
  { key: 'pasta', t: 'Pasta von Hand machen', e: '🍝', p: 'zu Hause', ll: null, c: 'zuhause', m: null, i: true, b: 1, h: 3, x: 'Mehl, Eier, Nudelholz – Tagliatelle selbst machen, dazu ein gutes Glas Wein.', q: '' },
  { key: 'raclette', t: 'Raclette- oder Fondueabend', e: '🫕', p: 'zu Hause', ll: null, c: 'zuhause', m: [10, 11, 12, 1, 2, 3], i: true, b: 1, h: 3, x: 'Die Einkaufsliste dafür gibt es als Vorlage in der App.', q: '' },
  { key: 'kochduell', t: 'Kochduell mit Geheimzutat', e: '🥇', p: 'zu Hause', ll: null, c: 'zuhause', m: null, i: true, b: 1, h: 3, x: 'Jede/r kauft eine Überraschungszutat für den anderen. Wer zaubert das bessere Gericht?', q: '' },
  { key: 'themen-kino', t: 'Filmabend mit passendem Essen', e: '🍿', p: 'zu Hause', ll: null, c: 'zuhause', m: null, i: true, b: 0, h: 3, x: 'Italienischer Film = Pizza, Japan = Sushi, Western = Chili. Abwechselnd aussuchen.', q: '' },
  { key: 'spieleabend', t: 'Neues Brettspiel für zwei', e: '🎲', p: 'zu Hause', ll: null, c: 'zuhause', m: null, i: true, b: 1, h: 3, x: 'Zum Beispiel ein kooperatives Spiel oder ein Zwei-Personen-Klassiker – dazu Snacks.', q: '' },
  { key: 'sushi', t: 'Sushi selber rollen', e: '🍣', p: 'zu Hause', ll: null, c: 'zuhause', m: null, i: true, b: 2, h: 3, x: 'Matte, Reis, Nori und frische Zutaten – schief wird’s trotzdem lecker.', q: '' },
  { key: 'weinprobe', t: 'Blinde Weinprobe zu Hause', e: '🍷', p: 'zu Hause', ll: null, c: 'zuhause', m: null, i: true, b: 2, h: 2, x: 'Drei Weine unter 10 €, Etiketten verdecken, raten und bewerten.', q: '' },
  { key: 'wellness-home', t: 'Wellness-Abend zu Hause', e: '🛁', p: 'zu Hause', ll: null, c: 'zuhause', m: null, i: true, b: 1, h: 2, x: 'Gesichtsmasken, Massage, Tee und Handy weg – nach einer stressigen Uni- oder Laborwoche genau richtig.', q: '' },
  { key: 'bucketlist', t: 'Bucket-List-Abend', e: '📝', p: 'zu Hause', ll: null, c: 'zuhause', m: [12, 1], i: true, b: 0, h: 2, x: 'Was wollt ihr im neuen Jahr zusammen erleben? Reiseziele direkt im Preiswächter anlegen.', q: '' },
  { key: 'fotobuch', t: 'Fotobuch vom letzten Urlaub', e: '📷', p: 'zu Hause', ll: null, c: 'zuhause', m: null, i: true, b: 1, h: 3, x: 'Die besten Bilder raussuchen, Geschichten erzählen und ein Fotobuch gestalten.', q: '' },
  { key: 'brunch', t: 'Langer Sonntags-Brunch', e: '🥞', p: 'zu Hause', ll: null, c: 'zuhause', m: null, i: true, b: 1, h: 3, x: 'Pancakes, Rührei, frisches Obst – und keine Termine bis mittags.', q: '' },
  { key: 'puzzle', t: 'Puzzle & Podcast', e: '🧩', p: 'zu Hause', ll: null, c: 'zuhause', m: [10, 11, 12, 1, 2, 3], i: true, b: 1, h: 3, x: '1000 Teile, ein spannender Podcast oder Hörbuch, heißer Kakao.', q: '' },
];

export const CATS = {
  aktiv: { label: 'Aktiv', emoji: '⚡' }, sport: { label: 'Sport', emoji: '🏃' }, natur: { label: 'Natur', emoji: '🌿' },
  kultur: { label: 'Kultur', emoji: '🎭' }, genuss: { label: 'Genuss', emoji: '🍽️' }, wellness: { label: 'Wellness', emoji: '🧖' },
  abenteuer: { label: 'Abenteuer', emoji: '🎢' }, zuhause: { label: 'Zu Hause', emoji: '🏠' }, event: { label: 'Event', emoji: '🎟️' },
};

export const HOMES = {
  memmingen: { label: 'Memmingen', ll: [47.9867, 10.1813] },
  ulm: { label: 'Ulm / Neu-Ulm', ll: [48.3984, 9.9916] },
  illertissen: { label: 'Illertissen', ll: [48.2220, 10.1030] },
  kempten: { label: 'Kempten', ll: [47.7267, 10.3168] },
  mindelheim: { label: 'Mindelheim', ll: [48.0460, 10.4910] },
  biberach: { label: 'Biberach', ll: [48.0980, 9.7890] },
  kaufbeuren: { label: 'Kaufbeuren', ll: [47.8800, 10.6220] },
};

// ---------- Eigene Ideen (Tabelle date_ideas) ----------
export const SEASONS = {
  all: { label: 'Ganzjährig', m: null },
  warm: { label: 'Frühling–Herbst', m: WARM },
  summer: { label: 'Sommer', m: SUMMER },
  winter: { label: 'Winter', m: WINTER },
  advent: { label: 'Advent', m: ADVENT },
};
export const OWN_EMOJIS = ['💡', '🍝', '🍣', '🎬', '🎲', '🧁', '🍷', '🚶', '🚴', '🏊', '⛰️', '🌅', '📸', '🎨', '🎶', '🛶', '🏕️', '💆', '🧩', '✈️'];

// Zeile aus date_ideas → Idee im selben Format wie IDEAS
export function ownIdea(row) {
  return {
    key: `own:${row.id}`, id: row.id, own: true, by: row.created_by || null,
    t: row.title, e: row.emoji || '💡', p: row.place || '', ll: null, c: row.category || 'genuss',
    m: SEASONS[row.season]?.m || null, i: Boolean(row.indoor), b: row.budget ?? 1, h: row.hours ? Number(row.hours) : null,
    x: row.description || '', q: row.place ? `${row.title} ${row.place}` : null, link: row.link || null, rot: row.in_rotation !== false,
  };
}
