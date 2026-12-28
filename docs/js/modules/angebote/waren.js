// Warenkunde: Aus „Arla Buko Natur“ wird Frischkäse, aus „Delverde Pasta“ werden Nudeln, Spaghetti, Penne …
// Rein und ohne Oberfläche: Die App und der Hintergrund-Job (worker/src/prospekt.mjs) nutzen dieselben Regeln.
import { CATALOG, CATEGORY_BY_ID, norm, resolveItem } from '../shopping/catalog.js';

// Muster => Grundartikel (der erste landet auf der Einkaufsliste) @Abteilung. Die erste passende Zeile gewinnt.
// Geprüft wird der Name in Kleinbuchstaben ohne Umlaute und Satzzeichen („Hähnchen-Brust“ → „hahnchen brust“).
const RULES = `
kartoffel.*raclette|raclette.*kartoffel => Kartoffeln
(beer|bar) style => Erdnüsse,Nüsse,Knabbermix
oro di parma => Gehackte Tomaten,Passierte Tomaten,Geschälte Tomaten,Tomatenmark
krauter ?butter|krauter tube => Kräuterbutter
zitronen ?saft => Zitronensaft
sushi ?reis => Sushireis,Reis
edamame => Edamame
berliner(?! (kindl|pils|luft))|krapfen => Berliner
donut|crodot => Donuts
schoko ?croissant|pistazien ?croissant => Schokocroissants,Croissants
croissant(?!.*teig) => Croissants
laugen ?(stange|brezel|ecke|brotchen|geback|knoten)|butter ?brezel => Laugenbrezeln,Laugenstangen
pudding ?brezel|pastel de nata|quark ?(ballchen|tasche)|nussecke => Plunder,Quarktaschen
sheba|felix|whiskas|katzen(nahrung|nassfutter|futter|snack)|dreamies|perfect fit|kitekat|gourmet gold => Katzenfutter
katzenstreu|catsan|biokats => Katzenstreu
hunde(futter|nahrung|snack)|pedigree|cesar|frolic|rinti|chappi => Hundefutter
dentastix|kausnack|leckerli => Leckerlis

spee|persil|ariel|weisser riese|sunil|coral|perwoll|waschmittel|megaperls|color gel|vollwaschmittel|dash|lenor all in => Waschmittel
weichspuler|lenor|vernel|kuschelweich|softlan => Weichspüler
somat|\\bfinish\\b.*(tab|cap|power|quantum|ultimate|all in|spul)|fairy.*(tabs|caps|all in|platinum)|spulmaschinen ?tabs|geschirr ?reiniger ?tabs => Spülmaschinentabs
klarspuler => Klarspüler
fairy|pril|palmolive ultra|spulmittel|frosch.*(spul|geschirr) => Spülmittel
wc ?(frisch|reiniger|ente|stein)|bref|domestos|toilettenreiniger => WC-Reiniger
meister proper|allzweckreiniger|frosch|der general|ajax|sagrotan.*reiniger => Allzweckreiniger
antikal|bad ?reiniger => Badreiniger
glas ?reiniger|sidolin => Glasreiniger
swirl.*(mull|beutel)|mullbeutel => Müllbeutel
zewa|kuchen(rolle|tucher)|haushaltstucher|bounty (kuchen|haushalt)|plenty => Küchenrolle
alufolie|toppits.*alu => Alufolie
frischhaltefolie => Frischhaltefolie
backpapier => Backpapier
gefrierbeutel|toppits => Gefrierbeutel
teelicht => Teelichter
kerze => Kerzen
servietten => Servietten
grillkohle|briketts => Grillkohle
batterie|duracell|varta => Batterien
swiffer|staubtuch|vileda => Staubtücher

feuchtes toilettenpapier|toilettenpapier feucht|hakle feucht => Feuchtes Toilettenpapier
toilettenpapier|charmin|hakle => Toilettenpapier
tempo|taschentucher|softis|zewa softis => Taschentücher
slipeinlage|carefree => Slipeinlagen
always|binden|inkontinenz|tena => Binden
tampon|o b |ob procomfort => Tampons
odol med|elmex|meridol|colgate|blend a med|sensodyne|signal|zahncreme|zahnpasta|dentagard|aronal => Zahnpasta
mundspulung|listerine|mundwasser => Mundspülung
zahnburste|oral b => Zahnbürste
haarspray|taft|drei wetter|3 wetter|elnett => Haarspray
haargel => Haargel
haarfarbe|coloration|poly|casting creme|excellence|natural easy => Haarfarbe
trockenshampoo|batiste => Trockenshampoo
shampoo|head shoulders|fructis|schauma|guhl|elvital|pantene|gliss|syoss|plantur|alpecin|nivea.*haar => Shampoo
spulung|conditioner => Spülung
haarkur => Haarkur
dusch ?(gel|bad|creme|schaum)|duschdas|dusch das|\\bfa\\b|\\baxe\\b.*(dusch|gel)|kneipp.*dusch|dove.*dusch|nivea.*dusch|palmolive.*dusch|adidas.*dusch => Duschgel
badezusatz|schaumbad|badesalz|kneipp.*bad => Badezusatz
deo|deospray|\\baxe\\b|\\brexona\\b|antitranspirant => Deo
gillette|wilkinson|rasierklinge => Rasierklingen
rasier(schaum|gel) => Rasierschaum
sonnen(creme|milch|spray)|nivea sun|garnier ambre => Sonnencreme
gesichts ?maske => Gesichtsmaske
gesichtscreme|tagescreme|hyaluron|nivea (creme|visage|q10)|olaz|diadermine|loreal.*creme => Gesichtscreme
nachtcreme => Nachtcreme
bodylotion|body ?milk|nivea.*body|dove.*body => Bodylotion
handcreme => Handcreme
hand ?seife|flussigseife|seife|sagrotan.*(hand|seife) => Seife
lippenpflege|labello => Lippenpflege
wattepads => Wattepads
wattestabchen|q tips => Wattestäbchen
pampers|windel => Windeln
feuchttucher|feuchte tucher => Feuchttücher
hipp|bebivita|babybrei|alete => Babybrei
abtei|doppelherz|vitamin(e|tabletten)?\\b.*(kapsel|tablette|depot)|magnesium => Vitamine

feuerwerk|rakete|batterie feuer|bollermann|leucht sortiment|vulkan sortiment => Feuerwerk
wunderkerze => Wunderkerzen
gluck(s|es)?klee|primel|rosen ?(strauss|bund)|\\brosen\\b|tulpe|blumen ?strauss|\\bstrauss\\b|orchidee|hyazinthe|narzisse|osterglocke|amaryllis|weihnachtsstern|chrysantheme|alpenveilchen|topfpflanze|\\bblumen(?!kohl)|schnittblumen|hortensie|lavendel|kalanchoe|ranunkel|nelken strauss => Blumen
adventskalender => Adventskalender

eis ?(tee|kaffee)|ice tea|fuze ?tea|durstloscher|arizona|lipton|volvic tee|pfanner.*(tee|zitrone pfirsich) => Eistee
energy ?drink|red bull|gonrgy|monster energy|rockstar|effect energy|booster energy|28 black|\\benergy\\b.*(drink|dose) => Energydrink
cola.*(zero|light)|coke zero|pepsi (max|zero) => Cola Zero,Cola
\\bspezi\\b|mezzo mix|schwip schwap|cola mix => Spezi,Cola
jim beam.*(cola|dose)|jack daniel.*(cola|mix)|smirnoff ice|suntory|vodka lemon|mixgetrank|mischgetrank|gin tonic|cuba libre|cocktail|mixery|aperol spritz|sprizz|wild berry|partybecher|kleiner feigling|kleiner klopfer|minis party => Likör
coca cola|\\bcola\\b|pepsi|afri cola|fritz kola|vita cola => Cola
fanta|orangina|mirinda => Orangenlimonade,Limonade
sprite|7 ?up|zitronenlimonade => Zitronenlimonade,Limonade
schweppes|tonic|thomas henry|bitter lemon => Tonic Water
ginger (ale|beer) => Ginger Ale
bionade|fritz limo|gerolsteiner limo|limonade|\\blimo\\b|lemonade|brause|almdudler|deit|sinalco => Limonade
club mate => Club-Mate
smoothie|innocent|true fruits => Smoothie
multivitamin => Multivitaminsaft
orangensaft|orange.*direktsaft|\\bhohes c\\b.*orange => Orangensaft
apfelschorle => Apfelschorle
schorle => Apfelschorle
apfelsaft => Apfelsaft
traubensaft => Traubensaft
kirsch ?(saft|nektar) => Kirschsaft
tomatensaft|gemusesaft => Tomatensaft
happy ?day|hohes c|valensina|granini|albi|punica|fruchtsaft|\\bsaft\\b|nektar|direktsaft|rauch juice|capri ?sun => Orangensaft,Apfelsaft,Multivitaminsaft
sirup.*(getrank|himbeer|holunder|wasser)|yo sirup|monin|sodastream|sirup$ => Sirup
isostar|powerade|gatorade|iso ?drink => Isodrink
kombucha => Kombucha
wasser(?!melone|kocher|filter)|gerolsteiner|volvic|vittel|evian|vilsa|adelholzener|ensinger|teinacher|san pellegrino|apollinaris|black forest|selters => Wasser
gluhwein|kinderpunsch|punsch => Glühwein
prosecco|mionetto => Prosecco,Sekt
champagner|moet|veuve => Champagner,Sekt
sekt(?!kuhler)|mumm|rotkappchen (?!kase)|freixenet|furst von metternich|deinhard|henkell|geldermann|cremant|spumante|jahrgangssekt|\\bcava\\b|robby bubble => Sekt
hugo|aperol|aperitivo|aperitif|lillet|campari|sarti => Aperol
whisk(e)?y|jim beam|jack daniel|johnnie walker|ballantine|tullamore|jameson|bourbon|chivas|glenfiddich => Whisky
wodka|vodka|gorbatschow|absolut|smirnoff|three sixty|puschkin => Wodka
\\bgin\\b|bombay|hendrick|gordon s|tanqueray => Gin
\\brum\\b|bacardi|havana club|captain morgan|kraken|barcelo => Rum
tequila|sierra (?!nevada) => Tequila
ouzo|raki => Ouzo
grappa => Grappa
jagermeister|ramazzotti|averna|fernet|underberg|krauterlikor => Kräuterlikör,Likör
baileys|likor|limoncello|batida|sambuca|amaretto|eierlikor|berentzen|\\bsour\\b(?! cre)|licor 43 => Likör
cognac|weinbrand|chantre|osborne|asbach|doppelkorn|nordhauser|schnaps|obstler|williams christ|linie aquavit => Schnaps
alkoholfrei.*(bier|weiss|pils|radler)|(bier|weissbier|pils|radler).*alkoholfrei|clausthaler|0 0 => Alkoholfreies Bier,Bier
weissbier|hefeweizen|weizen ?(bier|mix)|franziskaner|erdinger|schofferhofer|paulaner weiss|maisel => Weißbier,Bier
radler => Radler,Bier
\\bpils(ener|ner)?\\b|krombacher|veltins|bitburger|warsteiner|beck s|becks|jever|konig pilsener|radeberger(?! fleisch)|flensburger|turmbrau|rothaus|furstenberg|hasseroder|holsten|licher => Pils,Bier
\\bhell(es)?\\b|augustiner|tegernseer|bayreuther|spaten|hacker pschorr|chiemseer|gold ochsen => Helles,Bier
\\bbier\\b|\\bbeer\\b|desperados|corona|heineken|carlsberg|budweiser|kellerbier|\\bkolsch\\b|\\bastra\\b|staropramen|san miguel|lager bier|oettinger => Bier
malzbier|vitamalz|karamalz => Malzbier
cider|somersby => Cider
veltliner|riesling|chardonnay|sauvignon blanc|weissburgunder|grauburgunder|grauer burgunder|weisser burgunder|pinot grigio|lugana|muskateller|gavi|silvaner|muller thurgau|weisswein|soave|verdejo|\\bblanc\\b => Weißwein,Wein
primitivo|merlot|cabernet|rioja|tempranillo|spatburgunder|dornfelder|chianti|montepulciano|rotwein|shiraz|syrah|malbec|trollinger|lemberger|nero d avola|barolo|bardolino|valpolicella => Rotwein,Wein
\\brose(wein)?\\b(?!nkohl) => Rosé,Wein
\\bwein\\b|\\bwinzer\\b|weingut|gallo family|barefoot|vino => Wein

kaffee ?(pads?)|senseo|pads classic => Kaffeepads
kaffee ?kapseln?|nespresso|dolce gusto|tassimo|capsa|kapseln.*kaffee => Kaffeekapseln
cappuccino|kaffeesticks|nescafe|instant ?kaffee|loslicher => Instantkaffee
ganze ?bohne|caffe crema|crema classico|bellacrema|espresso.*bohne|barista edition|kaffeebohne|bohnen(kaffee)?\\b.*ganze|crema e gusto|1000 g.*crema => Kaffeebohnen,Kaffee,Espresso
espresso|lavazza|segafredo => Espresso,Kaffeebohnen,Kaffee
kaffee ?(getrank|drink)|latte macchiato|emmi caffe|mullermilch.*kaffee|caffe latte => Kaffeegetränk
kaffeesahne|kondensmilch|barenmarke.*(kaffee|kondens)|b tta soft => Kaffeesahne
kaffee|dallmayr|jacobs|tchibo|melitta|eduscho|onko|movenpick (?!eis|joghurt|feinjoghurt|konfiture) => Kaffee
matcha => Matcha
kakao ?pulver|nesquik|kaba|suchard express|trinkschokolade|ovomaltine => Kakao
gruner tee => Grüner Tee,Tee
teekanne|messmer|yogi tea|pukka|\\btee\\b|krautertee|fruchtetee|pfefferminztee => Tee,Kräutertee,Früchtetee

ben ?(and |und )?jerry|magnum|cornetto|nogger|nuii|twister|capri eis|eis am stiel|stiel ?eis|ice cream stick => Eis,Eis am Stiel
haagen ?dazs|langnese|cremissimo|movenpick eis|eis ?creme|ice cream|\\beis(becher|torte|konfekt)?\\b|schoeller => Eis
piccolinis|baguettes?.*(bistro|wagner)|bistro ?baguette|intermezzo|pizzabaguette => Pizzabaguette,Pizza
flammkuchen(?!teig) => Flammkuchen
pizza(?!teig|mehl|kase|sauce|gewurz|brotchen)|ristorante|die ofenfrische|wagner|gustavo gusto|big city|suprema => Pizza
mccain|\\bfrites\\b|pommes|golden longs|backofen ?frites => Pommes
wedges|country potato|kartoffelecke => Wedges
kroketten => Kroketten
rosti(?!ert) => Rösti
kartoffelpuffer|reibekuchen => Kartoffelpuffer
fischstabchen|kapt n iglo => Fischstäbchen
backfisch|schlemmerfilet|filegro|knusper ?fisch|iglo.*fisch|costa.*fisch|gourmetfilet => Backfisch,Fisch
nuggets.*(vegan|pflanz)|(vegan|pflanz).*nuggets => Veggie-Nuggets,Chicken Nuggets
chicken (nuggets|crossies|bites|crunchies|dippers|wings)|nuggets => Chicken Nuggets
rahmspinat|blattspinat.*(gefr|iglo)|iglo.*spinat|spinat.*gefroren => TK-Spinat,Spinat
frosta|pfannengericht|iglo.*(pfanne|gericht)|bami goreng|nasi goreng => Tiefkühlkost,Gemüsepfanne
gemusepfanne|gemuse ?ideen|buttergemuse|iglo.*gemuse|gemuse.*tiefgefroren|erbsen.*tiefgefroren|kaisergemuse => TK-Gemüse,Gemüsepfanne
beeren ?mix|beerenmischung|himbeeren.*tiefgefroren|beeren.*tiefgefroren => TK-Beeren
lasagne(?!platten| platten) => Lasagne
fruhlingsrolle => Frühlingsrollen
gyoza|dumpling|wan ?tan => Dumplings
falafel => Falafel
germknodel|dampfnudel => Germknödel
kaiserschmarrn => Kaiserschmarrn
strudel(?!teig) => Apfelstrudel
coppenrath|sahnetorte|sahne ?rolle|tiefkuhltorte => Torte,Kuchen
krauter.*tiefgefroren => TK-Kräuter

kinder (pingui|milchschnitte|maxi king)|milchschnitte|maxi king|pingui|choco fresh => Milchschnitte
toffifee|merci|raffaello|ferrero rocher|mon cheri|lindor|lindt.*(praline|kugel)|celebrations|edle tropfen|pralin|mozart ?kugel|giotto|after eight|yogurette|kusschen => Pralinen,Schokolade
schoko ?bons|kinder ?(schokolade|riegel|bueno|country|uberraschung|cards|happy hippo)|uberraschungsei|duplo => Kinderschokolade,Schokoriegel
snickers|\\bmars\\b|twix|bounty|milky way|kitkat|kit kat|balisto|nussini|corny|hanuta|knoppers|pick up|\\blion\\b|\\bnuts\\b|riegel(?!.*protein) => Schokoriegel
protein ?(riegel|bar)|powerbar => Proteinriegel
schokokuss|dickmann|schaumkuss => Schokoküsse
smarties|m m s|maltesers|schokolinsen|treets => Schokolinsen
osterhase|goldhase => Osterhase
weihnachtsmann => Schokoweihnachtsmann
lebkuchen(?!gewurz) => Lebkuchen
spekulatius => Spekulatius
dominostein => Dominosteine
stollen => Stollen
haribo|katjes|trolli|fruchtgummi|weingummi|gummibar|lachgummi|nimm2 soft|red band|maoam|hitschler => Gummibärchen
lakritz => Lakritz
kaugummi|orbit|airwaves|wrigley|mentos.*gum|extra profess => Kaugummi
bonbon|ricola|nimm2|em eukal|wick|campino|mentos|werther|fisherman|tic tac => Bonbons
marshmallow|chamallow => Marshmallows
crossies|choclait => Pralinen,Schokolade
schoko(?!lade|creme|croissant|brot|pudding)|milka|ritter sport|lindt|merci tafel|tafelschokolade|schokolade(?! ?pudding| ?eis| ?creme)|toblerone|amicelli|schogetten|sarotti|nippon => Schokolade
leibniz(?!.*(zoo|minis? .*schoko))|butter ?keks => Butterkekse,Kekse
prinzen ?rolle|leibniz|oreo|keks|cookies|bahlsen|wafer|creme rollchen|doppelkeks|chocolate chip|manner|gebaeck|gebackmischung|loacker|waffel(?!teig|eisen) => Kekse,Waffeln
erdnuss ?(locken|flips)|nic ?nac|flips => Erdnussflips
kase ?(ballchen|bits|snack)|fonzies|cheetos|mais snack|goldfischli|cheez => Käsecracker,Snacks
tortilla ?chips|tortillas (paprika|wild|chips)|chio tortillas|doritos|nachos?|taco chips => Tortilla-Chips,Chips
chipsfrisch|\\bchips\\b|pringles|kessel ?chips|naturals|funny frisch|crunchips|linsen ?chips|lays|chio(?! dip) => Chips
popcorn(?!mais) => Popcorn
salzstange|saltletts sticks => Salzstangen
salz ?brezel|brezel.*(huober|saltletts)|pretzel => Salzbrezeln
tuc\\b|cracker|bake rolls|\\britz\\b|saltletts => Cracker
wasabi (erdnuss|nuss) => Erdnüsse,Nüsse,Knabbermix
erdnuss(?! ?(butter|sauce|ol|locken|flips|mus|creme)) => Erdnüsse,Nüsse
pistazie(?!n ?croissant|n ?creme) => Pistazien,Nüsse
erdnuss ?sauce|\\bsate\\b => Erdnusssauce
erdnuss ?ol => Erdnussöl
cashew => Cashews,Nüsse
walnuss(?!ol|brot) => Walnüsse,Nüsse
mandel(n|kerne)?\\b(?! ?drink| ?milch)|gebrannte mandel => Mandeln,Nüsse
haselnuss ?kerne|haselnusse => Haselnüsse,Nüsse
studentenfutter|nuss ?mix|nussmischung|\\bnusse\\b|ultje|seeberger => Nüsse,Studentenfutter
softpflaume|trockenobst|getrocknete (feigen|datteln|aprikosen|mango)|rosinen => Trockenobst
reiswaffel => Reiswaffeln
salsa|chio dip|dip.*(nacho|tortilla) => Salsa-Dip

sojajoghurt|soja (natur|vanille|nach)|(alpro|soja).*(natur|joghurt|vanille|skyr|greek)|joghurtalternative|kokosjoghurt => Sojajoghurt
hafer ?(drink|milch)|oatly|haferdrink|not milk|barista hafer => Hafermilch
mandel ?(drink|milch) => Mandelmilch
soja ?(drink|milch) => Sojamilch
kokos ?drink|reisdrink => Reismilch
hafer (cuisine|sahne|cooking)|soja cuisine => Hafersahne
kerrygold extra|streichzart|kaergarden|butterfein => Butter
butter ?schmalz => Butterschmalz
buttermilch(?!brot|batzen) => Buttermilch
butterkase => Butterkäse,Gouda,Käse
butter(?! ?(keks|croissant|brezel|gemuse|toast|geback|milch|spekulatius|hefe))|kerrygold(?!.*(cheddar|kase)) => Butter
rama|latta|margarine|becel|deli reform|sanella|homa gold|bertolli brotaufstrich => Margarine
eier(?!likor|salat|nudel|spatzle|kocher)|freilandeier|bodenhaltung.*eier => Eier
weisskase|hirtenkase|patros|salakis|\\bfeta\\b|greek white|griechischer.*kase => Feta,Hirtenkäse
mozzarella(?! ?stick|.*(reibe|gerieben)) => Mozzarella
burrata => Burrata,Mozzarella
halloumi|grillkase => Halloumi
parmesan|parmigiano|grana padano|pecorino => Parmesan,Grana Padano,Pecorino
reibe ?(kase|genuss)|gerieben|finello|kase.*geraspelt|pizzakase => Reibekäse
frischkase|philadelphia|buko|exquisa|almette|bresso|miree|brunch|goldessa => Frischkäse
^(?!.*(fleisch|speck|platte|schinken|salami|hahnchen|pute|gewurz|sauce|pfann)).*raclette => Raclettekäse,Bergkäse,Käse
fondue ?kase|kase ?fondue => Fondue-Käse
ofenkase|ofen ?kase|rougette.*(ofen|grill) => Ofenkäse
gorgonzola|roquefort|blauschimmel|bavaria blu|cambozola|saint agur => Gorgonzola,Blauschimmelkäse,Käse
camembert|brie|rougette|geramont|caprice|st albray|saint albray|chaumes|bonaparte|almzeit|weichkase|limburger|munster|romadur|coeur de lion => Camembert,Brie,Käse
harzer => Harzer Käse
ziegen ?(kase|rolle|frischkase)|bettine|chavroux => Ziegenkäse
cheddar|old amsterdam|chester => Cheddar,Käse
sandwich scheiben|toast ?scheiben|schmelzkase|scheibletten|cheestring|milkana|kiri|kase ?ecken|la vache => Schmelzkäse,Käse
babybel => Babybel
appenzeller|gruyere|bergkase|berg ?bauern ?kase|heublumen|comte|emmentaler|hartkase|bergader|alpkase|kaserebellen|kase rebellen|sbrinz|almkonig|allgauer|tete de moine|kaltbach|bergdiamant => Bergkäse,Emmentaler,Gruyère,Appenzeller,Käse
gouda|edamer|tilsiter|maasdam|leerdammer|grunlander|fol epi|schnittkase|kasescheiben|kase scheiben|kaseaufschnitt|milram.*(kase|scheiben|benjamin|sylter|muritzer)|hochland|kase am stuck|\\bkase\\b|protein kase => Gouda,Edamer,Emmentaler,Butterkäse,Käse
manchego => Manchego,Käse
skyr => Skyr
griechischer joghurt|greek|griechischer art => Griechischer Joghurt,Joghurt
krauterquark|fruhlingsquark|gewurzquark => Kräuterquark
quark ?creme|fruchtquark|fruchtzwerge|monte\\b|\\bpaula\\b|dessert|pudding|griessbrei|grieß|milchreis|mousse|grand dessert|froop|mit der ecke|smarties joghurt => Pudding
\\bquark\\b|speisequark|magerquark => Quark
almighurt|fruchtjoghurt|landliebe joghurt|activia|actimel|joghurt.*(frucht|erdbeer|kirsch|vanille|stracciatella)|sahne ?joghurt|der grosse bauer|feinjoghurt|froop => Fruchtjoghurt
joghurt|jogurt => Joghurt
kefir => Kefir
ayran => Ayran
sprühsahne|spruhsahne|spruh ?sahne => Sprühsahne
creme fraiche => Crème fraîche,Schmand
schmand => Schmand,Crème fraîche,Saure Sahne
saure sahne|sauerrahm|sour cream(?!.*chips) => Saure Sahne,Schmand
kochsahne|cremefine|cuisine|rama cremefine => Kochsahne,Sahne
schlagsahne|schlagrahm|\\bsahne\\b(?! ?joghurt| ?pudding| ?torte) => Sahne,Kochsahne
mascarpone => Mascarpone
ricotta => Ricotta
hutten ?kase|korniger frischkase => Hüttenkäse
laktosefreie? .*milch|minus l => Laktosefreie Milch,Milch
(?<!butter)milch(?!schnitte|reis|brotchen|shake|pulver|schokolade|speiseeis)|h milch|vollmilch|weidemilch|barenmarke|landliebe => Milch
haltbarer kakao|kakao ?(drink|getrank)|milchshake|mullermilch|mixmilch|protein ?drink|proteinshake => Milchshake
rauchertofu|raucher tofu => Räuchertofu,Tofu
tofu => Tofu,Räuchertofu
hummus => Hummus
guacamole => Guacamole
tzatziki|zaziki => Tzatziki
aioli => Aioli
(kartoffel|kartoffel .*nudel) ?salat => Kartoffelsalat
nudel ?salat => Nudelsalat
fleischsalat|feinkostsalat|popp.*salat|homann.*salat|eiersalat|geflugelsalat|thunfischsalat|kraut ?salat|farmersalat => Fleischsalat,Krautsalat
antipasti|oliven ?trio|oliven|kalamata => Oliven,Antipasti
gnocchi => Gnocchi
tortell(ini|oni)|ravioli|hilcona|\\brana\\b|buitoni|girasoli|frische pasta|teigtaschen => Tortellini,Ravioli,Frische Pasta
maultasche|burger maultaschen => Maultaschen
schupfnudel => Schupfnudeln
spatzle => Spätzle
blatterteig => Blätterteig
pizza ?teig => Pizzateig
flammkuchenteig => Flammkuchenteig
hefeteig|knack back|aufbackcroissant => Hefeteig
croissant.*teig => Croissantteig
veggie.*(burger|patty)|beyond burger|incredible burger => Veggie-Burger
(vegan|veggie|pflanz|green ?force|rugenwalder.*(veg|muhlen)|like meat|garden gourmet|planted).*(wiener|wurst|wurstchen) => Veggie-Würstchen
(vegan|veggie|pflanz|green ?force|rugenwalder.*veg|garden gourmet|like meat|planted).*(hack|frika|bolognese) => Veggie-Hack
(vegan|veggie|pflanz|green ?force|like meat|planted|vegetarisch).*(aufschnitt|salami|schinken|mortadella|filet|chunks|geschnetz|schnitzel|gyros)|vegane muhlen => Veggie-Aufschnitt
green ?force|like meat|beyond meat|planted => Veggie-Hack,Veggie-Würstchen
sushi => Sushi

(hahnchen|huhnchen|poularden?|chicken).*(schenkel|keule|unterschenkel|unterkeule) => Hähnchenschenkel,Hähnchen
(hahnchen|huhnchen|chicken).*(flugel|wings) => Hähnchenflügel
(hahnchen|huhnchen|chicken).*(geschnetzelt|gyros|kebab|pfanne) => Hähnchengeschnetzeltes,Hähnchenbrust
crispy chicken.*(patt|burger)|chicken burger|hahnchen ?burger => Burger-Patties
crispy chicken => Chicken Nuggets
(hahnchen|huhnchen|chicken|poulet).*(brust|filet|innenfilet|schnitzel|minuten|steak|fondue|raclette) => Hähnchenbrust,Hähnchengeschnetzeltes
(ganzes |frisches |bauern)?(hahnchen|huhnchen|suppenhuhn|brathahnchen|poularde)\\b => Ganzes Hähnchen,Hähnchen
(puten?|truthahn).*(hack) => Putenhack,Hackfleisch
(puten?|truthahn).*(keule|oberkeule) => Putenkeule
(puten?|truthahn).*(aufschnitt|brustfilet .*gerauchert|salami|schinken|lyoner) => Putenaufschnitt
(puten?|truthahn).*(schnitzel|brust|filet|geschnetzelt|steak|fondue|gulasch|cordon) => Putenschnitzel,Putenbrust,Hähnchenbrust
cordon bleu => Cordon bleu,Schnitzel
ente(nbrust|nkeule)?\\b => Entenbrust,Ente
gans\\b|ganse(keule|brust) => Gans
\\bsmash\\b|burger ?patt|hamburger|beef ?burger|block burger|american burger|wagyu.*burger|patties => Burger-Patties
(gemischtes? hack|hackfleisch.*gemischt|hack.*(rind.*schwein|schwein.*rind)|hack.*halb) => Hackfleisch
rinder ?hack|hackfleisch vom rind|hack.*rind => Rinderhack,Hackfleisch
schweine ?hack => Schweinehack,Hackfleisch
hackfleisch|\\bhack\\b => Hackfleisch
zwiebelmett|thuringer mett|\\bmett\\b|hackepeter => Mett
mettwurst|mettenden => Mettwurst
teewurst => Teewurst
leberwurst|gutfried pate => Leberwurst
leberkas|fleischkase => Leberkäse
frikadelle|bulette|fleischpflanzerl|fleischkuchle => Frikadellen
cevapcici => Cevapcici
rouladen => Rouladen
gulasch(?!suppe) => Gulasch,Rindfleisch
suppenfleisch|beinscheibe|tafelspitz|siedfleisch => Suppenfleisch,Tafelspitz,Rindfleisch
rinderbraten|schmorbraten|sauerbraten|schaufelbraten => Rinderbraten,Rindfleisch
rinderfilet|filetsteak => Rinderfilet,Steak
entrecote|rib ?eye => Entrecôte,Steak,Rindfleisch
rump ?steak|roastbeef.*(steak|scheiben) => Rumpsteak,Steak,Rindfleisch
huft ?steak|steak ?hufte|kluftsteak => Hüftsteak,Steak,Rindfleisch
tomahawk|t bone|porterhouse|flank|teres major|flat iron|cote de boeuf|chuck eye|bavette|steak.*rind|rinder ?steak|minutensteak.*rind => Steak,Rindfleisch
pastrami => Pastrami,Aufschnitt
roastbeef => Roastbeef,Rinderbraten
beef rib|short rib|brisket => Short Ribs,Spareribs
pulled (pork|chicken|beef) => Pulled Pork
rindergeschnetzelt => Geschnetzeltes,Rindfleisch
schweine ?filet|filet.*schwein|schweinelende => Schweinefilet,Schweinefleisch
schweine ?bauch|bauchfleisch|grillbauch => Schweinebauch,Schweinefleisch
nacken ?steak|schweine ?nacken|nackenbraten|schweinehals|schweinekamm|halsgrat => Schweinenacken,Schweinefleisch,Schweinebraten
kotelett(?!.*lamm) => Koteletts,Schweinefleisch
schweine ?braten|krustenbraten|spiessbraten|rollbraten|schnitzelbraten => Schweinebraten,Schweinefleisch
kassler|kasseler => Kassler
spare ?rib|schalrippe => Spareribs
schwein.*geschnetzelt|geschnetzelt.*schwein|gyros.*schwein|schweine.*gyros|gyros art => Geschnetzeltes,Gyros,Schweinefleisch
gyros => Gyros,Geschnetzeltes
schwein.*(rucken|steak|minuten|lachs)|rucken steak|minutensteak|lachsbraten.*schwein|schweine ?lachs => Minutensteaks,Schnitzel,Schweinefleisch
schnitzel(?!.*(vegan|veggie|pflanz)) => Schnitzel,Schweinefleisch
haxe => Schweinshaxe
schwein(e|s)?\\b => Schweinefleisch
kalb.*(schnitzel|filet|rucken|braten|fleisch|geschnetz) => Kalbfleisch,Geschnetzeltes
lamm.*(keule) => Lammkeule,Lammfleisch
lamm.*(kotelett|krone|rucken|karree|lachs) => Lammkoteletts,Lammfleisch
lamm(?!frikassee) => Lammfleisch,Lammkoteletts
wild(schwein|gulasch)|hirsch|\\breh => Wild
grillfleisch|grillpfanne|grillspiess|fleischspiess|schaschlik => Grillfleisch,Schaschlik
fondue ?fleisch|raclettefleisch|fondue => Fonduefleisch
gulaschsuppe => Gulaschsuppe
\\beintopf|erasco|linsen ?eintopf|erbseneintopf|sonnen bassermann => Eintopf
chili con carne => Chili con Carne
currywurst|curry king => Currywurst
nurnberger => Nürnberger Würstchen,Bratwurst
bratwurst|rostbratwurst|bruzz+ler|grillwurst|grobe bratwurst => Bratwurst
salsiccia => Salsiccia,Bratwurst
merguez => Merguez,Bratwurst
chorizo => Chorizo
sucuk => Sucuk
weisswurst => Weißwürste
bockwurst|knackwurst|knacker|rauchwurst => Bockwurst,Würstchen
mini wini|wiener(?! (schnitzel|art|zucker|boden|mischung))|wurstchen|frankfurter|debreziner|bockwurstchen|saitenwurst => Würstchen
krakauer|kasekrainer|cabanossi|kabanos => Krakauer,Cabanossi
landjager|minisalami|mini salami|bifi|peperami|salami ?sticks|stickado => Minisalami,Landjäger
fleischwurst|lyoner|schinkenwurst|gelbwurst => Lyoner,Schinkenwurst,Aufschnitt
salami(?! ?pizza) => Salami,Aufschnitt
schinken ?wurfel|speck ?wurfel|schinken nugget => Schinkenwürfel,Speck
bacon|fruhstucksspeck => Bacon,Speck
speck(?!stein) => Speck,Schinkenwürfel,Rohschinken
serrano|parma|jambon|rohschinken|katenschinken|landschinken|schwarzwalder schinken|prosciutto|lachsschinken|raucherschinken|nussschinken|rindersaftschinken|bresaola|san daniele => Rohschinken,Serrano,Schinken
schinken(?!nudel) => Schinken,Aufschnitt
mortadella => Mortadella,Aufschnitt
corned beef => Corned Beef
aufschnitt|herta finesse|gutfried|geflugel.*(aufschnitt|wurst)|mortadella|jagdwurst|bierschinken|bierwurst|filetroulade => Aufschnitt
raucherlachs|graved lachs|stremel ?lachs => Räucherlachs,Lachs
lachs(?!schinken|braten|ersatz)|lachsfilet|lachsforelle|wildlachs => Lachs,Fisch
thunfisch.*(dose|saft|ol|abtropf|filets in)|thunfisch filets|saupiquet|followfood|followfish|john west => Thunfisch
thunfisch ?(steak|filet\\b|filetport) => Thunfischsteak,Fisch
thunfisch(?!salat|pizza) => Thunfisch
kabeljau|dorsch|skrei => Kabeljau,Fisch
seelachs|alaska => Seelachs,Fisch
forelle => Forelle,Fisch
zander|scholle|rotbarsch|heilbutt|pangasius|dorade|wolfsbarsch|karpfen|saibling|steinbutt|seezunge => Fisch,Zander
matjes|hering|rollmops|bismarck|brathering => Hering,Matjes
makrele => Makrele
sardine|sardelle|anchovis => Sardinen
garnele|shrimp|gambas|scampi|crevette|prawn => Garnelen,Riesengarnelen
krabbe|flusskreb => Nordseekrabben
miesmuschel|muschel(?!nudel) => Miesmuscheln,Meeresfrüchte
meeresfruchte|frutti di mare|calamari|tintenfisch|octopus => Meeresfrüchte,Tintenfisch
surimi => Surimi
fischfilet|\\bfisch\\b => Fisch

ramen|instant ?(nudel|noodle)|cup noodles|yum yum|demae|noodle cup|5 minuten terrine|pasta ?(pot|snack)|terrine|knorr.*(snack|becher)|nudel ?suppe => Instantnudeln,Ramen
glasnudel => Glasnudeln
reisnudel => Reisnudeln,Asia-Nudeln
mie ?nudel|wok ?nudel|chow mein|bratnudel|asia ?nudel|udon|soba => Asia-Nudeln,Udon
lasagne ?platten => Lasagneplatten
spaghetti ?(gericht|bolognese|mirac|miracoli)|miracoli|fix fur|fix.*knorr|maggi fix => Würzmischung
barilla.*(pesto)|pesto => Pesto
barilla.*(sauce|sugo)|mirac|bertolli.*sauce|tomaten ?sauce|pasta ?sauce|sugo|bolognese ?sauce => Tomatensauce
barilla|de cecco|delverde|pasta(?! ?sauce)|spaghetti|penne|fusilli|farfalle|rigatoni|tagliatelle|linguine|\\bnudeln?\\b|bernbacher|birkel|\\b3 glocken|buitoni|eiernudel => Nudeln,Spaghetti,Penne,Fusilli,Rigatoni,Farfalle,Tagliatelle,Linguine,Makkaroni
risotto => Risottoreis,Reis
basmati => Basmatireis,Reis
jasmin ?reis => Jasminreis,Reis
milchreis => Milchreis
\\breis(?!waffel|essig|drink|nudel|papier|erdnuss|teig|e )|(?<!p)reis\\b|uncle ben|ben s original|oryza|langkorn => Reis,Basmatireis,Jasminreis,Kochbeutelreis
couscous => Couscous
bulgur => Bulgur
quinoa => Quinoa
linsen(?! ?chips| ?suppe| ?eintopf) => Linsen,Rote Linsen
kartoffelpuree|pfanni.*(puree|pu) => Kartoffelpüree
knodel(?!brot|krapfen)|klosse|pfanni => Kartoffelknödel,Semmelknödel
tutensuppe|heisse tasse|suppen ?liebe|\\bsuppe\\b|knorr.*suppe|tomatensuppe|huhnersuppe|kurbissuppe => Suppe,Tomatensuppe
kichererbse => Kichererbsen
kidney ?bohne => Kidneybohnen
weisse bohne|baked bean => Weiße Bohnen,Baked Beans
goldmais|\\bmais\\b.*(dose|abtropf|supersweet)|supersweet|bonduelle.*mais|dosenmais|gemusemais => Dosenmais,Mais
erbsen(?!.*tiefgefroren)|erbsen und mohren => Erbsen und Möhren
sauerkraut|weinkraut|mildessa => Sauerkraut
rotkohl|apfelrotkohl|blaukraut => Apfelrotkohl,Rotkohl
gewurzgurke|cornichon|essiggurke|gurkchen|schlemmertopfchen|spreewalder|kuhne.*gurk|salzgurke => Essiggurken
silberzwiebel|mixed pickles|maiskolbchen => Mixed Pickles,Silberzwiebeln
geschalte tomaten|gehackte tomaten|tomaten.*(stuckig|passiert|gehackt|geschalt|dose)|passata|passierte tomaten|oro di parma|mutti|polpa => Gehackte Tomaten,Passierte Tomaten,Geschälte Tomaten,Tomatenmark
tomatenmark => Tomatenmark
getrocknete tomaten => Getrocknete Tomaten
kokosmilch => Kokosmilch
currypaste|thai curry|gewurzpaste => Currypaste
ketchup => Ketchup
mayonnaise|mayo\\b|miracel whip|salatmayonnaise|salat ?creme => Mayonnaise,Salatcreme
remoulade => Remoulade
\\bsenf|lowensenf => Senf
grill ?sauce|barbecue ?sauce|bbq ?sauce|schlemmer ?sauce|feinkostsauce|gewurzketchup|burger ?sauce|food trip|sauce.*(cocktail|knoblauch|hot)|bull s eye|develey|heinz.*sauce => Grillsauce
sauce hollandaise|hollandaise|bearnaise|thomy.*(sauce|les sauces) => Bratensoße
sriracha|chili ?sauce|tabasco => Chilisauce,Sriracha
sweet chili => Sweet-Chili-Sauce
soja ?(sauce|sosse)|kikkoman|teriyaki => Sojasauce,Teriyakisauce
dressing|salat ?fix|salatkronung|vinaigrette => Salatdressing
bruhe|bouillon|fond\\b => Brühe,Fond
braten ?(sosse|sauce|fond)|sosse|jagersauce => Bratensoße
oliven ?ol|bertolli|bio ol.*oliv|natives.*oliv => Olivenöl
raps ?ol => Rapsöl,Sonnenblumenöl
sonnenblumen ?ol|thomy.*ol|keimol|mazola|pflanzenol|livio|speiseol|bratol|biskin => Sonnenblumenöl,Rapsöl
kokos ?(ol|nussol)|kokosnussol => Kokosöl
balsamico => Balsamico
essig(?!gurke) => Essig,Balsamico
kapern => Kapern
ajvar => Ajvar
kimchi => Kimchi
obst ?konserve|pfirsich.*dose|ananas.*(dose|abtropf|scheiben)|fruchtcocktail|libby => Dosenananas,Dosenpfirsiche
apfel ?(mus|mark) => Apfelmus

nutella|nuss nougat|nusspli|nudossi|nugat ?creme => Nuss-Nougat-Creme
erdnuss ?(butter|mus|creme) => Erdnussbutter
konfiture|marmelade|fruchtaufstrich|schwartau|bonne maman|zentis|gelee\\b => Marmelade
honig(?!melone|pomelo| salz)|langnese honig|breitsamer => Honig
haferflocken|kolln.*flocken|porridge|hafer(kleie|flocke) => Haferflocken
musli|granola|cini minis|knusprig|vitalis|seitenbacher|mymuesli => Müsli,Granola
cornflakes|kellogg|cerealien|nestle.*(cini|nesquik|lion|cheerios)|frosties|smacks|choco krispies => Cornflakes,Cerealien
ahornsirup => Ahornsirup
brotaufstrich|zwergenwiese => Veganer Aufstrich

\\bmehl\\b|weizenmehl|aurora.*mehl|dinkelmehl => Mehl,Dinkelmehl
gelierzucker => Gelierzucker
puderzucker => Puderzucker
zucker(?!schote|melone|mais|erbse|rubensirup) => Zucker
vanill(e|in) ?zucker => Vanillezucker
backpulver => Backpulver
trocken ?hefe|frische hefe|\\bhefe\\b => Hefe
kuvert|backschokolade|schoko ?tropfen => Kuvertüre,Schokotropfen
backmischung|dr oetker.*(kuchen|back) => Backmischung
puddingpulver => Puddingpulver
gewurz|ostmann|fuchs|just spices|ankerkraut|pfeffer\\b(?!salami|minz|steak) => Gewürze,Würzmischung
\\bsalz\\b|meersalz|bad reichenhaller => Salz
semmelbrosel|paniermehl => Semmelbrösel
speisestarke|mondamin => Speisestärke

berliner(?! (kindl|pils))|krapfen|faschingskrapfen => Berliner
donut|crodot => Donuts
hot ?dog ?(rolls|brotchen|buns) => Hot-Dog-Brötchen
burger ?(buns|brotchen)|hamburger brotchen => Burger Buns
schokocroissant|schoko croissant => Schokocroissants,Croissants
croissant => Croissants
laugen(stange|brezel|ecke|brotchen|geback)|brezel|breze\\b => Laugenbrezeln,Laugenstangen
borek|burek => Börek
wraps?\\b|tortilla ?wraps?|weizentortilla|mission => Wraps
toast(?! ?scheiben| ?brotchen)|sandwich ?(toast|brot)|golden toast|american sandwich => Toastbrot,Sandwichtoast
toastbrotchen|toasties => Toastbrötchen
aufback ?(brotchen|baguette)|goldstucke|back ?brotchen|sonntags ?brotchen => Aufbackbrötchen,Brötchen
krauter ?baguette|knoblauch ?(baguette|brot)|meggle.*(baguette|brot)|zwiebelbaguette => Baguette
baguette => Baguette
ciabatta => Ciabatta,Baguette
fladenbrot|pinsa => Fladenbrot
knackebrot|\\bwasa\\b|leicht cross => Knäckebrot
zwieback => Zwieback
brotchen|kaiser ?semmel|semmel(?!brosel|knodel)|weltmeister ?brotchen|kornerbrotchen|laugenbrotchen => Brötchen,Körnerbrötchen
hefezopf|brioche(?!.*(burger|hot))|zopf => Hefezopf,Brioche
muffin => Muffins
kuchen|comtess|torte\\b|ruhrkuchen|marmorkuchen|gugelhupf|plunder|schnecke|blechkuchen|streusel|biskuit ?rolle => Kuchen
pastel de nata|puddingbrezel|quark ?(ballchen|tasche)|nussecke|teilchen => Plunder,Quarktaschen
brot(?!aufstrich)|bauern ?(laib|kruste)|\\bkruste\\b|laib\\b|harry|lieken|mestemacher => Brot,Bauernbrot,Vollkornbrot,Mischbrot

wassermelone => Wassermelone,Melone
melone => Honigmelone,Melone
granat ?apfel => Granatapfel
blut ?orange => Blutorangen,Orangen
clementine|mandarine|satsuma => Mandarinen
orange => Orangen
zitrone(?!nmelisse|ngras) => Zitronen
limette => Limetten
grapefruit => Grapefruit
pomelo => Pomelo
trauben? => Weintrauben
erdbeer => Erdbeeren
himbeer => Himbeeren
heidelbeer|blaubeer => Heidelbeeren
brombeer => Brombeeren
johannisbeer => Johannisbeeren
kirsche => Kirschen
pfirsich => Pfirsiche
nektarine => Nektarinen
aprikose => Aprikosen
pflaume|zwetschge => Pflaumen
kiwi => Kiwis
mango(?!ld) => Mango
obst ?salat|fruchtsalat|obst ?(mix|schale)|fruchtmix => Obst
ananas => Ananas
avocado => Avocados
banane => Bananen
feige => Feigen
dattel(?!tomate) => Datteln
kaki|sharon|persimon => Kaki
litschi => Litschis
physalis => Physalis
maracuja|passionsfrucht => Maracuja
papaya => Papaya
rhabarber => Rhabarber
quitte => Quitten
kokosnuss => Kokosnuss
birne => Birnen
apfel|\\bgala\\b|elstar|braeburn|pink lady|boskoop|jonagold|kanzi|granny|jazz => Äpfel
tomate(?!nmark|nsauce|nsuppe) => Tomaten
snack ?gurke|mini ?gurke => Snackgurken,Gurke
gurke => Gurke
spitz ?paprika => Spitzpaprika,Paprika
paprika(?!pulver) => Paprika
zucchini => Zucchini
aubergine => Aubergine
suss ?kartoffel => Süßkartoffeln
kartoffel|drillinge => Kartoffeln
lauch ?zwiebel|fruhlings ?zwiebel => Frühlingszwiebeln
rote zwiebel => Rote Zwiebeln,Zwiebeln
schalotte => Schalotten,Zwiebeln
zwiebel => Zwiebeln
barlauch => Bärlauch
knoblauch => Knoblauch
ingwer => Ingwer
suppen ?(grun|gemuse) => Suppengrün
mohre|karotte|rube(?!nsirup) => Karotten
brokkoli|broccoli => Brokkoli
blumenkohl => Blumenkohl
romanesco => Romanesco,Brokkoli
rosenkohl => Rosenkohl
kohlrabi => Kohlrabi
weiss ?kohl|weisskraut => Weißkohl
spitz ?kohl|jaromakohl => Spitzkohl,Weißkohl
wirsing => Wirsing
grunkohl => Grünkohl
china ?kohl => Chinakohl
pak ?choi => Pak Choi
radieschen => Radieschen
rettich => Rettich
spargel => Spargel
kurbis(?!kern) => Kürbis
hokkaido|butternut => Kürbis
rote bete|rote beete => Rote Bete
stauden ?sellerie|stangen ?sellerie => Staudensellerie
sellerie => Sellerie
fenchel => Fenchel
pastinake => Pastinaken
petersilienwurzel => Petersilienwurzel
schwarzwurzel => Schwarzwurzeln
topinambur => Topinambur
lauch|porree => Lauch
champignon|egerling => Champignons,Braune Champignons,Pilze
krauterseitling|austernpilz|pfifferling|steinpilz|shiitake|pilz => Pilze,Champignons,Kräuterseitlinge
mais ?kolben|zuckermais|\\bmais\\b => Mais
zucker ?schote => Zuckerschoten
grune bohne|buschbohne|prinzessbohne|\\bbohne => Grüne Bohnen
rucola|rukola => Rucola,Salat
feldsalat => Feldsalat,Salat
baby ?spinat|blattspinat|spinat => Spinat
eisberg => Eisbergsalat,Salat
romana|romaine|salat ?herz => Romanasalat,Salat
salat ?(mischung|mix|schale|bowl)|pflucksalat|kopfsalat|lollo|eichblatt|blattsalat|endivie|radicchio|chicoree|\\bsalat\\b => Salat,Salatmix
chili(?! con)|peperoni => Chili
minze => Minze,Kräuter
basilikum => Basilikum,Kräuter
petersilie => Petersilie,Kräuter
schnittlauch => Schnittlauch,Kräuter
koriander => Koriander,Kräuter
rosmarin => Rosmarin,Kräuter
thymian => Thymian,Kräuter
\\bdill\\b => Dill,Kräuter
krauter|kresse => Kräuter
sprossen => Sprossen
artischocke => Artischocken
okra => Okra
gemuse => Gemüse
obst|fruchte => Obst
`;

