// Nährwerte: Bundeslebensmittelschlüssel (BLS 4.0, Max Rubner-Institut) – 7.140 Lebensmittel,
// Werte je 100 g essbarer Anteil. Die Datei wird erst geladen, wenn sie gebraucht wird.
import { norm } from '../shopping/catalog.js';

export const BLS_SOURCE = 'Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0';
let loading = null;
let FOODS = null;
let BY_CODE = null;

const STOP = new Set(['frisch', 'frische', 'frischer', 'bio', 'klein', 'kleine', 'gross', 'grosse', 'mittelgross', 'fein', 'grob', 'gehackt', 'gewurfelt',
  'geschnitten', 'gerieben', 'zum', 'zur', 'fur', 'und', 'oder', 'nach', 'belieben', 'etwas', 'evtl', 'tk', 'reif', 'reife', 'weich', 'kalt', 'warm',
  'heiss', 'zimmerwarm', 'abgetropft', 'geschalt', 'naturbelassen', 'unbehandelt', 'unbehandelte', 'saft', 'abrieb', 'von', 'der', 'die', 'das', 'ein', 'eine']);

// Einfache Stammform: Tomaten/Tomate → tomat, Zwiebeln/Zwiebel → zwiebel
export function stem(word) {
  let w = word;
  if (w === 'eier') return 'ei';
  if (w.length > 5 && w.endsWith('en')) w = w.slice(0, -2);
  else if (w.length > 4 && /[nes]$/.test(w)) w = w.slice(0, -1);
  return w;
}
const words = (text) => norm(text).split(' ').filter((w) => w && !STOP.has(w));

