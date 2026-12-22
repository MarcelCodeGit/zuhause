// Lektion 2 · Data: Der Data-Science-Prozess (CRISP-DM)
export default {
  minutes: 30,
  lead: 'Die meisten Data-Science-Projekte scheitern nicht am Algorithmus, sondern an einer unklaren Frage, schlechten Daten oder daran, dass das Ergebnis nie im Alltag ankommt. CRISP-DM ist der Standard-Fahrplan, der genau das verhindert – und eine Sprache, die Fachbereich und Data Team gemeinsam sprechen.',
  goals: [
    'die sechs Phasen von CRISP-DM nennen und erklären',
    'eine Geschäftsfrage in eine messbare Data-Science-Aufgabe übersetzen',
    'typische Datenqualitätsprobleme erkennen',
    'erklären, warum Projekte iterativ statt linear laufen',
    'Erfolg fachlich und technisch messen',
  ],
  blocks: [
    { type: 'text', h: '1. Warum ein Prozessmodell?', md: `**CRISP-DM** (Cross-Industry Standard Process for Data Mining) entstand Ende der 1990er in einem EU-Projekt mit Firmen wie Daimler und SPSS. Es ist bis heute das meistgenutzte Vorgehensmodell für Analytics- und ML-Projekte – nicht weil es perfekt ist, sondern weil es die entscheidenden Fragen in eine sinnvolle Reihenfolge bringt.

Die sechs Phasen:
1. **Business Understanding** – Was ist das Problem, was ist Erfolg?
2. **Data Understanding** – Welche Daten gibt es, was taugen sie?
3. **Data Preparation** – Daten bereinigen, verknüpfen, Merkmale bauen.
4. **Modeling** – Verfahren auswählen und trainieren.
5. **Evaluation** – Löst das Modell das *Geschäfts*problem?
6. **Deployment** – Ergebnis in Prozesse und Systeme bringen.

Entscheidend: Die Phasen sind **kein Wasserfall**. Pfeile führen zurück – wer beim Modellieren merkt, dass ein wichtiges Merkmal fehlt, geht zurück in die Datenaufbereitung; wer bei der Evaluation merkt, dass die Frage falsch gestellt war, zurück zum Anfang.` },
    { type: 'figure', caption: 'CRISP-DM: sechs Phasen um die Daten herum – mit Rücksprüngen.', alt: 'Kreislauf der sechs CRISP-DM-Phasen um die Daten in der Mitte', svg: `<svg viewBox="0 0 300 190" xmlns="http://www.w3.org/2000/svg">
<defs><marker id="c1" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0L8,4L0,8z" class="ac"/></marker></defs>
<ellipse cx="150" cy="95" rx="34" ry="22" class="bx2"/><text x="150" y="98" text-anchor="middle" class="tx">Daten</text>
<rect x="20" y="10" width="90" height="28" rx="8" class="bx"/><text x="65" y="27" text-anchor="middle" class="tx">1 Business Underst.</text>
<rect x="190" y="10" width="90" height="28" rx="8" class="bx"/><text x="235" y="27" text-anchor="middle" class="tx">2 Data Underst.</text>
<rect x="215" y="80" width="80" height="28" rx="8" class="bx"/><text x="255" y="97" text-anchor="middle" class="tx">3 Data Prep.</text>
<rect x="190" y="152" width="90" height="28" rx="8" class="bx"/><text x="235" y="169" text-anchor="middle" class="tx">4 Modeling</text>
<rect x="20" y="152" width="90" height="28" rx="8" class="bx"/><text x="65" y="169" text-anchor="middle" class="tx">5 Evaluation</text>
<rect x="5" y="80" width="80" height="28" rx="8" class="bx"/><text x="45" y="97" text-anchor="middle" class="tx">6 Deployment</text>
<path d="M110,20 H189" class="ln" marker-end="url(#c1)"/><path d="M189,30 H111" class="ln" marker-end="url(#c1)"/>
<path d="M250,38 V79" class="ln" marker-end="url(#c1)"/><path d="M255,108 V151" class="ln" marker-end="url(#c1)"/><path d="M240,151 V109" class="ln" marker-end="url(#c1)"/>
<path d="M189,166 H111" class="ln" marker-end="url(#c1)"/><path d="M45,151 V109" class="ln" marker-end="url(#c1)"/>
<path d="M75,151 C90,110 60,60 65,39" class="ln" marker-end="url(#c1)" stroke-dasharray="3 2"/><text x="84" y="128" class="ts">zurück zum Anfang</text>
</svg>` },

    { type: 'text', h: '2. Business Understanding: die wichtigste Phase', md: `Hier entscheidet sich, ob ein Projekt Wert stiftet. Typischer Fehler: Man startet mit „Wir haben viele Daten, macht mal was mit KI“. Besser startet man mit einer **Entscheidung**, die besser werden soll.

Gute Leitfragen:
- **Welche Entscheidung** soll unterstützt werden – und wer trifft sie wann?
- **Was kostet ein Fehler** in beide Richtungen? (Einen kündigenden Kunden übersehen vs. einem treuen Kunden unnötig Rabatt geben.)
- **Wie sieht Erfolg aus** – fachlich (z. B. 10 % weniger Kündigungen) und technisch (z. B. Recall ≥ 70 % bei Precision ≥ 40 %)?
- **Was passiert heute** ohne Modell? Das ist die Baseline, die es zu schlagen gilt.

Daraus wird eine **Data-Science-Aufgabe**: z. B. „Für jeden Kunden monatlich die Wahrscheinlichkeit vorhersagen, in den nächsten 90 Tagen zu kündigen“ – das ist eine *Klassifikation* mit klar definiertem Zielwert und Zeitfenster.` },
    { type: 'quiz', q: 'Ein Vertriebsleiter sagt: „Wir wollen KI für unsere Kundendaten.“ Was ist der sinnvollste nächste Schritt?', options: [
      'Klären, welche Entscheidung verbessert werden soll und woran man Erfolg misst',
      'Sofort alle Kundendaten in ein Data Warehouse laden',
      'Mehrere Machine-Learning-Modelle ausprobieren und das beste nehmen',
      'Ein großes Sprachmodell auf die Kundendaten feintunen',
    ], correct: 0, explain: 'Ohne klare Entscheidung und Erfolgskriterium weiß niemand, welche Daten, welches Modell und welche Metrik richtig sind. Das kostet sonst Monate.' },

    { type: 'text', h: '3. Data Understanding & Preparation: wo die Zeit hingeht', md: `In der Praxis fließen oft **50–80 % der Projektzeit** in diese beiden Phasen. Beim *Verstehen* schaust du dir die Daten an (explorative Datenanalyse, EDA): Verteilungen, Ausreißer, fehlende Werte, Zusammenhänge – und sprichst mit den Leuten, die die Daten erzeugen.

Typische **Datenqualitätsprobleme**:
- **Fehlende Werte** – und die Frage, *warum* sie fehlen (zufällig oder systematisch?).
- **Inkonsistenzen** – „München“, „Muenchen“, „MUC“; unterschiedliche Einheiten oder Zeitzonen.
- **Duplikate** – derselbe Kunde zweimal mit leicht anderer Schreibweise.
- **Ausreißer** – Messfehler oder echte Extremfälle?
- **Veraltete Daten** – Prozesse haben sich geändert, alte Daten passen nicht mehr.

Beim *Aufbereiten* werden Tabellen verknüpft, bereinigt und **Merkmale (Features)** gebaut – z. B. „Anzahl Supportanfragen in den letzten 30 Tagen“ statt einzelner Tickets.` },
    { type: 'callout', tone: 'warn', title: 'Die gefährlichste Falle: Data Leakage', md: `Leakage heißt: Ein Merkmal enthält Information, die es zum Zeitpunkt der Vorhersage noch gar nicht gäbe. Beispiel Kündigungsprognose: Das Merkmal „Anzahl Anrufe bei der Kündigungs-Hotline“ ist super-vorhersagend – aber nur, weil Kunden dort *nach* ihrer Entscheidung anrufen. Das Modell sieht im Test großartig aus und ist im Einsatz wertlos. Gegenmittel: für jedes Merkmal fragen „Wüsste ich das zum Vorhersagezeitpunkt schon?“ und zeitlich sauber trennen.` },
    { type: 'match', prompt: 'Welches Datenqualitätsproblem liegt vor?', pairs: [
      ['Kunde „Müller GmbH“ und „Mueller GmbH“ mit gleicher Adresse', 'Duplikat / Inkonsistenz'],
      ['Feld „Alter“ ist bei 30 % der Neukunden leer', 'Fehlende Werte'],
      ['Eine Bestellung über 9.999.999 €', 'Ausreißer'],
      ['Merkmal enthält das Kündigungsdatum', 'Data Leakage'],
    ], explain: 'Bei fehlenden Werten immer nach dem Grund fragen: Fehlt das Alter nur bei Online-Neukunden, ist „fehlt“ selbst eine Information.' },

    { type: 'text', h: '4. Modeling & Evaluation', md: `Erst jetzt kommt das, was viele für Data Science halten. Wichtige Grundregeln:
- **Mit einer einfachen Baseline anfangen** (z. B. „alle Kunden mit > 3 Beschwerden“ oder eine logistische Regression). Ein komplexes Modell muss sie deutlich schlagen, sonst lohnt es sich nicht.
- **Train/Test-Split:** Das Modell wird auf einem Teil der Daten trainiert und auf einem *zurückgehaltenen* Teil bewertet – sonst misst man nur Auswendiglernen. Bei zeitlichen Daten: auf der Vergangenheit trainieren, auf der jüngsten Zeit testen.
- **Die richtige Metrik** hängt am Business: Ist ein übersehener Betrug teurer als ein Fehlalarm? Mehr dazu in Lektion 5.

Die **Evaluation** in CRISP-DM geht über Metriken hinaus: Beantwortet das Ergebnis die Geschäftsfrage? Ist es erklärbar, fair, rechtlich zulässig? Würde der Fachbereich damit wirklich anders entscheiden?` },
    { type: 'quiz', q: 'Du prognostizierst den Umsatz pro Filiale für die nächsten Wochen. Wie teilst du in Trainings- und Testdaten auf?', options: [
      'Zeitlich: ältere Wochen zum Trainieren, die jüngsten Wochen zum Testen',
      'Zufällig 80/20 über alle Wochen gemischt',
      'Gar nicht – mit allen Daten trainieren und testen ist genauer',
      'Nach Filialen alphabetisch sortiert die ersten 80 %',
    ], correct: 0, explain: 'Bei Zeitreihen würde ein zufälliger Split Informationen aus der Zukunft ins Training schmuggeln (Leakage). Im Einsatz kennt das Modell auch nur die Vergangenheit.' },

    { type: 'text', h: '5. Deployment: der Schritt, an dem Projekte sterben', md: `Ein Modell in einem Notebook hat null Geschäftswert. **Deployment** heißt, das Ergebnis dorthin zu bringen, wo entschieden wird: als Score im CRM, als täglicher Report, als API in einer App, als Regel im Workflow.

Dazu gehören Fragen, die eher nach Wirtschaftsinformatik als nach Statistik klingen:
- **Integration:** In welchem System sieht der Sachbearbeiter den Score? Welcher Prozessschritt ändert sich? (Hier treffen sich Data Science und Prozessmodellierung!)
- **Betrieb:** Wer aktualisiert das Modell? Was passiert, wenn Daten fehlen?
- **Monitoring:** Daten und Verhalten ändern sich (*Drift*). Die Modellgüte muss laufend überwacht werden.
- **Akzeptanz:** Nutzer müssen verstehen, warum ein Fall markiert wird – sonst ignorieren sie es.` },
    { type: 'callout', tone: 'practice', md: `Moderne Varianten wie **TDSP** (Microsoft) oder MLOps-Prozesse ergänzen CRISP-DM vor allem um Betrieb und Monitoring. Die sechs Grundphasen bleiben aber das gemeinsame Vokabular – in Projekten, Interviews und Abschlussarbeiten.` },
    { type: 'order', prompt: 'Sortiere die CRISP-DM-Phasen.', items: ['Business Understanding', 'Data Understanding', 'Data Preparation', 'Modeling', 'Evaluation', 'Deployment'], explain: 'Merkhilfe: erst **verstehen** (Business, Daten), dann **bauen** (Preparation, Modeling), dann **prüfen und nutzen** (Evaluation, Deployment).' },

    { type: 'reveal', title: 'Projekt-Steckbrief schreiben', minutes: 10, task: `Ein Onlineshop für Sportartikel möchte Retouren reduzieren (Retourenquote 28 %, jede Retoure kostet ca. 12 €). Schreibe einen kurzen Steckbrief für die Phase **Business Understanding**:

1. Welche Entscheidung soll unterstützt werden?
2. Wie lautet die Data-Science-Aufgabe (was wird wann vorhergesagt)?
3. Welche Daten bräuchtest du?
4. Wie misst du Erfolg – fachlich und technisch?
5. Welche Leakage-Gefahr siehst du?`, solution: `1. **Entscheidung:** Beim Checkout entscheiden, ob ein Hinweis angezeigt wird (z. B. „Dieses Modell fällt klein aus – nimm eine Nummer größer“) oder ob bei Mehrfachbestellung derselben Größe nachgefragt wird.
2. **Aufgabe:** Für jede Warenkorb-Position im Moment des Checkouts die Wahrscheinlichkeit vorhersagen, dass sie retourniert wird (binäre Klassifikation).
3. **Daten:** Produkt (Kategorie, Marke, Größe, Passform-Bewertungen, historische Retourenquote), Kunde (bisherige Retourenquote, Kaufhistorie), Warenkorb (gleicher Artikel in mehreren Größen?), Kontext (Saison, Rabatt).
4. **Erfolg fachlich:** Retourenquote −3 Prozentpunkte bei gleichem Umsatz (A/B-Test). **Technisch:** z. B. Precision ≥ 50 % bei den Positionen mit Hinweis, damit Kunden nicht genervt werden.
5. **Leakage:** Merkmale wie „Retourenlabel erstellt“, „Rückerstattung“ oder „Bewertung des Kunden zu diesem Kauf“ entstehen *nach* dem Kauf und dürfen nicht hinein.` },
  ],
  summary: [
    'CRISP-DM: Business Understanding → Data Understanding → Data Preparation → Modeling → Evaluation → Deployment – mit Rücksprüngen.',
    'Starte mit einer Entscheidung und einem messbaren Erfolgskriterium, nicht mit den Daten.',
    'Datenverständnis und -aufbereitung kosten die meiste Zeit; Datenqualität entscheidet.',
    'Data Leakage: nur Informationen verwenden, die zum Vorhersagezeitpunkt bekannt sind.',
    'Immer gegen eine einfache Baseline vergleichen und sauber (bei Zeitreihen: zeitlich) testen.',
    'Ohne Deployment, Monitoring und Akzeptanz kein Geschäftswert.',
  ],
  cards: [
    ['Die sechs Phasen von CRISP-DM?', 'Business Understanding, Data Understanding, Data Preparation, Modeling, Evaluation, Deployment.'],
    ['Womit sollte ein Data-Science-Projekt starten?', 'Mit einer konkreten Entscheidung, die besser werden soll, und einem messbaren Erfolgskriterium (fachlich und technisch) – plus der heutigen Baseline.'],
    ['Was ist Data Leakage?', 'Ein Merkmal enthält Informationen, die zum Vorhersagezeitpunkt noch nicht bekannt wären → Modell wirkt im Test gut, versagt im Einsatz.'],
    ['Wie splittet man Zeitreihen in Train/Test?', 'Zeitlich: Vergangenheit trainieren, jüngsten Zeitraum testen – nie zufällig mischen.'],
    ['Warum eine Baseline?', 'Ein einfaches Verfahren (Regel, Mittelwert, logistische Regression) setzt die Messlatte; ein komplexes Modell muss es deutlich schlagen.'],
    ['Was gehört zum Deployment?', 'Integration in Systeme und Prozesse, Betrieb, Monitoring (Drift) und Akzeptanz bei den Nutzern.'],
    ['Nenne vier typische Datenqualitätsprobleme.', 'Fehlende Werte, Inkonsistenzen, Duplikate, Ausreißer (außerdem veraltete Daten, falsche Einheiten).'],
  ],
  resources: [
    { title: 'Data Science PM: What is CRISP-DM?', url: 'https://www.datascience-pm.com/crisp-dm-2/', kind: 'artikel', minutes: 15, lang: 'en', note: 'alle Phasen mit Aufgaben, plus Kritik und Alternativen' },
    { title: 'Kaggle Learn: kostenlose Mini-Kurse (Pandas, Data Cleaning, Intro to ML)', url: 'https://www.kaggle.com/learn', kind: 'kurs', minutes: 240, lang: 'en', note: 'mit Übungen im Browser' },
  ],
};
