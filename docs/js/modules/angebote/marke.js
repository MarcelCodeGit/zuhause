// Welche Marke ist im Angebot? „Bonduelle Goldmais oder Kidney Bohnen“ → für Kidneybohnen: Bonduelle Kidney Bohnen
// Rein und ohne Oberfläche. Unbekannte Marken erkennt eine einfache Regel, bekannte stehen in der Liste.
import { norm, resolveItem } from '../shopping/catalog.js';
import { alternatives, canonical, classify, fitsDish, keysOf } from './waren.js';

const BRANDS = new Set(`
ja,REWE,REWE Beste Wahl,REWE Bio,REWE Bio vegan,REWE Feine Welt,REWE to go,REWE Regional,REWE frei von,Wilhelm Brandenburg,Landbauern,Metzgerei Landbauern,Metzgerei Wilhelm Brandenburg,Butcher's,Butcher's Barbecue,Butcher's Burger,Vivess,Scotland Hill
Weihenstephan,Müller,Ehrmann,Danone,Zott,Bauer,Landliebe,Bärenmarke,Kerrygold,Arla,Arla Buko,Arla Kærgården,Arla Skyr,Buko,Philadelphia,Exquisa,Milram,Meggle,Bergader,Hochland,Grünländer,Leerdammer,Babybel,Mini Babybel,Kiri,Bresso,Almette,Gervais,Rama,Lätta,Becel,Alsan,Deli Reform,Du darfst,Alpro,Oatly,Vly,Provamel,Joya,Berief,Söbbeke,Andechser,Andechser Natur,Berchtesgadener Land,Schwarzwaldmilch,Minus L,MinusL,Actimel,Activia,Fruchtzwerge,Dany Sahne,Dany,Dr. Oetker,Paula,Monte,Müllermilch,Emmi,Chaumes,Saint Albray,Saint Agur,Géramont,Le Rustique,Le Gruyère,Rougette,Alpenhain,Cambozola,Käserebellen,Käse Rebellen,Old Amsterdam,Beemster,Galbani,Zottarella,Patros,Salakis,Gazi,Bonaparte,Strähl,Fol Epi,Caprice des Dieux,Boursin,Président,Sachsenmilch,Heinrichsthaler,Rotkäppchen,Miree,Brunch,Hofgut,Exquisa,Cheestrings,Milbona,Milprima,Elinas,Mevgal,Dodoni,Baktat,Kærgården,YFood,Ehrmann High Protein
Wiesenhof,Gutfried,Herta,Zimbo,Reinert,Wiltmann,Meica,Böklunder,Steinhaus,Houdek,Höhenrainer,Abraham,Aoste,Handl Tyrol,Handl,Rügenwalder,Rügenwalder Mühle,Bedford,Ponnath,Stockmeyer,Schiller,El Pozo,ElPozo,Citterio,Negroni,Casademont,Block House,Hilcona,Bürger,Tillman's,Vossko,Tulip,Eberswalder,Halberstädter,Kemper,Dulano,Metzgerfrisch,Radeberger Fleischwaren,Gutfleisch,Wiesbauer,Dreistern,Hardegger,Beeck,Nothwang,Merano,Lutz,Sauels,Haus Johannsen,Ruwisch & Zuck,Müller's Hausmacher Wurst,Wurst Müller,Pfeifer's
Green Force,Greenforce,Garden Gourmet,Beyond Meat,Planted,Like Meat,LikeMeat,The Vegetarian Butcher,Taifun,Violife,Simply V,Bedda,Veganz,Endori,Heura,Vemondo
Followfood,Followfish,Iglo,Frosta,Costa,Escal,Saupiquet,Appel,Hawesta,Rio Mare,Nadler,Homann,Popp,Lysell,Friesenkrone,Gosch,Krone,Deutsche See,Laschinger,Fischerstolz,Nordsee
McCain,Agrarfrost,Original Wagner,Wagner,Gustavo Gusto,Coppenrath & Wiese,Coppenrath,Mövenpick,Langnese,Cremissimo,Magnum,Ben & Jerry's,Häagen-Dazs,Häagen Dazs,Nuii,Schöller,Erlenbacher,Apetito,Bofrost,Royal Greenland
Barilla,De Cecco,Delverde,Buitoni,Birkel,3 Glocken,Drei Glocken,Bernbacher,Rana,Giovanni Rana,Knorr,Maggi,Miracoli,Bertolli,Mutti,Oro di Parma,Pomi,Heinz,Hela,Develey,Thomy,Kühne,Hengstenberg,Löwensenf,Bautz'ner,Lukull,Erasco,Sonnen Bassermann,Pfanni,Uncle Ben's,Ben's Original,Reis-fit,Oryza,Davert,Kikkoman,Bamboo Garden,Lien Ying,Exotic Food,Saitaku,Nissin,Yum Yum,Indomie,Old El Paso,Poco Loco,Santa Maria,Ostmann,Fuchs,Kotanyi,Just Spices,Ankerkraut,Alnatura,Bonduelle,d'aucy,Mazzetti,Ponti,Mazola,Livio,Biskin,Palmin,Rapso,Brändle,Vitaquell,Kluth,Seeberger,Müller's Mühle,Aurora,Diamant,Rosenmehl,RUF,Südzucker,Nordzucker,Sweet Family,Mondamin,Kathi,Kölln,Brüggen,Vitalis,Kellogg's,Nestlé,Mymuesli,Seitenbacher,Wasa,Leicht & Cross,Harry,Golden Toast,Lieken,Lieken Urkorn,Mestemacher,Sinnack,Brandt,Schär,Knack & Back,Schulstad,Appenzeller,San Fabio,Combino,Napolina,Cirio,Rummo,Garofalo,Tress,Settele,Taste of Asia,Kania,Lucullus,Dittmann,Feinkost Dittmann,Feinkost Popp,Block Burger
Nutella,Nudossi,Schwartau,Schwartauer,Zentis,Bonne Maman,Göbber,Breitsamer,Bihophar,Ovomaltine,Nocciolata,Skippy,Barney's,Dreyer
Milka,Ritter Sport,Lindt,Ferrero,Kinder,Haribo,Katjes,Trolli,Storck,Merci,Toffifee,Werther's,Nimm2,Mars,Snickers,Twix,Bounty,Balisto,M&M's,Maltesers,Milky Way,Celebrations,KitKat,Kit Kat,Lion,Smarties,After Eight,Amicelli,Treets,Toblerone,Daim,Oreo,Leibniz,Bahlsen,Prinzen Rolle,De Beukelaer,DeBeukelaer,Griesson,Manner,Loacker,Lambertz,Wicklein,Schogetten,Trumpf,Ragusa,Halloren,Sarotti,Hachez,Rausch,Reber,Niederegger,Corny,Ricola,Em-eukal,Fisherman's Friend,Airwaves,Wrigley's,Mentos,Chupa Chups,Tic Tac,Duplo,Hanuta,Raffaello,Mon Chéri,Yogurette,Dickmann's,Super Dickmann's,Grabower,Heimatgut,Pulmoll,Wick,Nippon,Hosta,LU,Zetti,Sondey
Chio,Funny-frisch,Lorenz,Pringles,Crunchips,Ültje,NicNac's,Doritos,Lay's,Kettle,Tyrrells,Tyrrell's,Fonzies,Tuc,Pom-Bär,Pombär,Kelly's,Huober,Snyder's,Saltletts,Farmer's Snack,Alesto,Cheetos,Bugles,XOX,Hitschler,7 Days,Snack Day,Chester's,Dr. Soldan,Driscoll's
Coca-Cola,Fanta,Sprite,Pepsi,Schwip Schwap,Mezzo Mix,Vita Cola,Afri Cola,Bionade,Club Mate,Red Bull,Monster,Monster Energy,Rockstar,Gönrgy,Gerolsteiner,Volvic,Vittel,Evian,Apollinaris,Adelholzener,Vöslauer,San Pellegrino,Krumbach,Ensinger,Teinacher,Rosbacher,Vilsa,Franken Brunnen,Granini,Hohes C,Valensina,Punica,Capri-Sun,Rauch,Happy Day,Pfanner,Albi,Amecke,Beckers Bester,Wolfra,Rabenhorst,True Fruits,Innocent,Lipton,Nestea,Fuze Tea,Fuzetea,Schweppes,Thomas Henry,Fever-Tree,Almdudler,Dirtea,Bravo,Eizbach
Krombacher,Veltins,Bitburger,Warsteiner,Beck's,König Pilsener,Radeberger,Hasseröder,Jever,Flensburger,Paulaner,Franziskaner,Erdinger,Augustiner,Tegernseer,Hacker-Pschorr,Löwenbräu,Spaten,Schöfferhofer,Maisel's,Desperados,Corona,Corona Extra,Heineken,Carlsberg,Astra,Holsten,Störtebeker,Stuttgarter Hofbräu,Dinkelacker,Rothaus,Gold Ochsen,Turmbräu,Oettinger,Kulmbacher,Mönchshof,Zötler,Meckatzer,Staropramen,Budweiser,Clausthaler,Karlsberg,Allgäuer Büble,Memminger
Mumm,Jules Mumm,Fürst von Metternich,Freixenet,MM Extra,Henkell,Söhnlein Brillant,Kessler,Geldermann,Aperol,Campari,Ramazzotti,Jägermeister,Berentzen,Kleiner Feigling,Gorbatschow,Wodka Gorbatschow,Absolut,Smirnoff,Bacardi,Havana Club,Captain Morgan,Jim Beam,Jack Daniel's,Johnnie Walker,Ballantine's,Ballantines,Tullamore Dew,Bombay Sapphire,Gordon's,Hendrick's,Tanqueray,Sierra,Baileys,Batida de Côco,Pitú,Asbach,Chantré,Mariacron,Osborne,Winzer Krems,Suntory,Rotkäppchen Sekt,Martini,Mionetto,Scavi & Ray,Echter Nordhäuser,Kleiner Klopfer,Maker's Mark,Tyrell's
Jacobs,Tchibo,Dallmayr,Melitta,Lavazza,Segafredo,Eduscho,Senseo,Nescafé,Tassimo,Illy,Eilles,Krüger,Teekanne,Meßmer,Bad Heilbrunner,Yogi Tea,Kaba,Nesquik,Caotina,Starbucks
Persil,Ariel,Spee,Perwoll,Weißer Riese,Lenor,Vernel,Coral,Somat,Finish,Fairy,Pril,Palmolive,Frosch,Sagrotan,Domestos,WC Frisch,Bref,Der General,Meister Proper,Ajax,Cillit Bang,Calgon,Vanish,Dr. Beckmann,Swiffer,Vileda,Zewa,Tempo,Charmin,Hakle,Lotus,Kleenex,Regina,Nivea,Dove,Axe,Rexona,Fa,Duschdas,Dusch Das,Sebamed,Head & Shoulders,Fructis,Garnier,Garnier Fructis,Pantene,Pantene Pro-V,Schauma,Syoss,Gliss,Gliss Kur,Elvital,L'Oréal,L'Oréal Paris,Colgate,Odol,Odol-med3,Elmex,Meridol,Oral-B,Sensodyne,Blend-a-med,Listerine,Signal,Dentagard,Gillette,Wilkinson,Always,Always Discreet,o.b.,Tampax,Carefree,Pampers,Penaten,Bübchen,Hipp,Alete,Bebivita,Aptamil,Milupa,Labello,Neutrogena,CD,Kneipp,Tetesept,Abtei,Doppelherz,Toppits,Swirl,Duracell,Varta,Energizer,Tesa,Schwarzkopf,Taft,Bebe,Florena,Denkmit
Whiskas,Sheba,Felix,Kitekat,Gourmet,Purina,Purina One,Pedigree,Cesar,Frolic,Dreamies,Catsan,Royal Canin,Vitakraft,Perfect Fit,Animonda,Rinti
`.split(/[,\n]/).map(norm).filter(Boolean));

