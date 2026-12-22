// Lektion 7 · AI: Embeddings & RAG
export default {
  minutes: 30,
  lead: 'Ein LLM kennt weder eure Prüfungsordnung noch das Firmenwiki noch die Verträge von gestern. Retrieval-Augmented Generation (RAG) löst das: Man sucht zuerst die passenden Textstellen und gibt sie dem Modell mit. RAG ist das häufigste LLM-Muster in Unternehmen – und es steht und fällt mit guter Suche.',
  goals: [
    'erklären, was Embeddings sind und wie Kosinus-Ähnlichkeit funktioniert',
    'die beiden Phasen einer RAG-Pipeline (Indexieren, Abfragen) beschreiben',
    'Chunking, Hybrid Search und Reranking sinnvoll einsetzen',
    'RAG von Fine-Tuning und langen Kontexten abgrenzen',
    'die Qualität eines RAG-Systems messen',
  ],
  blocks: [
    { type: 'text', h: '1. Embeddings: Bedeutung als Koordinaten', md: `Ein **Embedding-Modell** übersetzt einen Text (Wort, Satz, Absatz) in einen Vektor – typischerweise mit einigen hundert bis einigen tausend Dimensionen. Trainiert wird es so, dass **Texte mit ähnlicher Bedeutung nahe beieinander liegen**, auch wenn sie kein Wort gemeinsam haben: „Wann verfallen meine freien Tage?“ landet nahe bei „Resturlaub verfällt am 31. März“.

Nähe misst man meist mit der **Kosinus-Ähnlichkeit**: dem Kosinus des Winkels zwischen zwei Vektoren.
- **1** = gleiche Richtung (sehr ähnlich)
- **0** = rechtwinklig (nichts miteinander zu tun)
- **−1** = entgegengesetzt

Formel: cos(a, b) = (a · b) / (|a| · |b|) – Skalarprodukt geteilt durch das Produkt der Längen. Die Länge des Textes spielt dadurch keine Rolle, nur die Richtung.` },
    { type: 'callout', tone: 'key', md: '**Klassische Suche** findet Wörter. **Semantische Suche** findet Bedeutung. In der Praxis kombiniert man beides (Hybrid Search), weil exakte Begriffe wie Artikelnummern, Paragraphen oder Namen mit Wortsuche besser gefunden werden.' },
    { type: 'widget', name: 'semsearch', title: 'Semantische Suche im Firmenwiki', intro: 'Vereinfachte 4-dimensionale Embeddings mit den Dimensionen **Urlaub, Geld, IT, Personal** (echte Modelle haben Hunderte Dimensionen ohne sprechende Namen). Wähle eine Frage und sieh dir die Rangfolge an.', dims: ['Urlaub', 'Geld', 'IT', 'Personal'], topK: 2,
      queries: [
        ['Wann verfallen meine freien Tage?', [0.9, 0.1, 0, 0.3]],
        ['Hotel zurückbezahlt bekommen?', [0.2, 0.95, 0, 0.2]],
        ['Von zu Hause ins Firmennetz', [0, 0, 1, 0.1]],
      ],
      docs: [
        ['Urlaubsanträge stellst du im HR-Portal; die Teamleitung genehmigt.', [0.9, 0, 0.1, 0.6]],
        ['Reisekosten werden innerhalb von 4 Wochen über das Spesenportal erstattet.', [0.3, 0.9, 0.1, 0.3]],
        ['Das VPN richtest du über das Self-Service-Portal der IT ein.', [0, 0, 0.95, 0.1]],
        ['Resturlaub verfällt am 31. März des Folgejahres.', [0.95, 0.1, 0, 0.4]],
        ['Gehaltsabrechnungen liegen am 25. jedes Monats im HR-Portal.', [0, 0.7, 0.1, 0.8]],
        ['Passwörter müssen alle 180 Tage geändert werden.', [0, 0, 0.9, 0.2]],
      ] },
    { type: 'quiz', q: 'Zwei Embedding-Vektoren haben eine Kosinus-Ähnlichkeit von ungefähr 0. Was bedeutet das?', options: ['Die Texte haben inhaltlich kaum etwas miteinander zu tun', 'Die Texte sind identisch', 'Einer der Texte ist leer', 'Die Texte widersprechen sich exakt'], correct: 0, explain: 'Rechtwinklige Vektoren = keine gemeinsame Richtung. In echten Modellen liegen „unverwandte“ Texte oft nicht bei genau 0, sondern bei einem niedrigen Wert – wichtig ist die Rangfolge.' },

    { type: 'text', h: '2. Die RAG-Pipeline', md: `**Phase A – Indexieren (einmalig bzw. bei Änderungen):**
1. **Laden:** Dokumente aus Wiki, SharePoint, PDFs, Tickets einlesen – inklusive Metadaten (Quelle, Datum, Abteilung, Berechtigungen).
2. **Chunking:** in Abschnitte zerlegen (z. B. 200–800 Tokens), möglichst entlang der Struktur (Überschriften, Absätze), oft mit etwas Überlappung.
3. **Einbetten:** jeden Chunk mit einem Embedding-Modell in einen Vektor umwandeln.
4. **Speichern:** Vektoren + Text + Metadaten in eine **Vektordatenbank** (z. B. pgvector in Postgres, Qdrant, Pinecone, Weaviate).

**Phase B – Abfragen (bei jeder Frage):**
1. Frage einbetten.
2. **Retrieval:** die ähnlichsten k Chunks holen (z. B. k = 5–20), gefiltert nach Metadaten und Rechten.
3. Optional **Reranking:** ein spezialisiertes Modell sortiert die Kandidaten genauer.
4. **Generierung:** Prompt = Anweisung + gefundene Chunks + Frage → LLM antwortet **mit Quellenangaben** und sagt „steht nicht in den Unterlagen“, wenn nichts passt.` },
    { type: 'order', prompt: 'Bring die Schritte beim Beantworten einer Frage in Reihenfolge.', items: [
      'Frage in einen Vektor umwandeln',
      'Ähnlichste Chunks aus der Vektordatenbank holen',
      'Kandidaten mit einem Reranker genauer sortieren',
      'Beste Chunks zusammen mit der Frage ins Prompt legen',
      'LLM antwortet mit Quellenangaben',
    ] },

    { type: 'text', h: '3. Woran RAG in der Praxis scheitert – und was hilft', md: `Die meisten schlechten RAG-Antworten sind **Suchfehler, keine Modellfehler**: Die richtige Stelle wurde nicht gefunden, also kann das LLM sie nicht nutzen.
- **Schlechtes Chunking:** Tabellen zerrissen, Kontext abgeschnitten („Diese Regel gilt nicht für …“ steht im Nachbar-Chunk). → Struktur-bewusst schneiden, Überschriften in jeden Chunk mitnehmen, Überlappung.
- **Fachbegriffe & Nummern:** „§ 12 Abs. 3“ oder „Material 4711-B“ findet reine Vektorsuche schlecht. → **Hybrid Search**: Vektorsuche + klassische Stichwortsuche (BM25), Ergebnisse kombinieren.
- **Zu viel Rauschen:** 20 halb passende Chunks verwirren. → **Reranking** und kleines, gutes k.
- **Veraltete oder widersprüchliche Dokumente:** → Metadaten (Datum, Gültigkeit) mitgeben und filtern; Dokumente pflegen (Garbage in, garbage out).
- **Berechtigungen:** Wer die Gehaltsliste nicht sehen darf, darf auch keine Antwort daraus bekommen. → Rechte beim Retrieval filtern, nicht erst danach.
- **Fragen, die Aggregation brauchen** („Wie viele Verträge laufen 2027 aus?“) → das ist eher ein Fall für SQL bzw. ein Werkzeug (Agent), nicht für Textsuche.` },
    { type: 'quiz', q: 'Nutzer fragen nach „Formular HR-07“. Die Vektorsuche liefert allgemeine HR-Seiten, aber nicht das Formular. Was hilft am ehesten?', options: ['Hybrid Search: Stichwortsuche (BM25) zusätzlich zur Vektorsuche', 'Ein größeres LLM für die Antwort', 'Die Temperatur erhöhen', 'Mehr Chunks (k = 100) ins Prompt legen'], correct: 0, explain: 'Exakte Kennungen sind die Stärke klassischer Wortsuche. Ein größeres LLM hilft nichts, wenn die richtige Stelle gar nicht im Kontext landet.' },

    { type: 'text', h: '4. RAG, Fine-Tuning oder einfach langer Kontext?', md: `- **RAG** – wenn sich Wissen ändert, umfangreich ist, Quellen nachvollziehbar sein müssen oder Berechtigungen gelten. Standardwahl für Wissensfragen.
- **Langer Kontext** – moderne Modelle verarbeiten Hunderttausende Tokens. Bei *wenigen*, fest definierten Dokumenten (ein Vertrag, ein Handbuch) kann man sie einfach komplett mitgeben. Nachteile: Kosten und Latenz pro Anfrage, und Details können in sehr langen Kontexten untergehen. Prompt Caching senkt die Kosten wiederholter Kontexte.
- **Fine-Tuning** – ändert vor allem **Verhalten, Stil und Format** (z. B. immer im Firmen-Tonfall, festes Ausgabeformat, spezielle Klassifikation). Für *Faktenwissen*, das sich ändert, ist es ungeeignet: teuer zu aktualisieren, keine Quellen, Halluzinationsrisiko bleibt.

Oft ist die Antwort eine Kombination: RAG für Wissen, gute Prompts (oder Fine-Tuning) für Form, Werkzeuge für Zahlen.` },
    { type: 'match', prompt: 'Welcher Ansatz passt am besten?', pairs: [
      ['Chatbot über 4.000 sich ständig ändernde Wiki-Seiten mit Quellen', 'RAG'],
      ['Einen einzelnen 30-seitigen Vertrag analysieren', 'Langer Kontext'],
      ['Antworten sollen immer im exakten Format der Rechtsabteilung kommen', 'Fine-Tuning (oder gute Prompts)'],
      ['„Wie hoch war der Umsatz im März je Region?“', 'Werkzeug / SQL-Abfrage'],
    ] },

    { type: 'text', h: '5. RAG bewerten', md: `Man bewertet die beiden Hälften getrennt:
- **Retrieval:** Ist die richtige Stelle unter den Top-k? (**Recall@k**, **MRR** = wie weit oben steht der erste Treffer?) Dafür braucht man ein kleines Testset aus Fragen mit bekannter richtiger Quelle – 50 bis 100 Fragen reichen für den Anfang.
- **Generierung:** Ist die Antwort **durch die Quellen gedeckt** (Faithfulness/Groundedness), **beantwortet sie die Frage** (Relevance) und sind die **Zitate korrekt**? Das prüfen Menschen per Stichprobe oder ein zweites LLM nach festen Kriterien („LLM-as-a-Judge“, Lektion 18).

Wer misst, kann gezielt verbessern: Liegt das Problem beim Retrieval, hilft kein besseres Antwortmodell – und umgekehrt.` },

    { type: 'reveal', title: 'RAG-Assistent für die Prüfungsordnung', minutes: 10, task: `Deine Fakultät möchte einen Chatbot, der Fragen zu Prüfungsordnung, Modulhandbuch und FAQ des Prüfungsamts beantwortet.

1. Wie würdest du chunken – und welche Metadaten speichern?
2. Nenne zwei Fragen, bei denen reine Vektorsuche scheitern könnte, und was du dagegen tust.
3. Wie verhinderst du falsche Auskünfte bei rechtlich verbindlichen Fragen?
4. Wie würdest du die Qualität vor dem Start messen?`, solution: `1. **Chunking** entlang der Struktur: je Paragraph/Absatz der Prüfungsordnung, je Modul im Modulhandbuch, je FAQ-Eintrag; Überschriften („§ 14 Wiederholung von Prüfungen“) in jeden Chunk übernehmen. **Metadaten:** Dokument, Paragraph, Studiengang, PO-Version/Gültig ab, Link.
2. „Was steht in § 14 Abs. 2?“ oder „Wie viele ECTS hat das Modul WI-M-07?“ → **Hybrid Search** mit Stichwortsuche bzw. direktes Nachschlagen per ID. „Darf ich mit PO 2019 noch das neue Wahlmodul belegen?“ → Filter nach PO-Version; ggf. Rückfrage nach Studiengang und Einschreibejahr.
3. Systemprompt: nur aus den Quellen antworten, **immer Paragraph und Link zitieren**, bei Unsicherheit oder fehlender Quelle auf das Prüfungsamt verweisen; Hinweis „keine verbindliche Auskunft“. Temperatur niedrig. Keine Auskünfte zu Einzelfällen (Fristverlängerungen, Härtefälle).
4. **Testset** aus ~80 echten Fragen (z. B. aus Mails ans Prüfungsamt) mit richtiger Quelle und Musterantwort; Retrieval-Recall@5 messen, Antworten von zwei Personen auf Korrektheit und Quellentreue bewerten lassen; Zielwerte festlegen (z. B. Recall@5 ≥ 90 %, keine falsche Fristangabe).` },
  ],
  summary: [
    'Embeddings bilden Bedeutung als Vektor ab; Kosinus-Ähnlichkeit misst Nähe unabhängig von der Textlänge.',
    'RAG = Indexieren (laden, chunken, einbetten, speichern) + Abfragen (Frage einbetten, Top-k holen, ggf. reranken, mit Quellen antworten).',
    'Die meisten RAG-Fehler sind Suchfehler: gutes Chunking, Hybrid Search, Reranking und Metadaten-Filter helfen.',
    'RAG für veränderliches Wissen mit Quellen, langer Kontext für wenige Dokumente, Fine-Tuning für Stil/Format, Werkzeuge für Berechnungen.',
    'Retrieval und Generierung getrennt messen (Recall@k, Faithfulness).',
  ],
  cards: [
    ['Was ist ein Embedding?', 'Ein Vektor, der die Bedeutung eines Textes repräsentiert; ähnliche Bedeutungen liegen nahe beieinander.'],
    ['Formel Kosinus-Ähnlichkeit?', 'cos(a, b) = (a · b) / (|a| · |b|) – 1 gleiche Richtung, 0 unabhängig, −1 entgegengesetzt.'],
    ['Die vier Schritte des Indexierens bei RAG?', 'Laden, Chunken, Einbetten, in Vektordatenbank speichern (mit Metadaten).'],
    ['Was ist Hybrid Search?', 'Kombination aus Vektorsuche (Bedeutung) und Stichwortsuche wie BM25 (exakte Begriffe, Nummern).'],
    ['Wozu ein Reranker?', 'Er sortiert die Kandidaten aus dem schnellen Retrieval genauer, damit nur die wirklich relevanten Chunks ins Prompt kommen.'],
    ['RAG oder Fine-Tuning für sich änderndes Firmenwissen?', 'RAG – aktuell haltbar, mit Quellen und Rechten. Fine-Tuning eher für Verhalten, Stil, Format.'],
    ['Wie misst man Retrieval-Qualität?', 'Mit einem Testset aus Fragen + richtigen Quellen: Recall@k, MRR.'],
  ],
  resources: [
    { title: 'Pinecone Learning Center: Retrieval-Augmented Generation', url: 'https://www.pinecone.io/learn/retrieval-augmented-generation/', kind: 'artikel', minutes: 20, lang: 'en' },
    { title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks (Lewis et al., 2020)', url: 'https://arxiv.org/abs/2005.11401', kind: 'paper', minutes: 30, lang: 'en', note: 'das Paper, das den Begriff RAG geprägt hat' },
  ],
};
