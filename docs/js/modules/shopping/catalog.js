// Artikel-Katalog: Bild (Emoji), Abteilung im Laden und Suchbegriffe.
// Eigene Artikel merkt sich die App automatisch (Tabelle catalog_overrides).

export const CATEGORIES = [
  { id: 'obst-gemuese', name: 'Obst & Gemüse', emoji: '🥦' },
  { id: 'brot', name: 'Brot & Backwaren', emoji: '🥖' },
  { id: 'kuehl', name: 'Milchprodukte & Kühlregal', emoji: '🧀' },
  { id: 'fleisch', name: 'Fleisch, Wurst & Fisch', emoji: '🥩' },
  { id: 'vorrat', name: 'Nudeln, Reis & Vorrat', emoji: '🍝' },
  { id: 'konserven', name: 'Konserven, Saucen & Öl', emoji: '🥫' },
  { id: 'fruehstueck', name: 'Frühstück & Aufstriche', emoji: '🥣' },
  { id: 'backen', name: 'Backen & Gewürze', emoji: '🧂' },
  { id: 'suess', name: 'Süßes & Snacks', emoji: '🍫' },
  { id: 'kaffee-tee', name: 'Kaffee & Tee', emoji: '☕' },
  { id: 'getraenke', name: 'Getränke', emoji: '🧃' },
  { id: 'drogerie', name: 'Drogerie & Hygiene', emoji: '🧴' },
  { id: 'haushalt', name: 'Haushalt & Putzen', emoji: '🧽' },
  { id: 'tier', name: 'Tierbedarf', emoji: '🐾' },
  { id: 'tk', name: 'Tiefkühl', emoji: '🧊' },
  { id: 'sonstiges', name: 'Sonstiges', emoji: '🛍️' },
];
export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
export const DEFAULT_ORDER = CATEGORIES.map((c) => c.id);

const C = {
  og: 'obst-gemuese', br: 'brot', ku: 'kuehl', fl: 'fleisch', vo: 'vorrat', ko: 'konserven', fr: 'fruehstueck',
  ba: 'backen', su: 'suess', kt: 'kaffee-tee', ge: 'getraenke', dr: 'drogerie', ha: 'haushalt', ti: 'tier', tk: 'tk', so: 'sonstiges',
};