const BY_NAME = new Map(CATALOG.map((it) => [it.key, it]));
const BY_WORD = new Map(BY_NAME);
for (const it of CATALOG) for (const a of it.aliases) if (!BY_WORD.has(a)) BY_WORD.set(a, it);

const TABLE = RULES.split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
  const [pattern, right] = line.split(' => ');
  const [names, cat] = right.split(' @');
  return { re: new RegExp(pattern), names: names.split(',').map((n) => n.trim()), cat: cat || null };
});
export const RULE_NAMES = TABLE.flatMap((r) => r.names); // für Tests: gibt es jeden Namen im Katalog?

const TAILS = ['salat', 'saft', 'nektar', 'kase', 'wurst', 'suppe', 'eintopf', 'eis', 'creme', 'brot', 'brotchen', 'mix', 'kuchen', 'schnitzel', 'joghurt', 'chips', 'riegel', 'drink', 'tee'];

function firstRule(text) {
  for (const r of TABLE) if (r.re.test(text)) return r;
  return null;
}

// „Kartoffel- oder Nudelsalat“ → [„Kartoffelsalat“, „Nudelsalat“]
export function alternatives(name) {
  const parts = String(name || '').split(/\s+oder\s+|,\s+(?=[A-ZÄÖÜ])/).map((p) => p.trim()).filter(Boolean);
  for (let i = 0; i < parts.length - 1; i++) {
    if (!parts[i].endsWith('-')) continue;
    const last = norm(parts[i + 1].split(' ').pop());
    const tail = TAILS.find((t) => last.endsWith(t));
    if (tail) parts[i] = parts[i].slice(0, -1) + tail;
  }
  return parts.length ? parts : [String(name || '')];
}

