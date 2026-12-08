import { inflectionTangent, interp, lag, linspace, ormanns, stepResponse } from "@klaus-liebler/control-sim";
import type { Kapitel, Versuch } from "../buehne.ts";
import { F, zahl } from "../format.ts";
import { type Achse, Verlauf } from "../plot.ts";

const rausch = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

/** Wahre Kennlinie: flacher Anlauf, linearer Bereich, technische Grenze. */
const ventilator = (u: number) => interp(u, [0, 1.2, 2.2, 7.5, 8.6, 10], [0, 4, 35, 262, 290, 295]);

const kennlinie: Versuch = {
  id: "kennlinie",
  titel: "Kennlinie eines Ventilators aufnehmen",
  text: String.raw`<p>So entsteht ein <b>statisches Modell</b>: Spannung einstellen, warten, bis sich der Volumenstrom beruhigt hat, Wertepaar notieren, nächste Spannung.</p>
    <p>Danach suchen Sie einen Bereich, in dem die Kennlinie fast gerade ist, und legen dort eine Ausgleichsgerade hinein. Ihre Steigung ist der Proportionalbeiwert:</p>
    $$K_P=\frac{\Delta\,\mathrm{Ausgang}}{\Delta\,\mathrm{Eingang}}$$`,
  aufgaben: [
    "Nehmen Sie Punkte von 0 bis 10 V in Schritten von 1 V auf.",
    "Notieren Sie einen Wert absichtlich zu früh. Wo liegt der Punkt?",
    "Wo sind flacher Anlauf und technische Grenze?",
    "Grenzen Sie den linearen Bereich ein und lesen Sie K_P ab.",
  ],
  bau(b) {
    const v = new Verlauf(15);
    let schrieb!: ReturnType<typeof b.plot>, pl!: ReturnType<typeof b.plot>;
    b.reihe(() => { schrieb = b.plot(); pl = b.plot(); });
    const u = b.schieber("Spannung am Ventilator", 0, 10, 0, "V", 1);
    let t = 0, x = 0;
    let punkte: [number, number][] = [];
    b.knoepfe(["Wertepaar notieren", () => { punkte.push([u.wert, x]); }],
      ["Automatisch messen", () => { punkte = [...linspace(0, 10, 21)].map((q) => [q, ventilator(q) + 2 * rausch()]); }],
      ["Löschen", () => { punkte = []; }]);
    const von = b.schieber("Linearer Bereich von", 0, 9, 2, "V", 1);
    const bis = b.schieber("bis", 1, 10, 8, "V", 1);
    b.takt((dt) => {
      t += dt;
      x += ((ventilator(u.wert) - x) / 0.9) * dt;
      v.add(t, { x: x + rausch() });
      schrieb.zeige({ titel: "Messgerät: Volumenstrom in m³/h", xName: "t in s", xr: v.xr, yr: [-10, 320], kurven: [v.kurve("x", "Volumenstrom", F.x)] });
    });
    b.zeichne(() => {
      const lo = von.wert, hi = Math.max(bis.wert, lo + 0.1);
      const gut = punkte.filter(([q]) => q >= lo && q <= hi);
      const achse: Achse = { titel: "Kennlinie in m³/h", xName: "Spannung in V", xr: [0, 10.2], yr: [-10, 320], baender: [{ x: [lo, hi], farbe: "#e9f4ea" }],
        punkte: punkte.map(([q, p]) => ({ x: q, y: p, farbe: F.x })) };
      const werte: Parameters<typeof b.werte> = [["Wertepaare", String(punkte.length)]];
      if (new Set(gut.map(([q]) => q)).size >= 2) {
        const mu = gut.reduce((s, q) => s + q[0], 0) / gut.length;
        const mx = gut.reduce((s, q) => s + q[1], 0) / gut.length;
        const m = gut.reduce((s, q) => s + (q[0] - mu) * (q[1] - mx), 0) / gut.reduce((s, q) => s + (q[0] - mu) ** 2, 0);
        const gerade = (q: number) => mx + m * (q - mu);
        achse.kurven = [{ x: [lo, hi], y: [gerade(lo), gerade(hi)], farbe: F.y }];
        const rest = Math.max(...gut.map(([q, p]) => Math.abs(gerade(q) - p)));
        werte.push(["K_P je Volt", zahl(m, 1, "m³/h")], ["Größte Abweichung von der Geraden", zahl(rest, 1, "m³/h"), rest < 10]);
      }
      pl.zeige(achse);
      b.werte(...werte);
    });
  },
};