// Häufige Zutaten → passender BLS-Eintrag (Code), damit z. B. „Mehl“ Weizenmehl Type 405 ist und nicht Maismehl
const PREFER = {"mehl":"C214100","weizenmehl":"C214100","mehl 405":"C214100","type 405":"C214100","mehl 550":"C214200","weizenmehl 550":"C214200","pizzamehl":"C214200","dinkelmehl":"C234000","vollkornmehl":"C211000","weizenvollkornmehl":"C211000","roggenmehl":"C221000","nudeln":"E401000","pasta":"E401000","spaghetti":"E401000","penne":"E401000","fusilli":"E401000","farfalle":"E401000","rigatoni":"E401000","makkaroni":"E401000","lasagneplatten":"E401000","linguine":"E401000","orecchiette":"E401000","conchiglie":"E401000","paccheri":"E401000","bucatini":"E401000","orzo":"E401000","hartweizennudeln":"E401000","tagliatelle":"E432000","bandnudeln":"E432000","eiernudeln":"E432000","eierteigwaren":"E432000","fettuccine":"E432000","pappardelle":"E432000","vollkornnudeln":"E510000","vollkornpasta":"E510000","eier":"E111100","ei":"E111100","huhnerei":"E111100","eier gr m":"E111100","eier l":"E111100","eigelb":"E112100","eidotter":"E112100","eiweiss":"E113100","eiklar":"E113100","milch":"M113300","vollmilch":"M113300","h milch":"M113300","fettarme milch":"M111200","milch 1 5":"M111200","sahne":"M173800","schlagsahne":"M173800","susse sahne":"M173800","rahm":"M173800","kochsahne":"M171500","kaffeesahne":"M171500","schmand":"M172700","saure sahne":"M172500","sauerrahm":"M172500","sour cream":"M172500","creme fraiche":"M176800","butter":"Q630000","butterschmalz":"Q683000","ghee":"Q683000","zucker":"S111000","weisser zucker":"S111000","salz":"R111000","reis":"C352000","basmatireis":"C352000","jasminreis":"C352000","langkornreis":"C352000","risottoreis":"C352000","sushireis":"C352000","milchreis":"C352000","olivenol":"Q120000","olivenol extra vergine":"Q120000","ol":"Q180000","rapsol":"Q180000","pflanzenol":"Q180000","speiseol":"Q180000","bratol":"Q180000","sonnenblumenol":"Q320000","hackfleisch":"U050100","hack":"U050100","gemischtes hack":"U050100","hackfleisch gemischt":"U050100","rinderhack":"U010100","rinderhackfleisch":"U010100","schweinehack":"U020100","schweinehackfleisch":"U020100","hahnchenbrust":"V4A6100","hahnchenbrustfilet":"V4A6100","hahnchen":"V4A6100","huhnchen":"V4A6100","hahnchenfilet":"V4A6100","putenbrust":"V486100","putenbrustfilet":"V486100","putenschnitzel":"V486100","hahnchenschenkel":"V4A5100","hahnchenkeulen":"V4A5100","schweinefilet":"U611100","schweinelende":"U611100","rinderfilet":"U211100","steak":"U284100","rumpsteak":"U284100","huftsteak":"U284100","rindersteak":"U284100","lachs":"T410100","lachsfilet":"T410100","kabeljau":"T204100","dorsch":"T204100","kabeljaufilet":"T204100","garnelen":"T753100","shrimps":"T753100","krabben":"T753100","gambas":"T753100","scampi":"T753100","thunfisch":"T121902","thunfisch dose":"T121902","parmesan":"M306400","grana padano":"M306400","pecorino":"M306400","parmigiano":"M306400","mozzarella":"M032100","burrata":"M032100","buffelmozzarella":"M032100","stracciatella":"M032100","kase":"M402600","gouda":"M402600","kasescheiben":"M402600","scheibenkase":"M402600","reibekase":"M304600","emmentaler":"M304600","geriebener kase":"M304600","pizzakase":"M304600","quark":"M713100","magerquark":"M713100","speisequark":"M713100","halbfettquark":"M713300","joghurt":"M141300","naturjoghurt":"M141300","griechischer joghurt":"M141500","skyr":"M710100","huttenkase":"M711100","korniger frischkase":"M711100","cottage cheese":"M711100","haferflocken":"C133000","kartoffeln":"K110100","kartoffel":"K110100","festkochende kartoffeln":"K110100","mehligkochende kartoffeln":"K110100","zwiebeln":"G480100","zwiebel":"G480100","gemusezwiebel":"G480100","rote zwiebeln":"G480100","rote zwiebel":"G480100","knoblauch":"G490100","knoblauchzehen":"G490100","knoblauchzehe":"G490100","karotten":"G620100","karotte":"G620100","mohren":"G620100","mohre":"G620100","tomaten":"G561100","tomate":"G561100","rispentomaten":"G561100","cherrytomaten":"G561100","kirschtomaten":"G561100","paprika":"G543100","paprikaschote":"G543100","rote paprika":"G543100","brokkoli":"G312100","broccoli":"G312100","champignons":"K701100","pilze":"K701100","braune champignons":"K701100","sellerie":"G660100","knollensellerie":"G660100","gehackte tomaten":"G568900","geschalte tomaten":"G568900","stuckige tomaten":"G568900","tomaten dose":"G568900","passierte tomaten":"R161200","passata":"R161200","tomatenmark":"R160000","honig":"S120000","backpulver":"R421100","hefe":"R459000","frische hefe":"R459000","hefewurfel":"R459000","trockenhefe":"R458000","bruhe":"X416243","gemusebruhe":"X416243","bruhwurfel":"X416243","gemusefond":"X416243","speisestarke":"C446000","starke":"C446000","maisstarke":"C446000","semmelbrosel":"B821000","paniermehl":"B821000","panko":"B821000","griess":"C219300","hartweizengriess":"C219300","walnusse":"H120100","walnusskerne":"H120100","pinienkerne":"H320100","mandeln":"H210100","gemahlene mandeln":"H210100","kakao":"S711000","backkakao":"S711000","kakaopulver":"S711000","speck":"W415000","bacon":"W415000","speckwurfel":"W415000","schinkenwurfel":"W415000","pancetta":"W415000","schinken":"W424000","kochschinken":"W424000","weisswein":"P210000","rotwein":"P2A3000","bier":"P163000","pils":"P163000","brezel":"B723000","brezeln":"B723000","laugenbrezeln":"B723000","brezen":"B723000","brotchen":"B511000","semmel":"B511000","weckle":"B511000","toastbrot":"B314000","toast":"B314000","bratwurst":"W222600","salsiccia":"W222600","grillwurstchen":"W222600","margarine":"Q400000","nutella":"S145000","nuss nougat creme":"S145000","ziegenkase":"M6A9600","ziegenfrischkase":"M6A9600","rosinen":"F840100","sultaninen":"F840100","kokosmilch":"H154000","feta":"M012200","schafskase":"M012200","halloumi":"M524500","grillkase":"M524500","frischkase":"M713700","doppelrahmfrischkase":"M713700","kraeuterfrischkase":"M713700","philadelphia":"M713700","maultaschen":"X760112","spatzle":"X711512","eierspatzle":"X711512","knopfle":"X711512","schupfnudeln":"E605300","gnocchi":"K270000","ravioli":"E470000","tortellini":"E609200","gries":"C219300","hartweizengries":"C219300"};

