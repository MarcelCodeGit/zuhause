// Lektion 3 · Prozesse: Prozesse modellieren mit BPMN 2.0
const D = (id, cx, cy, sym) => `<g data-id="${id}" class="gw"><polygon points="${cx},${cy - 12} ${cx + 12},${cy} ${cx},${cy + 12} ${cx - 12},${cy}" class="gw"/></g><text x="${cx}" y="${cy + 4}" text-anchor="middle" class="tx">${sym}</text>`;
const T = (id, x, y, w, hh, a, b) => `<rect data-id="${id}" x="${x}" y="${y}" width="${w}" height="${hh}" rx="6" class="bx"/><text x="${x + w / 2}" y="${y + hh / 2 - (b ? 1 : -3)}" text-anchor="middle" class="ts">${a}</text>${b ? `<text x="${x + w / 2}" y="${y + hh / 2 + 7}" text-anchor="middle" class="ts">${b}</text>` : ''}`;
const F = (id, d) => `<path data-id="${id}" d="${d}" class="ln" marker-end="url(#b3)"/>`;
const ORDER_SVG = `<svg viewBox="0 -10 440 150" xmlns="http://www.w3.org/2000/svg">
<defs><marker id="b3" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0L8,4L0,8z" class="ac"/></marker></defs>
<circle data-id="s" cx="12" cy="90" r="7" class="ev"/>
${F('f1', 'M19,90 H25')}${T('t1', 26, 75, 58, 30, 'Bestellung', 'prüfen')}${F('f2', 'M84,90 H87')}
${D('g1', 100, 90, '×')}
${F('fYes', 'M100,78 V35 H115')}<text x="104" y="52" class="ts">&gt; 1.000 €</text>
${T('t2', 116, 20, 62, 30, 'Freigabe', 'Teamleitung')}${F('f3', 'M178,35 H183')}
${D('g2', 196, 35, '×')}
${F('fRej', 'M196,23 V14')}<circle data-id="e2" cx="196" cy="6" r="7" class="ev2"/><text x="208" y="9" class="ts">abgelehnt</text>
${F('fOk', 'M208,35 H221 V77')}<text x="211" y="30" class="ts">ok</text>
${F('fNo', 'M112,90 H208')}<text x="140" y="85" class="ts">≤ 1.000 €</text>
${D('g3', 221, 90, '×')}${F('f6', 'M233,90 H237')}
${D('g4', 250, 90, '+')}
${F('f7', 'M250,78 V69 H265')}${F('f8', 'M250,102 V111 H265')}
${T('t3', 266, 56, 64, 26, 'Kommissionieren')}${T('t4', 266, 98, 64, 26, 'Rechnung erstellen')}
${F('f9', 'M330,69 H346 V77')}${F('f10', 'M330,111 H346 V103')}
${D('g5', 346, 90, '+')}${F('f11', 'M358,90 H361')}
${T('t5', 362, 75, 46, 30, 'Versenden')}${F('f12', 'M408,90 H414')}
<circle data-id="e1" cx="422" cy="90" r="7" class="ev2"/>
</svg>`;
const base = ['s', 'f1', 't1', 'f2', 'g1'];
const tail = ['g3', 'f6', 'g4', 'f7', 'f8', 't3', 't4', 'f9', 'f10', 'g5', 'f11', 't5', 'f12', 'e1'];