const VERFAHREN = ["Wendetangente", "Ormanns (P-T2)", "63 % (P-T1)"] as const;

const sprungauswertung: Versuch = {
  id: "sprungauswertung",
  titel: "Sprungantwort auswerten",
  text: String.raw`<p>Eine unbekannte Strecke bekommt bei t = 0 einen Sprung am Eingang. Aus der Antwort bestimmen Sie ein Modell. Welches Verfahren passt, verrät die Form der Kurve:</p>
    <p><b>Kein Wendepunkt:</b> P-T1. Die Zeitkonstante T liegt bei 63 % der Bewegung.</p>
    <p><b>Wendepunkt:</b> Wendetangente. Sie liefert Verzugszeit T_e und Ausgleichszeit T_b. Nach Küpfmüller wird daraus ein P-T1 mit der Totzeit T_e und der Zeitkonstante T_b.</p>
    <p><b>Wendepunkt, nicht zu bauchig:</b> Ormanns. Aus den Zeiten bei 30 % und 70 % folgen zwei Zeitkonstanten:</p>
    $$T_{1}=\frac{1}{2}\left(\frac{t_{70}}{1{,}2}+\frac{t_{30}+t_{70}}{0{,}6}\sqrt{0{,}45-\frac{t_{30}}{t_{70}}}\right)$$
    $$T_2=\frac{t_{70}}{1{,}2}-T_1$$`,
  aufgaben: [
    "Ziehen Sie die Griffe so, dass die Gerade den Wendepunkt der Kurve berührt.",
    "Vergleichen Sie Ihr Modell mit der Messung. Wo weicht es ab?",
    "Werten Sie dieselbe Strecke mit Ormanns aus. Welches Modell passt besser?",
    "Holen Sie eine neue Strecke und entscheiden Sie selbst, welches Verfahren passt.",
  ],
  bau(b) {
    const pl = b.plot();
    const verfahren = b.wahl("Verfahren", VERFAHREN);
    b.knoepfe(["Neue Strecke", () => neueStrecke(Array.from({ length: 1 + Math.floor(4 * Math.random()) }, () => 1 + 7 * Math.random()), 0.08 + 0.12 * Math.random())]);
    const mitModell = b.schalter("Modell einzeichnen", true);
    const mitRauschen = b.schalter("Messrauschen", true);
    const START = 110, WATT = 500;
    let zk: number[], KP: number, t: Float64Array, rein: Float64Array, stoer: Float64Array;
    let g: Record<string, number>;
    function neueStrecke(zeiten: number[], beiwert: number): void {
      [zk, KP] = [zeiten, beiwert];
      const s = zk.reduce((p, q) => p + q, 0);
      t = linspace(0, 6.5 * s, 700);
      rein = stepResponse(lag(KP * WATT, zk), t).map((q) => START + q);
      stoer = t.map(() => 0.006 * KP * WATT * rausch());
      g = { a: 0.3 * s, b: 2.4 * s, t30: 0.5 * s, t70: 1.5 * s, T: 0.7 * s };
    }
    neueStrecke([4, 3, 1.5], 0.14);
    pl.onZieh = (id, x) => {
      g[id] = Math.min(Math.max(x, 0), t.at(-1)!);
      g.b = Math.max(g.b!, g.a! + 0.02 * t.at(-1)!);
      b.frisch();
    };
    b.zeichne(() => {
      const dv = KP * WATT;
      const achse: Achse = { titel: "Ofen in °C, Sprung um 500 W", xName: "t in s", xr: [0, t.at(-1)!], linien: [{ y: START }, { y: START + dv }],
        kurven: [{ name: "Messung", x: t, y: mitRauschen.wert ? rein.map((q, i) => q + stoer[i]!) : rein, farbe: F.x }], griffe: [] };
      const werte: Parameters<typeof b.werte> = [["K_P", zahl(KP, 3, "K/W")]];
      let modell: Float64Array | undefined;
      const marke = (id: string, anteil: number, text: string) => {
        const y = START + anteil * dv;
        achse.kurven!.push({ x: [0, g[id]!, g[id]!], y: [y, y, START], farbe: F.grau, strich: true, breite: 1.3 });
        achse.griffe!.push({ id, x: g[id]!, y, farbe: F.y });
        achse.punkte = [...(achse.punkte ?? []), { x: 0, y, farbe: F.grau, text }];
      };
      if (verfahren.wert === VERFAHREN[0]) {
        const Te = g.a!, Tb = g.b! - g.a!;
        achse.kurven!.push({ name: "Ihre Tangente", x: [g.a!, g.b!], y: [START, START + dv], farbe: F.y });
        achse.griffe!.push({ id: "a", x: g.a!, y: START, farbe: F.y }, { id: "b", x: g.b!, y: START + dv, farbe: F.y });
        werte.push(["T_e", zahl(Te, 1, "s")], ["T_b", zahl(Tb, 1, "s")]);
        if (zk.length === 1) werte.push(["Ihre Tangente", "kein Wendepunkt, Verfahren passt nicht", false]);
        else {
          const ziel = inflectionTangent(t, rein, START, START + dv);
          const ok = Math.abs(Te - ziel.Te) < 0.05 * (ziel.Te + ziel.Tb) && Math.abs(Tb - ziel.Tb) < 0.1 * ziel.Tb;
          werte.push(["Ihre Tangente", ok ? "sitzt" : "berührt den Wendepunkt noch nicht", ok]);
        }
        modell = t.map((s) => START + (s > Te ? dv * (1 - Math.exp(-(s - Te) / Tb)) : 0));
      } else if (verfahren.wert === VERFAHREN[1]) {
        marke("t30", 0.3, "30 %");
        marke("t70", 0.7, "70 %");
        const T = g.t70! > 0 ? ormanns(g.t30!, g.t70!) : undefined;
        werte.push(["t_30", zahl(g.t30, 1, "s")], ["t_70", zahl(g.t70, 1, "s")]);
        if (!T || Math.min(...T) <= 0) werte.push(["Ergebnis", "vermutlich kein P-T2", false]);
        else {
          werte.push(["T_1", zahl(T[0], 1, "s")], ["T_2", zahl(T[1], 1, "s")]);
          modell = stepResponse(lag(dv, T), t).map((q) => START + q);
        }
      } else {
        marke("T", 1 - Math.exp(-1), "63 %");
        const T = Math.max(g.T!, 0.01);
        werte.push(["T", zahl(T, 1, "s")]);
        modell = t.map((s) => START + dv * (1 - Math.exp(-s / T)));
      }
      if (modell && mitModell.wert) {
        achse.kurven!.push({ name: "Modell", x: t, y: modell, farbe: F.e });
        const q = modell.reduce((s, m, i) => s + (m - rein[i]!) ** 2, 0) / t.length;
        werte.push(["Mittlerer Modellfehler", zahl((100 * Math.sqrt(q)) / dv, 1, "%")]);
      }
      pl.zeige(achse);
      b.werte(...werte);
    });
  },
};

export default { titel: "Experimentelle Modellbildung", versuche: [kennlinie, sprungauswertung] } satisfies Kapitel;