// Name | Bild | Abteilung | weitere Suchbegriffe
const RAW = `
Äpfel|🍎|og|Apfel
Bananen|🍌|og|Banane
Birnen|🍐|og|Birne
Orangen|🍊|og|Orange,Apfelsinen
Mandarinen|🍊|og|Clementinen,Mandarine
Zitronen|🍋|og|Zitrone
Limetten|🍋|og|Limette
Grapefruit|🍊|og
Weintrauben|🍇|og|Trauben
Erdbeeren|🍓|og|Erdbeere
Himbeeren|🍓|og|Himbeere
Heidelbeeren|🫐|og|Blaubeeren
Kirschen|🍒|og|Kirsche
Pfirsiche|🍑|og|Pfirsich,Nektarinen
Aprikosen|🍑|og|Aprikose
Kiwis|🥝|og|Kiwi
Mango|🥭|og|Mangos
Ananas|🍍|og
Melone|🍈|og|Honigmelone
Wassermelone|🍉|og
Avocados|🥑|og|Avocado
Tomaten|🍅|og|Tomate,Kirschtomaten,Cherrytomaten,Rispentomaten
Gurke|🥒|og|Gurken,Salatgurke
Paprika|🫑|og|Paprikaschote
Zucchini|🥒|og
Aubergine|🍆|og|Auberginen
Karotten|🥕|og|Möhren,Karotte,Möhre
Kartoffeln|🥔|og|Kartoffel
Süßkartoffeln|🍠|og|Süßkartoffel
Zwiebeln|🧅|og|Zwiebel
Rote Zwiebeln|🧅|og
Frühlingszwiebeln|🧅|og|Lauchzwiebeln
Knoblauch|🧄|og
Ingwer|🌿|og
Brokkoli|🥦|og|Broccoli
Blumenkohl|🥦|og
Salat|🥬|og|Kopfsalat,Eisbergsalat,Feldsalat,Römersalat
Rucola|🥬|og|Rauke
Spinat|🥬|og|Babyspinat
Champignons|🍄|og|Pilze
Mais|🌽|og|Maiskolben
Lauch|🥬|og|Porree
Sellerie|🥬|og|Staudensellerie
Kohlrabi|🥬|og
Radieschen|🌱|og
Spargel|🌱|og
Kürbis|🎃|og|Hokkaido
Rote Bete|🌱|og
Chili|🌶️|og|Chilis,Peperoni
Petersilie|🌿|og
Basilikum|🌿|og
Schnittlauch|🌿|og
Koriander|🌿|og
Minze|🌿|og
Kräuter|🌿|og|Frische Kräuter
Brot|🍞|br|Mischbrot,Vollkornbrot,Sauerteigbrot,Roggenbrot
Brötchen|🥖|br|Semmeln,Schrippen,Weckle
Baguette|🥖|br
Toastbrot|🍞|br|Toast
Croissants|🥐|br|Croissant
Laugenbrezeln|🥨|br|Brezeln,Brezel,Laugengebäck
Knäckebrot|🍘|br
Wraps|🌯|br|Tortillas
Fladenbrot|🫓|br|Pita
Bagels|🥯|br
Burger Buns|🍔|br|Burgerbrötchen
Aufbackbrötchen|🥖|br
Kuchen|🍰|br
Muffins|🧁|br
Zwieback|🍞|br
Milch|🥛|ku|Vollmilch,Frischmilch,H-Milch,Fettarme Milch
Hafermilch|🥛|ku|Haferdrink,Pflanzenmilch
Sojamilch|🥛|ku|Sojadrink
Mandelmilch|🥛|ku|Mandeldrink
Butter|🧈|ku
Margarine|🧈|ku
Eier|🥚|ku|Ei
Käse|🧀|ku|Käsescheiben,Scheibenkäse
Gouda|🧀|ku
Emmentaler|🧀|ku
Mozzarella|🧀|ku
Parmesan|🧀|ku|Grana Padano
Feta|🧀|ku|Schafskäse,Hirtenkäse
Reibekäse|🧀|ku|Geriebener Käse,Pizzakäse
Frischkäse|🧀|ku
Halloumi|🧀|ku|Grillkäse
Camembert|🧀|ku|Brie
Joghurt|🥛|ku|Naturjoghurt,Griechischer Joghurt
Quark|🥛|ku|Magerquark
Skyr|🥛|ku
Sahne|🥛|ku|Schlagsahne,Kochsahne
Schmand|🥛|ku|Saure Sahne,Crème fraîche
Buttermilch|🥛|ku
Pudding|🍮|ku
Tofu|🌱|ku|Räuchertofu
Hummus|🥙|ku
Gnocchi|🥔|ku
Tortellini|🍝|ku|Ravioli,Frische Nudeln
Pizzateig|🍕|ku|Blätterteig,Flammkuchenteig
Hähnchenbrust|🍗|fl|Hähnchen,Hühnchen,Hähnchenbrustfilet,Hühnerbrust
Hähnchenschenkel|🍗|fl|Chicken Wings
Hackfleisch|🥩|fl|Hack,Rinderhack,Gemischtes Hack
Rindfleisch|🥩|fl|Gulasch
Steak|🥩|fl|Rumpsteak,Entrecote
Schweinefleisch|🥩|fl|Schweinefilet,Kotelett
Schnitzel|🥩|fl
Bratwurst|🌭|fl|Bratwürste,Grillwurst
Würstchen|🌭|fl|Wiener,Frankfurter
Speck|🥓|fl|Bacon,Speckwürfel,Schinkenwürfel
Schinken|🥓|fl|Kochschinken
Salami|🥓|fl
Aufschnitt|🥓|fl|Wurst
Lachs|🐟|fl|Lachsfilet,Räucherlachs
Fisch|🐟|fl|Fischfilet
Garnelen|🍤|fl|Shrimps,Scampi
Nudeln|🍝|vo|Pasta,Penne,Fusilli,Farfalle,Tagliatelle,Makkaroni
Spaghetti|🍝|vo
Reis|🍚|vo|Basmatireis,Jasminreis,Risottoreis
Milchreis|🍚|vo
Couscous|🍚|vo|Bulgur
Quinoa|🌾|vo
Linsen|🥣|vo|Rote Linsen
Asia-Nudeln|🍜|vo|Ramen,Instantnudeln,Mie-Nudeln,Reisnudeln,Glasnudeln
Kartoffelpüree|🥔|vo|Püree
Gehackte Tomaten|🥫|ko|Dosentomaten,Stückige Tomaten,Tomaten Dose
Passierte Tomaten|🥫|ko|Passata
Tomatenmark|🥫|ko
Tomatensauce|🥫|ko|Pastasauce,Nudelsauce
Kichererbsen|🥫|ko
Kidneybohnen|🥫|ko|Bohnen,Weiße Bohnen
Dosenmais|🌽|ko|Mais Dose
Kokosmilch|🥥|ko
Thunfisch|🐟|ko
Oliven|🫒|ko
Essiggurken|🥒|ko|Gewürzgurken,Cornichons
Pesto|🌿|ko
Olivenöl|🫒|ko|Öl
Sonnenblumenöl|🌻|ko|Rapsöl,Bratöl
Essig|🍶|ko|Balsamico,Apfelessig
Senf|🌭|ko
Ketchup|🍅|ko
Mayonnaise|🥚|ko|Mayo,Remoulade
Sojasauce|🍶|ko|Sojasoße
Currypaste|🍛|ko
Brühe|🍲|ko|Gemüsebrühe,Hühnerbrühe,Brühwürfel
Müsli|🥣|fr|Granola,Knuspermüsli
Cornflakes|🥣|fr|Cerealien,Frühstücksflocken
Haferflocken|🥣|fr
Marmelade|🍓|fr|Konfitüre,Erdbeermarmelade
Honig|🍯|fr
Nuss-Nougat-Creme|🍫|fr|Schokocreme,Nougatcreme
Erdnussbutter|🥜|fr|Erdnussmus
Ahornsirup|🍁|fr
Mehl|🌾|ba|Weizenmehl,Dinkelmehl
Zucker|🍬|ba|Rohrzucker
Puderzucker|🍬|ba
Vanillezucker|🍬|ba
Backpulver|🧁|ba|Natron
Hefe|🍞|ba|Trockenhefe
Salz|🧂|ba|Meersalz
Pfeffer|🧂|ba
Paprikapulver|🌶️|ba
Zimt|🧂|ba
Oregano|🌿|ba|Italienische Kräuter,Kräuter der Provence
Currypulver|🍛|ba
Backkakao|🍫|ba|Kakaopulver
Schokotropfen|🍫|ba|Kuvertüre,Backschokolade
Speisestärke|🌾|ba|Stärke
Semmelbrösel|🍞|ba|Paniermehl
Gemahlene Mandeln|🥜|ba
Schokolade|🍫|su|Zartbitterschokolade
Kekse|🍪|su|Plätzchen,Cookies
Gummibärchen|🍬|su|Fruchtgummi
Chips|🥔|su|Kartoffelchips,Tortilla Chips,Nachos
Salzstangen|🥨|su
Nüsse|🥜|su|Erdnüsse,Cashews,Mandeln,Walnüsse,Studentenfutter
Popcorn|🍿|su
Cracker|🍘|su
Müsliriegel|🍫|su|Riegel
Bonbons|🍬|su|Kaugummi
Trockenobst|🍇|su|Rosinen,Datteln
Kaffee|☕|kt|Kaffeepulver,Filterkaffee
Kaffeebohnen|☕|kt|Espresso,Espressobohnen
Kaffeepads|☕|kt|Kaffeekapseln,Kapseln
Kaffeefilter|☕|kt|Filtertüten
Tee|🫖|kt|Schwarztee,Kräutertee,Pfefferminztee,Früchtetee
Grüner Tee|🍵|kt
Kakao|☕|kt|Trinkschokolade
Wasser|💧|ge|Mineralwasser,Sprudel,Stilles Wasser,Sprudelwasser
Apfelsaft|🧃|ge|Apfelschorle,Saft
Orangensaft|🧃|ge|O-Saft
Cola|🥤|ge|Cola Zero
Limonade|🥤|ge|Limo
Eistee|🧋|ge
Energydrink|🥤|ge
Tonic Water|🥤|ge
Bier|🍺|ge|Pils,Helles,Weizen,Radler
Alkoholfreies Bier|🍺|ge
Rotwein|🍷|ge|Wein
Weißwein|🥂|ge
Rosé|🍷|ge|Roséwein
Sekt|🍾|ge|Prosecco,Champagner,Crémant
Gin|🍸|ge|Wodka,Rum,Spirituosen,Aperol
Toilettenpapier|🧻|dr|Klopapier
Taschentücher|🤧|dr
Zahnpasta|🪥|dr|Zahncreme
Zahnbürste|🪥|dr|Aufsteckbürsten
Zahnseide|🪥|dr|Interdentalbürsten
Mundspülung|🪥|dr
Duschgel|🧴|dr|Duschbad
Shampoo|🧴|dr
Spülung|🧴|dr|Conditioner,Haarspülung
Deo|🧴|dr|Deodorant
Seife|🧼|dr|Handseife,Flüssigseife
Bodylotion|🧴|dr|Körpercreme,Lotion
Handcreme|🧴|dr
Gesichtscreme|🧴|dr|Feuchtigkeitscreme,Tagescreme
Sonnencreme|🧴|dr|Sonnenschutz,Sonnenspray
Rasierer|🪒|dr|Rasierklingen
Rasierschaum|🧴|dr|Rasiergel
Wattepads|⚪|dr|Abschminkpads,Wattestäbchen
Tampons|🌸|dr
Binden|🌸|dr|Slipeinlagen
Pflaster|🩹|dr
Schmerztabletten|💊|dr|Ibuprofen,Paracetamol,Kopfschmerztabletten
Vitamine|💊|dr|Vitamin D,Magnesium
Haargummis|🎀|dr
Make-up-Entferner|🧴|dr|Mizellenwasser
Feuchttücher|🧻|dr
Spülmittel|🧽|ha|Geschirrspülmittel
Spülmaschinentabs|🍽️|ha|Tabs,Geschirrspültabs,Klarspüler,Spülmaschinensalz
Waschmittel|🧺|ha|Flüssigwaschmittel,Waschpulver,Colorwaschmittel
Weichspüler|🧺|ha
Müllbeutel|🗑️|ha|Mülltüten,Müllsäcke,Biomüllbeutel
Küchenrolle|🧻|ha|Küchenpapier
Alufolie|📦|ha
Frischhaltefolie|📦|ha
Backpapier|📦|ha
Gefrierbeutel|📦|ha|Zipbeutel,Brotbeutel
Schwämme|🧽|ha|Schwamm,Spülschwämme
Allzweckreiniger|🧴|ha|Reiniger,Putzmittel
Glasreiniger|🪟|ha
WC-Reiniger|🚽|ha|WC-Steine
Badreiniger|🛁|ha
Entkalker|🧴|ha
Batterien|🔋|ha
Glühbirne|💡|ha|Leuchtmittel
Kerzen|🕯️|ha|Teelichter
Servietten|🧻|ha
Streichhölzer|🔥|ha|Feuerzeug
Grillkohle|🔥|ha
Blumenerde|🪴|ha|Erde
Katzenfutter|🐈|ti
Katzenstreu|🐈|ti
Hundefutter|🐕|ti
Leckerlis|🦴|ti|Hundeleckerli,Katzenleckerli
Pizza|🍕|tk|Tiefkühlpizza
Pommes|🍟|tk|Pommes frites,Kroketten,Rösti
Eis|🍨|tk|Eiscreme,Speiseeis
TK-Gemüse|🥦|tk|Gemüsemischung,Rahmspinat,Erbsen
TK-Beeren|🫐|tk|Tiefkühlbeeren,Beerenmischung
Fischstäbchen|🐟|tk
TK-Kräuter|🌿|tk|Tiefkühlkräuter
Eiswürfel|🧊|tk
Lasagne|🍝|tk|Fertiggericht
Blumen|💐|so|Blumenstrauß
Geschenk|🎁|so|Geschenkpapier,Geburtstagskarte
Zeitschrift|📰|so|Zeitung
Pfandflaschen|♻️|so|Pfand,Leergut
Briefmarken|✉️|so
`;