// Angebot einordnen: Grundartikel (names), Abteilung und Emoji. detail = Kleingedrucktes („frz. Weichkäse“, „gemahlener Bohnenkaffee“)
export function classify(name, detail = '') {
  const names = [];
  let cat = null;
  let emoji = '';
  const take = (r) => {
    const it = BY_WORD.get(norm(r.names[0]));
    const c = r.cat || it?.category || null;
    if (cat && c !== cat) return; // „Pfanne oder Hähnchen mit Reis“: Nur Gleichartiges zählt mit
    for (const n of r.names) if (!names.includes(n)) names.push(n);
    if (!cat) { cat = c; emoji = it?.emoji || ''; }
  };
  const small = norm(detail);
  const alts = alternatives(name);
  // „in Öl“, „tiefgefroren“, „Abtropfgewicht“ entscheiden mit, deshalb zuerst Name und Kleingedrucktes zusammen, wenn der Name allein nichts sagt
  for (const a of alts) { const r = firstRule(norm(a)); if (r) take(r); }
  if (!names.length && small) { const r = firstRule(`${norm(name)} ${small}`); if (r) take(r); }
  if (!names.length) {
    const guess = resolveItem(name);
    if (guess.category !== 'sonstiges') { cat = guess.category; emoji = guess.emoji; } else if (small) {
      const g2 = resolveItem(detail);
      if (g2.category !== 'sonstiges') { cat = g2.category; emoji = g2.emoji; }
    }
  }
  if (cat === 'obst-gemuese' && /tiefgefroren|tiefkuhl/.test(small)) cat = 'tk';
  cat ||= 'sonstiges';
  return { names, category: cat, emoji: emoji || CATEGORY_BY_ID[cat].emoji };
}