// Weitere Zutaten, bei denen die Wortsuche danebenliegt oder nichts findet: Code: Namen
for (const line of `
B782100: fladenbrot,pita,pitataschen,naan
B781200: baguette,ciabatta,stangenbrot
B311000: weissbrot
B271000: bauernbrot,mischbrot,brot,bauernbrote
B783012: wrap,wraps,tortilla,tortillas,weizentortillas,filoteig,yufkateig,strudelteig
C546000: taco shells
B511000: burger buns,burgerbrotchen,hamburgerbrotchen,hot dog brotchen
B723000: laugenstangen,laugenstange
W441000: serranoschinken,serrano,parmaschinken,rohschinken
R141100: ketchup,tomatenketchup,chilisauce,sweet chili sauce
X238310: krautsalat
D079000: flammkuchenteig,pizzateig
Q901000: tahini,tahin,sesammus
M141500: tzatziki
K241200: kartoffelknodel,kartoffelklosse
E606000: semmelknodel
G220100: staudensellerie,stangensellerie
H170100: cashews,cashewkerne
E432000: suppennudeln,ramen,mie nudeln
X1A2010: kartoffelsalat
G761100: zuckerschoten
Y9A1050: falafel
F921900: apfelmus
X344260: aioli
C352000: paellareis
T410100: lachsfilets
C559000: reispapier
E401000: cannelloni,orzo
M402600: manchego
K740100: krauterseitlinge
G543100: spitzpaprika,mini paprika
H862200: misopaste,miso
X361163: vanillesosse,vanillesauce
D710200: loffelbiskuits,amarettini,cantuccini
U010100: burger patties
U255100: suppenfleisch
U541100: geschnetzeltes,gyros,schweineschnitzel
W511000: kassler,kasseler
K391200: rosti
T103100: matjes
T930100: backfisch
H926100: veggie burger,veggie patties
H910200: veggie wurstchen
M602700: camembert,ofenkase
U727100: lammkoteletts
V466182: entenbruste,entenbrust
U221100: rumpsteaks
M052000: paneer,hirtenkase
E470000: gemuse dumplings
X372012: pesto,basilikumpesto
X3A7010: pesto rosso
G345100: kimchi,sauerkraut
H861000: tofu,rauchertofu
R161200: salsa
R160000: currypaste
Y813442: dampfnudeln
G570100: maiskolben
G570132: mais,zuckermais
H480100: chiasamen
C514200: granola
S560000: schokotropfen,zartbitterschokolade
H310100: kurbiskerne
G520802: essiggurken,gewurzgurken
H742902: weisse bohnen,schwarze bohnen,kidneybohnen,kidney bohnen,riesenbohnen
H720902: kichererbsen
H725100: linsen,berglinsen,belugalinsen
H730000: rote linsen
F211100: kirschen
F212100: sauerkirschen
P163000: dunkles
M7A6800: mascarpone
H110600: erdnusse,erdnusskerne
H130100: haselnusse,haselnusskerne
H210100: mandelblattchen,mandelstifte
G560400: getrocknete tomaten
U151100: rindfleisch
U541100: schweinefleisch
H650100: sprossen,mungbohnensprossen
G090200: tk gemuse,mischgemuse
`.trim().split('\n')) { const [code, list] = line.split(': '); for (const n of list.split(',')) PREFER[n] = code; }
// Aus der Dose oder dem Glas sind Hülsenfrüchte schon gegart: ein Drittel der Kalorien
const CANNED = { H725100: 'H730902', H730000: 'H730902', G770400: 'H720902' };

