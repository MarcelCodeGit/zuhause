// Lehrplan: 52 Wochen, drei Spuren im Wechsel. Fertige Lektionen liegen in ./lessons/<id>.js
// Neue Lektion: Datei nach dem Muster von w01.js anlegen und die id unten in READY eintragen.

export const TRACKS = {
  ai: { label: 'AI & Agenten', short: 'AI', emoji: '🤖', color: '#6C55E0' },
  data: { label: 'Data Science', short: 'Data', emoji: '📊', color: '#1B8A6B' },
  process: { label: 'Prozesse & Optimierung', short: 'Prozesse', emoji: '🔀', color: '#D9642E' },
};

// [id, Spur, Titel, Worum es geht]
export const ROADMAP = [
  ['w01', 'ai', 'Wie Large Language Models funktionieren', 'Tokens, Embeddings, Transformer, Training und warum LLMs halluzinieren'],
  ['w02', 'data', 'Der Data-Science-Prozess (CRISP-DM)', 'Von der Geschäftsfrage zum Modell im Einsatz – und wo Projekte scheitern'],
  ['w03', 'process', 'Prozesse modellieren mit BPMN 2.0', 'Aktivitäten, Ereignisse, Gateways, Pools und Lanes – sauber und lesbar'],
  ['w04', 'ai', 'Agentic AI: Wie Agenten arbeiten', 'LLM + Werkzeuge + Schleife: Workflows vs. Agenten, ReAct, Tool Use, Risiken'],
  ['w05', 'data', 'Modelle richtig bewerten', 'Confusion Matrix, Precision, Recall, F1, ROC/AUC, Overfitting, Kreuzvalidierung'],
  ['w06', 'process', 'Process Mining', 'Aus Eventlogs echte Prozesse entdecken, prüfen und verbessern'],
  ['w07', 'ai', 'Embeddings & RAG', 'Bedeutung als Vektor, semantische Suche und LLMs mit eigenem Wissen'],
  ['w08', 'data', 'Clustering & unüberwachtes Lernen', 'k-Means, Distanzen, Skalierung, Elbow und Silhouette, DBSCAN'],
  ['w09', 'process', 'Lineare Optimierung', 'Entscheidungen als Modell: Variablen, Ziel, Nebenbedingungen, Solver'],
  ['w10', 'ai', 'Prompting & strukturierte Ausgaben', 'Systemprompts, Few-Shot, JSON-Schemas, Prompt-Chaining'],
  ['w11', 'data', 'Statistik-Grundlagen für Analysen', 'Verteilungen, Stichproben, Konfidenzintervalle, Hypothesentests'],
  ['w12', 'process', 'Prozesskennzahlen & Engpässe', 'Durchlaufzeit, Little’s Law, Auslastung, Engpassanalyse, Lean'],
  ['w13', 'data', 'SQL für Analysen', 'Joins, Aggregation, Window Functions, CTEs'],
  ['w14', 'ai', 'Multi-Agenten & Orchestrierung', 'Orchestrator-Worker, MCP, Agent-zu-Agent, Zuständigkeiten'],
  ['w15', 'data', 'Regression & Feature Engineering', 'Lineare/logistische Regression, Merkmale bauen, Leakage vermeiden'],
  ['w16', 'process', 'Prozesssimulation', 'Warteschlangen, Monte Carlo, Szenarien vor der Umsetzung testen'],
  ['w17', 'data', 'Bäume, Random Forests, Boosting', 'Die Arbeitspferde für Tabellendaten'],
  ['w18', 'ai', 'LLM-Anwendungen evaluieren', 'Evals, Testsets, LLM-as-a-Judge, Regressionstests'],
  ['w19', 'process', 'Entscheidungen modellieren mit DMN', 'Entscheidungstabellen, Hit Policies, Regeln vom Prozess trennen'],
  ['w20', 'data', 'Zeitreihen & Forecasting', 'Trend, Saisonalität, Baselines, Backtesting'],
  ['w21', 'ai', 'Fine-Tuning, LoRA & Distillation', 'Wann sich Anpassen lohnt – und wann nicht'],
  ['w22', 'process', 'Automatisierung: RPA, Workflow-Engines, Agenten', 'Was wofür? Camunda, n8n, RPA und Agenten im Vergleich'],
  ['w23', 'data', 'Datenvisualisierung, die überzeugt', 'Diagrammwahl, Wahrnehmung, Storytelling mit Daten'],
  ['w24', 'ai', 'KI-Sicherheit', 'Prompt Injection, Guardrails, Rechte und Sandboxing für Agenten'],
  ['w25', 'process', 'Heuristiken & Metaheuristiken', 'Tourenplanung, Greedy, Local Search, Genetische Algorithmen'],
  ['w26', 'data', 'Data Engineering', 'ETL/ELT, Data Warehouse, Lakehouse, Datenqualität'],
  ['w27', 'ai', 'Neuronale Netze von Grund auf', 'Neuronen, Gradient Descent, Backpropagation'],
  ['w28', 'data', 'Experimente & A/B-Tests', 'Versuchsplanung, Power, typische Fallen'],
  ['w29', 'process', 'Object-Centric Process Mining', 'Wenn ein Fall nicht reicht: Bestellungen, Pakete, Rechnungen'],
  ['w30', 'data', 'Kausalität statt Korrelation', 'Confounder, DAGs, natürliche Experimente'],
  ['w31', 'ai', 'KI-Governance & EU AI Act', 'Risikoklassen, Pflichten, Dokumentation im Unternehmen'],
  ['w32', 'data', 'Graphen & Netzwerkanalyse', 'Zentralität, Communities, Anwendungen in Unternehmen'],
  ['w33', 'data', 'MLOps', 'Deployment, Monitoring, Drift, Reproduzierbarkeit'],
  ['w34', 'process', 'Six Sigma & DMAIC', 'Strukturierte Prozessverbesserung mit Daten'],
  ['w35', 'data', 'Recommender-Systeme', 'Collaborative Filtering, Content-basiert, Bewertung'],
  ['w36', 'ai', 'Agenten-Architekturen', 'Planung, Reflection, Gedächtnis, lange Aufgaben'],
  ['w37', 'data', 'Text Mining klassisch', 'TF-IDF, Topic Modeling, Sentiment'],
  ['w38', 'process', 'Ganzzahlige Optimierung & Scheduling', 'Schichtpläne, Maschinenbelegung, MIP-Solver'],
  ['w39', 'data', 'Datenethik & DSGVO in der Analyse', 'Anonymisierung, Zweckbindung, Fairness'],
  ['w40', 'ai', 'Computer Vision & multimodale Modelle', 'CNNs, Vision Transformer, Dokumentenverarbeitung'],
  ['w41', 'process', 'Enterprise Architecture', 'Prozesslandkarten, Capabilities, ArchiMate'],
  ['w42', 'data', 'Bayes’sches Denken', 'Prior, Likelihood, Posterior – Unsicherheit richtig rechnen'],
  ['w43', 'ai', 'Reinforcement Learning', 'Agent, Umgebung, Belohnung – von Spielen bis RLHF'],
  ['w44', 'ai', 'Knowledge Graphs & GraphRAG', 'Wissen strukturieren und mit LLMs nutzen'],
  ['w45', 'process', 'Predictive Process Monitoring', 'Laufende Fälle vorhersagen: Dauer, Ausgang, nächste Aktivität'],
  ['w46', 'data', 'Erklärbare KI', 'Feature Importance, SHAP, LIME und ihre Grenzen'],
  ['w47', 'data', 'Assoziationsregeln', 'Warenkorbanalyse mit Apriori: Support, Confidence, Lift'],
  ['w48', 'ai', 'Kosten & Performance von LLM-Systemen', 'Tokens, Caching, Modellwahl, Latenz'],
  ['w49', 'process', 'Digitale Zwillinge von Organisationen', 'Prozesse, Daten und Simulation zusammenbringen'],
  ['w50', 'data', 'Dimensionsreduktion', 'PCA, t-SNE, UMAP – hochdimensionale Daten verstehen'],
  ['w51', 'process', 'Agentic Process Automation', 'Agenten im Geschäftsprozess: wo sie hinpassen und wie man sie steuert'],
  ['w52', 'ai', 'Rückblick & Abschlussprojekt', 'Ein eigenes kleines Projekt, das alle drei Spuren verbindet'],
].map(([id, track, title, teaser], i) => ({ id, n: i + 1, track, title, teaser }));

export const READY = ['w01', 'w02', 'w03', 'w04', 'w05', 'w06', 'w07', 'w08'];

const loaders = {
  w01: () => import('./lessons/w01.js'), w02: () => import('./lessons/w02.js'), w03: () => import('./lessons/w03.js'),
  w04: () => import('./lessons/w04.js'), w05: () => import('./lessons/w05.js'), w06: () => import('./lessons/w06.js'),
  w07: () => import('./lessons/w07.js'), w08: () => import('./lessons/w08.js'),
};
export async function loadLesson(id) {
  const l = loaders[id];
  if (!l) return null;
  return (await l()).default;
}