// ---------- Passt ein Angebot zu etwas, das ihr sucht? ----------
// Oberbegriffe: „Käse“ auf der Liste passt zu Gouda, „Salat“ zu Eisbergsalat, „Hackfleisch“ zu Rinderhack …
const KINDS = {
  kase: ['gouda', 'edamer', 'emmentaler', 'bergkase', 'appenzeller', 'gruyere', 'butterkase', 'tilsiter', 'leerdammer', 'cheddar', 'camembert', 'brie', 'raclettekase', 'gorgonzola', 'manchego'],
  nudeln: ['spaghetti', 'penne', 'fusilli', 'farfalle', 'rigatoni', 'tagliatelle', 'linguine', 'makkaroni', 'orecchiette', 'bucatini', 'conchiglie', 'vollkornnudeln'],
  reis: ['basmatireis', 'jasminreis', 'risottoreis', 'kochbeutelreis', 'vollkornreis', 'wildreis', 'langkornreis'],
  salat: ['eisbergsalat', 'romanasalat', 'feldsalat', 'salatmix', 'rucola', 'lollo rosso', 'endiviensalat'],
  hackfleisch: ['rinderhack', 'schweinehack', 'putenhack'],
  hahnchen: ['hahnchenbrust', 'hahnchenschenkel', 'hahnchenflugel', 'ganzes hahnchen', 'hahnchengeschnetzeltes'],
  pilze: ['champignons', 'braune champignons', 'krauterseitlinge', 'austernpilze', 'pfifferlinge', 'steinpilze'],
  krauter: ['petersilie', 'schnittlauch', 'basilikum', 'koriander', 'minze', 'dill', 'rosmarin', 'thymian'],
  fisch: ['lachs', 'kabeljau', 'seelachs', 'forelle', 'zander', 'rotbarsch', 'scholle', 'dorade'],
  steak: ['rumpsteak', 'huftsteak', 'entrecote', 'rinderfilet'],
  bier: ['pils', 'helles', 'weissbier', 'radler', 'alkoholfreies bier', 'kellerbier'],
  wein: ['weisswein', 'rotwein', 'rose'],
  limonade: ['orangenlimonade', 'zitronenlimonade', 'krauterlimonade'],
  schokolade: ['kinderschokolade', 'weisse schokolade'],
  nusse: ['erdnusse', 'cashews', 'walnusse', 'mandeln', 'pistazien', 'haselnusse'],
  brot: ['bauernbrot', 'vollkornbrot', 'mischbrot', 'roggenbrot', 'dinkelbrot', 'kornerbrot'],
  wurst: ['aufschnitt', 'salami', 'lyoner', 'schinken'],
  zwiebeln: ['rote zwiebeln', 'schalotten'],
  paprika: ['spitzpaprika'], gurke: ['snackgurken'], joghurt: ['fruchtjoghurt', 'griechischer joghurt'], tofu: ['rauchertofu'],
  kekse: ['butterkekse'], kaffee: ['kaffeebohnen', 'espresso'], schinken: ['rohschinken', 'serrano', 'parmaschinken'], saft: ['orangensaft', 'apfelsaft', 'multivitaminsaft'],
  eis: ['eis am stiel'], tee: ['krautertee', 'fruchtetee', 'pfefferminztee'], ol: ['olivenol', 'sonnenblumenol', 'rapsol'], beeren: ['erdbeeren', 'himbeeren', 'heidelbeeren', 'brombeeren'],
};
const PARENT = new Map();
for (const [p, kids] of Object.entries(KINDS)) for (const k of kids) PARENT.set(k, [...(PARENT.get(k) || []), p]);

