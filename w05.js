// Lektion 5 · Data: Modelle richtig bewerten
const P = [0.95, 0.9, 0.82, 0.74, 0.66, 0.55, 0.41, 0.3].map((s) => [s, 1]);
const N = [0.85, 0.7, 0.6, 0.52, 0.45, 0.38, 0.33, 0.28, 0.22, 0.18, 0.15, 0.12, 0.09, 0.06, 0.04, 0.02].map((s) => [s, 0]);

export default {
  minutes: 30,
  lead: '„Unser Modell hat 98 % Genauigkeit!“ – das kann großartig sein oder völlig wertlos. Wer Modelle bewerten kann, entlarvt schlechte Analysen, wählt die richtige Schwelle und kann mit Fachbereich und Management über Kosten statt über Prozentzahlen sprechen.',
  goals: [
    'eine Confusion Matrix aufstellen und lesen',
    'Accuracy, Precision, Recall und F1 berechnen und richtig einsetzen',
    'den Zielkonflikt über den Schwellenwert erklären',
    'ROC-Kurve und AUC interpretieren',
    'Overfitting erkennen und mit Validierung und Kreuzvalidierung vermeiden',
  ],
  blocks: [
    { type: 'text', h: '1. Warum Accuracy allein täuscht', md: `Stell dir ein Modell zur **Betrugserkennung** vor. In den Daten ist nur 1 % der Transaktionen Betrug. Ein „Modell“, das *immer* „kein Betrug“ sagt, ist zu **99 % genau** – und findet keinen einzigen Betrugsfall.

Das Problem heißt **Klassenungleichgewicht** und ist in der Praxis der Normalfall: Kündigungen, Ausfälle, Betrug, seltene Krankheiten, defekte Teile. Deshalb braucht man Kennzahlen, die getrennt hinschauen, *welche Art* von Fehler ein Modell macht.` },
    { type: 'text', h: '2. Die Confusion Matrix', md: `Für eine Ja/Nein-Vorhersage gibt es vier Ausgänge (Beispiel: „positiv“ = Betrug):
- **TP – True Positive:** Betrug erkannt ✔
- **FN – False Negative:** Betrug übersehen ✘ (Fehler 2. Art)
- **FP – False Positive:** Fehlalarm bei echter Transaktion ✘ (Fehler 1. Art)
- **TN – True Negative:** echte Transaktion korrekt durchgelassen ✔

Daraus die wichtigsten Kennzahlen:
- **Accuracy** = (TP + TN) / alle – Anteil aller richtigen Entscheidungen.
- **Precision** = TP / (TP + FP) – *Wenn das Modell Alarm schlägt: wie oft zu Recht?*
- **Recall** (Sensitivität, Trefferquote) = TP / (TP + FN) – *Von allen echten Fällen: wie viele findet es?*
- **F1** = 2 · Precision · Recall / (Precision + Recall) – harmonisches Mittel, gut als eine Zahl, wenn beide wichtig sind.
- **Spezifität** = TN / (TN + FP) – wie gut die Negativen erkannt werden.` },
    { type: 'callout', tone: 'tip', title: 'Eselsbrücke', md: '**Precision** fragt vom *Alarm* aus („Stimmt der Alarm?“). **Recall** fragt von der *Wirklichkeit* aus („Wurde der echte Fall gefunden?“).' },
    { type: 'quiz', q: 'Ein Modell markiert 50 Rechnungen als „verdächtig“. 20 davon sind wirklich fehlerhaft. Insgesamt gibt es 40 fehlerhafte Rechnungen. Wie hoch sind Precision und Recall?', options: ['Precision 40 %, Recall 50 %', 'Precision 50 %, Recall 40 %', 'Precision 20 %, Recall 40 %', 'Precision 40 %, Recall 80 %'], correct: 0, explain: 'Precision = 20 / 50 = 40 % (von den Alarmen stimmen 40 %). Recall = 20 / 40 = 50 % (die Hälfte der echten Fehler wird gefunden).' },

    { type: 'text', h: '3. Die Schwelle: ein Regler zwischen zwei Fehlern', md: `Die meisten Modelle geben keinen harten Ja/Nein-Wert aus, sondern einen **Score** zwischen 0 und 1. Erst eine **Schwelle** macht daraus eine Entscheidung. Und hier liegt der Kern:
- **Schwelle runter** → mehr Alarme → Recall steigt, Precision sinkt (mehr Fehlalarme).
- **Schwelle rauf** → weniger, dafür sicherere Alarme → Precision steigt, Recall sinkt.

Die *richtige* Schwelle ist keine statistische, sondern eine **betriebswirtschaftliche** Entscheidung: Was kostet ein übersehener Fall, was ein Fehlalarm, wie viele Fälle kann das Team überhaupt prüfen? Probier es aus: rote Punkte sind Betrug, blaue echte Transaktionen.` },
    { type: 'widget', name: 'confusion', title: 'Schwelle verschieben', data: [...P, ...N], posLabel: 'Betrug', negLabel: 'echt', posShort: 'Betrug', negShort: 'echt' },
    { type: 'quiz', q: 'Bei einer Krebsvorsorge-Untersuchung wird jeder positive Befund danach genauer (und harmlos) nachuntersucht. Was optimierst du vorrangig?', options: ['Recall – möglichst keinen echten Fall übersehen', 'Precision – möglichst wenige Fehlalarme', 'Accuracy – möglichst viele richtige Entscheidungen insgesamt', 'Die Schwelle ist egal, solange F1 hoch ist'], correct: 0, explain: 'Ein übersehener Fall ist hier viel teurer als eine zusätzliche Nachuntersuchung. Umgekehrt beim Spam-Filter: Eine wichtige Mail im Spam (FP) ärgert mehr als eine Spam-Mail im Posteingang – dort zählt Precision.' },

    { type: 'text', h: '4. ROC-Kurve und AUC', md: `Um ein Modell **unabhängig von einer bestimmten Schwelle** zu bewerten, zeichnet man für alle Schwellen die **True Positive Rate** (= Recall) gegen die **False Positive Rate** (= FP / (FP + TN)). Das ist die **ROC-Kurve**.
- Ein zufälliges Modell liegt auf der Diagonalen.
- Ein perfektes Modell geht senkrecht nach oben in die linke obere Ecke.

Die **AUC** (Area Under the Curve) fasst das in einer Zahl zusammen: 0,5 = Zufall, 1,0 = perfekt. Anschaulich ist AUC die **Wahrscheinlichkeit, dass ein zufällig gewählter positiver Fall einen höheren Score bekommt als ein zufällig gewählter negativer**. Damit misst AUC, wie gut das Modell *sortiert*.

Bei starkem Ungleichgewicht ist zusätzlich die **Precision-Recall-Kurve** aussagekräftiger, weil die vielen True Negatives die ROC-Kurve schönfärben können.` },
    { type: 'match', prompt: 'Ordne die Kennzahl ihrer Frage zu.', pairs: [
      ['Precision', 'Wie viele der Alarme sind berechtigt?'],
      ['Recall', 'Wie viele echte Fälle werden gefunden?'],
      ['AUC', 'Wie gut sortiert das Modell Positive vor Negative – über alle Schwellen?'],
      ['Accuracy', 'Wie viele aller Entscheidungen sind richtig?'],
    ] },

    { type: 'text', h: '5. Overfitting und saubere Validierung', md: `Ein Modell, das auf den Trainingsdaten glänzt und auf neuen Daten versagt, hat **auswendig gelernt** statt Muster zu erkennen – **Overfitting**. Das Gegenteil, ein zu einfaches Modell, heißt **Underfitting**.

Schutzmaßnahmen:
- **Train / Validation / Test:** Auf *Train* lernen, auf *Validation* Modelle und Parameter vergleichen, und erst ganz am Ende **einmal** auf *Test* die ehrliche Leistung messen. Wer immer wieder am Testset optimiert, overfittet auf das Testset.
- **k-fache Kreuzvalidierung:** Daten in k Teile (z. B. 5) teilen; 5-mal auf 4 Teilen trainieren, auf dem fünften prüfen; Mittelwert und Streuung berichten. Gut bei wenig Daten.
- **Zeitliche Validierung** bei Zeitreihen (siehe Lektion 2).
- **Großer Abstand** zwischen Trainings- und Testleistung ist das Warnsignal.` },
    { type: 'quiz', q: 'Trainings-Accuracy 99 %, Test-Accuracy 71 %. Was ist die wahrscheinlichste Diagnose?', options: ['Overfitting', 'Underfitting', 'Das Testset ist zu groß', 'Alles in Ordnung, Testwerte sind immer schlechter'], correct: 0, explain: 'Ein kleiner Abstand ist normal, 28 Prozentpunkte nicht. Gegenmittel: einfacheres Modell, Regularisierung, mehr Daten, weniger/robustere Merkmale – und auf Leakage prüfen, falls die Testleistung verdächtig *gut* ist.' },
    { type: 'callout', tone: 'practice', title: 'Und bei Zahlenprognosen?', md: `Für Regression (Umsatz, Dauer, Menge) nutzt man andere Kennzahlen: **MAE** (mittlerer absoluter Fehler, in der Einheit der Zielgröße – gut erklärbar), **RMSE** (bestraft große Fehler stärker) und **MAPE** (prozentualer Fehler – Vorsicht bei Werten nahe 0). Immer gegen eine naive Baseline vergleichen, z. B. „wie letzte Woche“.` },

    { type: 'reveal', title: 'Rechnen und entscheiden', minutes: 10, task: `Ein Betrugsmodell liefert auf 1.000 Transaktionen bei **Schwelle A**: TP = 40, FN = 10, FP = 60, TN = 890.

1. Berechne Accuracy, Precision, Recall und F1.
2. Ein übersehener Betrug kostet im Schnitt 500 €, eine manuelle Prüfung (jeder Alarm) 20 €. Was kosten die Fehler bei Schwelle A (FN-Schäden + Prüfkosten der Fehlalarme)?
3. Bei **Schwelle B** gilt: TP = 30, FN = 20, FP = 20, TN = 930. Welche Schwelle ist wirtschaftlich besser?`, solution: `1. Accuracy = (40 + 890) / 1.000 = **93 %**. Precision = 40 / (40 + 60) = **40 %**. Recall = 40 / (40 + 10) = **80 %**. F1 = 2 · 0,4 · 0,8 / 1,2 ≈ **0,53**.
2. Schwelle A: 10 × 500 € + 60 × 20 € = 5.000 € + 1.200 € = **6.200 €**. (Rechnet man auch die Prüfung der berechtigten Alarme mit – A: 40 × 20 € = 800 €, B: 30 × 20 € = 600 € –, ändert das am Ergebnis nichts.)
3. Schwelle B: 20 × 500 € + 20 × 20 € = 10.000 € + 400 € = **10.400 €**. Obwohl B eine höhere Accuracy hat (96 %) und viel weniger Fehlalarme, ist **A deutlich günstiger**, weil übersehener Betrug so teuer ist. Genau deshalb entscheidet man Schwellen über Kosten, nicht über Accuracy.` },
  ],
  summary: [
    'Bei unausgewogenen Klassen ist Accuracy irreführend.',
    'Confusion Matrix: TP, FP, FN, TN – daraus Precision (stimmt der Alarm?) und Recall (wird der Fall gefunden?).',
    'Die Schwelle verschiebt den Zielkonflikt zwischen Precision und Recall; gewählt wird sie über Kosten und Kapazität.',
    'ROC/AUC bewertet das Sortiervermögen über alle Schwellen; bei Ungleichgewicht zusätzlich die PR-Kurve ansehen.',
    'Overfitting: großer Abstand zwischen Training und Test. Gegenmittel: Validierung, Kreuzvalidierung, einfachere Modelle.',
  ],
  cards: [
    ['Formel Precision?', 'TP / (TP + FP) – Anteil berechtigter Alarme.'],
    ['Formel Recall?', 'TP / (TP + FN) – Anteil gefundener echter Fälle.'],
    ['Was ist F1?', 'Harmonisches Mittel von Precision und Recall: 2·P·R / (P + R).'],
    ['Was passiert, wenn man die Schwelle senkt?', 'Mehr Alarme: Recall steigt, Precision sinkt.'],
    ['Was bedeutet AUC = 0,8?', 'Mit 80 % Wahrscheinlichkeit bekommt ein zufälliger positiver Fall einen höheren Score als ein zufälliger negativer. 0,5 = Zufall.'],
    ['Woran erkennt man Overfitting?', 'Sehr gute Leistung auf Trainingsdaten, deutlich schlechtere auf Test-/Validierungsdaten.'],
    ['Was ist k-fache Kreuzvalidierung?', 'Daten in k Teile teilen, k-mal auf k−1 Teilen trainieren und auf dem übrigen testen; Ergebnisse mitteln.'],
    ['Wie wählt man die Schwelle in der Praxis?', 'Über Kosten von Fehlern (FN vs. FP) und Prüfkapazität – nicht über Accuracy.'],
  ],
  resources: [
    { title: 'Google ML Crash Course: Accuracy, Recall, Precision', url: 'https://developers.google.com/machine-learning/crash-course/classification/accuracy-precision-recall', kind: 'kurs', minutes: 20, lang: 'en', note: 'mit interaktiven Übungen' },
    { title: 'StatQuest: ROC and AUC, Clearly Explained!', url: 'https://www.youtube.com/watch?v=4jRBRDbJemM', kind: 'video', minutes: 17, lang: 'en' },
  ],
};
