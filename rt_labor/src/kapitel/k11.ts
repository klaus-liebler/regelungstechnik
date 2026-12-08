import { type AntiWindup, controlQuality, lag, linspace, PidController, simulateLoop } from "@klaus-liebler/control-sim";
import type { Kapitel, Versuch } from "../buehne.ts";
import { F, zahl } from "../format.ts";
import type { Kurve } from "../plot.ts";

type Teile = Record<"p" | "i" | "d", Float64Array>;
const leereTeile = (n: number): Teile => ({ p: new Float64Array(n), i: new Float64Array(n), d: new Float64Array(n) });
const teilKurven = (t: Float64Array, q: Teile, mitI: boolean, mitD: boolean): Kurve[] => [
  { name: "P-Anteil", x: t, y: q.p, farbe: F.x, breite: 1.5 },
  ...(mitI ? [{ name: "I-Anteil", x: t, y: q.i, farbe: F.e, breite: 1.5 }] : []),
  ...(mitD ? [{ name: "D-Anteil", x: t, y: q.d, farbe: F.z, breite: 1.5 }] : []),
];

const allein: Versuch = {
  id: "pid",
  titel: "Der PID-Regler allein",
  text: String.raw`$$y=K_{PR}\left(e+\frac{1}{T_N}\int e\,dt+T_V\,\dot{e}\right)$$
    <p><b>P</b> schaut auf die Gegenwart: große Differenz, großer Eingriff.</p>
    <p><b>I</b> schaut auf die Vergangenheit: Er stellt weiter, solange noch eine Differenz da ist.</p>
    <p><b>D</b> schaut auf den Trend: Er reagiert, wenn sich die Differenz schnell ändert.</p>
    <p>Hier bekommt der Regler eine vorgegebene Regeldifferenz. Eine Strecke ist noch nicht dabei.</p>`,
  aufgaben: [
    "Sprung, nur P und I: Die gestrichelte Gerade trifft die Zeitachse bei −T_N. Prüfen Sie es.",
    "Rampe, nur P und D: Der Regler ist dem reinen P-Regler um T_V voraus.",
    "Wie machen Sie aus dem PID-Regler einen P-, PI- oder PD-Regler?",
  ],
  bau(b) {
    const pl = b.plot([1, 2]);
    const art = b.wahl("Regeldifferenz", ["Sprung", "Rampe"]);
    const KR = b.schieber("K_PR", 0.2, 4, 1, "", 1);
    const TN = b.schieber("Nachstellzeit T_N", 0.5, 8, 3, "s", 1);
    const TV = b.schieber("Vorhaltzeit T_V", 0.1, 4, 1, "s", 1);
    const mitI = b.schalter("I-Anteil", true);
    const mitD = b.schalter("D-Anteil");
    const t = linspace(-8, 8, 8001);
    const dt = t[1]! - t[0]!;
    b.zeichne(() => {
      TN.aktiv = mitI.wert;
      TV.aktiv = mitD.wert;
      const sprung = art.wert === "Sprung";
      const e = t.map((s) => (s < -1e-9 ? 0 : sprung ? 1 : 0.5 * s));
      const r = new PidController({ KP: KR.wert, TN: mitI.wert ? TN.wert : Infinity, TV: mitD.wert ? TV.wert : 0, TD: 0.02 * TV.wert });
      const teile = leereTeile(t.length);
      const y = e.map((q, k) => {
        const v = r.update(q, dt);
        for (const n of ["p", "i", "d"] as const) teile[n][k] = r[n];
        return v;
      });
      const hilfe: Kurve[] = [];
      if (sprung && mitI.wert && !mitD.wert) hilfe.push({ x: [-TN.wert, 0], y: [0, KR.wert], farbe: F.grau, strich: true });
      if (!sprung && mitD.wert && !mitI.wert) hilfe.push({ x: [-TV.wert, 0], y: [0, KR.wert * 0.5 * TV.wert], farbe: F.grau, strich: true });
      pl.zeige({ titel: "Regeldifferenz e", xr: [-8, 8], yr: sprung ? [-0.2, 1.4] : [-0.2, 4.2], kurven: [{ x: t, y: e, farbe: F.e }] },
        { titel: "Stellgröße y", xName: "t in s", xr: [-8, 8], yr: [-0.5, sprung ? 6 : 10],
          kurven: [{ name: "y", x: t, y, farbe: F.y, breite: 3 }, ...teilKurven(t, teile, mitI.wert, mitD.wert), ...hilfe] });
      b.werte(["Reglertyp", `P${mitI.wert ? "I" : ""}${mitD.wert ? "D" : ""}`]);
    });
  },
};

