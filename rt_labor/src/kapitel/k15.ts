import { bode, feedback, lag, linspace, logspace, margins, series, stepResponse, tf, type TransferFunction } from "@klaus-liebler/control-sim";
import type { Buehne, Kapitel, Versuch } from "../buehne.ts";
import { F, zahl } from "../format.ts";
import type { Achse } from "../plot.ts";

const STRECKE = lag(1, [1, 5, 10]);
const ws = logspace(0.01, 10, 400);
const XR: [number, number] = [0.01, 10];

/** Amplituden- und Phasengang des offenen Kreises mit eingezeichneten Reserven. */
function bodeAchsen(offen: TransferFunction, vergleich?: TransferFunction): [Achse, Achse] {
  const r = bode(offen, ws), m = margins(offen);
  const v = vergleich && bode(vergleich, ws);
  const mehr = (y: Float64Array | undefined) => (y ? [{ name: "nur P-Regler", x: ws, y, farbe: F.hell }] : []);
  const strecke = (x: number | undefined, a: number, b: number) => (x === undefined ? [] : [{ x: [x, x], y: [a, b], farbe: F.y, breite: 4 }]);
  return [
    { titel: "Offener Kreis: Amplitude in dB", logx: true, xr: XR, yr: [-70, 50], yTeil: 20, linien: [{ y: 0 }], kurven: [...mehr(v?.magnitude), { name: "offener Kreis", x: ws, y: r.magnitude, farbe: F.x }, ...strecke(m.w180, 0, -(m.gainMargin ?? 0))] },
    { titel: "Offener Kreis: Phase in Grad", xName: "ω in 1/s", logx: true, xr: XR, yr: [-280, 10], yTeil: 45, linien: [{ y: -180 }], kurven: [...mehr(v?.phase), { name: "offener Kreis", x: ws, y: r.phase, farbe: F.x }, ...strecke(m.wCrossover, -180, (m.phaseMargin ?? 0) - 180)] },
  ];
}

function reserven(b: Buehne, offen: TransferFunction): void {
  const m = margins(offen);
  const ar = m.gainMargin ?? Infinity, pr = m.phaseMargin ?? Infinity;
  b.werte(["Amplitudenreserve", zahl(ar, 1, "dB"), ar >= 6], ["Phasenreserve", pr === Infinity ? "immer ausreichend" : zahl(pr, 0, "°"), pr >= 30],
    ["Regelkreis", ar <= 0 || pr <= 0 ? "instabil" : pr >= 50 && ar >= 6 ? "gutes Führungsverhalten" : pr >= 30 && ar >= 6 ? "gutes Störverhalten" : "stabil, aber knapp", ar > 0 && pr > 0]);
}

const t = linspace(0, 80, 2000);
const sprung = (offen: TransferFunction): Achse => ({ titel: "Geschlossener Kreis: Sprungantwort", xName: "t in s", xr: [0, 80], yr: [-0.5, 2.5], linien: [{ y: 1 }], kurven: [{ x: t, y: stepResponse(feedback(offen), t), farbe: F.x }] });