export default {
  minutes: 30,
  lead: 'BPMN ist die gemeinsame Sprache von Fachbereich, Berater:innen und Entwickler:innen, wenn es um Abläufe geht – und die Grundlage vieler Workflow-Engines. Wer sauber modellieren kann, sieht Engpässe, Medienbrüche und Automatisierungspotenzial auf einen Blick.',
  goals: [
    'die wichtigsten BPMN-Elemente lesen und richtig einsetzen',
    'exklusive, parallele und inklusive Gateways unterscheiden',
    'Pools, Lanes, Sequenz- und Nachrichtenflüsse richtig verwenden',
    'typische Modellierungsfehler (z. B. Deadlocks) erkennen',
    'einen einfachen Geschäftsprozess selbst modellieren',
  ],
  blocks: [
    { type: 'text', h: '1. Wozu BPMN?', md: `**BPMN 2.0** (Business Process Model and Notation) ist ein ISO-Standard (ISO/IEC 19510) der Object Management Group. Er hat zwei Stärken, die andere Notationen (EPK, Flussdiagramme, UML-Aktivitätsdiagramme) so nicht vereinen:
- **Lesbar für Fachleute** – mit ein paar Grundsymbolen versteht man ein Modell ohne Schulung.
- **Ausführbar für Maschinen** – BPMN hat eine präzise Semantik und ein XML-Format. Workflow-Engines wie Camunda oder Flowable führen Modelle direkt aus.

Man unterscheidet grob drei Detailstufen: **beschreibend** (Überblick für Management), **analytisch** (vollständig mit Ausnahmen, für Analyse und Verbesserung) und **ausführbar** (mit technischen Details für eine Engine).` },
    { type: 'text', h: '2. Die Grundelemente', md: `Fast jedes Modell kommt mit vier Familien aus:

**Ereignisse (Kreise)** – etwas *passiert*:
- **Startereignis** (dünner Kreis): „Bestellung eingegangen“
- **Zwischenereignis** (doppelter Kreis): „3 Tage gewartet“ (Timer), „Zahlung eingegangen“ (Nachricht)
- **Endereignis** (dicker Kreis): „Bestellung versendet“

**Aktivitäten (abgerundete Rechtecke)** – jemand *tut* etwas: „Rechnung prüfen“. Ein **Teilprozess** (mit +) fasst mehrere Schritte zusammen. Benennung: **Verb + Objekt**.

**Gateways (Rauten)** – der Fluss *verzweigt oder vereinigt* sich (Details unten). Gateways entscheiden nichts selbst – die Entscheidung trifft die Aktivität davor, das Gateway leitet nur weiter.

**Flüsse:** Der **Sequenzfluss** (durchgezogener Pfeil) verbindet Elemente *innerhalb* eines Pools. Der **Nachrichtenfluss** (gestrichelt) verbindet *verschiedene* Pools, also unabhängige Beteiligte wie Kunde und Unternehmen.

**Pools und Lanes:** Ein **Pool** steht für einen Beteiligten mit eigenem Prozess (Firma, Kunde, Lieferant). **Lanes** teilen einen Pool in Rollen oder Abteilungen (Vertrieb, Lager, Buchhaltung).` },
    { type: 'match', prompt: 'Ordne die BPMN-Elemente ihrer Bedeutung zu.', pairs: [
      ['Dünner Kreis', 'Startereignis'],
      ['Dicker Kreis', 'Endereignis'],
      ['Raute mit ×', 'Exklusives Gateway (genau ein Weg)'],
      ['Raute mit +', 'Paralleles Gateway (alle Wege)'],
      ['Gestrichelter Pfeil', 'Nachrichtenfluss zwischen Pools'],
    ], explain: 'Mit diesen fünf plus „Aktivität“ und „Lane“ kannst du bereits 80 % aller Praxismodelle lesen.' },

    { type: 'text', h: '3. Gateways: die Logik im Modell', md: `- **Exklusives Gateway (XOR, ×):** Beim Verzweigen wird **genau ein** ausgehender Weg genommen – abhängig von Bedingungen an den Pfeilen („Betrag > 1.000 €“). Bedingungen müssen sich gegenseitig ausschließen und alle Fälle abdecken (ggf. Standardfluss). Beim Zusammenführen wird jeder ankommende Token einfach durchgelassen.
- **Paralleles Gateway (AND, +):** Beim Verzweigen werden **alle** Wege gleichzeitig gestartet. Beim Zusammenführen wird **gewartet, bis alle** angekommen sind (Synchronisation).
- **Inklusives Gateway (OR, ○):** **Ein oder mehrere** Wege, je nach Bedingungen; die Zusammenführung wartet auf alle tatsächlich gestarteten. Mächtig, aber schwer zu lesen – sparsam einsetzen.
- **Ereignisbasiertes Gateway:** Es geht der Weg weiter, dessen Ereignis **zuerst eintritt** – z. B. „Zahlung eingegangen“ oder „14 Tage vergangen“.

Gedanklich wandert durch das Modell ein **Token** wie eine Spielfigur. Probier es im Modell unten aus.` },
    { type: 'widget', name: 'token', title: 'Token-Spiel: Bestellabwicklung', intro: 'Seitlich wischen, um das ganze Modell zu sehen. Große Bestellungen brauchen eine Freigabe. Danach laufen Kommissionierung und Rechnung **parallel**, und versendet wird erst, wenn **beides** fertig ist.', svg: ORDER_SVG, cases: [
      { label: 'Bestellung 300 €', path: [...base, 'fNo', ...tail], result: 'direkter Weg, beide parallelen Schritte, dann versendet.' },
      { label: '2.500 €, genehmigt', path: [...base, 'fYes', 't2', 'f3', 'g2', 'fOk', ...tail], result: 'Umweg über die Freigabe, danach wie gewohnt.' },
      { label: '2.500 €, abgelehnt', path: [...base, 'fYes', 't2', 'f3', 'g2', 'fRej', 'e2'], result: 'endet nach der Freigabe am Endereignis „abgelehnt“.' },
    ] },
    { type: 'quiz', q: 'Ein Modell verzweigt mit einem **exklusiven** Gateway (×) in zwei Wege und führt sie mit einem **parallelen** Gateway (+) wieder zusammen. Was passiert?', options: [
      'Deadlock – das parallele Gateway wartet ewig auf den zweiten Token, der nie kommt',
      'Nichts Besonderes, der Prozess läuft normal weiter',
      'Beide Wege werden automatisch ausgeführt',
      'Der Prozess wird zweimal abgeschlossen',
    ], correct: 0, explain: 'Klassischer Fehler. Regel: Verzweigung und Zusammenführung sollten denselben Gateway-Typ haben. Der umgekehrte Fehler (+ teilt, × führt zusammen) erzeugt doppelte Ausführung danach („Lack of Synchronization“).' },

    { type: 'text', h: '4. Gute Modelle: die 7 Modellierungsrichtlinien', md: `Aus der Forschung (Mendling, Reijers, van der Aalst: „Seven Process Modeling Guidelines“) stammen einfache Regeln, die Fehler und Missverständnisse messbar reduzieren:
1. **So wenige Elemente wie möglich** verwenden.
2. **Wenig Pfade pro Element** – Gateways mit vielen Ein-/Ausgängen vermeiden.
3. **Ein Start- und ein Endereignis** pro Prozess(ebene), wo möglich.
4. **Strukturiert modellieren** – jede Verzweigung hat eine passende Zusammenführung.
5. **OR-Gateways vermeiden**.
6. **Verb-Objekt-Beschriftungen** – „Rechnung prüfen“ statt „Prüfung“.
7. **Zerlegen, wenn > 50 Elemente**.

Dazu aus der Praxis: Jedes Modell braucht einen **Zweck und eine Zielgruppe**. Ein Modell für die Geschäftsführung sieht anders aus als eines für die Workflow-Engine.` },
    { type: 'quiz', q: 'Welche Aktivitätsbeschriftung entspricht den Richtlinien?', options: ['Kreditantrag prüfen', 'Prüfung', 'Kreditantragsprüfungsprozess', 'Sachbearbeiter'], correct: 0, explain: 'Verb + Objekt macht klar, *was* getan wird. „Sachbearbeiter“ ist eine Rolle und gehört in eine Lane.' },
    { type: 'callout', tone: 'practice', md: `Typische Analysefragen an ein Ist-Modell: Wo wechselt die Lane besonders oft (Übergaben = Wartezeit)? Wo gibt es Medienbrüche (Papier → System)? Welche Schritte sind regelbasiert und wiederholbar (Automatisierungskandidat)? Wo entstehen Schleifen („Rückfrage an Kunde“)? Genau diese Fragen beantwortet Process Mining später mit echten Daten (Lektion 6).` },
    { type: 'order', prompt: 'Urlaubsantrag: Bring die Schritte in eine sinnvolle Reihenfolge.', items: [
      'Startereignis: Urlaubswunsch entsteht',
      'Mitarbeiter: Antrag im Portal stellen',
      'Teamleitung: Antrag prüfen',
      'Exklusives Gateway: genehmigt?',
      'Personalabteilung: Urlaub im System buchen',
      'Endereignis: Urlaub eingetragen',
    ], explain: 'Bei „nein“ würde ein zweiter Pfad zu „Ablehnung mitteilen“ und einem eigenen Endereignis führen.' },

    { type: 'reveal', title: 'Modelliere einen Prozess (auf Papier oder im Kopf)', minutes: 10, task: `Prozess „Reisekostenabrechnung“ in einer Firma:
Mitarbeitende reichen nach einer Dienstreise die Belege ein. Die Teamleitung prüft die Abrechnung. Ist sie unvollständig, geht sie zurück an den Mitarbeiter zur Korrektur. Ist sie in Ordnung, prüft die Buchhaltung die Belege steuerlich **und** gleichzeitig wird die Erstattung im Lohnsystem vorgemerkt. Wenn beides erledigt ist, wird erstattet.

Beschreibe dein Modell in Textform: Lanes, Ereignisse, Aktivitäten, Gateways (mit Typ) und den Rückweg.`, solution: `**Pool** Firma mit **Lanes**: Mitarbeiter:in, Teamleitung, Buchhaltung.

1. Start (Mitarbeiter:in): „Dienstreise beendet“
2. Aktivität: „Abrechnung mit Belegen einreichen“
3. Aktivität (Teamleitung): „Abrechnung prüfen“
4. **XOR-Gateway** „vollständig?“
   - nein → Aktivität (Mitarbeiter:in) „Abrechnung korrigieren“ → zurück zu 3 (Schleife; besser zurück vor 3 als Rücksprung zu 2)
   - ja → weiter
5. **AND-Gateway** (Split) →
   - Buchhaltung: „Belege steuerlich prüfen“
   - Buchhaltung: „Erstattung im Lohnsystem vormerken“
6. **AND-Gateway** (Join) – wartet auf beide
7. Aktivität (Buchhaltung): „Erstattung auszahlen“
8. Ende: „Reisekosten erstattet“

Gute Ergänzungen: ein Timer-Zwischenereignis „Erinnerung nach 7 Tagen“, falls die Korrektur ausbleibt; ein Datenobjekt „Belege“.` },
  ],
  summary: [
    'BPMN 2.0 ist ISO-Standard: lesbar für Fachleute und von Workflow-Engines ausführbar.',
    'Grundelemente: Ereignisse (Kreise), Aktivitäten (Rechtecke, Verb + Objekt), Gateways (Rauten), Flüsse, Pools & Lanes.',
    'XOR = genau ein Weg, AND = alle Wege (Join wartet auf alle), OR = ein oder mehrere, ereignisbasiert = was zuerst eintritt.',
    'Sequenzfluss innerhalb eines Pools, Nachrichtenfluss zwischen Pools.',
    'Gleichen Gateway-Typ für Split und Join verwenden – sonst Deadlock oder Doppelausführung.',
    'Wenige Elemente, strukturiert, klare Beschriftungen – und immer mit Zweck und Zielgruppe modellieren.',
  ],
  cards: [
    ['Was bedeutet ein exklusives Gateway (×)?', 'Beim Split wird genau ein Weg anhand von Bedingungen gewählt; beim Join wird jeder ankommende Token durchgelassen.'],
    ['Was bedeutet ein paralleles Gateway (+)?', 'Split: alle Wege starten gleichzeitig. Join: wartet, bis alle Wege angekommen sind.'],
    ['Sequenzfluss vs. Nachrichtenfluss?', 'Sequenzfluss (durchgezogen) verbindet Elemente innerhalb eines Pools; Nachrichtenfluss (gestrichelt) verbindet verschiedene Pools/Beteiligte.'],
    ['Pool vs. Lane?', 'Pool = eigenständiger Beteiligter mit eigenem Prozess (z. B. Kunde, Firma); Lane = Rolle/Abteilung innerhalb eines Pools.'],
    ['Wann entsteht ein Deadlock?', 'Z. B. wenn ein XOR-Split mit einem AND-Join zusammengeführt wird: Der Join wartet auf einen Token, der nie kommt.'],
    ['Wie beschriftet man Aktivitäten?', 'Verb + Objekt, z. B. „Rechnung prüfen“.'],
    ['Wofür ein ereignisbasiertes Gateway?', 'Wenn der weitere Weg davon abhängt, welches Ereignis zuerst eintritt (z. B. Zahlung vs. Frist abgelaufen).'],
  ],
  resources: [
    { title: 'Camunda Docs: BPMN primer', url: 'https://docs.camunda.io/docs/components/modeler/bpmn/bpmn-primer/', kind: 'doku', minutes: 15, lang: 'en', note: 'Einführung mit Beispielprozess und XML' },
    { title: 'bpmn.org – Spezifikation & Quick Guide', url: 'https://www.bpmn.org/', kind: 'doku', minutes: 20, lang: 'en' },
    { title: 'Zum Selbermodellieren: demo.bpmn.io (kostenlos im Browser)', url: 'https://demo.bpmn.io/', kind: 'tool', minutes: 15, note: 'Praxisaufgabe direkt nachbauen' },
  ],
};
