import { bode, lag, linspace, logspace, tf, type TransferFunction } from "@klaus-liebler/control-sim";
import type { Kapitel, Versuch } from "../buehne.ts";
import { F, zahl } from "../format.ts";
import type { Kurve } from "../plot.ts";

const GLIEDER: Record<string, TransferFunction> = { "P-T1": lag(2, [1]), "P-T2, schwach gedämpft": tf([1], [1, 0.4, 1]), "P-T3": lag(3, [1, 0.5, 0.2]), "D-T1": tf([1, 0], [0.5, 1]) };

const messen: Versuch = {
  id: "frequenzgang",
  titel: "Mit dem Sinus messen",
  text: String.raw`<p>Geben Sie einen Sinus auf ein LTI-Glied, kommt nach dem Einschwingen wieder ein Sinus heraus. Die Frequenz ist gleich, nur Höhe und Lage ändern sich.</p>
    <p>Das Verhältnis der Amplituden und die Phasenverschiebung trägt man über der Frequenz auf. So entsteht das <b>Bode-Diagramm</b>. Die Amplitude steht dort in Dezibel:</p>
    $$A_{dB}=20\,\lg\frac{\hat v}{\hat u}$$`,
  aufgaben: [
    "Stellen Sie eine Frequenz ein und lesen Sie Amplitude und Phase am Schrieb ab.",
    "Nehmen Sie Messpunkte von 0,1 bis 50 1/s auf.",
    "Blenden Sie die berechnete Kurve ein. Liegen Ihre Punkte darauf?",
    "P-T2: Bei welcher Frequenz kommt mehr heraus, als hineingeht?",
  ],
  bau(b) {
    let schrieb!: ReturnType<typeof b.plot>, pl!: ReturnType<typeof b.plot>;
    b.reihe(() => { schrieb = b.plot(); pl = b.plot([1, 1]); });
    const glied = b.wahl("Glied", Object.keys(GLIEDER));
    const w = b.schieber("Kreisfrequenz ω", 0.05, 100, 1, "1/s", 2, true);
    const kurve = b.schalter("Berechnete Kurve");
    let punkte: { w: number; A: number; p: number }[] = [];
    const wert = (q: number) => { const r = bode(GLIEDER[glied.wert]!, [q]); return { w: q, A: r.magnitude[0]!, p: r.phase[0]! }; };
    b.knoepfe(["Messpunkt eintragen", () => { punkte.push(wert(w.wert)); }], ["Löschen", () => { punkte = []; }]);
    const ws = logspace(0.05, 100, 300);
    let vorher = glied.wert;
    b.zeichne(() => {
      if (glied.wert !== vorher) { vorher = glied.wert; punkte = []; }
      const m = wert(w.wert);
      const a = 10 ** (m.A / 20);
      const T = (2 * Math.PI) / w.wert;
      const t = linspace(0, 2 * T, 500);
      const r = bode(GLIEDER[glied.wert]!, ws);
      const teil = (feld: "A" | "p") => [...punkte.map((q) => ({ x: q.w, y: q[feld], farbe: F.x })), { x: m.w, y: m[feld], farbe: F.y }];
      const xr: [number, number] = [0.05, 100];
      schrieb.zeige({ titel: "Nach dem Einschwingen", xName: "t in s", xr: [0, 2 * T], yr: [-3.2, 3.2],
        kurven: [{ name: "u", x: t, y: t.map((s) => Math.sin(w.wert * s)), farbe: F.y }, { name: "v", x: t, y: t.map((s) => a * Math.sin(w.wert * s + (m.p * Math.PI) / 180)), farbe: F.x }] });
      pl.zeige({ titel: "Amplitude in dB", logx: true, xr, yr: [-60, 20], yTeil: 20, punkte: teil("A"), kurven: kurve.wert ? [{ x: ws, y: r.magnitude, farbe: F.hell }] : [] },
        { titel: "Phase in Grad", xName: "ω in 1/s", logx: true, xr, yr: [-280, 100], yTeil: 90, punkte: teil("p"), kurven: kurve.wert ? [{ x: ws, y: r.phase, farbe: F.hell }] : [] });
      b.werte(["Amplitudenverhältnis", zahl(a, 3)], ["In Dezibel", zahl(m.A, 1, "dB")], ["Phasenverschiebung", zahl(m.p, 0, "°")], ["Schwingungsdauer", zahl(T, 2, "s")]);
    });
  },
};