const nyquist: Versuch = {
  id: "nyquist",
  titel: "Wie weit ist es bis zur Instabilität?",
  text: `<p>Wird ein Signal im Kreis um 180° verschoben und kommt mindestens gleich groß zurück, schaukelt es sich auf. Das Minus im Vergleichsglied verschiebt um weitere 180°.</p>
    <p>Ob das droht, verrät schon der <b>offene</b> Kreis aus Regler und Strecke:</p>
    <p>Die <b>Amplitudenreserve</b> ist der Abstand zu 0 dB dort, wo die Phase −180° erreicht. In der Praxis sollten es mindestens 6 dB sein.</p>
    <p>Die <b>Phasenreserve</b> ist der Abstand zu −180° dort, wo die Amplitude 0 dB kreuzt. Üblich sind 30° für gutes Störverhalten und 50° für gutes Führungsverhalten.</p>
    <p>In der <b>Ortskurve</b> muss der kritische Punkt −1 links liegen, wenn man ihr in Richtung steigender Frequenz folgt.</p>`,
  aufgaben: [
    "Erhöhen Sie K_PR, bis die Ortskurve durch −1 läuft. Wie groß ist K_krit?",
    "Halbieren Sie diesen Wert. Welche Amplitudenreserve haben Sie jetzt?",
    "Stellen Sie 50° Phasenreserve ein und betrachten Sie die Sprungantwort.",
    "Welche der beiden Bode-Kurven ändert sich mit K_PR gar nicht?",
  ],
  bau(b) {
    let links!: ReturnType<typeof b.plot>, rechts!: ReturnType<typeof b.plot>;
    b.reihe(() => { links = b.plot([1, 1]); rechts = b.plot([1, 1]); });
    const KR = b.schieber("K_PR", 0.5, 60, 5, "", 1, true);
    b.zeichne(() => {
      const offen = series(tf([KR.wert]), STRECKE);
      const r = bode(offen, ws);
      const teil = (f: (q: number) => number) => ws.map((_, i) => 10 ** (r.magnitude[i]! / 20) * f((r.phase[i]! * Math.PI) / 180));
      links.zeige(...bodeAchsen(offen));
      rechts.zeige({ titel: "Ortskurve des offenen Kreises", xName: "Realteil", xr: [-3, 2], yr: [-2.5, 1.5], gleich: true, linien: [{ x: 0 }, { y: 0 }], kurven: [{ x: teil(Math.cos), y: teil(Math.sin), farbe: F.x }], punkte: [{ x: -1, y: 0, farbe: F.y, text: "−1" }] }, sprung(offen));
      reserven(b, offen);
    });
  },
};

const leadlag: Versuch = {
  id: "leadlag",
  titel: "Lead und Lag",
  text: String.raw`<p>Reicht der P-Regler nicht, formt man den Frequenzgang mit einem PD-T1-Glied:</p>
    $$G(j\omega)=\frac{1+T_D\,j\omega}{1+T_1\,j\omega}$$
    <p><b>Lead</b> (T_1 kleiner als T_D) hebt die Phase an. Das vergrößert die Phasenreserve, hebt aber auch die Amplitude.</p>
    <p><b>Lag</b> (T_1 größer als T_D) senkt die Amplitude bei hohen Frequenzen. Mit mehr K_PR wird sie dafür bei tiefen Frequenzen größer und die Regeldifferenz kleiner. Die Phase sinkt dabei ab.</p>
    <p>Der Entwurf ist strukturiertes Probieren: ändern, Bode-Diagramm ansehen, wieder ändern.</p>`,
  aufgaben: [
    "Setzen Sie T_D auf 5 s und T_1 auf 0,5 s. Um wie viel wächst die Phasenreserve?",
    "Erhöhen Sie jetzt K_PR, bis Sie wieder bei 30° sind. Was haben Sie gewonnen?",
    "Bauen Sie ein Lag-Glied mit T_D = 10 s und T_1 = 40 s. Wie groß darf K_PR werden?",
  ],
  bau(b) {
    let links!: ReturnType<typeof b.plot>, rechts!: ReturnType<typeof b.plot>;
    b.reihe(() => { links = b.plot([1, 1]); rechts = b.plot(); });
    const KR = b.schieber("K_PR", 0.5, 60, 8, "", 1, true);
    const TD = b.schieber("T_D", 0.1, 100, 5, "s", 1, true);
    const T1 = b.schieber("T_1", 0.1, 100, 5, "s", 1, true);
    b.zeichne(() => {
      const nurP = series(tf([KR.wert]), STRECKE);
      const offen = TD.wert === T1.wert ? nurP : series(tf([TD.wert, 1], [T1.wert, 1]), nurP);
      links.zeige(...bodeAchsen(offen, nurP));
      const a = sprung(offen);
      rechts.zeige({ ...a, kurven: [{ name: "nur P-Regler", x: t, y: stepResponse(feedback(nurP), t), farbe: F.hell }, { ...a.kurven![0]!, name: "mit Glied" }] });
      reserven(b, offen);
    });
  },
};

export default { titel: "Stabilität nach Nyquist", versuche: [nyquist, leadlag] } satisfies Kapitel;