const FILL = /^(bio|frische?[rsn]?|grosse?|kleine?|junge?|reife?|braune?|rote?[rn]?|gelbe?|grune?[rn]?|weisse?|milde?r?|fettarme|haltbare|laktosefreie?|gemischtes|gemahlener?|geriebener?|ganze|mini|feine?|unsere?|dose|packung|pck|glas|tk)$/;

// Was meint ein Eintrag? „Bio Milch 3,5 %“ → milch, „Rispentomaten“ → tomaten. Rückgabe: Schlüssel im Katalog oder null
const seen = new Map();
export function canonical(name) {
  const key = norm(name);
  if (seen.has(key)) return seen.get(key);
  let hit = BY_WORD.get(key) || null;
  if (!hit) {
    const words = key.split(' ').filter((w) => !/^\d/.test(w) && !/^(g|kg|ml|l|stuck|st|x)$/.test(w));
    while (!hit && words.length > 1 && FILL.test(words[0])) { words.shift(); hit = BY_WORD.get(words.join(' ')) || null; }
    if (!hit) hit = BY_WORD.get(words.join(' ')) || null;
    // Mehrzahl: „Rumpsteaks“, „Entenbrüste“
    if (!hit && words.length === 1) for (const end of ['s', 'e', 'n', 'en']) if (words[0].endsWith(end)) hit ||= BY_WORD.get(words[0].slice(0, -end.length)) || null;
    // „Weihenstephan Milch“, „Kerrygold Butter“: am Ende steht, was es ist
    if (!hit && words.length > 1 && words.length <= 4) hit = BY_WORD.get(words[words.length - 1]) || null;
  }
  const out = hit ? hit.key : null;
  seen.set(key, out);
  return out;
}