const bauen: Versuch = {
  id: "bode",
  titel: "Bode-Diagramm zusammensetzen",
  text: `<p>Eine komplizierte Übertragungsfunktion ist ein Produkt einfacher Faktoren. Im Bode-Diagramm werden daraus <b>Summen</b>: Amplituden in dB und Phasen dürfen Sie einfach addieren.</p>
    <p>Von Hand zeichnet man Geradenstücke mit einem Knick bei der Eckfrequenz 1/T. Ein P-T1 fällt danach um 20 dB je Dekade, seine Phase dreht um −90°. Ein PD-Glied macht genau das Gegenteil.</p>`,
  aufgaben: [
    "Beginnen Sie nur mit dem P-T1. Wie groß ist der Fehler der Geraden am Knick?",
    "Schalten Sie das I-Glied dazu. Welche Neigung hat die Summe links und rechts vom Knick?",
    "Schalten Sie das PD-Glied dazu und legen Sie seine Eckfrequenz auf die des P-T1.",
    "Verringern Sie die Dämpfung des P-T2. Was können die Geraden nicht zeigen?",
  ],
  bau(b) {
    const pl = b.plot([1.3, 1]);
    const an = { P: b.schalter("P-Glied"), I: b.schalter("I-Glied"), T1: b.schalter("P-T1", true), PD: b.schalter("PD-Glied"), T2: b.schalter("P-T2") };
    const asym = b.schalter("Geraden zeigen", true);
    const K = b.schieber("Verstärkung P-Glied", 0.1, 100, 10, "", 1, true);
    const w1 = b.schieber("Eckfrequenz P-T1", 0.01, 100, 1, "1/s", 2, true);
    const w2 = b.schieber("Eckfrequenz PD-Glied", 0.01, 100, 10, "1/s", 2, true);
    const w3 = b.schieber("Eckfrequenz P-T2", 0.01, 100, 10, "1/s", 2, true);
    const d = b.schieber("Dämpfung P-T2", 0.05, 1.5, 0.5);
    const ws = logspace(0.01, 100, 400);
    type Paar = [amplitude: Float64Array, phase: Float64Array];
    /** Geradenstücke mit einem Knick um n·20 dB je Dekade; die Phase dreht über zwei Dekaden. */
    const knick = (e: number, n: number): Paar => [ws.map((q) => 20 * n * Math.max(Math.log10(q / e), 0)), ws.map((q) => 45 * n * Math.min(Math.max(Math.log10(q / e) + 1, 0), 2))];
    b.zeichne(() => {
      K.aktiv = an.P.wert; w1.aktiv = an.T1.wert; w2.aktiv = an.PD.wert; w3.aktiv = d.aktiv = an.T2.wert;
      const teile: { name: string; farbe: string; g: TransferFunction; gerade: Paar }[] = [];
      if (an.P.wert) teile.push({ name: "P", farbe: F.grau, g: tf([K.wert]), gerade: [ws.map(() => 20 * Math.log10(K.wert)), ws.map(() => 0)] });
      if (an.I.wert) teile.push({ name: "I", farbe: F.e, g: tf([1], [1, 0]), gerade: [ws.map((q) => -20 * Math.log10(q)), ws.map(() => -90)] });
      if (an.T1.wert) teile.push({ name: "P-T1", farbe: F.x, g: lag(1, [1 / w1.wert]), gerade: knick(w1.wert, -1) });
      if (an.PD.wert) teile.push({ name: "PD", farbe: F.y, g: tf([1 / w2.wert, 1]), gerade: knick(w2.wert, 1) });
      if (an.T2.wert) teile.push({ name: "P-T2", farbe: F.z, g: tf([1], [1 / w3.wert ** 2, (2 * d.wert) / w3.wert, 1]), gerade: knick(w3.wert, -2) });
      const echt = teile.map((q) => bode(q.g, ws));
      const summe = (v: Float64Array[]) => ws.map((_, i) => v.reduce((s, q) => s + q[i]!, 0));
      const kurven = (i: 0 | 1): Kurve[] => {
        const v = echt.map((r) => (i ? r.phase : r.magnitude));
        return [
          ...(teile.length > 1 ? teile.map((q, k) => ({ name: q.name, x: ws, y: v[k]!, farbe: q.farbe, breite: 1.4 })) : []),
          { name: "gesamt", x: ws, y: summe(v), farbe: F.tinte, breite: 2.6 },
          ...(asym.wert ? [{ name: "Geraden", x: ws, y: summe(teile.map((q) => q.gerade[i])), farbe: F.tinte, strich: true, breite: 1.3 }] : []),
        ];
      };
      const xr: [number, number] = [0.01, 100];
      pl.zeige({ titel: "Amplitude in dB", logx: true, xr, yr: [-80, 80], yTeil: 20, kurven: kurven(0) }, { titel: "Phase in Grad", xName: "ω in 1/s", logx: true, xr, yr: [-290, 110], yTeil: 90, kurven: kurven(1) });
      b.werte(["Reihenschaltung aus", teile.map((q) => q.name).join(" · ") || "nichts"]);
    });
  },
};

export default { titel: "Frequenzkennlinien", versuche: [messen, bauen] } satisfies Kapitel;