// Wörter, mit denen ein Name beginnt, ohne eine Marke zu sein
const PLAIN = /^(bio|premium|classic|original|sweet|mini|maxi|xxl|xl|big|grill|party|snack|deluxe|vegane?[rs]?|vegetarische[rs]?|veggie|rinder|rinds|rind|schweine?|kalbs?|lamm|puten|pute|hahnchen|geflugel|enten|ganse|wild|haus|land|berg|alm|hof|natur|gemuse|obst|salat|kase|fleisch|fisch|brat|koch|roh|tk|teller|feinschmecker|gourmet|exotic|exotische[rs]?|junge[rs]?|kleine[rs]?|grosse[rs]?|zarte[rs]?|feine[rs]?|echte[rs]?|susse[rs]?|rote[rs]?|grune[rs]?|gelbe[rs]?|weisse[rs]?|schwarze[rs]?|bunte[rs]?|helle[rs]?|dunkle[rs]?|frische[rs]?|reife[rs]?|lose[rs]?|ganze[rs]?|milde[rs]?|deutsche[rs]?|sudtiroler|tiroler|schweizer|allgauer|wiener|nurnberger|thuringer|munchner|frankfurter|berliner|hamburger|elsasser|schwarzwalder|holsteiner|danische[rs]?|norweger|raketen|leucht|glucksklee|rosen|tulpen|primel|topf|weihnachts|silvester|oster|advents|rosenstrauss|galia|jambon|wagyu|angus|zero|double|chicken|beef|schlemmer|kuchenfertige?[rs]?|mailander|prosciutto|limoncino|mavrodaphne|kidney|frites|frikadellen|high|protein|ready|snacks?)$|(ische?[rs]?|ige[rs]?|liche[rs]?|ierte[rs]?)$|^ge[a-z]+(t|en)e?[rsn]?$/;

