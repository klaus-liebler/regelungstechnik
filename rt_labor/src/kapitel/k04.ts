import { lag, linspace, stepResponse } from "@klaus-liebler/control-sim";
import type { Kapitel, Versuch } from "../buehne.ts";
import { F, indizes, zahl } from "../format.ts";

type Frage = { frage: string; antworten: [text: string, ziel: string][] };
type Ergebnis = { ergebnis: string; text: string; versuch: string };

const BAUM: Record<string, Frage | Ergebnis> = {
  start: { frage: "Ist das Glied im Vergleich zu den übrigen Gliedern schnell?", antworten: [["Ja", "kennlinie"], ["Nein", "ansatz"]] },
  kennlinie: { frage: "Statische Betrachtung reicht. Was liegt schon vor?", antworten: [["Eine Kennlinie", "pGlied"], ["Eine algebraische Gleichung", "pGlied"], ["Nichts davon", "messen"]] },
  ansatz: { frage: "Dynamische Betrachtung ist nötig. Welchen Ansatz wählen Sie?", antworten: [["Mathematisch", "dgl"], ["Experimentell", "ausgleich"]] },
  dgl: { frage: "Ist die Differenzialgleichung linear mit konstanten Koeffizienten?", antworten: [["Ja", "laplace"], ["Nein", "nurSim"]] },
  nurSim: { frage: "Genügt Ihnen eine Simulation?", antworten: [["Ja", "simulation"], ["Nein, ich will damit rechnen", "linear"]] },
  ausgleich: { frage: "Hat das Glied Ausgleich?", antworten: [["Ja", "form"], ["Nein", "ohne"]] },
  form: { frage: "Fahren Sie einen Sprungversuch im linearen Bereich. Wie sieht die Antwort aus?", antworten: [["Ohne Wendepunkt", "fit"], ["Mit Wendepunkt", "tangente"]] },
  pGlied: { ergebnis: "P-Glied", text: "Linearisieren Sie bei Bedarf um den Arbeitspunkt. Die Steigung ist K_P.", versuch: "kennfeld" },
  messen: { ergebnis: "Kennlinie selbst aufnehmen", text: "Danach um den Arbeitspunkt linearisieren. Das Ergebnis ist ein P-Glied.", versuch: "kennlinie" },
  laplace: { ergebnis: "Übertragungsfunktion", text: "Überführen Sie die DGL in eine Übertragungsfunktion und nutzen Sie den Laplace-Werkzeugkasten.", versuch: "pole" },
  simulation: { ergebnis: "Numerische Simulation", text: "Auch nichtlineare Modelle lassen sich direkt simulieren, etwa mit Simulink.", versuch: "fuellstand" },
  linear: { ergebnis: "Linearisieren", text: "Das Modell gilt danach nur in der Nähe des Arbeitspunkts. Dafür steht der Laplace-Werkzeugkasten offen.", versuch: "fuellstand" },
  ohne: { ergebnis: "Andere Testsignale", text: "Nutzen Sie Impuls- oder Rampenantwort, den Schwingversuch oder den Frequenzgang.", versuch: "schwingversuch" },
  fit: { ergebnis: "P oder P-T1: Parameter ablesen", text: "K_P folgt aus den Endwerten, T liegt bei 63 % der Bewegung.", versuch: "sprungauswertung" },
  tangente: { ergebnis: "P-Tn: Wendetangente", text: "Sie liefert K_P, T_e und T_b. Damit arbeiten die Einstellregeln für PID-Regler.", versuch: "sprungauswertung" },
};