const imKreis: Versuch = {
  id: "pidkreis",
  titel: "PID-Regler im Regelkreis",
  text: `<p>Jetzt regelt der PID-Regler eine Strecke aus drei Verzögerungen. Bei t = 0 springt der Sollwert, nach 30 s kommt eine Störung.</p>
    <p>Der I-Anteil beseitigt die bleibende Regeldifferenz. Der D-Anteil dämpft und erlaubt eine höhere Verstärkung. Er verstärkt aber auch jedes <b>Messrauschen</b>. Deshalb wird er immer mit einer kleinen Verzögerung gebaut, hier 0,2·T_V.</p>`,
  aufgaben: [
    "Beginnen Sie mit dem reinen P-Regler. Was bleibt übrig?",
    "Schalten Sie I dazu. Welcher Anteil trägt am Ende die ganze Stellgröße?",
    "Schalten Sie D dazu und erhöhen Sie dann K_PR.",
    "Schalten Sie das Rauschen ein. Was muss das Stellglied jetzt aushalten?",
  ],
  bau(b) {
    const pl = b.plot([1.3, 1]);
    const KR = b.schieber("K_PR", 0.2, 12, 2.5, "", 1);
    const TN = b.schieber("Nachstellzeit T_N", 1, 20, 5, "s", 1);
    const TV = b.schieber("Vorhaltzeit T_V", 0.1, 4, 1, "s", 1);
    const mitI = b.schalter("I-Anteil");
    const mitD = b.schalter("D-Anteil");
    const laut = b.schalter("Messrauschen");
    const t = linspace(0, 60, 3001);
    const dt = t[1]!;
    const rauschen = t.map(() => 0.02 * (Math.random() + Math.random() + Math.random() - 1.5));
    b.zeichne(() => {
      TN.aktiv = mitI.wert;
      TV.aktiv = mitD.wert;
      const r = new PidController({ KP: KR.wert, TN: mitI.wert ? TN.wert : Infinity, TV: mitD.wert ? TV.wert : 0 });
      const teile = leereTeile(t.length);
      const { x, y } = simulateLoop({ plant: lag(1, [4, 1.5, 0.5]), t, setpoint: 1, controller: r,
        inputDisturbance: (s) => (s >= 30 ? -0.5 : 0), noise: (s) => (laut.wert ? rauschen[Math.round(s / dt)]! : 0),
        onStep: (k) => { for (const n of ["p", "i", "d"] as const) teile[n][k] = r[n]; } });
      const q = controlQuality(t.slice(0, 1500), x.slice(0, 1500), 1, 0, 0.05);
      pl.zeige({ titel: "Regelgröße x", xr: [0, 60], yr: [-0.1, 2], kurven: [{ name: "w", x: [0, 60], y: [1, 1], farbe: F.w, strich: true }, { name: "x", x: t, y: x, farbe: F.x }] },
        { titel: "Stellgröße y", xName: "t in s", xr: [0, 60], yr: [-2, 4], kurven: [{ name: "y", x: t, y, farbe: F.y, breite: 3 }, ...teilKurven(t, teile, mitI.wert, mitD.wert)] });
      b.werte(["Überschwingen", zahl(100 * Math.max(q.overshoot, 0), 0, "%")], ["Ausregelzeit (±5 %)", q.settlingTime === undefined ? "wird nicht erreicht" : zahl(q.settlingTime, 1, "s")],
        ["Regeldifferenz am Ende", zahl(1 - x.at(-1)!, 2)], ["Größte Stellgröße", zahl(Math.max(...y), 1)]);
    });
  },
};

const METHODEN: Record<string, AntiWindup> = { keine: "none", "I-Anteil begrenzen": "clamp", "Integrator anhalten": "hold", "Löschen bei e = 0": "reset" };

const windup: Versuch = {
  id: "windup",
  titel: "Wind-up: Tempomat am Berg",
  text: `<p>Der Tempomat hält 100 km/h. Am steilen Berg reicht selbst Vollgas nicht. Das Auto wird langsamer, und der I-Anteil wächst und wächst, obwohl er nichts mehr bewirkt. Er „zieht sich auf“ (Wind-up).</p>
    <p>Nach der Kuppe muss er erst wieder abgebaut werden. So lange gibt das Auto weiter Gas und wird viel zu schnell.</p>
    <p>Abhilfe schafft ein <b>Anti-Wind-up</b>.</p>`,
  aufgaben: [
    "Wie schnell wird das Auto nach der Kuppe?",
    "Probieren Sie die drei Gegenmaßnahmen durch.",
    "Machen Sie den Berg flacher. Ab wann tritt kein Wind-up mehr auf?",
  ],
  bau(b) {
    const pl = b.plot([1.3, 1]);
    const methode = b.wahl("Gegenmaßnahme", Object.keys(METHODEN));
    const berg = b.schieber("Steigung kostet", 10, 80, 65, "%", 0);
    const TN = b.schieber("Nachstellzeit T_N", 3, 30, 8, "s", 0);
    const t = linspace(0, 150, 3001);
    b.zeichne(() => {
      // gerechnet wird mit Abweichungen vom Arbeitspunkt: 100 km/h bei 50 % Gas
      const r = new PidController({ KP: 1.5, TN: TN.wert, min: -50, max: 50, antiWindup: METHODEN[methode.wert]! });
      const i = new Float64Array(t.length);
      const { x, y } = simulateLoop({ plant: lag(2, [15, 0.5]), t, setpoint: 0, controller: r, inputDisturbance: (s) => (s >= 10 && s < 60 ? -berg.wert : 0), onStep: (k) => { i[k] = r.i + 50; } });
      const v = x.map((q) => q + 100);
      const max = Math.max(...v), iMax = Math.max(...i);
      pl.zeige({ titel: "Geschwindigkeit in km/h", xr: [0, 150], yr: [50, 175], baender: [{ x: [10, 60], farbe: "#eef0f2" }], linien: [{ y: 100 }, { x: 10, text: "Berg" }], kurven: [{ x: t, y: v, farbe: F.x }] },
        { titel: "Gaspedal in %", xName: "t in s", xr: [0, 150], yr: [-30, Math.max(130, iMax * 1.05)], baender: [{ y: [0, 100], farbe: "#e9f4ea" }],
          kurven: [{ name: "Arbeitspunkt + I-Anteil", x: t, y: i, farbe: F.e, breite: 1.5 }, { name: "y", x: t, y: y.map((q) => q + 50), farbe: F.y }] });
      b.werte(["Langsamste Fahrt", zahl(Math.min(...v), 0, "km/h")], ["Schnellste Fahrt", zahl(max, 0, "km/h")], ["Größter I-Anteil", zahl(iMax - 50, 0, "%")]);
    });
  },
};

export default { titel: "PID-Regler", versuche: [allein, imKreis, windup] } satisfies Kapitel;