// Bekannte Marke am Anfang, so geschrieben wie im Prospekt
function listed(text) {
  const words = String(text || '').trim().split(/\s+/);
  for (let k = Math.min(5, words.length); k; k--) if (BRANDS.has(norm(words.slice(0, k).join(' ')))) return words.slice(0, k).join(' ');
  return '';
}
// Marke am Anfang eines Namens. '' = keine
const memo = new Map();
export function brandOf(name) {
  const text = String(name || '').trim();
  if (memo.has(text)) return memo.get(text);
  const words = text.split(/\s+/);
  let out = listed(text);
  if (!out && words.length > 1) {
    const w = norm(words[0]);
    if (w.length > 2 && !w.includes(' ') && /^[A-ZÄÖÜÉ]/.test(words[0]) && !PLAIN.test(w) && !canonical(words[0]) && resolveItem(words[0]).category === 'sonstiges') out = words[0];
  }
  out = out.replace(/[,;:]$/, '');
  memo.set(text, out);
  return out;
}
// Kurz für schmale Stellen: „REWE Beste Wahl“ → „REWE“
export const shortBrand = (brand) => brand.replace(/^REWE Beste Wahl$/i, 'REWE').replace(/^REWE Bio \+ vegan$/i, 'REWE Bio');
// Nennt ein Text irgendwo eine bekannte Marke? („1 Packung, Barilla“) Rückgabe: Schlüssel oder ''
export function brandIn(text) {
  const words = norm(text).split(' ').filter(Boolean);
  for (let i = 0; i < words.length; i++) for (let k = Math.min(4, words.length - i); k; k--) { const key = words.slice(i, i + k).join(' '); if (BRANDS.has(key) && key.length > 2) return key; }
  return '';
}

