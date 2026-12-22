// Lektion 8 · Data: Clustering & unüberwachtes Lernen
const POINTS = [[24.2, 24.3], [21.2, 23.8], [29.6, 24.1], [33.4, 17.6], [24.4, 18.5], [19.3, 21.1], [25.3, 24.1], [27.0, 33.2], [29.2, 14.0], [25.2, 18.9], [68.9, 26.5], [70.7, 10.2], [73.9, 18.5], [65.0, 15.4], [68.2, 19.9], [69.4, 20.4], [83.0, 16.0], [67.2, 18.8], [78.6, 16.5], [80.6, 13.5], [45.8, 51.7], [46.8, 48.9], [54.7, 55.6], [52.7, 50.6], [60.1, 54.0], [50.6, 58.1], [46.6, 52.8], [56.0, 51.9], [48.6, 53.8], [48.8, 49.0]];

export default {
  minutes: 30,
  lead: 'Bisher hatten unsere Daten immer eine „richtige Antwort“ (Betrug ja/nein, Kündigung ja/nein). Oft gibt es die nicht: Man will Kunden, Produkte oder Maschinen sinnvoll gruppieren, ohne vorher zu wissen, welche Gruppen es gibt. Genau das ist Clustering – das bekannteste Verfahren des unüberwachten Lernens.',
  goals: [
    'überwachtes und unüberwachtes Lernen unterscheiden',
    'den k-Means-Algorithmus Schritt für Schritt erklären',
    'begründen, warum Skalierung und die Wahl der Distanz entscheidend sind',
    'eine sinnvolle Clusteranzahl mit Elbow, Silhouette und Fachverstand wählen',
    'wissen, wann DBSCAN oder hierarchisches Clustering besser passen',
  ],
  blocks: [
    { type: 'text', h: '1. Lernen ohne Lösungen', md: `**Überwachtes Lernen** (supervised): Die Daten enthalten die Zielgröße (Label), das Modell lernt den Zusammenhang – Klassifikation und Regression.

**Unüberwachtes Lernen** (unsupervised): Es gibt keine Zielgröße. Das Verfahren sucht **Struktur in den Daten selbst**. Die wichtigsten Aufgaben:
- **Clustering** – ähnliche Objekte gruppieren (Kundensegmente, Produktgruppen, Fehlerbilder).
- **Dimensionsreduktion** – viele Merkmale auf wenige verdichten (Lektion 50).
- **Anomalieerkennung** – ungewöhnliche Datenpunkte finden (Betrug, Maschinenausfälle).
- **Assoziationsregeln** – „wer A kauft, kauft oft B“ (Lektion 47).

Die Schwierigkeit: Weil es keine richtige Lösung gibt, gibt es auch **keine eindeutige Fehlerquote**. Ob ein Clustering „gut“ ist, entscheidet am Ende, ob es **nützlich und interpretierbar** ist.` },
    { type: 'quiz', q: 'Welche Aufgabe ist unüberwacht?', options: [
      'Kunden anhand ihres Kaufverhaltens in Gruppen einteilen, ohne Gruppen vorzugeben',
      'Vorhersagen, ob ein Kunde in 90 Tagen kündigt',
      'Den Umsatz der nächsten Woche prognostizieren',
      'E-Mails anhand gelabelter Beispiele als Spam erkennen',
    ], correct: 0, explain: 'Die anderen drei haben eine bekannte Zielgröße in den Trainingsdaten (Kündigung, Umsatz, Spam-Label) – also überwachtes Lernen.' },

    { type: 'text', h: '2. Ähnlichkeit messen – und warum Skalierung alles ändert', md: `Clustering braucht ein Maß für „ähnlich“. Meist ist das eine **Distanz**:
- **Euklidisch** – die Luftlinie; Standard bei k-Means.
- **Manhattan** – Summe der Abstände je Merkmal („Häuserblocks“), robuster gegen Ausreißer.
- **Kosinus** – Richtung statt Länge; gut für Texte und Embeddings (Lektion 7).

Die größte praktische Falle ist die **Skalierung**: Clustert man Kunden nach *Alter* (20–70) und *Jahresumsatz* (0–80.000 €), bestimmt fast nur der Umsatz die Distanz – 10 Jahre Altersunterschied zählen so viel wie 10 € Umsatz. Deshalb vorher **standardisieren** (z. B. z-Score: Mittelwert 0, Standardabweichung 1) oder auf 0–1 normieren. Bei schiefen Verteilungen (Umsatz!) hilft oft vorher eine Log-Transformation.` },
    { type: 'quiz', q: 'Du clusterst Filialen nach Fläche (in m², 200–5.000) und Mitarbeiterzahl (5–60) – ohne Skalierung. Was passiert?', options: ['Die Fläche dominiert die Distanz; die Mitarbeiterzahl spielt kaum eine Rolle', 'Beide Merkmale zählen gleich viel', 'k-Means bricht mit einem Fehler ab', 'Die Mitarbeiterzahl dominiert, weil sie kleiner ist'], correct: 0, explain: 'Unterschiede von Tausenden m² überdecken Unterschiede von ein paar Mitarbeitenden. Erst nach Standardisierung tragen beide Merkmale vergleichbar bei.' },

    { type: 'text', h: '3. k-Means: der Klassiker', md: `**k-Means** teilt die Daten in genau **k** Gruppen. Der Algorithmus (nach Lloyd) ist erstaunlich einfach:
1. **k Startzentren** wählen (zufällig oder besser mit *k-Means++*, das die Startpunkte gut verteilt).
2. **Zuordnen:** Jeder Punkt gehört zum nächstgelegenen Zentrum.
3. **Verschieben:** Jedes Zentrum wandert in den Mittelpunkt (Mittelwert) seiner Punkte.
4. Schritte 2–3 wiederholen, bis sich nichts mehr ändert.

Ziel ist, die **Summe der quadrierten Abstände** der Punkte zu ihrem Zentrum (SSE, „Inertia“) zu minimieren. k-Means findet dabei nur ein **lokales** Optimum – deshalb startet man in der Praxis mehrfach mit verschiedenen Startpunkten und nimmt das beste Ergebnis.

Klick dich durch – und probier verschiedene k:` },
    { type: 'widget', name: 'kmeans', title: 'k-Means Schritt für Schritt', points: POINTS, init: [[10, 10], [90, 60], [50, 5], [90, 5], [10, 60]] },
    { type: 'order', prompt: 'Bring die Schritte von k-Means in die richtige Reihenfolge.', items: [
      'Anzahl Cluster k festlegen',
      'k Startzentren wählen',
      'Jeden Punkt dem nächsten Zentrum zuordnen',
      'Zentren in den Mittelpunkt ihrer Punkte verschieben',
      'Wiederholen, bis sich die Zuordnung nicht mehr ändert',
    ] },

    { type: 'text', h: '4. Wie viele Cluster?', md: `k muss man vorgeben – und die Wahl ist eine der wichtigsten Entscheidungen:
- **Elbow-Methode:** SSE für k = 1, 2, 3, … berechnen. Die SSE sinkt immer, aber ab einem „Knick“ (Ellbogen) bringt ein weiteres Cluster kaum noch etwas. Im Widget siehst du ihn bei k = 3.
- **Silhouette-Koeffizient:** misst je Punkt, wie gut er in sein Cluster passt verglichen mit dem nächstbesten (−1 bis 1). Ein höherer Durchschnitt ist besser; hilfreich, wenn der Ellbogen unklar ist.
- **Fachliche Nützlichkeit:** 4 Segmente, die das Marketing unterschiedlich ansprechen kann, sind wertvoller als 11 statistisch optimale, mit denen niemand etwas anfangen kann.

Nach dem Clustern kommt der wichtigste Teil: **Cluster beschreiben**. Für jedes Cluster Mittelwerte und typische Ausprägungen ansehen und einen sprechenden Namen geben („Schnäppchenjäger“, „treue Vielkäufer“, „Gelegenheitskunden“).` },
    { type: 'callout', tone: 'warn', title: 'Grenzen von k-Means', md: `k-Means geht von **runden, ähnlich großen Clustern** aus. Es tut sich schwer mit länglichen oder verschachtelten Formen, sehr unterschiedlichen Clustergrößen und **Ausreißern**, die Zentren verschieben. Und es ordnet *jeden* Punkt einem Cluster zu – auch einen, der eigentlich nirgends hingehört. Außerdem braucht es numerische Merkmale; für Kategorien gibt es Varianten wie k-Modes.` },

    { type: 'text', h: '5. Alternativen: DBSCAN und hierarchisches Clustering', md: `**DBSCAN** (Density-Based Spatial Clustering of Applications with Noise) denkt in **Dichte**: Ein Cluster ist eine Region, in der Punkte eng beieinander liegen. Parameter sind ein Radius *ε* (eps) und eine Mindestanzahl Nachbarn (*minPts*).
- Findet **beliebig geformte** Cluster.
- Markiert Punkte in dünnen Regionen als **Rauschen** – praktisch für Anomalieerkennung.
- Man muss **k nicht vorgeben**. Dafür ist die Wahl von ε heikel, besonders wenn Cluster unterschiedlich dicht sind (Weiterentwicklung: HDBSCAN).

**Hierarchisches Clustering** fügt Punkte schrittweise zu immer größeren Gruppen zusammen und zeichnet das als **Dendrogramm** (Baum). Man kann danach auf beliebiger Höhe „abschneiden“ und sieht, welche Gruppen sich ähneln. Gut für kleinere Datenmengen und wenn die Struktur selbst interessiert.` },
    { type: 'match', prompt: 'Welches Verfahren passt?', pairs: [
      ['Kunden in genau 4 Segmente für Marketing-Kampagnen einteilen', 'k-Means'],
      ['Ungewöhnliche Sensorwerte als Ausreißer erkennen, Clusterform unbekannt', 'DBSCAN'],
      ['Sehen, welche 40 Produkte sich stufenweise ähneln', 'Hierarchisches Clustering'],
    ] },
    { type: 'callout', tone: 'practice', md: `In der Wirtschaftsinformatik begegnet dir Clustering z. B. bei **Kundensegmentierung** (RFM: Recency, Frequency, Monetary), **Lieferantenklassifikation**, beim Gruppieren von **Prozessvarianten** im Process Mining oder von **Support-Tickets** nach Themen (mit Text-Embeddings). Wichtig ist immer die Übersetzung zurück ins Geschäft: Was machen wir mit Segment 3 anders?` },

    { type: 'reveal', title: 'Mitglieder eines Fitnessstudios segmentieren', minutes: 10, task: `Ein Fitnessstudio hat 3.000 Mitglieder und möchte gezielter ansprechen. Verfügbare Daten: Alter, Mitglied seit (Monate), Besuche pro Monat, gebuchte Kurse pro Monat, Uhrzeit der Besuche (morgens/mittags/abends), Zusatzumsatz (Getränke, Shop) pro Monat.

1. Welche Merkmale nimmst du und wie bereitest du sie vor?
2. Welches Verfahren wählst du und wie bestimmst du k?
3. Beschreibe drei Segmente, die du erwarten würdest, und eine Maßnahme je Segment.
4. Woran erkennst du, ob die Segmentierung etwas taugt?`, solution: `1. **Merkmale:** Besuche/Monat, Kurse/Monat, Zusatzumsatz, Mitgliedsdauer, Alter; Tageszeit als Anteile (z. B. % Abendbesuche) statt Kategorie. **Vorbereitung:** fehlende Werte prüfen, schiefe Werte (Zusatzumsatz) log-transformieren, alles **standardisieren**.
2. **k-Means** (mit k-Means++ und mehreren Starts), k zwischen 3 und 6 testen: Elbow und Silhouette ansehen, dann die fachlich am besten interpretierbare Lösung wählen. Optional DBSCAN, um auffällige Einzelfälle zu finden.
3. **Beispiel-Segmente:** „Kurs-Fans“ (viele Kurse, abends) → frühzeitig neue Kurse ankündigen, Kurs-Pakete. „Stille Zahler“ (seit Langem Mitglied, < 2 Besuche/Monat) → Kündigungsrisiko, Reaktivierungs-Angebot (Personal-Training-Gutschein). „Frühaufsteher-Profis“ (häufig, morgens, hoher Zusatzumsatz) → Premium-Tarif, Shop-Angebote.
4. **Nutzen prüfen:** Segmente sind gut unterscheidbar und stabil (ähnliches Ergebnis mit anderen Startwerten oder Stichproben), das Team versteht und nutzt sie, und eine Maßnahme pro Segment wirkt messbar (z. B. A/B-Test der Reaktivierungsaktion: weniger Kündigungen im Segment „stille Zahler“).` },
  ],
  summary: [
    'Unüberwachtes Lernen sucht Struktur ohne Zielgröße; Erfolg = nützlich und interpretierbar.',
    'Distanzmaß und Skalierung bestimmen, was „ähnlich“ heißt – Merkmale vorher standardisieren.',
    'k-Means: zuordnen und Zentren verschieben, bis stabil; minimiert die SSE, findet lokale Optima → mehrere Starts, k-Means++.',
    'k wählen mit Elbow, Silhouette und vor allem fachlicher Nützlichkeit; Cluster danach beschreiben und benennen.',
    'DBSCAN für beliebige Formen und Rauschen, hierarchisches Clustering für Strukturen (Dendrogramm).',
  ],
  cards: [
    ['Unterschied überwacht / unüberwacht?', 'Überwacht: Daten mit Zielgröße (Label), Modell lernt Zusammenhang. Unüberwacht: keine Zielgröße, Struktur in den Daten finden.'],
    ['Die zwei Wiederholschritte von k-Means?', '1. Jeden Punkt dem nächsten Zentrum zuordnen. 2. Zentren in den Mittelwert ihrer Punkte verschieben.'],
    ['Warum Daten vor dem Clustern standardisieren?', 'Sonst dominieren Merkmale mit großen Wertebereichen die Distanz.'],
    ['Was zeigt die Elbow-Methode?', 'SSE über k: Ab dem „Knick“ bringt ein weiteres Cluster kaum noch Verbesserung.'],
    ['Was misst der Silhouette-Koeffizient?', 'Wie gut ein Punkt in sein Cluster passt im Vergleich zum nächstbesten (−1 bis 1, höher = besser).'],
    ['Stärken von DBSCAN?', 'Beliebig geformte Cluster, erkennt Rauschen/Ausreißer, k muss nicht vorgegeben werden.'],
    ['Grenzen von k-Means?', 'Erwartet runde, ähnlich große Cluster; empfindlich für Ausreißer und Startwerte; k muss vorgegeben werden.'],
  ],
  resources: [
    { title: 'StatQuest: K-means clustering', url: 'https://www.youtube.com/watch?v=4b5d3muPQmA', kind: 'video', minutes: 9, lang: 'en' },
    { title: 'scikit-learn User Guide: Clustering', url: 'https://scikit-learn.org/stable/modules/clustering.html', kind: 'doku', minutes: 30, lang: 'en', note: 'Vergleich aller Verfahren mit Grafik – und direkt nutzbarer Code' },
  ],
};