// Wortendungen für Artikel, die nicht im Katalog stehen ("Vanilleeis", "Erdbeerjoghurt" …)
const SUFFIXES = [
  ['tomaten', 'og', '🍅'], ['salat', 'og', '🥬'], ['beeren', 'og', '🍓'], ['apfel', 'og', '🍎'], ['kohl', 'og', '🥬'],
  ['pilze', 'og', '🍄'], ['zwiebeln', 'og', '🧅'], ['brot', 'br', '🍞'], ['brotchen', 'br', '🥖'], ['kuchen', 'br', '🍰'],
  ['geback', 'br', '🥐'], ['torte', 'br', '🍰'], ['milch', 'ku', '🥛'], ['kase', 'ku', '🧀'], ['joghurt', 'ku', '🥛'],
  ['quark', 'ku', '🥛'], ['sahne', 'ku', '🥛'], ['drink', 'ku', '🥛'], ['pudding', 'ku', '🍮'], ['fleisch', 'fl', '🥩'],
  ['wurst', 'fl', '🌭'], ['wurstchen', 'fl', '🌭'], ['schinken', 'fl', '🥓'], ['filet', 'fl', '🥩'], ['fisch', 'fl', '🐟'],
  ['steak', 'fl', '🥩'], ['schwein', 'fl', '🥩'], ['nudeln', 'vo', '🍝'], ['reis', 'vo', '🍚'], ['linsen', 'vo', '🥣'], ['sauce', 'ko', '🥫'],
  ['sosse', 'ko', '🥫'], ['dose', 'ko', '🥫'], ['marmelade', 'fr', '🍓'], ['aufstrich', 'fr', '🥪'], ['pulver', 'ba', '🧂'],
  ['gewurz', 'ba', '🧂'], ['mehl', 'ba', '🌾'], ['zucker', 'ba', '🍬'], ['schokolade', 'su', '🍫'], ['kekse', 'su', '🍪'],
  ['chips', 'su', '🥔'], ['riegel', 'su', '🍫'], ['kaffee', 'kt', '☕'], ['tee', 'kt', '🫖'], ['saft', 'ge', '🧃'],
  ['wasser', 'ge', '💧'], ['bier', 'ge', '🍺'], ['wein', 'ge', '🍷'], ['schorle', 'ge', '🧃'], ['limo', 'ge', '🥤'],
  ['creme', 'dr', '🧴'], ['shampoo', 'dr', '🧴'], ['seife', 'dr', '🧼'], ['tabletten', 'dr', '💊'], ['lotion', 'dr', '🧴'],
  ['reiniger', 'ha', '🧴'], ['mittel', 'ha', '🧴'], ['beutel', 'ha', '📦'], ['folie', 'ha', '📦'], ['tucher', 'ha', '🧻'],
  ['papier', 'ha', '🧻'], ['futter', 'ti', '🐾'], ['streu', 'ti', '🐾'], ['eis', 'tk', '🍨'],
];