const cut = (s, max) => { if (s.length <= max) return s; const t = s.slice(0, max + 1); return t.slice(0, Math.max(t.lastIndexOf(' '), 12)).trim(); };
// Das Produkt, wie es im Regal steht, passend zum gesuchten Artikel. '' = sagt nicht mehr als der Artikel selbst („Limetten“)
export function productFor(offer, item, max = 40) {
  const parts = alternatives(offer.n);
  const want = canonical(item) || norm(item);
  const brand = brandOf(parts[0]);
  const own = (p) => keysOf(classify(p, '').names, { parents: false });
  const words = norm(item);
  const tight = words.replace(/ /g, '');
  // Erst das ganze Wort („Tofu natur“ vor „Räuchertofu“), dann als Teil, dann nach Warenkunde
  const part = parts.find((p) => norm(p) === words || (norm(p) === norm(brand) && own(p).has(want))) || parts.find((p) => ` ${norm(p)} `.includes(` ${words} `)) || parts.find((p) => norm(p).replace(/ /g, '').includes(tight)) || parts.find((p) => own(p).has(want)) || parts.find((p) => fitsDish(own(p), item)) || parts[0];
  const label = (part !== parts[0] && brand && !listed(part) ? `${brand} ${part}` : part).replace(/^(?:frische[rs]?)\s+/i, '').replace(/,(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();
  if (norm(label) === words || (!brandOf(label) && canonical(label) === want && !label.includes(' '))) return '';
  return cut(label, max);
}
// Nur die Marke des passenden Produkts: „Penne“ ← „Delverde Pasta“ → „Delverde“
export const brandFor = (offer, item) => shortBrand(brandOf(productFor(offer, item, 200) || ''));
