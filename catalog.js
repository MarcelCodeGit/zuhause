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

// Name | Bild | Abteilung | weitere Suchbegriffe (Mehrzahl, Einzahl, regionale Namen, Marken, Tippfehler)
// Zeilen mit # sind Überschriften. Jeder Name und Suchbegriff darf nur einmal vorkommen (prüft dev-tests/js/catalog-test.mjs).
const RAW = `
# Obst & Gemüse
Äpfel|🍎|og|Elstar,Braeburn,Gala,Pink Lady,Granny Smith,Jonagold,Boskop
Bananen|🍌|og|Banane
Birnen|🍐|og|Birne,Williams Christ,Williamsbirne
Orangen|🍊|og|Orange,Apfelsinen,Navelorangen,Saftorangen
Mandarinen|🍊|og|Clementinen,Mandarine,Satsumas
Zitronen|🍋|og|Zitrone
Limetten|🍋|og|Limette
Grapefruit|🍊|og|Grapefruits,Pampelmuse
Weintrauben|🍇|og|Trauben,Weintraube,Helle Trauben,Kernlose Trauben,Tafeltrauben
Erdbeeren|🍓|og|Erdbeere
Himbeeren|🍓|og|Himbeere
Heidelbeeren|🫐|og|Blaubeeren,Blaubeere,Heidelbeere
Kirschen|🍒|og|Kirsche
Pfirsiche|🍑|og|Pfirsich
Aprikosen|🍑|og|Aprikose,Marillen,Marille
Kiwis|🥝|og|Kiwi,Goldkiwi
Mango|🥭|og|Mangos
Ananas|🍍|og
Melone|🍈|og|Honigmelone,Galiamelone,Cantaloupe,Netzmelone,Zuckermelone
Wassermelone|🍉|og
Avocados|🥑|og|Avocado
Tomaten|🍅|og|Tomate,Kirschtomaten,Cherrytomaten,Rispentomaten,Fleischtomaten,Strauchtomaten,Datteltomaten,Romatomaten,Paradeiser,Paradeisler
Gurke|🥒|og|Gurken,Salatgurke,Schlangengurke
Paprika|🫑|og|Paprikaschote,Paprika rot,Paprika gelb,Paprika grün,Rote Paprika,Gelbe Paprika
Zucchini|🥒|og|Zucchetti,Zucchinis
Aubergine|🍆|og|Auberginen,Melanzani
Karotten|🥕|og|Möhren,Karotte,Möhre,Mohrrüben,Gelbe Rüben,Rüebli,Bundmöhren,Babykarotten
Kartoffeln|🥔|og|Kartoffel,Erdäpfel,Grumbiera,Festkochende Kartoffeln,Mehligkochende Kartoffeln,Drillinge,Frühkartoffeln
Süßkartoffeln|🍠|og|Süßkartoffel,Batate,Bataten
Zwiebeln|🧅|og|Zwiebel,Gemüsezwiebel,Gemüsezwiebeln,Speisezwiebeln,Weiße Zwiebeln
Rote Zwiebeln|🧅|og
Frühlingszwiebeln|🧅|og|Lauchzwiebeln,Jungzwiebeln
Knoblauch|🧄|og|Knoblauchzehe,Knoblauchzehen,Knoblauchknolle
Ingwer|🌿|og|Ingwerwurzel,Ingwerknolle
Brokkoli|🥦|og|Broccoli
Blumenkohl|🥦|og|Karfiol
Salat|🥬|og|Kopfsalat
Rucola|🥬|og|Rauke
Spinat|🥬|og|Babyspinat,Blattspinat
Champignons|🍄|og|Weiße Champignons
Mais|🌽|og|Maiskolben,Zuckermais
Lauch|🥬|og|Porree
Sellerie|🥬|og|Knollensellerie,Sellerieknolle
Kohlrabi|🥬|og
Radieschen|🌱|og
Spargel|🌱|og|Weißer Spargel,Grüner Spargel
Kürbis|🎃|og|Hokkaido,Butternut,Butternutkürbis,Hokkaidokürbis,Muskatkürbis
Rote Bete|🌱|og|Rote Rüben,Rote Beete
Chili|🌶️|og|Chilis,Peperoni,Chilischoten,Peperoncini frisch
Petersilie|🌿|og|Glatte Petersilie,Krause Petersilie
Basilikum|🌿|og|Thai-Basilikum
Schnittlauch|🌿|og
Koriander|🌿|og|Koriandergrün,Frischer Koriander
Minze|🌿|og|Pfefferminze
Kräuter|🌿|og|Frische Kräuter
Blutorangen|🍊|og|Blutorange
Pomelo|🍊|og|Pomelos
Brombeeren|🫐|og|Brombeere
Johannisbeeren|🍇|og|Johannisbeere,Ribisel,Träubele
Stachelbeeren|🍇|og|Stachelbeere
Cranberries|🍒|og|Cranberry,Moosbeeren
Nektarinen|🍑|og|Nektarine
Plattpfirsiche|🍑|og|Plattpfirsich,Weinbergpfirsiche
Pflaumen|🫐|og|Pflaume,Zwetschgen,Zwetschge,Zwetschen
Mirabellen|🍑|og|Mirabelle
Papaya|🥭|og|Papayas
Maracuja|🥭|og|Passionsfrucht,Maracujas
Granatapfel|🍎|og|Granatapfelkerne
Feigen|🫐|og|Feige
Datteln|🌴|og|Dattel,Medjool Datteln
Kaki|🍅|og|Kakis,Sharonfrucht,Persimone
Litschis|🍒|og|Litschi,Lychees,Lychee
Physalis|🍊|og|Kapstachelbeeren
Drachenfrucht|🐉|og|Pitahaya
Kokosnuss|🥥|og|Kokosnüsse
Rhabarber|🌿|og
Quitten|🍐|og|Quitte
Kumquats|🍊|og|Kumquat
Sternfrucht|⭐|og|Karambole
Obst|🍎|og|Früchte,Obstkorb
Snackgurken|🥒|og|Minigurken,Mini-Gurken,Snackgurke
Spitzpaprika|🫑|og|Spitzpaprikas
Schalotten|🧅|og|Schalotte
Romanesco|🥦|og
Rosenkohl|🥬|og|Rosenkohlröschen,Kohlsprossen
Weißkohl|🥬|og|Weißkraut,Kraut
Rotkohl|🥬|og|Blaukraut,Rotkraut
Spitzkohl|🥬|og|Spitzkraut
Wirsing|🥬|og|Wirsingkohl
Grünkohl|🥬|og
Chinakohl|🥬|og
Pak Choi|🥬|og|Pak Choy,Bok Choy
Kohl|🥬|og|Kohlkopf
Steckrübe|🥕|og|Kohlrübe,Steckrüben
Mangold|🥬|og
Eisbergsalat|🥬|og|Eisberg
Romanasalat|🥬|og|Römersalat,Romana,Romaine,Romanaherzen,Salatherzen
Feldsalat|🥬|og|Rapunzel,Nüsslisalat,Ackersalat
Lollo Rosso|🥬|og|Lollo Bionda,Lollo
Endiviensalat|🥬|og|Endivie,Frisée
Chicorée|🥬|og
Radicchio|🥬|og
Salatmix|🥗|og|Pflücksalat,Salatmischung,Babyleaf,Blattsalatmischung
Kresse|🌱|og|Gartenkresse
Sprossen|🌱|og|Mungobohnensprossen,Sojasprossen,Keimlinge
Braune Champignons|🍄|og|Egerlinge,Steinchampignons
Pfifferlinge|🍄|og|Eierschwammerl,Pfifferling
Steinpilze|🍄|og|Steinpilz
Austernpilze|🍄|og|Austernseitlinge
Kräuterseitlinge|🍄|og|Kräuterseitling
Shiitake|🍄|og|Shiitakepilze,Shiitake-Pilze
Pilze|🍄|og|Pilz,Schwammerl,Pilzmischung
Zuckerschoten|🌱|og|Zuckererbsen,Kaiserschoten
Grüne Bohnen|🌱|og|Prinzessbohnen,Buschbohnen,Brechbohnen,Stangenbohnen
Artischocken|🌱|og|Artischocke
Fenchel|🌿|og|Fenchelknolle
Staudensellerie|🥬|og|Stangensellerie,Bleichsellerie
Pastinaken|🥕|og|Pastinake
Petersilienwurzel|🥕|og|Petersilienwurzeln,Wurzelpetersilie
Rettich|🥕|og|Weißer Rettich,Radi
Meerrettich|🥕|og|Kren,Meerrettichwurzel
Topinambur|🥔|og
Schwarzwurzeln|🥕|og|Schwarzwurzel
Okra|🌶️|og|Okraschoten
Suppengrün|🥕|og|Suppengemüse,Bund Suppengrün
Gemüse|🥦|og|Frisches Gemüse
Bärlauch|🌿|og
Zitronengras|🌿|og
Dill|🌿|og
Rosmarin|🌿|og
Thymian|🌿|og
Salbei|🌿|og
Liebstöckel|🌿|og|Maggikraut
Guave|🍐|og|Guaven
Kochbananen|🍌|og|Kochbanane,Plantains
Babymais|🌽|og|Maiskölbchen,Mini-Mais
Schwarzkohl|🥬|og|Cavolo Nero
Enoki|🍄|og|Enokipilze
Trüffel|🍄|og|Trüffelpilz
Estragon|🌿|og
Kerbel|🌿|og
Zitronenmelisse|🌿|og|Melisse
Limettenblätter|🌿|og|Kaffirlimettenblätter,Kaffir-Limettenblätter
# Brot & Backwaren
Brot|🍞|br
Brötchen|🥖|br|Semmeln,Schrippen,Weckle,Wecken,Semmel,Schrippe,Brötle,Kaisersemmel
Baguette|🥖|br|Baguettebrötchen,Ficelle
Toastbrot|🍞|br|Toast,Buttertoast
Croissants|🥐|br|Croissant,Butterhörnchen,Hörnchen
Laugenbrezeln|🥨|br|Brezeln,Brezel,Laugengebäck,Brezen,Breze,Brezn
Knäckebrot|🍘|br|Knäcke
Wraps|🌯|br|Tortillas
Fladenbrot|🫓|br|Pita,Pide,Türkisches Brot,Pitabrot,Pitataschen
Bagels|🥯|br
Burger Buns|🍔|br|Burgerbrötchen
Aufbackbrötchen|🥖|br
Kuchen|🍰|br
Muffins|🧁|br
Zwieback|🍞|br
Vollkornbrot|🍞|br
Roggenbrot|🍞|br|Roggenmischbrot
Mischbrot|🍞|br|Bauernbrot,Landbrot
Dinkelbrot|🍞|br
Sauerteigbrot|🍞|br|Sauerteig
Körnerbrot|🍞|br|Mehrkornbrot
Ciabatta|🥖|br
Vollkorntoast|🍞|br
Sandwichtoast|🍞|br|American Sandwich
Vollkornbrötchen|🥖|br|Körnerbrötchen,Dinkelbrötchen
Laugenbrötchen|🥨|br|Laugenweckle,Laugensemmel,Laugensemmeln
Laugenstangen|🥨|br|Laugenstange,Brezelstangen
Laugencroissants|🥐|br|Laugencroissant
Schokocroissants|🥐|br|Pain au Chocolat,Schokocroissant
Franzbrötchen|🥐|br
Rosinenbrötchen|🥯|br|Rosinensemmel
Hefezopf|🍞|br
Brioche|🍞|br
Naan|🫓|br|Naanbrot
Hot-Dog-Brötchen|🌭|br|Hotdog-Brötchen
Donuts|🍩|br|Doughnuts
Berliner|🍩|br|Krapfen,Kreppel
Plunder|🥐|br|Plunderteilchen,Teilchen,Zimtschnecken,Nussschnecken,Mohnschnecken
Brownies|🍫|br|Brownie
Pumpernickel|🍞|br
Focaccia|🍞|br
Knödelbrot|🍞|br|Semmelwürfel,Brotwürfel
Tortenboden|🍰|br|Biskuitboden,Obstboden
Stollen|🍞|br|Christstollen,Weihnachtsstollen
Panettone|🍞|br|Pandoro
Seelen|🥖|br|Seele,Dinkelseelen,Schwäbische Seelen
Milchbrötchen|🥖|br|Milchbrötle
Toastbrötchen|🍞|br
Butterbrezel|🥨|br|Butterbreze,Butterbrezn
Schokobrötchen|🥖|br|Schokoweckle
Quarktaschen|🥐|br|Quarktasche
Nussecken|🍪|br|Nussecke
Apfelkuchen|🥧|br|Apfeltasche,Apfeltaschen
Käsekuchen|🍰|br|Käsetorte,Quarkkuchen
Bienenstich|🍰|br
Streuselkuchen|🍰|br
Torte|🍰|br|Sahnetorte,Schwarzwälder Kirschtorte
Cupcakes|🧁|br|Cupcake
Baumkuchen|🍰|br
Amerikaner|🍪|br
Piadina|🫓|br|Piadine
Simit|🥯|br|Sesamring
# Milchprodukte & Kühlregal
Milch|🥛|ku|Vollmilch,Frischmilch,H-Milch,Fettarme Milch
Hafermilch|🥛|ku|Haferdrink,Pflanzenmilch,Barista Hafermilch,Oatly
Sojamilch|🥛|ku|Sojadrink
Mandelmilch|🥛|ku|Mandeldrink
Butter|🧈|ku|Süßrahmbutter,Sauerrahmbutter,Markenbutter
Margarine|🧈|ku|Rama,Halbfettmargarine
Eier|🥚|ku|Ei,Freilandeier,Bio-Eier,Hühnereier
Käse|🧀|ku|Käsescheiben,Scheibenkäse,Käse in Scheiben,Käse am Stück
Gouda|🧀|ku|Junger Gouda,Mittelalter Gouda,Alter Gouda
Emmentaler|🧀|ku|Allgäuer Emmentaler
Mozzarella|🧀|ku|Mozarella,Mozzarella Kugel,Mini Mozzarella,Mozzarella Perlen,Fior di Latte
Parmesan|🧀|ku|Parmigiano,Parmigiano Reggiano,Parmesan gerieben
Feta|🧀|ku|Schafskäse,Fetakäse
Reibekäse|🧀|ku|Geriebener Käse,Pizzakäse,Gratinkäse,Streukäse,Raspelkäse
Frischkäse|🧀|ku|Philadelphia,Kräuterfrischkäse,Doppelrahmfrischkäse
Halloumi|🧀|ku|Grillkäse
Camembert|🧀|ku
Joghurt|🥛|ku|Naturjoghurt,Joghurt natur,Bioghurt
Quark|🥛|ku|Magerquark,Speisequark,Topfen,Sahnequark
Skyr|🥛|ku|Isländischer Joghurt
Sahne|🥛|ku|Schlagsahne,Rahm,Obers,Schlagobers
Schmand|🥛|ku
Buttermilch|🥛|ku
Pudding|🍮|ku|Schokopudding,Vanillepudding
Tofu|🌱|ku
Hummus|🥙|ku
Gnocchi|🥔|ku|Kartoffelgnocchi
Tortellini|🍝|ku
Pizzateig|🍕|ku
Laktosefreie Milch|🥛|ku|Milch laktosefrei,Laktosefrei
Reismilch|🥛|ku|Reisdrink
Kräuterbutter|🧈|ku|Knoblauchbutter
Butterschmalz|🧈|ku|Ghee
Büffelmozzarella|🧀|ku|Mozzarella di Bufala,Bufala,Büffel-Mozzarella
Burrata|🧀|ku|Burata,Buratta
Ricotta|🧀|ku
Mascarpone|🧀|ku|Mascarpone Creme
Grana Padano|🧀|ku|Grana
Pecorino|🧀|ku|Pecorino Romano
Gorgonzola|🧀|ku
Taleggio|🧀|ku
Scamorza|🧀|ku|Scamorza affumicata
Provolone|🧀|ku
Hirtenkäse|🧀|ku|Salatkäse,Weißkäse
Ziegenkäse|🧀|ku|Ziegenfrischkäse,Chèvre,Ziegengouda
Brie|🧀|ku|Brie de Meaux
Cambozola|🧀|ku
Cheddar|🧀|ku|Cheddarkäse
Burgerkäse|🧀|ku|Cheddar Scheiben,Burger Cheese,Burgerscheiben
Edamer|🧀|ku
Tilsiter|🧀|ku
Butterkäse|🧀|ku
Bergkäse|🧀|ku|Allgäuer Bergkäse,Alpkäse
Appenzeller|🧀|ku
Gruyère|🧀|ku|Greyerzer
Comté|🧀|ku
Raclettekäse|🧀|ku|Raclette
Fondue-Käse|🫕|ku|Fondue,Käsefondue,Fonduekäse
Leerdammer|🧀|ku|Maasdamer
Manchego|🧀|ku
Blauschimmelkäse|🧀|ku|Roquefort,Danablu,Bavaria Blu,Blue Cheese
Limburger|🧀|ku
Romadur|🧀|ku
Weißlacker|🧀|ku
Harzer Käse|🧀|ku|Harzer,Handkäse,Sauermilchkäse
Obatzda|🧀|ku|Obazda,Obatzter
Tête de Moine|🧀|ku
Babybel|🧀|ku|Minikäse,Mini Babybel
Schmelzkäse|🧀|ku|Scheiblettenkäse,Toastkäse,Schmelzkäsescheiben
Hüttenkäse|🥛|ku|Körniger Frischkäse,Cottage Cheese
Paneer|🧀|ku
Griechischer Joghurt|🥛|ku|Joghurt griechische Art,Griechischer Sahnejoghurt
Fruchtjoghurt|🍓|ku|Erdbeerjoghurt,Kirschjoghurt
Kräuterquark|🥛|ku
Kochsahne|🥛|ku|Kochcreme,Cremefine,Rama Cremefine
Sprühsahne|🥛|ku|Sahne Spray
Saure Sahne|🥛|ku|Sauerrahm,Sour Cream
Crème fraîche|🥛|ku
Kefir|🥛|ku
Ayran|🥛|ku
Grießpudding|🍮|ku|Grießbrei
Mousse au Chocolat|🍫|ku|Schokomousse
Tiramisu|🍰|ku
Proteinpudding|🍮|ku|Eiweißpudding,High Protein Pudding
Vanillesoße|🍮|ku|Vanillesauce
Götterspeise|🍮|ku|Wackelpudding
Rote Grütze|🍓|ku
Ravioli|🥟|ku|Frische Ravioli
Frische Pasta|🍝|ku|Frische Nudeln,Frischei-Pasta,Frischeinudeln
Spätzle|🍝|ku|Eierspätzle,Frischei-Spätzle,Spätzli,Knöpfle
Schupfnudeln|🥔|ku|Bubespitzle,Fingernudeln
Maultaschen|🥟|ku|Herrgottsbscheißerle
Blätterteig|🥐|ku
Flammkuchenteig|🍕|ku
Hefeteig|🥐|ku
Mürbeteig|🥧|ku|Quicheteig
Strudelteig|🥐|ku|Filoteig,Yufkateig,Yufka
Frische Hefe|🍞|ku|Würfelhefe,Hefewürfel,Frischhefe
Räuchertofu|🌱|ku|Tofu geräuchert
Tempeh|🌱|ku
Veggie-Aufschnitt|🌱|ku|Vegane Wurst,Veganer Aufschnitt,Vegetarische Wurst
Veggie-Burger|🍔|ku|Vegane Burger-Patties,Beyond Burger,Veggie Patties
Guacamole|🥑|ku
Tzatziki|🥒|ku|Zaziki,Zatziki
Kartoffelsalat|🥔|ku
Nudelsalat|🍝|ku
Fleischsalat|🥗|ku
Eiersalat|🥚|ku
Krautsalat|🥗|ku|Coleslaw
Heringssalat|🐟|ku
Wurstsalat|🌭|ku|Schweizer Wurstsalat
Antipasti|🫒|ku|Antipasto
Kimchi|🥬|ku
Dickmilch|🥛|ku|Sauermilch
Crème double|🥛|ku
Sojajoghurt|🥛|ku|Veganer Joghurt,Kokosjoghurt,Pflanzenjoghurt,Haferjoghurt
Trinkjoghurt|🥛|ku|Joghurtdrink,Actimel,Yakult
Milchshake|🥤|ku|Milchmischgetränk,Müllermilch,Kakaomilch
Kaffeegetränk|☕|ku|Eiskaffee,Caffè Latte,Latte Macchiato,Cold Brew
Proteinshake|🥤|ku|Eiweißshake,Proteindrink
Pflanzenbutter|🧈|ku|Vegane Butter,Alsan
Schmalz|🧈|ku|Griebenschmalz,Gänseschmalz,Schweineschmalz
Wachteleier|🥚|ku|Wachtelei
Ofenkäse|🧀|ku|Ofencamembert,Backcamembert,Back-Camembert
Stracciatella|🧀|ku|Stracciatella di Bufala
Asiago|🧀|ku
Fontina|🧀|ku
Backsteinkäse|🧀|ku|Backstein
Räucherkäse|🧀|ku|Rauchkäse
Havarti|🧀|ku
Kochkäse|🧀|ku
Veganer Käse|🧀|ku|Pflanzenkäse,Veganer Reibekäse
Panna cotta|🍮|ku|Pannacotta
Milchschnitte|🥛|ku|Milch-Schnitte
Bratkartoffeln|🥔|ku|Bratkartoffeln fertig
Kartoffelteig|🥔|ku|Kloßteig,Knödelteig
Croissantteig|🥐|ku|Knack & Back,Knack und Back
Seitan|🌱|ku
Veggie-Hack|🌱|ku|Veganes Hack,Vegetarisches Hack,Sojahack
Veggie-Würstchen|🌱|ku|Vegane Würstchen,Vegetarische Würstchen,Veggie-Bratwurst
Veggie-Nuggets|🌱|ku|Vegane Nuggets
Hafersahne|🥛|ku|Hafer Cuisine,Sojasahne,Pflanzensahne,Vegane Sahne
Sushi|🍣|ku|Sushi-Box
# Fleisch, Wurst & Fisch
Hähnchenbrust|🍗|fl|Hähnchen,Hühnchen,Hähnchenbrustfilet,Hühnerbrust,Hühnerbrustfilet,Hähnchenfilet
Hähnchenschenkel|🍗|fl|Hähnchenkeulen,Hähnchenkeule,Hühnerkeulen
Hackfleisch|🥩|fl|Hack,Gemischtes Hack,Faschiertes,Gehacktes,Hackfleisch gemischt
Rindfleisch|🥩|fl
Steak|🥩|fl|Rindersteak
Schweinefleisch|🥩|fl
Schnitzel|🥩|fl|Schweineschnitzel,Wiener Schnitzel
Bratwurst|🌭|fl|Bratwürste,Grillwurst,Grillwürstchen,Grillwürste,Rostbratwurst
Würstchen|🌭|fl|Wiener,Frankfurter,Wiener Würstchen,Frankfurter Würstchen,Saitenwürstle,Saiten,Wienerle,Würstel,Hot-Dog-Würstchen
Speck|🥓|fl|Bauchspeck,Räucherspeck,Südtiroler Speck,Tiroler Speck
Schinken|🥓|fl|Kochschinken,Hinterschinken,Prosciutto cotto,Schinken gekocht
Salami|🥓|fl|Salame,Salamischeiben
Aufschnitt|🥓|fl|Wurst,Wurstaufschnitt,Wurstplatte
Lachs|🐟|fl|Lachsfilet,Wildlachs
Fisch|🐟|fl|Fischfilet
Garnelen|🍤|fl|Shrimps,Scampi,Crevetten,Gambas
Hähnchenflügel|🍗|fl|Chicken Wings,Wings,Chickenwings
Ganzes Hähnchen|🍗|fl|Brathähnchen,Suppenhuhn,Hendl
Hähnchengeschnetzeltes|🍗|fl|Geschnetzeltes Hähnchen,Hähnchenstreifen
Putenbrust|🍗|fl|Putenbrustfilet,Pute,Truthahn
Putenschnitzel|🍗|fl
Putenhack|🍗|fl|Putenhackfleisch
Entenbrust|🍗|fl|Barbarie-Entenbrust
Ente|🦆|fl|Ganze Ente,Entenkeulen
Gans|🍗|fl|Gänsekeulen,Gänsebraten,Martinsgans
Rinderhack|🥩|fl|Rinderhackfleisch
Schweinehack|🥩|fl|Schweinehackfleisch
Rumpsteak|🥩|fl|Roastbeef Steak
Rinderfilet|🥩|fl|Filetsteak,Rinderlende,Filet Mignon
Entrecôte|🥩|fl|Ribeye,Rib-Eye,Rib Eye Steak
Hüftsteak|🥩|fl|Rinderhüfte,Hüfte
Rinderbraten|🥩|fl|Rinderschulter,Schmorbraten
Gulasch|🥩|fl|Gulaschfleisch,Rindergulasch,Schweinegulasch
Rouladen|🥩|fl|Rinderrouladen
Suppenfleisch|🥩|fl|Siedfleisch,Beinscheibe
Tafelspitz|🥩|fl
Leber|🥩|fl|Hühnerleber,Rinderleber,Kalbsleber,Hähnchenleber
Schweinefilet|🥩|fl|Schweinelende,Schweinemedaillons
Schweinebauch|🥓|fl|Bauchfleisch,Wammerl,Pork Belly
Schweinenacken|🥩|fl|Nackensteak,Nackensteaks,Nacken,Schweinekamm
Koteletts|🥩|fl|Kotelett,Schweinekotelett,Stielkotelett
Schweinebraten|🥩|fl|Schäufele,Schweineschulter,Krustenbraten
Schweinshaxe|🍖|fl|Haxe,Eisbein,Schweinshaxen
Spareribs|🍖|fl|Rippchen,Schälrippchen,Ribs
Kassler|🥩|fl|Kasseler
Schaschlik|🍢|fl|Fleischspieße,Schaschlikspieß
Gyros|🥙|fl|Gyrosfleisch,Döner,Dönerfleisch
Pulled Pork|🍖|fl
Leberkäse|🍖|fl|Fleischkäse,Leberkas
Frikadellen|🍔|fl|Fleischpflanzerl,Fleischküchle,Buletten,Fleischlaberl,Frikadelle
Cevapcici|🍢|fl
Burger-Patties|🍔|fl|Burgerpatties,Hamburger Patties,Patties,Burgerfleisch
Lammkeule|🍖|fl|Lammbraten
Lammkoteletts|🍖|fl|Lammkarree,Lammrücken,Lammlachse
Lammhack|🥩|fl|Lammhackfleisch
Kalbfleisch|🥩|fl|Kalbsschnitzel,Kalbsbraten,Kalbsrücken
Wild|🦌|fl|Hirschfleisch,Rehfleisch,Wildgulasch,Hirschgulasch,Rehrücken,Wildschwein,Reh,Hirsch
Nürnberger Würstchen|🌭|fl|Nürnberger,Nürnberger Rostbratwürstchen,Rostbratwürstchen
Thüringer|🌭|fl|Thüringer Rostbratwurst,Thüringer Bratwurst
Weißwürste|🌭|fl|Weißwurst,Weißwürscht
Bockwurst|🌭|fl|Bockwürste
Currywurst|🌭|fl
Merguez|🌭|fl
Salsiccia|🌭|fl|Salsicce,Salsiccie,Salsicca,Salsiccia secca,Italienische Bratwurst,Fenchelwurst
Chorizo|🌭|fl|Chorizo Wurst
Sucuk|🌭|fl|Sucuk Wurst,Knoblauchwurst
Landjäger|🌭|fl|Landjaeger
Cabanossi|🌭|fl|Kabanos,Kabanossi
Minisalami|🌭|fl|Salami Sticks,Mini Salami,Snacksalami
Leberwurst|🌭|fl|Leberwurscht,Kalbsleberwurst
Teewurst|🌭|fl
Mettwurst|🌭|fl|Zwiebelmettwurst,Streichmettwurst
Mett|🥩|fl|Hackepeter,Zwiebelmett,Schweinemett
Blutwurst|🌭|fl|Blunzen,Grützwurst
Lyoner|🌭|fl|Fleischwurst,Gelbwurst,Extrawurst
Bierschinken|🍖|fl
Mortadella|🍖|fl
Jagdwurst|🌭|fl
Salami Milano|🍕|fl|Mailänder Salami,Milano Salami
Salami Napoli|🍕|fl|Napoli Salami
Fenchelsalami|🍕|fl|Finocchiona
Pfeffersalami|🍕|fl
Peperoni-Salami|🍕|fl|Pepperoni,Pepperonisalami,Peperonisalami,Pizzasalami
Nduja|🌶️|fl|N'duja
Bacon|🥓|fl|Frühstücksspeck,Baconscheiben
Pancetta|🥓|fl
Guanciale|🥓|fl
Schinkenwürfel|🥓|fl|Speckwürfel,Baconwürfel,Bacon Würfel
Rohschinken|🥓|fl|Schwarzwälder Schinken,Katenschinken,Rauchschinken
Serrano|🥓|fl|Serranoschinken,Jamón
Parmaschinken|🥓|fl|Prosciutto,Prosciutto crudo,San Daniele
Lachsschinken|🥓|fl
Bresaola|🥩|fl
Coppa|🥓|fl|Capocollo
Roastbeef|🥩|fl|Roastbeef Aufschnitt
Pastrami|🥩|fl
Putenaufschnitt|🍗|fl|Putenbrust Aufschnitt,Hähnchenaufschnitt,Geflügelaufschnitt
Räucherlachs|🐟|fl|Graved Lachs,Stremellachs,Lachs geräuchert
Thunfischsteak|🐟|fl|Thunfisch frisch
Kabeljau|🐟|fl|Kabeljaufilet,Dorsch,Skrei
Seelachs|🐟|fl|Seelachsfilet,Alaska-Seelachs
Forelle|🐟|fl|Forellen,Forellenfilet,Lachsforelle
Räucherforelle|🐟|fl|Geräucherte Forelle
Saibling|🐟|fl|Saiblingfilet
Dorade|🐟|fl|Goldbrasse,Doraden,Dorade Royal
Wolfsbarsch|🐟|fl|Loup de Mer,Branzino
Zander|🐟|fl|Zanderfilet
Rotbarsch|🐟|fl|Rotbarschfilet
Heilbutt|🐟|fl
Pangasius|🐟|fl|Pangasiusfilet
Scholle|🐟|fl|Schollenfilet
Hering|🐟|fl|Heringe,Heringsfilet
Matjes|🐟|fl|Matjesfilet
Bismarckhering|🐟|fl
Rollmops|🐟|fl|Rollmöpse
Makrele|🐟|fl|Makrelen,Räuchermakrele
Riesengarnelen|🦐|fl|King Prawns,Tiger Prawns,Black Tiger
Nordseekrabben|🦐|fl|Krabben,Krabbenfleisch
Miesmuscheln|🦪|fl|Muscheln
Venusmuscheln|🦪|fl|Vongole
Jakobsmuscheln|🦪|fl|Jakobsmuschel
Tintenfisch|🦑|fl|Calamari,Kalmar,Tintenfischringe,Sepia
Oktopus|🐙|fl|Pulpo,Krake
Surimi|🦀|fl|Krebsfleischimitat,Crab Sticks
Lachskaviar|🐟|fl|Kaviar,Forellenkaviar
Fleisch|🥩|fl|Frischfleisch
Grillfleisch|🥩|fl|Grillgut,Grillsachen
Tatar|🥩|fl|Beefsteak Tatar,Tartar
Carpaccio|🥩|fl
Markknochen|🦴|fl|Suppenknochen
Geschnetzeltes|🥩|fl|Schweinegeschnetzeltes,Putengeschnetzeltes,Rindergeschnetzeltes,Züricher Geschnetzeltes
Minutensteaks|🥩|fl|Minutensteak
T-Bone-Steak|🥩|fl|T-Bone,Porterhouse,Tomahawk
Flank Steak|🥩|fl|Flanksteak,Bavette
Short Ribs|🍖|fl|Rinderrippe,Rinderrippen
Brisket|🥩|fl|Rinderbrust
Ochsenbacke|🥩|fl|Ochsenbäckchen,Rinderbäckchen
Sauerbraten|🥩|fl
Rostbraten|🥩|fl|Zwiebelrostbraten
Hackbraten|🍖|fl
Fonduefleisch|🥩|fl|Fondue-Fleisch
Putenkeule|🍗|fl|Putenoberkeule,Putenunterkeule
Kaninchen|🐇|fl|Hase
Lammfleisch|🍖|fl|Lamm,Lammschulter
Leberknödel|🥟|fl|Leberspätzle
Kalbsbratwurst|🌭|fl|Kalbswurst,Weiße Bratwurst
Käsekrainer|🌭|fl|Käsewurst
Debreziner|🌭|fl
Krakauer|🌭|fl
Knacker|🌭|fl|Knackwurst
Regensburger|🌭|fl|Regensburger Wurst
Bierwurst|🌭|fl
Schinkenwurst|🌭|fl
Presssack|🌭|fl|Presskopf,Sülze
Seehecht|🐟|fl|Hake
Felchen|🐟|fl|Bodenseefelchen,Renke,Renken
Kretzer|🐟|fl|Flussbarsch,Egli,Barsch
Aal|🐟|fl|Räucheraal
Sprotten|🐟|fl|Kieler Sprotten
Bückling|🐟|fl|Bücklinge
Hummer|🦞|fl|Languste
Flusskrebse|🦞|fl|Flusskrebsfleisch
Austern|🦪|fl|Auster
Meeresfrüchte|🦐|fl|Frutti di Mare,Meeresfrüchtemischung
# Nudeln, Reis & Vorrat
Nudeln|🍝|vo|Pasta
Spaghetti|🍝|vo|Spaghettini,Vollkornspaghetti
Reis|🍚|vo|Langkornreis,Parboiled Reis
Milchreis|🍚|vo|Milchreis Dessert
Couscous|🍚|vo
Quinoa|🌾|vo
Linsen|🥣|vo|Tellerlinsen,Berglinsen,Gelbe Linsen
Asia-Nudeln|🍜|vo|Mie-Nudeln,Mienudeln,Wok-Nudeln,Eiernudeln
Kartoffelpüree|🥔|vo|Püree,Kartoffelbrei,Püreeflocken
Penne|🍝|vo|Penne Rigate
Fusilli|🍝|vo|Spirelli
Farfalle|🍝|vo
Rigatoni|🍝|vo
Tagliatelle|🍝|vo|Bandnudeln,Fettuccine,Pappardelle
Linguine|🍝|vo
Makkaroni|🍝|vo|Maccheroni,Hörnchennudeln
Lasagneplatten|🍝|vo|Lasagneblätter,Lasagnenudeln
Cannelloni|🍝|vo
Orzo|🍝|vo|Kritharaki,Risoni,Reisnudeln griechisch
Suppennudeln|🍜|vo|Fadennudeln,Buchstabennudeln
Vollkornnudeln|🍝|vo|Vollkornpasta
Glasnudeln|🍜|vo
Reisnudeln|🍜|vo|Reisbandnudeln
Udon|🍜|vo|Udon-Nudeln
Soba|🍜|vo|Sobanudeln
Ramen|🍜|vo|Ramennudeln
Instantnudeln|🍜|vo|Fertignudeln,Yum Yum,Asia Snack
Basmatireis|🍚|vo|Basmati
Jasminreis|🍚|vo|Duftreis
Risottoreis|🍚|vo|Arborio,Carnaroli
Wildreis|🍚|vo
Vollkornreis|🍚|vo|Naturreis
Sushireis|🍣|vo|Sushi-Reis
Kochbeutelreis|🍚|vo|Reis im Kochbeutel
Bulgur|🌾|vo
Hirse|🌾|vo
Buchweizen|🌾|vo
Graupen|🌾|vo|Perlgraupen,Gerstengraupen
Polenta|🌽|vo|Maisgrieß
Rote Linsen|🥣|vo
Belugalinsen|🥣|vo|Schwarze Linsen
Semmelknödel|🥟|vo|Knödel,Serviettenknödel
Kartoffelknödel|🥟|vo|Klöße,Kartoffelklöße,Kartoffelknödel Kochbeutel
Tütensuppe|🍜|vo|Instantsuppe,Fertigsuppe,Suppe Tüte
Croutons|🍞|vo
Reispapier|🥢|vo|Reispapierblätter
Popcornmais|🍿|vo|Popcorn Mais
Orecchiette|🍝|vo
Paccheri|🍝|vo
Bucatini|🍝|vo
Conchiglie|🍝|vo|Muschelnudeln,Nudelmuscheln
Paellareis|🍚|vo|Bomba-Reis
Klebreis|🍚|vo|Sticky Rice
Trockenerbsen|🥣|vo|Schälerbsen,Spalterbsen,Erbsen getrocknet
Amaranth|🌾|vo
Flädle|🥞|vo|Flädlesuppe,Frittaten
# Konserven, Saucen & Öl
Gehackte Tomaten|🥫|ko|Dosentomaten,Stückige Tomaten,Tomaten Dose
Passierte Tomaten|🥫|ko|Passata
Tomatenmark|🥫|ko|Tomatenpüree
Tomatensauce|🥫|ko|Pastasauce,Nudelsauce
Kichererbsen|🥫|ko
Kidneybohnen|🥫|ko|Bohnen,Rote Bohnen
Dosenmais|🌽|ko|Mais Dose
Kokosmilch|🥥|ko|Kokosnussmilch,Kokoscreme
Thunfisch|🐟|ko|Thunfischdose,Thunfisch Dose
Oliven|🫒|ko|Schwarze Oliven,Grüne Oliven,Kalamata
Essiggurken|🥒|ko|Gewürzgurken,Cornichons,Essiggurke,Gewürzgurke,Salzgurken,Salzgurke
Pesto|🌿|ko|Pesto Genovese,Pesto rosso,Basilikumpesto
Olivenöl|🫒|ko|Öl,Natives Olivenöl,Olivenöl extra vergine
Sonnenblumenöl|🌻|ko|Bratöl
Essig|🍶|ko|Weißweinessig,Rotweinessig,Kräuteressig,Branntweinessig
Senf|🌭|ko|Mittelscharfer Senf,Mostrich,Scharfer Senf
Ketchup|🍅|ko|Tomatenketchup,Curryketchup,Curry-Ketchup
Mayonnaise|🥚|ko|Mayo
Sojasauce|🍶|ko|Sojasoße
Currypaste|🍛|ko|Rote Currypaste,Grüne Currypaste,Gelbe Currypaste
Brühe|🍲|ko|Gemüsebrühe,Hühnerbrühe,Brühwürfel,Rinderbrühe,Bouillon,Instantbrühe,Brühpaste,Brühpulver
Geschälte Tomaten|🥫|ko|Pelati,Ganze Tomaten Dose
Weiße Bohnen|🥫|ko|Cannellini,Weiße Riesenbohnen
Schwarze Bohnen|🥫|ko
Baked Beans|🥫|ko|Bohnen in Tomatensauce
Erbsen und Möhren|🥫|ko|Erbsen Möhren
Dosenchampignons|🥫|ko|Champignons Dose,Pilze Dose,Champignons im Glas
Sauerkraut|🥬|ko
Apfelrotkohl|🥫|ko|Rotkohl Glas,Blaukraut Glas,Rotkohl im Glas
Eingelegte Rote Bete|🥫|ko|Rote Bete Glas
Mixed Pickles|🥒|ko
Senfgurken|🥒|ko|Senfgurke
Silberzwiebeln|🧅|ko|Perlzwiebeln
Kapern|🫒|ko|Kapernäpfel
Eingelegte Peperoni|🌶️|ko|Peperoni Glas,Peperoni eingelegt,Pfefferoni,Peperoncini
Jalapeños|🌶️|ko|Jalapeno
Getrocknete Tomaten|🍅|ko|Getrocknete Tomaten in Öl,Sonnengetrocknete Tomaten
Artischockenherzen|🥫|ko
Bambussprossen|🎍|ko
Maronen|🌰|ko|Esskastanien,Kastanien
Ajvar|🌶️|ko
Sardinen|🐟|ko|Ölsardinen
Sardellen|🐟|ko|Anchovis,Sardellenfilets
Corned Beef|🥫|ko
Würstchen im Glas|🌭|ko|Würstchen Glas,Wiener im Glas
Dosenravioli|🥫|ko|Ravioli Dose
Chili con Carne|🌶️|ko
Eintopf|🍲|ko|Erbseneintopf,Linseneintopf,Kartoffeleintopf
Gulaschsuppe|🍲|ko
Tomatensuppe|🍅|ko
Hühnersuppe|🍲|ko|Hühnernudelsuppe,Hühnerbrühe Suppe
Dosenpfirsiche|🍑|ko|Pfirsiche Dose,Pfirsichhälften
Dosenananas|🍍|ko|Ananas Dose,Ananasstücke
Dosenmandarinen|🍊|ko|Mandarinen Dose
Sauerkirschen|🍒|ko|Schattenmorellen,Kirschen im Glas
Preiselbeeren|🍒|ko|Preiselbeeren Glas
Apfelmus|🍎|ko|Apfelmark
Rapsöl|🌼|ko
Sesamöl|🍶|ko|Geröstetes Sesamöl
Kokosöl|🥥|ko|Kokosfett,Palmin
Leinöl|🍶|ko
Balsamico|🍶|ko|Aceto Balsamico,Balsamessig,Balsamicoessig,Balsamico Creme
Apfelessig|🍎|ko
Reisessig|🍶|ko
Süßer Senf|🌭|ko|Weißwurstsenf,Bayerischer Senf
Dijonsenf|🌭|ko|Dijon-Senf
Remoulade|🥫|ko
Aioli|🧄|ko|Knoblauchsauce,Knoblauchdip
Grillsauce|🥫|ko|BBQ-Sauce,Barbecuesauce,Barbecue-Sauce
Teriyakisauce|🥫|ko|Teriyaki
Fischsauce|🐟|ko
Austernsauce|🦪|ko
Hoisinsauce|🥫|ko|Hoisin
Sweet-Chili-Sauce|🌶️|ko|Sweet Chili,Süß-scharfe Chilisauce,Thai Chilisauce
Sriracha|🌶️|ko|Sriracha Sauce
Chilisauce|🌶️|ko|Hot Sauce,Scharfe Sauce,Tabasco
Worcestershiresauce|🥫|ko|Worcestersauce,Worcester,Worcestershire
Maggi|🥫|ko|Maggi Würze,Würzsauce,Flüssigwürze
Erdnusssauce|🥜|ko|Satay-Sauce,Satay
Sambal Oelek|🌶️|ko|Sambal
Harissa|🌶️|ko
Tahini|🥫|ko|Tahin,Sesampaste,Sesammus
Miso|🥫|ko|Misopaste
Wasabi|🌿|ko
Sushi-Ingwer|🍣|ko|Eingelegter Ingwer,Gari
Nori|🍣|ko|Noriblätter,Algenblätter,Sushi Nori
Fond|🥫|ko|Kalbsfond,Fischfond,Wildfond,Gemüsefond
Bratensoße|🥫|ko|Bratensauce,Jus,Soße Pulver
Salatdressing|🥗|ko|Dressing,Salatsauce,Caesar Dressing,Balsamico Dressing
Taco Shells|🌮|ko|Tacoschalen,Taco-Schalen,Tacos
Pomodorini|🍅|ko|Kirschtomaten Dose,Datterini
Bruschetta|🍅|ko|Bruschetta-Aufstrich
Trüffelöl|🍶|ko
Kürbiskernöl|🎃|ko
Walnussöl|🍶|ko
Erdnussöl|🥜|ko
Mirin|🍶|ko
Mango Chutney|🥭|ko|Chutney
Tamarindenpaste|🥫|ko|Tamarinde
Ketjap Manis|🥫|ko|Kecap Manis,Süße Sojasauce
Chipotle|🌶️|ko|Chipotle-Paste,Chipotle in Adobo
Refried Beans|🥫|ko|Bohnenmus
Relish|🥒|ko|Gurkenrelish
Röstzwiebeln|🧅|ko|Röstzwiebel,Crispy Onions
Salatcreme|🥫|ko|Miracel Whip,Miracle Whip
Granatapfelsirup|🍯|ko|Granatapfelmelasse
Tapenade|🫒|ko|Olivenpaste,Oliventapenade
Eingelegte Paprika|🫑|ko|Grillpaprika,Paprika Glas
Spargel im Glas|🌱|ko|Spargel Glas,Dosenspargel
Fruchtcocktail|🍑|ko|Obstsalat Dose
Kompott|🍒|ko|Apfelkompott,Pflaumenkompott
Suppe|🍲|ko|Dosensuppe
# Frühstück & Aufstriche
Müsli|🥣|fr|Früchtemüsli,Schokomüsli,Bircher Müsli
Cornflakes|🥣|fr
Haferflocken|🥣|fr|Zarte Haferflocken,Kernige Haferflocken,Haferflocken zart,Haferflocken kernig
Marmelade|🍓|fr|Konfitüre,Erdbeermarmelade,Aprikosenmarmelade,Kirschmarmelade,Fruchtaufstrich,Gelee
Honig|🍯|fr|Blütenhonig,Waldhonig,Akazienhonig,Rapshonig
Nuss-Nougat-Creme|🍫|fr|Schokocreme,Nougatcreme,Nutella,Schokoaufstrich,Nusscreme
Erdnussbutter|🥜|fr|Erdnussmus
Ahornsirup|🍁|fr
Granola|🥣|fr|Crunchy,Knuspermüsli,Crunchy Müsli
Porridge|🥣|fr|Haferbrei,Overnight Oats,Oatmeal
Cerealien|🥣|fr|Frühstücksflocken,Smacks,Choco Krispies,Cini Minis
Chiasamen|🌱|fr|Chia,Chia Samen
Leinsamen|🌱|fr|Leinsamen geschrotet,Leinsaat
Agavendicksaft|🍯|fr|Agavensirup
Zuckerrübensirup|🍯|fr|Rübensirup,Rübenkraut,Grafschafter
Mandelmus|🥜|fr|Nussmus,Cashewmus,Haselnussmus
Veganer Aufstrich|🌱|fr|Brotaufstrich vegan,Brotaufstrich
Pancake-Mix|🥞|fr|Pancakes,Pfannkuchenmix,Pancakemischung
Puffreis|🍚|fr
# Backen & Gewürze
Mehl|🌾|ba|Weizenmehl
Zucker|🍬|ba|Haushaltszucker,Weißer Zucker
Puderzucker|🍬|ba
Vanillezucker|🍬|ba|Vanillinzucker,Bourbon-Vanillezucker
Backpulver|🧁|ba
Hefe|🍞|ba|Trockenhefe
Salz|🧂|ba|Speisesalz,Jodsalz
Pfeffer|🧂|ba|Schwarzer Pfeffer,Pfefferkörner,Pfeffermühle
Paprikapulver|🌶️|ba|Paprika edelsüß,Paprika rosenscharf,Geräuchertes Paprikapulver
Zimt|🧂|ba|Zimtstangen,Zimtpulver
Oregano|🌿|ba
Currypulver|🍛|ba
Backkakao|🍫|ba|Kakaopulver
Schokotropfen|🍫|ba
Speisestärke|🌾|ba|Stärke,Maisstärke,Mondamin,Kartoffelstärke
Semmelbrösel|🍞|ba|Paniermehl,Panko,Panierbrösel
Gemahlene Mandeln|🥜|ba
Grieß|🌾|ba|Hartweizengrieß,Weichweizengrieß,Semola
Dinkelmehl|🌾|ba
Vollkornmehl|🌾|ba|Weizenvollkornmehl
Roggenmehl|🌾|ba
Brauner Zucker|🍬|ba|Rohrzucker,Rohrohrzucker
Gelierzucker|🍬|ba
Süßstoff|🍬|ba|Süßungsmittel,Stevia,Xylit,Erythrit
Natron|🧂|ba|Kaiser Natron,Backsoda
Meersalz|🧂|ba|Fleur de Sel,Grobes Salz,Salzflocken
Muskatnuss|🧂|ba|Muskat
Kreuzkümmel|🧂|ba|Cumin
Kurkuma|🧂|ba|Kurkumapulver,Gelbwurz
Chiliflocken|🌶️|ba|Chilipulver,Chili gemahlen,Pul Biber
Cayennepfeffer|🌶️|ba|Cayenne
Italienische Kräuter|🌿|ba|Kräuter getrocknet,Pizzagewürz,Pizzakräuter
Kräuter der Provence|🌿|ba
Majoran|🌿|ba
Lorbeerblätter|🌿|ba|Lorbeer,Lorbeerblatt
Nelken|🧂|ba|Gewürznelken
Sternanis|⭐|ba
Kardamom|🧂|ba
Knoblauchpulver|🧄|ba|Knoblauchgranulat
Garam Masala|🧂|ba
Gyros-Gewürz|🧂|ba|Gyrosgewürz,Dönergewürz
Taco-Gewürz|🌮|ba|Tacogewürz,Fajita-Gewürz
Grillgewürz|🧂|ba|Steakgewürz,Grillmischung
Kümmel|🧂|ba
Vanilleschote|🌿|ba|Vanilleschoten,Vanille
Vanilleextrakt|🌿|ba|Vanillearoma,Vanillepaste
Backaroma|🧪|ba|Bittermandelaroma,Rumaroma,Zitronenaroma
Kuvertüre|🍫|ba|Schokoglasur,Kuvertüre Zartbitter
Blockschokolade|🍫|ba|Backschokolade
Mandeln|🥜|ba|Mandelkerne,Ganze Mandeln
Mandelblättchen|🥜|ba|Mandelstifte,Gehobelte Mandeln
Gemahlene Haselnüsse|🌰|ba|Haselnüsse gemahlen
Kokosraspeln|🥥|ba|Kokosflocken
Rosinen|🍇|ba|Sultaninen
Zitronensaft|🍋|ba|Zitronensaftkonzentrat
Puddingpulver|🍮|ba|Vanillepudding Pulver,Puddingpulver Vanille,Paradiescreme
Tortenguss|🍓|ba|Tortenguss klar
Zuckerstreusel|🎉|ba|Streusel,Schokostreusel,Liebesperlen
Lebensmittelfarbe|🎨|ba
Backmischung|🎂|ba|Kuchen Backmischung,Brotbackmischung
Muffinförmchen|🧁|ba|Muffinformen,Papierförmchen
Marzipan|🍬|ba|Marzipanrohmasse
Gelatine|🍮|ba|Blattgelatine
Agar-Agar|🌿|ba|Agar
Soßenbinder|🥄|ba|Saucenbinder,Mehlschwitze
Sesam|🌱|ba|Sesamsamen
Pinienkerne|🌲|ba
Sonnenblumenkerne|🌻|ba
Kürbiskerne|🎃|ba
Mohn|🌱|ba|Blaumohn,Mohnfüllung
Pizzamehl|🌾|ba|Pastamehl
Löffelbiskuits|🍪|ba|Savoiardi,Biskotten
Kokosblütenzucker|🍬|ba
Hagelzucker|🍬|ba
Kräutersalz|🧂|ba
Zwiebelpulver|🧅|ba|Zwiebelgranulat
Würzmischung|🧂|ba|Fix,Maggi Fix,Knorr Fix,Fixtüte,Fix-Tüte
Wacholderbeeren|🫐|ba|Wacholder
Piment|🧂|ba
Safran|🧂|ba
Sumach|🧂|ba|Sumac
Za'atar|🧂|ba|Zaatar,Zatar
Ras el Hanout|🧂|ba
Lebkuchengewürz|🧂|ba|Spekulatiusgewürz
Sahnesteif|🍰|ba|Sahnefestiger
Backoblaten|🍪|ba|Oblaten
Zitronat|🍋|ba|Orangeat
Fondant|🎂|ba|Rollfondant
Limettensaft|🍋|ba
Gewürze|🧂|ba|Gewürzmischung
# Süßes & Snacks
Schokolade|🍫|su|Zartbitterschokolade,Vollmilchschokolade,Milka,Ritter Sport,Tafel Schokolade
Kekse|🍪|su|Plätzchen,Cookies,Butterkekse,Leibniz,Schokokekse,Oreo,Prinzenrolle,Doppelkekse
Gummibärchen|🍬|su|Fruchtgummi,Haribo,Goldbären
Chips|🥔|su|Kartoffelchips,Paprikachips,Pringles,Crunchips
Salzstangen|🥨|su|Salzstangerl,Salzstängel
Nüsse|🥜|su|Nussmischung,Nusskernmischung
Popcorn|🍿|su|Kinopopcorn,Süßes Popcorn
Cracker|🍘|su|Ritz,TUC
Müsliriegel|🍫|su|Riegel
Bonbons|🍬|su
Trockenobst|🍇|su|Getrocknete Früchte,Getrocknete Aprikosen,Getrocknete Mango,Dörrobst
Pralinen|🍫|su|Merci,Rocher,Schokotrüffel,Trüffelpralinen
Kinderschokolade|🍫|su|Kinder Riegel,Kinder Country
Schokoriegel|🍫|su|Snickers,Mars,Twix,Bounty,KitKat
Schokolinsen|🍫|su|Smarties,M&Ms
Waffeln|🧇|su|Waffelröllchen,Manner,Eiswaffeln
Lakritz|🍬|su|Lakritze,Lakritzschnecken
Kaugummi|🍬|su|Kaugummis,Chewing Gum,Orbit
Pfefferminz|🍬|su|Tic Tac,Minzbonbons,Pfefferminzbonbons
Marshmallows|🍡|su
Tortilla-Chips|🌽|su|Nachos,Tortillachips,Doritos
Salsa-Dip|🌶️|su|Salsa,Tortilla Dip,Salsasauce,Käsedip,Dip
Salzbrezeln|🥨|su|Snackbrezeln,Salzbrezel
Erdnussflips|🥜|su|Flips,Erdnusslocken
Grissini|🥖|su|Grissinis
Studentenfutter|🥜|su|Nuss-Frucht-Mix,Trail Mix
Erdnüsse|🥜|su|Gesalzene Erdnüsse,Erdnusskerne
Cashews|🥜|su|Cashewkerne,Cashewnüsse
Pistazien|🥜|su
Walnüsse|🥜|su|Walnusskerne,Walnuss
Haselnüsse|🌰|su|Haselnusskerne,Haselnuss
Proteinriegel|🍫|su|Eiweißriegel
Reiswaffeln|🍘|su|Reiscracker,Maiswaffeln
Beef Jerky|🥩|su|Jerky,Trockenfleisch
Lebkuchen|🍪|su|Elisenlebkuchen
Spekulatius|🍪|su
Dominosteine|🍫|su
Amarettini|🍪|su|Cantuccini
Weiße Schokolade|🍫|su
Nougat|🍫|su
Schokoküsse|🍫|su|Schaumküsse,Schokokuss
Saure Gummis|🍬|su|Saure Schlangen,Sauerkram
Weingummi|🍬|su|Weingummis
Karamell|🍬|su|Karamellbonbons,Toffee
Lutscher|🍭|su|Lollis,Lolli
Käsecracker|🧀|su|Käsegebäck,Käsestangen
Gebrannte Mandeln|🥜|su
Bananenchips|🍌|su
Brotchips|🍞|su|Bruschettini
Taralli|🥨|su
Mozartkugeln|🍫|su
Zimtsterne|⭐|su
Printen|🍪|su|Aachener Printen
Pfeffernüsse|🍪|su
Schokoweihnachtsmann|🍫|su|Schokonikolaus,Schoko-Nikolaus,Schokoladenweihnachtsmann
Osterhase|🐰|su|Schokohase,Schoko-Osterhase,Goldhase
Ostereier|🥚|su|Schokoeier
Baklava|🍯|su
Halva|🍬|su|Helva,Halwa
Mochi|🍡|su
Papadam|🫓|su|Papadums,Poppadoms
Wasabi-Erbsen|🌶️|su|Wasabinüsse
Snacks|🍿|su|Knabberzeug,Knabbereien
Süßigkeiten|🍬|su|Naschzeug,Süßkram,Süßes
# Kaffee & Tee
Kaffee|☕|kt|Kaffeepulver,Filterkaffee
Kaffeebohnen|☕|kt
Kaffeepads|☕|kt|Senseo
Kaffeefilter|☕|kt|Filtertüten
Tee|🫖|kt|Teebeutel
Grüner Tee|🍵|kt|Grüntee,Sencha
Kakao|☕|kt|Trinkschokolade,Kaba,Nesquik,Kakaogetränk
Espresso|☕|kt|Espressobohnen,Espresso gemahlen
Kaffeekapseln|☕|kt|Kapseln,Nespresso,Tassimo,Dolce Gusto
Instantkaffee|☕|kt|Löslicher Kaffee,Nescafé,Instant Kaffee
Schwarzer Tee|🫖|kt|Schwarztee,Earl Grey,Assam,Darjeeling
Früchtetee|🫖|kt
Pfefferminztee|🫖|kt|Minztee
Kamillentee|🫖|kt|Kamille
Kräutertee|🫖|kt
Ingwertee|🫖|kt
Rooibostee|🫖|kt|Rooibos,Rotbuschtee
Chai|🫖|kt|Chai Latte
Mate-Tee|🧉|kt|Yerba Mate
Matcha|🍵|kt|Matchapulver
Kaffeesahne|🥛|kt|Kaffeemilch,Kondensmilch,Dosenmilch,Bärenmarke
Kaffeesirup|🍯|kt|Karamellsirup,Vanillesirup
Entkoffeinierter Kaffee|☕|kt|Koffeinfrei,Decaf,Kaffee entkoffeiniert
Getreidekaffee|☕|kt|Caro,Malzkaffee
Kandiszucker|🍬|kt|Kandis
Würfelzucker|🍬|kt|Zuckerwürfel
Kaffeeweißer|🥛|kt|Coffee Mate
Loser Tee|🫖|kt|Teeblätter
# Getränke
Wasser|💧|ge|Mineralwasser,Sprudel,Stilles Wasser,Sprudelwasser,Medium,Wasser still,Wasser medium,Kasten Wasser
Apfelsaft|🧃|ge|Saft
Orangensaft|🧃|ge|O-Saft
Cola|🥤|ge|Coca-Cola,Coke,Pepsi
Limonade|🥤|ge|Limo
Eistee|🧋|ge|Ice Tea,Icetea
Energydrink|🥤|ge|Red Bull,Monster,Energy
Tonic Water|🥤|ge|Tonic
Bier|🍺|ge|Kasten Bier
Alkoholfreies Bier|🍺|ge|Bier alkoholfrei,Alkoholfreies Weizen,Alkoholfreies Weißbier
Rotwein|🍷|ge|Merlot,Primitivo,Chianti,Spätburgunder,Cabernet Sauvignon,Rioja,Trollinger,Lemberger,Dornfelder
Weißwein|🥂|ge|Riesling,Grauburgunder,Weißburgunder,Sauvignon Blanc,Chardonnay,Müller-Thurgau,Silvaner
Rosé|🍷|ge|Roséwein,Rosé-Wein,Weißherbst
Sekt|🍾|ge|Crémant
Gin|🍸|ge|Spirituosen
Apfelschorle|🧃|ge|Apfelsaftschorle
Multivitaminsaft|🧃|ge|ACE-Saft,Multi-Vitamin-Saft
Traubensaft|🍇|ge|Roter Traubensaft
Kirschsaft|🍒|ge|Sauerkirschsaft
Tomatensaft|🍅|ge
Smoothie|🥤|ge|Smoothies
Cola Zero|🥤|ge|Coke Zero,Cola light,Pepsi Max,Zuckerfreie Cola
Spezi|🥤|ge|Cola-Mix,Mezzo Mix
Orangenlimonade|🥤|ge|Fanta,Orangenlimo
Zitronenlimonade|🍋|ge|Sprite,Zitronenlimo,7up
Ginger Ale|🥤|ge
Ginger Beer|🥤|ge
Bitter Lemon|🍋|ge
Club-Mate|🧉|ge|Mate,Mate Limo
Kombucha|🍵|ge
Sirup|🧃|ge|Holundersirup,Himbeersirup,Holunderblütensirup
Isodrink|🥤|ge|Sportgetränk,Isotonisches Getränk,Iso
Helles|🍺|ge|Helles Bier,Lagerbier
Pils|🍺|ge|Pilsener,Pilsner
Weißbier|🍺|ge|Weizen,Weizenbier,Hefeweizen,Hefeweißbier
Radler|🍺|ge|Alsterwasser
Malzbier|🍺|ge|Malztrunk
Cider|🍏|ge|Apfelwein,Most,Äppler
Wein|🍷|ge|Flasche Wein
Prosecco|🥂|ge|Frizzante
Champagner|🍾|ge|Champagne
Glühwein|🍷|ge
Sangria|🍷|ge
Federweißer|🍷|ge|Neuer Wein,Sturm
Aperol|🍹|ge|Aperol Spritz,Spritz
Rum|🥃|ge|Brauner Rum,Weißer Rum
Wodka|🥃|ge|Vodka
Whisky|🥃|ge|Whiskey,Bourbon,Scotch
Tequila|🥃|ge|Mezcal
Cognac|🥃|ge|Weinbrand,Brandy
Ouzo|🥃|ge|Raki
Likör|🍸|ge|Baileys,Eierlikör,Amaretto
Limoncello|🍋|ge
Schnaps|🥃|ge|Obstler,Kirschwasser,Enzian,Obstbrand
Kräuterlikör|🥃|ge|Jägermeister
Kokoswasser|🥥|ge
Kräuterlimonade|🥤|ge|Almdudler
Fassbrause|🍺|ge
Dunkles|🍺|ge|Dunkles Bier,Dunkelbier
Bockbier|🍺|ge|Bock,Starkbier
Kellerbier|🍺|ge|Zwickel,Zwickelbier
IPA|🍺|ge|India Pale Ale
Hugo|🍹|ge|Hugo Spritz
Lillet|🍷|ge
Campari|🍹|ge
Martini|🍸|ge|Wermut,Vermouth
Lambrusco|🍷|ge
Cava|🥂|ge
Sherry|🍷|ge|Portwein
Grappa|🥃|ge
Punsch|🍹|ge|Kinderpunsch
Weinschorle|🥂|ge|Weißweinschorle,Rotweinschorle
Getränke|🥤|ge
# Drogerie & Hygiene
Toilettenpapier|🧻|dr|Klopapier
Taschentücher|🤧|dr|Tempos,Tempo,Kleenex,Papiertaschentücher
Zahnpasta|🪥|dr|Zahncreme
Zahnbürste|🪥|dr
Zahnseide|🪥|dr
Mundspülung|🪥|dr|Mundwasser
Duschgel|🧴|dr|Duschbad,Duschöl
Shampoo|🧴|dr|Haarshampoo
Spülung|🧴|dr|Conditioner,Haarspülung
Deo|🧴|dr|Deodorant,Deoroller,Deospray,Antitranspirant
Seife|🧼|dr|Handseife,Flüssigseife
Bodylotion|🧴|dr|Körpercreme,Lotion
Handcreme|🧴|dr
Gesichtscreme|🧴|dr|Feuchtigkeitscreme,Tagescreme
Sonnencreme|🧴|dr|Sonnenschutz,Sonnenspray,Sonnenlotion,Sonnenmilch
Rasierer|🪒|dr|Einwegrasierer,Nassrasierer
Rasierschaum|🧴|dr|Rasiergel
Wattepads|⚪|dr|Abschminkpads
Tampons|🌸|dr
Binden|🌸|dr
Pflaster|🩹|dr|Blasenpflaster,Wundpflaster
Schmerztabletten|💊|dr|Ibuprofen,Paracetamol,Kopfschmerztabletten,Aspirin
Vitamine|💊|dr|Vitamin D,Vitamin C,Vitamin B12,Zink,Eisentabletten,Multivitamin
Haargummis|🎀|dr
Make-up-Entferner|🧴|dr|Mizellenwasser
Feuchttücher|🧻|dr
Feuchtes Toilettenpapier|🧻|dr|Feuchtes Klopapier
Aufsteckbürsten|🪥|dr|Zahnbürstenköpfe,Ersatzbürsten,Bürstenköpfe
Interdentalbürsten|🪥|dr|Interdentalbürstchen,Zahnzwischenraumbürsten
Haarkur|🧴|dr|Haarmaske
Haarspray|🧴|dr
Haargel|🧴|dr|Haarwachs,Stylinggel
Trockenshampoo|🧴|dr
Haarfarbe|🎨|dr|Haartönung,Tönung
Haarbürste|💇|dr|Kamm
Haarspangen|💇|dr|Haarklammern,Bobby Pins
Serum|🧴|dr|Gesichtsserum,Hyaluron Serum
Gesichtsreinigung|🧴|dr|Reinigungsgel,Waschgel,Gesichtswasser
Gesichtsmaske|🧖|dr|Tuchmaske
Fußcreme|🦶|dr
Badezusatz|🛁|dr|Badesalz,Schaumbad,Badekugel
After Sun|🧴|dr|Aftersun
Lippenpflege|💄|dr|Labello,Lippenbalsam
Rasierklingen|🪒|dr|Klingen,Ersatzklingen
Aftershave|🧴|dr|After Shave,Rasierwasser
Wattestäbchen|🧻|dr|Ohrenstäbchen,Q-Tips
Make-up|💄|dr|Foundation,Makeup,Concealer
Mascara|💄|dr|Wimperntusche
Lippenstift|💄|dr
Nagellack|💅|dr
Nagellackentferner|💅|dr
Parfüm|🌸|dr|Eau de Toilette,Eau de Parfum
Slipeinlagen|🌸|dr|Slipeinlage
Kondome|❤️|dr|Kondom
Ohrstöpsel|💤|dr|Oropax,Ohropax
Nasenspray|💊|dr
Halstabletten|💊|dr|Lutschtabletten,Halsschmerztabletten
Hustensaft|💊|dr|Hustenbonbons,Hustensirup
Augentropfen|💊|dr
Magnesium|💊|dr|Magnesiumtabletten
Desinfektionsmittel|🧴|dr|Händedesinfektion,Desinfektionsspray,Desinfektionstücher
Kontaktlinsen|👁️|dr|Tageslinsen,Monatslinsen
Kontaktlinsenmittel|👁️|dr|Kombilösung,Linsenreiniger
Mückenspray|🦟|dr|Autan,Insektenschutz,Mückenschutz
Windeln|👶|dr|Pampers,Babywindeln,Höschenwindeln
Babybrei|🍼|dr|Babynahrung,Gläschen,Babygläschen,Quetschies
Milchpulver|🍼|dr|Babymilch,Pre-Milch,Säuglingsnahrung,Folgemilch
Schnuller|🍼|dr|Nuckel
Wundschutzcreme|🧴|dr|Babycreme
Augencreme|🧴|dr
Nachtcreme|🧴|dr
Peeling|🧴|dr|Körperpeeling,Gesichtspeeling
Abschminktücher|🧻|dr
Bartöl|🧴|dr|Bartpflege,Bartbalsam
Haarentfernung|🪒|dr|Enthaarungscreme,Wachsstreifen
Pinzette|💅|dr
Nagelfeile|💅|dr
Nagelschere|✂️|dr
Menstruationstasse|🌸|dr|Menstruationscup
Gleitgel|❤️|dr|Gleitmittel
Schwangerschaftstest|🩺|dr
Fieberthermometer|🌡️|dr|Thermometer
Verband|🩹|dr|Mullbinde,Verbandszeug
Wunddesinfektion|🩹|dr|Wundspray,Jod
Erkältungsmittel|💊|dr|Erkältungstabletten,Grippemittel
Magentabletten|💊|dr|Magenmittel
Allergietabletten|💊|dr|Antihistaminikum,Heuschnupfentabletten
Omega-3|💊|dr|Fischöl
Proteinpulver|💪|dr|Eiweißpulver,Whey
Babyöl|🍼|dr
Fläschchen|🍼|dr|Babyflasche,Babyflaschen
Stilleinlagen|🍼|dr
Waschlappen|🧽|dr
Kosmetiktücher|🤧|dr|Kosmetiktuch
Brillenputztücher|👓|dr|Brillenreiniger
# Haushalt & Putzen
Spülmittel|🧽|ha|Geschirrspülmittel,Pril,Spüli,Fairy,Handspülmittel
Spülmaschinentabs|🍽️|ha|Tabs,Geschirrspültabs,Finish,Spülmaschinentabletten,Somat
Waschmittel|🧺|ha|Flüssigwaschmittel,Waschpulver,Colorwaschmittel,Persil,Ariel,Vollwaschmittel,Waschmittel Pods,Waschtabs,Waschmitteltabs
Weichspüler|🧺|ha|Lenor
Müllbeutel|🗑️|ha|Mülltüten,Müllsäcke
Küchenrolle|🧻|ha|Küchenpapier,Zewa,Küchentücher,Haushaltsrolle,Küchenrollen
Alufolie|📦|ha
Frischhaltefolie|📦|ha
Backpapier|📦|ha
Gefrierbeutel|📦|ha|Zipbeutel,Brotbeutel
Schwämme|🧽|ha|Schwamm,Spülschwämme
Allzweckreiniger|🧴|ha|Reiniger,Putzmittel,Putzzeug
Glasreiniger|🪟|ha
WC-Reiniger|🚽|ha
Badreiniger|🛁|ha
Entkalker|🧴|ha|Kalkreiniger,Entkalkungstabs,Kaffeemaschinenentkalker
Batterien|🔋|ha|AA,AAA,Batterie,Knopfzellen
Glühbirne|💡|ha|Leuchtmittel,LED-Lampe,Glühbirnen,LED Birne
Kerzen|🕯️|ha|Kerze,Duftkerzen,Stumpenkerzen
Servietten|🧻|ha
Streichhölzer|🔥|ha
Grillkohle|🔥|ha|Holzkohle,Briketts,Grillbriketts
Blumenerde|🪴|ha|Erde
Klarspüler|🍽️|ha
Spülmaschinensalz|🧂|ha|Regeneriersalz
Feinwaschmittel|🧺|ha|Wollwaschmittel,Perwoll
Fleckenentferner|🧴|ha|Vanish,Gallseife
Biomüllbeutel|🌱|ha|Biobeutel,Kompostbeutel
Spültücher|🧽|ha|Spültuch,Schwammtücher
Mikrofasertücher|🧽|ha|Putztücher,Mikrofasertuch,Putzlappen
Spülbürste|🧽|ha
Geschirrtücher|🧺|ha|Geschirrtuch,Trockentücher
WC-Steine|🚽|ha|WC-Duftspüler,Duftsteine,WC Stein
Backofenreiniger|🧴|ha
Bodenreiniger|🧴|ha|Wischmittel
Abflussreiniger|🧴|ha|Rohrreiniger,Rohrfrei,Abflussfrei
Gummihandschuhe|🧤|ha|Putzhandschuhe,Haushaltshandschuhe
Teelichter|🕯️|ha|Teelicht
Feuerzeug|🔥|ha|Feuerzeuge
Grillanzünder|🔥|ha|Anzünder,Kaminanzünder,Anzündwürfel
Pflanzendünger|🌱|ha|Dünger,Blumendünger
Klebeband|📦|ha|Tesa,Tesafilm,Paketband
Staubsaugerbeutel|🧹|ha
Raumduft|🌸|ha|Raumspray,Lufterfrischer,Duftstäbchen
Schuhcreme|👞|ha|Schuhpflege
Pappteller|🍽️|ha|Einwegteller
Becher|🥤|ha|Pappbecher,Plastikbecher,Einwegbecher
Strohhalme|🥤|ha|Trinkhalme
Holzspieße|🍢|ha|Schaschlikspieße,Zahnstocher
Wäscheklammern|🧷|ha
Stahlwolle|🧽|ha|Topfreiniger,Edelstahlschwamm
Besen|🧹|ha|Kehrschaufel,Handfeger
Wischmopp|🧹|ha|Mopp,Bodenwischer,Wischbezug
Eimer|🪣|ha|Putzeimer
Staubtücher|🧽|ha|Staubwedel
Schimmelentferner|🧴|ha|Schimmelspray
Edelstahlreiniger|🧴|ha
Möbelpolitur|🧴|ha|Holzpflege
Spülmaschinenreiniger|🍽️|ha|Maschinenpfleger,Spülmaschinenpfleger
Waschmaschinenreiniger|🧺|ha|Hygienespüler
Farbfangtücher|🧺|ha|Entfärbetücher,Color Catcher
Verlängerungskabel|🔌|ha|Mehrfachsteckdose,Steckdosenleiste
Ladekabel|🔌|ha|USB-Kabel,Handyladekabel
Sekundenkleber|🧴|ha|Kleber,Alleskleber,Klebstoff
Schrauben|🔩|ha|Dübel,Nägel
Frischhaltedosen|📦|ha|Gefrierdosen,Vorratsdosen,Tupperdosen
Wasserfilter|💧|ha|Filterkartuschen,Brita
Mottenschutz|🦋|ha|Mottenpapier
Insektenspray|🪰|ha|Fliegenspray,Fliegenfalle,Fliegenfänger,Ameisenköder
Brennholz|🪵|ha|Kaminholz,Holz
Streusalz|🧂|ha|Auftausalz,Splitt
Eiskratzer|🧊|ha|Enteiserspray,Scheibenenteiser
Frostschutz|🚗|ha|Scheibenwaschwasser,Scheibenfrostschutz
Blumentopf|🪴|ha|Übertopf,Pflanztopf
Saatgut|🌱|ha|Samen,Blumensamen,Kräutersamen,Rasensamen
Butterbrotpapier|🧻|ha|Butterbrotbeutel
Einweghandschuhe|🧤|ha|Nitrilhandschuhe
Grillschalen|🔥|ha|Aluschalen,Grillschale
Lichterkette|💡|ha
# Tierbedarf
Katzenfutter|🐈|ti|Nassfutter Katze,Trockenfutter Katze,Katzennassfutter
Katzenstreu|🐈|ti
Hundefutter|🐕|ti|Nassfutter Hund,Trockenfutter Hund
Leckerlis|🦴|ti|Hundeleckerli,Katzenleckerli,Dreamies,Katzensnacks
Kauknochen|🦴|ti|Kauartikel,Kaustangen
Kotbeutel|🐕|ti|Hundekotbeutel,Gassibeutel
Vogelfutter|🐦|ti|Meisenknödel,Vogelsamen
Fischfutter|🐠|ti
Nagerfutter|🐹|ti|Hamsterfutter,Kaninchenfutter,Meerschweinchenfutter
Heu|🌾|ti|Stroh
Katzenmilch|🐈|ti
Katzengras|🌱|ti
Flohmittel|🐾|ti|Zeckenmittel,Spot-on,Flohhalsband
Einstreu|🐹|ti|Kleintierstreu,Hobelspäne
# Tiefkühl
Pizza|🍕|tk|Tiefkühlpizza
Pommes|🍟|tk|Pommes frites
Eis|🍨|tk|Eiscreme,Speiseeis
TK-Gemüse|🥦|tk|Gemüsemischung
TK-Beeren|🫐|tk|Tiefkühlbeeren,Beerenmischung
Fischstäbchen|🐟|tk
TK-Kräuter|🌿|tk|Tiefkühlkräuter
Eiswürfel|🧊|tk|Crushed Ice
Lasagne|🍝|tk|Fertiggericht
Kroketten|🥔|tk|Krokette
Wedges|🥔|tk|Kartoffelecken,Potato Wedges
Rösti|🥔|tk|Röstiecken,Kartoffelrösti
Eis am Stiel|🍦|tk|Magnum,Stieleis,Eis Stiel
TK-Erbsen|🌱|tk|Erbsen,Erbsen TK
TK-Spinat|🥬|tk|Rahmspinat,Spinat TK,Blattspinat TK
Gemüsepfanne|🥘|tk|Pfannengemüse,Wokgemüse
Backfisch|🐟|tk|Schlemmerfilet,Fisch paniert
Chicken Nuggets|🍗|tk|Hähnchen-Nuggets,Nuggets
Cordon bleu|🍖|tk
Frühlingsrollen|🥢|tk|Mini-Frühlingsrollen
Dumplings|🥟|tk|Gyoza,Teigtaschen,Wan Tan
Edamame|🌱|tk
Falafel|🧆|tk
Käsespätzle|🧀|tk|Kässpatzen,Kässpätzle,Käsespatzen
Kaiserschmarrn|🥞|tk
Germknödel|🥟|tk|Dampfnudeln
Flammkuchen|🍕|tk
Pizzabaguette|🥖|tk|Baguette Pizza
Pizzabrötchen|🍕|tk|Pizza Snacks
Apfelstrudel|🥧|tk|Strudel
Börek|🥟|tk|Börek Teigtaschen,Burek
Gemüsebratlinge|🌱|tk|Veggie-Bratlinge,Gemüse-Bratlinge
Mozzarella-Sticks|🧀|tk|Käsesticks
Kartoffelpuffer|🥔|tk|Reibekuchen,Reiberdatschi,Kartoffelpfannkuchen
TK-Brokkoli|🥦|tk
TK-Mango|🥭|tk
Sorbet|🍧|tk
Eistorte|🍰|tk
Lahmacun|🍕|tk
Bami Goreng|🍜|tk|Nasi Goreng
Tiefkühlkost|🧊|tk|Tiefkühlware,TK-Ware
# Sonstiges
Blumen|💐|so|Blumenstrauß
Geschenk|🎁|so
Zeitschrift|📰|so
Pfandflaschen|♻️|so|Pfand,Leergut
Briefmarken|✉️|so
Geschenkpapier|🎁|so|Geschenkband
Glückwunschkarte|💌|so|Geburtstagskarte,Karte,Grußkarte
Zeitung|📰|so|Tageszeitung
Luftballons|🎈|so|Luftballon
Druckerpapier|📄|so|Kopierpapier,Papier A4
Stifte|✏️|so|Kugelschreiber,Bleistifte,Kuli
Druckerpatronen|🖨️|so|Toner,Druckertinte
Briefumschläge|✉️|so|Umschläge,Kuverts
Notizblock|📝|so|Post-its,Haftnotizen,Notizzettel
Kalender|📅|so|Wandkalender,Taschenkalender
Gutschein|🎁|so|Geschenkgutschein
Socken|🧦|so|Strümpfe,Strumpfhose
Unterwäsche|🩲|so|Unterhosen,Boxershorts
Einkaufstüten|🛍️|so|Tragetaschen,Einkaufstasche
Adventskalender|📅|so
Weihnachtsbaum|🎄|so|Christbaum,Tannenbaum
Wunderkerzen|✨|so|Sternspritzer
Feuerwerk|🎆|so|Raketen,Böller,Silvesterfeuerwerk
Luftschlangen|🎉|so
Konfetti|🎉|so
Geburtstagskerzen|🕯️|so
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
  ['teig', 'ku', '🥐'], ['nuss', 'su', '🥜'], ['salami', 'fl', '🍕'], ['spray', 'dr', '🧴'],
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

export const CATALOG = RAW.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((line) => {
  const [name, emoji, cat, aliases = ''] = line.split('|');
  return {
    name, emoji, category: C[cat] || 'sonstiges', key: norm(name),
    aliases: aliases ? aliases.split(',').map((a) => norm(a)).filter(Boolean) : [],
  };
});
const BY_KEY = new Map(CATALOG.map((it) => [it.key, it]));
const BY_ALIAS = new Map();
for (const it of CATALOG) for (const a of it.aliases) if (!BY_ALIAS.has(a)) BY_ALIAS.set(a, it);
// Kurze Begriffe, die als Wortende in die Irre führen ("Schweinekamm" ist kein Kamm, "Goldhase" kein Kaninchen)
const NO_SUFFIX = new Set(['kraut', 'mate', 'kamm', 'kapseln', 'rose', 'samen', 'hase', 'holz', 'medium', 'karte']);
const SUFFIX_LIST = [
  ...CATALOG.flatMap((it) => [it.key, ...it.aliases].filter((k) => !k.includes(' ') && k.length >= 4 && !NO_SUFFIX.has(k)).map((k) => ({ suffix: k, category: it.category, emoji: it.emoji }))),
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
// Zutaten-Abteilungen: steht so ein Wort hinter einem Produkt, ist es meist nur die Sorte ("Pizza Salami")
const INGREDIENT = new Set(['obst-gemuese', 'fleisch', 'backen', 'konserven']);

export function resolveItem(name, overrides = new Map()) {
  const key = norm(name);
  const own = overrides.get(key);
  if (own) return { name, emoji: own.emoji, category: own.category, known: true };
  const exact = BY_KEY.get(key) || BY_ALIAS.get(key);
  if (exact) return { name, emoji: exact.emoji, category: exact.category, known: true };
  const words = key.split(' ');
  if (words.includes('tk') || key.startsWith('tiefkuhl')) return { name, emoji: '🧊', category: 'tk', known: false };
  const lookup = (k) => overrides.get(k) || BY_KEY.get(k) || BY_ALIAS.get(k);
  const guess = (it) => ({ name, emoji: it.emoji, category: it.category, known: false });
  const ending = (word) => SUFFIX_LIST.find((s) => word.length >= s.suffix.length && word.endsWith(s.suffix));
  // Ende des Namens: "Bio Vollmilch" → "vollmilch"
  let tail = null;
  for (let i = 1; i < words.length && !tail; i++) tail = lookup(words.slice(i).join(' '));
  // Erstes bekanntes Wort: "Katzenfutter Huhn" → "katzenfutter"
  let head = null;
  for (const word of words.slice(0, -1)) {
    head = lookup(word);
    if (head) break;
  }
  // Produkt vor der Sorte: "Pizza Salami", "Joghurt Erdbeere", "Katzenfutter Lachs"
  if (tail && head && head !== tail && INGREDIENT.has(tail.category) && !INGREDIENT.has(head.category)) return guess(head);
  if (tail) return guess(tail);
  if (head) {
    // "Apfel Schorle", "Paprika Pulver": die Endung des letzten Wortes sagt mehr als die Zutat davor
    const last = ending(words[words.length - 1]);
    if (last && (head.category === 'obst-gemuese' || head.category === 'fleisch') && last.category !== head.category) return guess(last);
    return guess(head);
  }
  // Wortendungen, vom letzten Wort nach vorne: "Erdbeerjoghurt" → "joghurt"
  for (const word of [...words].reverse()) {
    const hit = ending(word);
    if (hit) return guess(hit);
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