export function foodsLoaded() { return Boolean(FOODS); }
export async function loadFoods(url = './data/foods.json') {
  if (FOODS) return FOODS;
  if (!loading) {
    loading = fetch(url).then((r) => {
      if (!r.ok) throw new Error('Nährwerte konnten nicht geladen werden.');
      return r.json();
    }).then((json) => {
      FOODS = json.foods.map(([code, name, kcal, protein, fat, carbs, fiber, sugar, salt]) => {
        const main = name.split(',')[0];
        return {
          code, name, kcal, protein, fat, carbs, fiber, sugar, salt,
          group: code[0], n: norm(name), c: norm(main).replace(/ /g, ''), stems: words(main).map(stem), all: words(name).map(stem),
          raw: /\broh\b/.test(name), dish: /^[XY]/.test(code),
        };
      });
      BY_CODE = new Map(FOODS.map((f) => [f.code, f]));
      return FOODS;
    }).catch((e) => { loading = null; throw e; });
  }
  return loading;
}
// ---------- Eigene Produkte (Nährwerte vom Foto) ----------
// Gelten für den ganzen Haushalt und haben in Rezepten Vorrang vor dem Bundeslebensmittelschlüssel.
let OWN = [];
let OWN_BY_KEY = new Map();
let ownVersion = 0;
const nameKey = (name) => words(name).map(stem).sort().join(' ') || norm(name);
export const foodsVersion = () => ownVersion;
export function setOwnFoods(rows) {
  const sig = JSON.stringify((rows || []).map((r) => [r.id, r.name, r.brand, r.aliases, r.kcal, r.protein, r.carbs, r.fat, r.fiber, r.piece_g]));
  if (setOwnFoods.sig === sig) return false;
  setOwnFoods.sig = sig;
  OWN = (rows || []).map((r) => ({
    code: `own:${r.id}`, id: r.id, own: true, name: [r.name, r.brand].filter(Boolean).join(' – '),
    kcal: Number(r.kcal) || 0, protein: Number(r.protein) || 0, carbs: Number(r.carbs) || 0, fat: Number(r.fat) || 0, fiber: Number(r.fiber) || 0,
    piece: Number(r.piece_g) > 0 ? Number(r.piece_g) : null, barcode: r.barcode || null,
    n: norm(`${r.name} ${r.brand || ''} ${(r.aliases || []).join(' ')}`),
  }));
  OWN_BY_KEY = new Map();
  (rows || []).forEach((r, i) => { for (const a of [r.name, ...(r.aliases || [])]) OWN_BY_KEY.set(nameKey(a), OWN[i]); });
  // Ausdrücklich zugeordnete Zutaten schlagen zufällig gleiche Produktnamen
  (rows || []).forEach((r, i) => { for (const a of r.aliases || []) OWN_BY_KEY.set(nameKey(a), OWN[i]); });
  ownVersion++;
  return true;
}
export const ownFoods = () => OWN;
export const ownFoodFor = (name) => OWN_BY_KEY.get(nameKey(name)) || null;
export const ownByBarcode = (code) => OWN.find((f) => f.barcode && f.barcode === String(code)) || null;
export function searchOwn(query) {
  const q = norm(query).split(' ').filter(Boolean);
  return OWN.filter((f) => q.every((t) => f.n.includes(t))).sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

export const foodByCode = (code) => (String(code || '').startsWith('own:') ? OWN.find((f) => f.code === code) || null : BY_CODE?.get(code) || null);

function scoreFood(f, q) {
  let score = 0;
  let matched = 0;
  for (const t of q) {
    if (f.stems.includes(t)) { score += 12; matched++; } else if (f.stems.some((s) => s.length > 3 && (s.endsWith(t) || s.startsWith(t)) && t.length > 3)) { score += 7; matched++; } else if (f.all.includes(t)) { score += 5; matched++; }
  }
  if (!matched) return 0;
  if (matched === q.length) score += 6;
  if (f.stems[0] === q[q.length - 1]) score += 8; // Hauptwort steht vorne: "Tomate roh"
  if (f.raw) score += 3;
  if (f.dish) score -= q.length > 2 ? 2 : 8;
  if (/konserve|getrocknet|pulver|tiefgefroren/.test(f.n) && !q.some((t) => /dose|konserve|trocken|pulver|tk/.test(t))) score -= 3;
  score -= f.name.length * 0.04;
  return score;
}

// Lebensmittel suchen (für das Tagebuch): beste Treffer zuerst
export function searchFoods(query, limit = 20) {
  if (!FOODS) return [];
  const q = words(query).map(stem);
  if (!q.length) return [];
  const qc = norm(query).replace(/ /g, '');
  const preferred = PREFER[norm(query)] ? foodByCode(PREFER[norm(query)]) : null;
  const scored = FOODS.map((f) => {
    let sc = scoreFood(f, q);
    // zusammengeschriebene Suche findet getrennte Namen: „Haferflocken“ → „Hafer Flocken“
    if (f.c === qc || stem(f.c) === stem(qc)) sc += 24;
    else if (qc.length > 3 && f.c.startsWith(qc)) sc += 6;
    if (sc > 0) sc -= Math.max(0, f.stems.length - q.length) * 2;
    if (f === preferred) sc += 100;
    return { f, s: sc };
  });
  return scored.filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.f);
}