// Alle Schlüssel, die ein Angebot erfüllt (inkl. Oberbegriffe)
export function keysOf(names, { parents = true } = {}) {
  const out = new Set();
  for (const n of names || []) {
    const k = canonical(n) || norm(n);
    out.add(k);
    if (parents) for (const p of PARENT.get(k) || []) out.add(p);
  }
  return out;
}

// Zum Kochen darf es großzügiger sein: Statt Penne gehen auch andere Nudeln, statt Crème fraîche auch Schmand
const SWAP = {
  reibekase: ['gouda', 'emmentaler', 'bergkase'], 'kochsahne': ['sahne', 'creme fraiche'], sahne: ['kochsahne'], schmand: ['creme fraiche', 'saure sahne'], 'creme fraiche': ['schmand', 'saure sahne'],
  putenbrust: ['hahnchenbrust', 'putenschnitzel'], hahnchengeschnetzeltes: ['hahnchenbrust'], putenschnitzel: ['putenbrust'], geschnetzeltes: ['schweinefilet', 'schnitzel'],
  gulasch: ['rindfleisch'], hackfleisch: ['rinderhack'], 'gehackte tomaten': ['passierte tomaten', 'geschalte tomaten'], 'passierte tomaten': ['gehackte tomaten'],
  speck: ['schinkenwurfel', 'bacon'], schinkenwurfel: ['speck', 'bacon'], bacon: ['speck'], feta: ['hirtenkase'], hirtenkase: ['feta'], parmesan: ['grana padano', 'pecorino'],
  baguette: ['ciabatta'], ciabatta: ['baguette'], bratwurst: ['salsiccia'], salsiccia: ['bratwurst'], 'hot dog brotchen': ['brotchen'], wirsing: ['spitzkohl', 'weisskohl'], spitzkohl: ['weisskohl', 'chinakohl'], weisskohl: ['spitzkohl'],
  schokolade: ['blockschokolade', 'kuverture'], 'tk beeren': ['himbeeren', 'heidelbeeren'],
  bergkase: ['emmentaler', 'gruyere', 'appenzeller'], camembert: ['brie'], kidneybohnen: ['schwarze bohnen'], garnelen: ['riesengarnelen'], tofu: ['rauchertofu'], spinat: ['tk spinat'], 'tk gemuse': ['gemusepfanne'],
};