const wegweiser: Versuch = {
  id: "wegweiser",
  titel: "Wegweiser: Wie komme ich zum Modell?",
  text: `<p>Wer eine Strecke regeln will, braucht ein <b>quantitatives Modell</b> von ihr. Dorthin führen zwei Wege:</p>
    <p><b>Mathematisch:</b> Sie stellen Gleichungen aus Physik und Technik auf. Das geht auch, wenn die Strecke noch gar nicht existiert.</p>
    <p><b>Experimentell:</b> Sie treffen eine Annahme, führen einen passenden Versuch durch und werten ihn aus.</p>
    <p>Passt die Annahme am Ende nicht, beginnen Sie mit einer anderen von vorn.</p>`,
  aufgaben: [
    "Ein Ventilantrieb braucht 5 s, der Raum eine Stunde. Welches Modell für den Antrieb?",
    "Ein Pizzaofen, den Sie nicht aufschrauben dürfen: Wohin führt der Weg?",
    "Eine Badewanne: Welcher Versuch scheidet aus?",
  ],
  bau(b) {
    const el = b.kasten("wegweiser");
    let weg: [string, string][] = [];
    const knopf = (text: string, f: () => void) => {
      const k = document.createElement("button");
      k.type = "button";
      k.textContent = text;
      k.addEventListener("click", f);
      el.append(k);
    };
    const gehe = (ziel: string) => {
      const q = BAUM[ziel]!;
      const pfad = weg.map(([frage, antwort]) => `<p>${frage} <b>${antwort}</b></p>`).join("");
      if ("frage" in q) {
        el.innerHTML = `${pfad}<h2>${q.frage}</h2>`;
        for (const [text, naechster] of q.antworten) knopf(text, () => { weg.push([q.frage, text]); gehe(naechster); });
      } else {
        el.innerHTML = `${pfad}<h2>${q.ergebnis}</h2><p>${indizes(q.text)}</p>`;
        knopf("Passenden Versuch öffnen", () => { location.hash = q.versuch; });
      }
      if (weg.length) knopf("Von vorn beginnen", () => { weg = []; gehe("start"); });
    };
    gehe("start");
  },
};

const statisch: Versuch = {
  id: "statisch",
  titel: "Wann genügt ein statisches Modell?",
  text: `<p>Ein <b>statisches Modell</b> sieht nur die Werte vorher und nachher. Ein <b>dynamisches Modell</b> sieht auch den Verlauf dazwischen.</p>
    <p>In einer Kette aus Ventil und Raum darf das Ventil statisch modelliert werden, wenn es im Vergleich zum Raum schnell ist.</p>`,
  aufgaben: [
    "Ventil 1 min, Raum 30 min: Wie groß ist der Fehler des vereinfachten Modells?",
    "Machen Sie das Ventil langsamer. Ab welchem Verhältnis stört Sie der Fehler?",
    "Stimmen die Endwerte beider Modelle immer überein? Warum?",
  ],
  bau(b) {
    const pl = b.plot();
    const T1 = b.schieber("Zeitkonstante Ventil", 0.1, 40, 1, "min", 1, true);
    const T2 = b.schieber("Zeitkonstante Raum", 5, 60, 30, "min", 0);
    b.zeichne(() => {
      const t = linspace(0, 5 * (T1.wert + T2.wert), 600);
      const genau = stepResponse(lag(6, [T1.wert, T2.wert]), t);
      const einfach = stepResponse(lag(6, [T2.wert]), t);
      const fehler = 100 * genau.reduce((m, v, i) => Math.max(m, Math.abs(v - einfach[i]!)), 0) / 6;
      pl.zeige({ titel: "Erwärmung des Raums in K", xName: "t in min", flaechen: [{ x: t, y0: genau, y1: einfach, farbe: "#fbe3cd" }],
        kurven: [{ name: "Ventil dynamisch", x: t, y: genau, farbe: F.x }, { name: "Ventil statisch", x: t, y: einfach, farbe: F.y }] });
      b.werte(["Verhältnis Ventil zu Raum", zahl(T1.wert / T2.wert, 3)], ["Größter Fehler", zahl(fehler, 1, "%"), fehler < 5]);
    });
  },
};

export default { titel: "Quantitative Modellbildung", versuche: [wegweiser, statisch] } satisfies Kapitel;