// Passendes Lebensmittel für eine Zutat ("Tomaten", "Hähnchenbrust", "Olivenöl"). null = unsicher
// „Zwiebel“ kommt hundertfach vor: jede Zutat nur einmal in 7.140 Lebensmitteln suchen
const found = new Map();
export function matchFood(name) {
  const own = ownFoodFor(name);
  if (own) return own;
  if (!FOODS) return null;
  const key = norm(name);
  if (!found.has(key)) found.set(key, searchMatch(name, key));
  return found.get(key);
}
function searchMatch(name, key) {
  const code = PREFER[key] || PREFER[key.split(' ').slice(-2).join(' ')] || PREFER[key.split(' ').pop()];
  if (code && BY_CODE.has(code)) return BY_CODE.get(code);
  const q = words(name).map(stem);
  if (!q.length) return null;
  const head = q[q.length - 1];
  let best = null;
  let bestScore = 0;
  for (const f of FOODS) {
    // Gerichte (z. B. „Ofenkäse mit Thymian“) nur, wenn die Zutat selbst mehrere Wörter hat
    if (f.dish && q.length < 3) continue;
    if (!f.stems.some((s) => s === head || (head.length > 3 && s.endsWith(head)))) continue;
    const sc = scoreFood(f, q);
    if (sc > bestScore) { best = f; bestScore = sc; }
  }
  return bestScore >= 14 ? best : null;
}

// Nährwerte eines Rezepts pro Portion. ingredients: [{name, grams}], Rückgabe mit Abdeckung in %
const IGNORE = /^(wasser|leitungswasser|salz|pfeffer|salz und pfeffer|eis|eiswurfel|eiswuerfel|muskat|muskatnuss|oregano|thymian|rosmarin|lorbeer|lorbeerblatt|lorbeerblatter|kreuzkummel|cumin|paprikapulver|currypulver|curry|zimt|chiliflocken|chilipulver|cayennepfeffer|kurkuma|nelken|kardamom|piment|majoran|vanille|vanilleschote|italienische krauter|krauter der provence|gewurze|backaroma|chili|chilischote|koriander|petersilie|basilikum|schnittlauch|dill|minze|salbei|estragon|kerbel|kresse|bunte krauter|krauter|frische krauter|kummel|essig|weissweinessig|apfelessig|reisessig|balsamico|(taco|gyros|grill) gewurz|garam masala|safran|zitronengras|worcestershiresauce|fond|za atar|agar agar|pfefferkorner|meersalz|nori)$/;
export function recipeNutrition(ingredients, servings = 1) {
  const sum = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  let total = 0;
  let known = 0;
  const parts = [];
  for (const ing of ingredients || []) {
    if (!ing?.name) continue;
    const k = norm(ing.name);
    if (IGNORE.test(k)) continue;
    total++;
    let food = ing.food ? foodByCode(ing.food) : matchFood(ing.name);
    if (food && !ing.food && (ing.unit === 'Dose' || ing.unit === 'Glas') && CANNED[food.code]) food = foodByCode(CANNED[food.code]) || food;
    const grams = food?.piece && ing.amount > 0 && (ing.unit === 'Stück' || ing.unit == null) ? ing.amount * food.piece : ing.grams;
    if (!food || !(grams > 0)) { parts.push({ name: ing.name, food: food?.name || null, own: Boolean(food?.own), grams: null }); continue; }
    known++;
    const f = grams / 100;
    sum.kcal += food.kcal * f;
    sum.protein += (food.protein || 0) * f;
    sum.carbs += (food.carbs || 0) * f;
    sum.fat += (food.fat || 0) * f;
    sum.fiber += (food.fiber || 0) * f;
    parts.push({ name: ing.name, food: food.name, code: food.code, own: Boolean(food.own), grams: Math.round(grams) });
  }
  const per = Math.max(1, Number(servings) || 1);
  const r = (x, d = 1) => Math.round((x / per) * 10 ** d) / 10 ** d;
  return {
    kcal: Math.round(sum.kcal / per), protein: r(sum.protein), carbs: r(sum.carbs), fat: r(sum.fat), fiber: r(sum.fiber),
    coverage: total ? Math.round((known / total) * 100) : 0, parts,
  };
}

// Bewertung für Listen: Eiweiß je 100 kcal und kurze Merkmale
export function nutritionBadges(n) {
  if (!n || !(n.kcal > 0) || (n.coverage ?? 100) < 50) return [];
  const density = (n.protein / n.kcal) * 100;
  const out = [];
  if (n.protein >= 25 || density >= 8) out.push('proteinreich');
  if (n.kcal <= 450) out.push('leicht');
  if (n.fiber >= 8) out.push('ballaststoffreich');
  return out;
}
export const proteinDensity = (n) => (n?.kcal > 0 ? Math.round((n.protein / n.kcal) * 1000) / 10 : null);
