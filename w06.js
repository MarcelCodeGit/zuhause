// Lektion 6 · Prozesse: Process Mining
const TRACES = {
  'P-101': ['Anfordern', 'Freigeben', 'Bestellen', 'Wareneingang', 'Rechnung', 'Zahlen'],
  'P-102': ['Anfordern', 'Freigeben', 'Bestellen', 'Wareneingang', 'Rechnung', 'Zahlen'],
  'P-103': ['Anfordern', 'Freigeben', 'Bestellen', 'Rechnung', 'Wareneingang', 'Zahlen'],
  'P-104': ['Anfordern', 'Freigeben', 'Bestellen', 'Ändern', 'Bestellen', 'Wareneingang', 'Rechnung', 'Zahlen'],
  'P-105': ['Anfordern', 'Bestellen', 'Wareneingang', 'Rechnung', 'Zahlen'],
  'P-106': ['Anfordern', 'Freigeben', 'Bestellen', 'Wareneingang', 'Rechnung', 'Zahlen'],
  'P-107': ['Anfordern', 'Freigeben', 'Bestellen', 'Ändern', 'Bestellen', 'Rechnung', 'Wareneingang', 'Zahlen'],
  'P-108': ['Anfordern', 'Freigeben', 'Bestellen', 'Wareneingang', 'Rechnung', 'Zahlen'],
};
const LOG = Object.entries(TRACES).flatMap(([c, acts], i) => acts.map((a, k) => [c, a, `${String(3 + i).padStart(2, '0')}.03. ${String(8 + k).padStart(2, '0')}:${String((i * 7 + k * 13) % 60).padStart(2, '0')}`]));