// ---------- Normalisieren & Katalog aufbauen ----------
export function norm(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export const CATALOG = RAW.trim().split('\n').map((line) => {
  const [name, emoji, cat, aliases = ''] = line.split('|');
  return {
    name, emoji, category: C[cat] || 'sonstiges', key: norm(name),
    aliases: aliases ? aliases.split(',').map((a) => norm(a)).filter(Boolean) : [],
  };
});
const BY_KEY = new Map(CATALOG.map((it) => [it.key, it]));
const BY_ALIAS = new Map();
for (const it of CATALOG) for (const a of it.aliases) if (!BY_ALIAS.has(a)) BY_ALIAS.set(a, it);
const SUFFIX_LIST = [
  ...CATALOG.flatMap((it) => [it.key, ...it.aliases].filter((k) => !k.includes(' ') && k.length >= 3).map((k) => ({ suffix: k, category: it.category, emoji: it.emoji }))),
  ...SUFFIXES.map(([suffix, cat, emoji]) => ({ suffix, category: C[cat], emoji })),
].sort((a, b) => b.suffix.length - a.suffix.length);

// ---------- Eingabe zerlegen: "2 l Milch", "Milch 2l", "Milch, laktosefrei" ----------
const UNIT = '(?:x|×|stk\\.?|stück|st\\.?|g|gr|kg|ml|cl|dl|l|liter|pck\\.?|pkg\\.?|pkt\\.?|pack|packung(?:en)?|päckchen|dosen?|flaschen?|glas|gläser|becher|bund|beutel|tüten?|kisten?|kasten|rollen?|tafeln?|netz|schalen?'
  // Rezept-Einheiten
  + '|kilo(?:gramm)?|gramm|milliliter|el|tl|essl\\.?|teel\\.?|esslöffel|teelöffel|prisen?|msp\\.?|messerspitzen?|zehen?|scheiben?|stangen?|stiele?|zweige?|köpfe?|kopf|knollen?|handvoll|tassen?|würfel|blätter|blatt|tropfen|schuss|spritzer)';
// Mengen: 2 · 2,5 · 1/2 · ½ · 1 ½ · 2-3 · ca. 200
const QTY = '(?:ca\\.?\\s*)?(?:\\d+\\s*/\\s*\\d+|\\d+\\s*[½¼¾⅓⅔]|[½¼¾⅓⅔]|\\d+(?:[.,]\\d+)?(?:\\s*[-–]\\s*\\d+(?:[.,]\\d+)?)?)';
const LEAD = new RegExp(`^(${QTY}\\s*${UNIT}?)\\s+(.+)$`, 'i');
const TRAIL = new RegExp(`^(.+?)\\s+(${QTY}\\s*${UNIT}?)$`, 'i');

export function parseEntry(text) {
  let name = String(text || '').trim().replace(/\s+/g, ' ');
  let spec = '';
  const comma = name.indexOf(',');
  if (comma > 0) {
    spec = name.slice(comma + 1).trim();
    name = name.slice(0, comma).trim();
  }
  let m = name.match(LEAD);
  if (m && !/^\d/.test(m[2])) { spec = [m[1], spec].filter(Boolean).join(', '); name = m[2]; } else {
    m = name.match(TRAIL);
    if (m) { spec = [m[2], spec].filter(Boolean).join(', '); name = m[1]; }
  }
  return { name: capitalize(name.slice(0, 60)), spec: spec.slice(0, 60) };
}

export function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

// ---------- Für einen Namen Bild + Abteilung finden ----------
export function resolveItem(name, overrides = new Map()) {
  const key = norm(name);
  const own = overrides.get(key);
  if (own) return { name, emoji: own.emoji, category: own.category, known: true };
  const exact = BY_KEY.get(key) || BY_ALIAS.get(key);
  if (exact) return { name, emoji: exact.emoji, category: exact.category, known: true };
  if (key.startsWith('tk ') || key.startsWith('tiefkuhl')) return { name, emoji: '🧊', category: 'tk', known: false };
  const words = key.split(' ');
  // Mehrwortnamen: "Bio Vollmilch" → "vollmilch"
  for (let i = 1; i < words.length; i++) {
    const tail = words.slice(i).join(' ');
    const hit = overrides.get(tail) || BY_KEY.get(tail) || BY_ALIAS.get(tail);
    if (hit) return { name, emoji: hit.emoji, category: hit.category, known: false };
  }
  // Einzelne Wörter: "Katzenfutter Huhn" → "katzenfutter"
  for (const word of words.slice(0, -1)) {
    const hit = overrides.get(word) || BY_KEY.get(word) || BY_ALIAS.get(word);
    if (hit) return { name, emoji: hit.emoji, category: hit.category, known: false };
  }
  // Wortendungen, vom letzten Wort nach vorne: "Erdbeerjoghurt" → "joghurt"
  for (const word of [...words].reverse()) {
    const suffixHit = SUFFIX_LIST.find((s) => word.length >= s.suffix.length && word.endsWith(s.suffix));
    if (suffixHit) return { name, emoji: suffixHit.emoji, category: suffixHit.category, known: false };
  }
  return { name, emoji: CATEGORY_BY_ID.sonstiges.emoji, category: 'sonstiges', known: false };
}

// ---------- Vorschläge beim Tippen ----------
// history: bisher benutzte Artikel des Haushalts (aus allen Listen)
export function searchCatalog(query, { overrides = new Map(), history = [] } = {}) {
  const q = norm(query);
  if (!q) return [];
  const results = new Map();
  const consider = (entry, score) => {
    if (score <= 0) return;
    const key = norm(entry.name);
    const prev = results.get(key);
    if (!prev || prev.score < score) results.set(key, { ...entry, key, score });
  };
  const scoreText = (text) => {
    if (!text) return 0;
    if (text === q) return 100;
    if (text.startsWith(q)) return 80 - Math.min(20, text.length - q.length);
    if (text.split(' ').some((w) => w.startsWith(q))) return 55;
    if (q.length >= 4 && text.includes(q)) return 35;
    return 0;
  };
  for (const it of CATALOG) {
    const own = overrides.get(it.key);
    const base = own ? { name: it.name, emoji: own.emoji, category: own.category } : it;
    consider(base, Math.max(scoreText(it.key), ...it.aliases.map((a) => scoreText(a) - 8)));
  }
  const bonus = (score, extra) => (score > 0 ? score + extra : 0);
  for (const ov of overrides.values()) consider(ov, bonus(scoreText(norm(ov.name)), 4));
  for (const h of history) consider(h, bonus(scoreText(norm(h.name)), 6));
  return [...results.values()]
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'de'))
    .slice(0, 15);
}

// Bilder zur Auswahl im Bearbeiten-Fenster
export function emojiChoices(categoryId) {
  const set = new Set([CATEGORY_BY_ID[categoryId]?.emoji]);
  for (const it of CATALOG) if (it.category === categoryId) set.add(it.emoji);
  for (const e of ['🛒', '🛍️', '📦', '⭐', '❤️', '🎉']) set.add(e);
  return [...set].filter(Boolean).slice(0, 24);
}

export function orderedCategories(order) {
  const seen = new Set();
  const out = [];
  for (const id of [...(order || []), ...DEFAULT_ORDER]) {
    if (CATEGORY_BY_ID[id] && !seen.has(id)) { seen.add(id); out.push(id); }
  }
  return out;
}