// Beim Kochen zählt es genauer als auf der Einkaufsliste: Celebrations sind keine Kochschokolade, Dosenmais keine Maiskolben
const NOT_FOR = {
  schokolade: ['pralinen', 'schokoriegel'], eis: ['eis am stiel'], maiskolben: ['dosenmais'], erdnusse: ['knabbermix'], krauter: ['minze', 'rosmarin', 'koriander'],
  'soba nudeln': ['spaghetti'], 'tk gemuse': ['tiefkuhlkost'],
};

// Für die Einkaufsliste: passt das Angebot zu diesem Eintrag?
export function fits(offerKeys, wanted) {
  const raw = norm(wanted);
  return Boolean(raw) && (offerKeys.has(raw) || offerKeys.has(canonical(wanted)));
}
// Für Gerichte: passt es als Zutat? own = Schlüssel ohne Oberbegriffe (Fruchtjoghurt ist beim Kochen kein Joghurt)
export function fitsDish(offerKeys, ingredient) {
  const w = canonical(ingredient) || norm(ingredient);
  if (!w) return false;
  if (w === 'kekse' || (NOT_FOR[w] || NOT_FOR[norm(ingredient)] || []).some((x) => offerKeys.has(x))) return false;
  if (offerKeys.has(w)) return true;
  if ((SWAP[w] || []).some((x) => offerKeys.has(x))) return true;
  // „Spaghetti“ im Rezept, „Nudeln“ im Angebot: gleiche Familie
  return !['rucola', 'feldsalat'].includes(w) && (PARENT.get(w) || []).some((p) => ['nudeln', 'reis', 'salat', 'pilze'].includes(p) && offerKeys.has(p));
}