export default {
  minutes: 30,
  lead: 'Prozessmodelle zeigen, wie ein Ablauf laufen *soll*. Process Mining zeigt, wie er *wirklich* läuft – rekonstruiert aus den Spuren, die jedes ERP-, CRM- oder Ticketsystem ohnehin hinterlässt. Das Feld verbindet Data Science und Prozessmanagement und gehört zu den gefragtesten Themen der Wirtschaftsinformatik.',
  goals: [
    'erklären, was ein Eventlog ist und welche Attribute es braucht',
    'die drei Arten von Process Mining unterscheiden: Discovery, Conformance, Enhancement',
    'einen Directly-Follows-Graphen lesen und seine Grenzen kennen',
    'Varianten, Nacharbeit und Regelverstöße in Daten finden',
    'ein Process-Mining-Projekt in der Praxis aufsetzen',
  ],
  blocks: [
    { type: 'text', h: '1. Die Idee: Prozesse aus Daten rekonstruieren', md: `Jedes Mal, wenn in SAP eine Bestellung angelegt, eine Rechnung gebucht oder ein Ticket geschlossen wird, entsteht ein Datensatz mit Zeitstempel. Fügt man diese Ereignisse pro Vorgang zusammen, erhält man ein **Eventlog**. Process Mining (geprägt vor allem von Wil van der Aalst, „Godfather of Process Mining“) wertet solche Logs aus.

Ein Eventlog braucht mindestens drei Spalten:
- **Case ID** – zu welchem Vorgang gehört das Ereignis? (Bestellnummer, Ticketnummer)
- **Aktivität** – was ist passiert? („Rechnung gebucht“)
- **Zeitstempel** – wann?

Optional, aber wertvoll: **Ressource** (wer?), Kosten, Beträge, Lieferant, Werk … Damit lassen sich später Fragen stellen wie „Ist es bei Lieferant X langsamer?“.

Die Abfolge der Aktivitäten eines Falls heißt **Trace**; Fälle mit gleicher Abfolge bilden eine **Variante**.` },
    { type: 'quiz', q: 'Welche Information ist für ein Eventlog **unverzichtbar**?', options: ['Case ID, Aktivität und Zeitstempel', 'Kosten, Ressource und Abteilung', 'Ein vorhandenes BPMN-Modell', 'Die Prozessverantwortlichen'], correct: 0, explain: 'Ohne Fall-Zuordnung, Aktivität und Reihenfolge (Zeitstempel) lässt sich kein Ablauf rekonstruieren. Alles andere reichert die Analyse an.' },

    { type: 'text', h: '2. Drei Arten von Process Mining', md: `1. **Process Discovery:** Aus dem Log automatisch ein Modell erzeugen – ohne Vorwissen. Ergebnis: wie der Prozess tatsächlich läuft, inklusive aller Umwege.
2. **Conformance Checking:** Log und Soll-Modell vergleichen. Wo weicht die Realität ab? Wurden Freigaben übersprungen, Schritte doppelt gemacht, Reihenfolgen vertauscht? Wichtig für Compliance und Audits.
3. **Enhancement:** Ein Modell mit Zusatzinformationen anreichern – vor allem **Zeiten** (Durchlauf-, Warte- und Bearbeitungszeiten), um Engpässe zu finden, oder Häufigkeiten, Kosten und Ressourcen.` },
    { type: 'match', prompt: 'Welche Art von Process Mining ist das?', pairs: [
      ['„Wie läuft unser Einkauf eigentlich?“ – Modell aus SAP-Daten erzeugen', 'Discovery'],
      ['„Wie oft wurde ohne Freigabe bestellt?“', 'Conformance Checking'],
      ['„Wo warten Rechnungen am längsten?“', 'Enhancement (Performance)'],
    ] },

    { type: 'text', h: '3. Der Directly-Follows-Graph (DFG)', md: `Das einfachste und in Tools verbreitetste Discovery-Ergebnis ist der **Directly-Follows-Graph**: Jede Aktivität ist ein Knoten; ein Pfeil von A nach B mit der Zahl n bedeutet: „In n Fällen kam B **direkt nach** A.“

Unten siehst du ein kleines Eventlog aus dem Einkauf (Purchase-to-Pay) mit acht Bestellungen. Schau dir den Graphen an und blende mit dem Regler seltene Pfade aus:` },
    { type: 'widget', name: 'dfg', title: 'Eventlog → Prozessgraph', log: LOG, height: 228, pos: {
      '▶': [100, 0], Anfordern: [100, 30], Freigeben: [55, 62], Bestellen: [100, 96], 'Ändern': [170, 120],
      Wareneingang: [52, 150], Rechnung: [148, 168], Zahlen: [100, 202], '■': [100, 228],
    } },
    { type: 'quiz', q: 'Was fällt im Graphen bei Bestellung P-105 auf?', options: [
      'Von „Anfordern“ geht es direkt zu „Bestellen“ – die Freigabe wurde übersprungen',
      'Die Rechnung kam vor dem Wareneingang',
      'Die Bestellung wurde geändert und neu bestellt',
      'Es wurde nie gezahlt',
    ], correct: 0, explain: 'Die Kante Anfordern → Bestellen (1×) ist ein klassischer Compliance-Befund („Maverick Buying“). Genau so etwas findet Conformance Checking systematisch.' },
    { type: 'callout', tone: 'warn', title: 'Grenzen des DFG', md: `Der DFG ist intuitiv, aber er **zeigt keine echte Parallelität** und kann **Wege vortäuschen, die kein einziger Fall gegangen ist** (jede Kante ist für sich korrekt, die Kombination nicht unbedingt). Bei echten Daten mit Hunderten Varianten entsteht schnell ein unlesbares „Spaghetti-Modell“ – deshalb filtert man nach Häufigkeit (wie mit dem Regler oben). Wer präzise Modelle braucht, nutzt Algorithmen wie den **Inductive Miner**, der garantiert korrekte Modelle (Petri-Netze bzw. BPMN mit sauberen Gateways) erzeugt.` },

    { type: 'text', h: '4. Typische Analysen und Kennzahlen', md: `Mit einem sauberen Log beantwortet man in kurzer Zeit Fragen, für die früher wochenlange Interviews nötig waren:
- **Varianten:** Wie viele unterschiedliche Abläufe gibt es? Oft decken wenige Varianten den Großteil der Fälle ab („Happy Path“) – und der lange Schwanz verursacht den Großteil des Aufwands.
- **Nacharbeit (Rework):** Wie oft werden Schritte wiederholt (Bestellung ändern, Rückfragen)? Jede Schleife kostet Zeit und Geld.
- **Durchlaufzeit:** von Start bis Ende – Mittelwert *und* Verteilung (Median, 90 %-Perzentil).
- **Wartezeiten:** Zwischen welchen Schritten vergeht die meiste Zeit? Meist ist nicht die Bearbeitung das Problem, sondern das Liegen.
- **Regelverstöße:** z. B. Rechnung vor Bestellung („After-the-fact-PO“), fehlende Freigaben, Vier-Augen-Prinzip verletzt (gleiche Person bestellt und gibt frei).
- **Automatisierungsquote:** Anteil der Schritte, die von Systemnutzern/Bots statt Menschen ausgeführt werden.` },
    { type: 'quiz', q: 'Im Beispiel-Log: In wie vielen der 8 Fälle gibt es Nacharbeit (Bestellung geändert)?', options: ['2 Fälle (25 %)', '1 Fall (12,5 %)', '3 Fälle (37,5 %)', 'Keine'], correct: 0, explain: 'P-104 und P-107 enthalten „Ändern“ und danach ein zweites „Bestellen“. In der Variantenliste des Widgets siehst du das direkt.' },

    { type: 'text', h: '5. Process Mining in der Praxis', md: `**Werkzeuge:** Kommerziell z. B. Celonis, SAP Signavio Process Intelligence, Microsoft Power Automate Process Mining, Disco; Open Source z. B. **pm4py** (Python) und ProM.

**Die eigentliche Arbeit ist die Datenextraktion.** In einem ERP liegt der Einkauf über viele Tabellen verteilt (in SAP z. B. Bestellköpfe und -positionen, Materialbelege, Rechnungsbelege, Änderungsprotokolle). Man muss entscheiden:
- **Was ist ein Fall?** Die Bestellung? Die Bestellposition? Die Rechnung? Eine Rechnung kann mehrere Bestellungen betreffen – solche *n:m-Beziehungen* führen beim „Plattdrücken“ auf eine Case ID zu Verzerrungen. Deshalb gewinnt **Object-Centric Process Mining** (Lektion 29) an Bedeutung.
- **Welche Zeitstempel** sind verlässlich (Buchungsdatum vs. Erfassungszeitpunkt)?
- **Datenschutz:** Ressourcen-Auswertungen können Leistungskontrolle ermöglichen – das ist mitbestimmungspflichtig (Betriebsrat) und datenschutzrechtlich heikel. Häufig wird pseudonymisiert.

Der Projektablauf ähnelt CRISP-DM: Fragestellung → Extraktion → Analyse → Maßnahmen → Wirkung messen. Process Mining ist kein einmaliges Bild, sondern wird zunehmend **dauerhaft** zur Prozesssteuerung eingesetzt.` },
    { type: 'order', prompt: 'Bring ein Process-Mining-Projekt in eine sinnvolle Reihenfolge.', items: [
      'Fragestellung und Prozess abgrenzen (z. B. Einkauf Werk Ulm)',
      'Case-Begriff, Aktivitäten und Zeitstempel in den Quellsystemen festlegen',
      'Daten extrahieren und zu einem Eventlog transformieren',
      'Discovery, Varianten- und Performance-Analyse',
      'Ursachen mit dem Fachbereich klären und Maßnahmen ableiten',
      'Wirkung der Maßnahmen im Log weiter messen',
    ] },

    { type: 'reveal', title: 'Einen Ticketprozess analysieren', minutes: 10, task: `Dein Team nutzt ein Ticketsystem (z. B. Jira oder ServiceNow) für IT-Anfragen. Jedes Ticket durchläuft Status wie „Neu“, „In Bearbeitung“, „Warten auf Kunde“, „Gelöst“, „Wiedereröffnet“, „Geschlossen“.

1. Wie sähe das Eventlog aus (Case ID, Aktivität, Zeitstempel, sinnvolle Zusatzattribute)?
2. Formuliere drei konkrete Analysefragen.
3. Welche Kennzahl würdest du als Erstes berichten?`, solution: `1. **Eventlog:** Case ID = Ticketnummer; Aktivität = Statuswechsel („Status → In Bearbeitung“) bzw. Ereignisse wie „Kommentar“, „Zuweisung an Team X“; Zeitstempel = Zeitpunkt der Änderung (aus der Änderungshistorie). Attribute: Kategorie, Priorität, Team, Kanal (Mail/Portal), Kunde/Abteilung (pseudonymisiert).
2. **Fragen:**
   - Wie hoch ist die Wiedereröffnungsquote und bei welchen Kategorien am höchsten? (Nacharbeit)
   - Wie viel der Durchlaufzeit entfällt auf „Warten auf Kunde“ bzw. auf Wartezeit bis zur ersten Bearbeitung?
   - Wie oft wird ein Ticket zwischen Teams weitergereicht („Ping-Pong“), und verlängert das die Lösung?
3. **Erste Kennzahl:** z. B. Median und 90 %-Perzentil der Zeit bis zur Lösung pro Priorität – plus Anteil der Tickets, die das SLA reißen. Das versteht jede Führungskraft sofort und zeigt, wo man anfangen sollte.` },
  ],
  summary: [
    'Process Mining rekonstruiert reale Prozesse aus Eventlogs (Case ID, Aktivität, Zeitstempel).',
    'Discovery (Modell finden), Conformance (Soll-Ist-Abweichungen), Enhancement (Zeiten, Engpässe, Kosten).',
    'Der DFG zählt direkte Nachfolger; einfach, aber ohne Parallelität und mit Scheinpfaden – nach Häufigkeit filtern.',
    'Typische Befunde: viele Varianten, Nacharbeit, Wartezeiten, übersprungene Freigaben.',
    'Der Hauptaufwand liegt in der Extraktion: Case-Begriff, Zeitstempel, n:m-Beziehungen, Datenschutz.',
  ],
  cards: [
    ['Mindestattribute eines Eventlogs?', 'Case ID, Aktivität, Zeitstempel.'],
    ['Was ist eine Variante?', 'Eine Gruppe von Fällen mit identischer Aktivitätsabfolge (Trace).'],
    ['Discovery vs. Conformance vs. Enhancement?', 'Discovery: Modell aus Daten erzeugen. Conformance: Log mit Soll-Modell vergleichen. Enhancement: Modell mit Zeiten/Kosten/Häufigkeiten anreichern.'],
    ['Was zeigt ein Directly-Follows-Graph?', 'Wie oft Aktivität B direkt auf Aktivität A folgt – über alle Fälle.'],
    ['Zwei Schwächen des DFG?', 'Keine echte Parallelität; Kombinationen von Kanten können Wege zeigen, die kein Fall gegangen ist (und Spaghetti bei vielen Varianten).'],
    ['Was ist Maverick Buying im Process Mining?', 'Bestellungen ohne vorgeschriebene Freigabe oder am Einkaufsprozess vorbei – ein typischer Conformance-Befund.'],
    ['Größte Herausforderung bei Process Mining in ERP-Systemen?', 'Datenextraktion: Case-Begriff festlegen, verteilte Tabellen verknüpfen, n:m-Beziehungen, verlässliche Zeitstempel, Datenschutz.'],
  ],
  resources: [
    { title: 'Coursera: Process Mining – Data Science in Action (Wil van der Aalst)', url: 'https://www.coursera.org/learn/process-mining', kind: 'kurs', minutes: 60, lang: 'en', note: 'kostenlos im Audit-Modus; erste Woche reicht als Einstieg' },
    { title: 'pm4py – Process Mining in Python (Dokumentation)', url: 'https://pm4py.fit.fraunhofer.de/documentation', kind: 'doku', minutes: 30, lang: 'en', note: 'DFG und Inductive Miner mit wenigen Zeilen Code' },
  ],
};
