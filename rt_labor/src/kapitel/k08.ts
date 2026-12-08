import { feedback, finalValue, hurwitz, lag, linspace, parallel, poles, series, stepResponse, tf, type TransferFunction } from "@klaus-liebler/control-sim";
import type { Kapitel, Schieber, Versuch } from "../buehne.ts";
import { F, kurz, zahl } from "../format.ts";
import type { Punkt } from "../plot.ts";
import { skizze } from "../skizze.ts";

const LINKS = { x: [-1e6, 0] as [number, number], farbe: "#e9f4ea" };

/** Polynom in s, höchste Potenz zuerst. */
function polynom(p: readonly number[]): string {
  const teile = p.flatMap((c, i) => {
    const n = p.length - 1 - i;
    if (Math.abs(c) < 1e-9) return [];
    const s = n ? `s${n > 1 ? `<sup>${n}</sup>` : ""}` : "";
    const a = Math.abs(c);
    return [`${c < 0 ? "−" : "+"} ${n && Math.abs(a - 1) < 1e-9 ? "" : zahl(a, 2).replace(/,?0+$/, "")}${s}`];
  });
  return teile.length ? teile.join(" ").replace(/^\+ /, "") : "0";
}
const klammer = (p: string) => (p.includes(" ") ? `(${p})` : p);
const bruch = (g: TransferFunction) => `${klammer(polynom(g.num))} / ${klammer(polynom(g.den))}`;
const polPunkte = (g: TransferFunction): Punkt[] => poles(g).map((p) => ({ x: p.re, y: p.im, farbe: F.y, kreuz: true }));

const transformation: Versuch = {
  id: "laplace",
  titel: "Was rechnet die Laplace-Transformation?",
  text: String.raw`<p>Die Laplace-Transformation ist ein Werkzeug: Aus Differenzialgleichungen werden algebraische Gleichungen, mit denen man gewöhnlich rechnen kann. Danach transformiert man das Ergebnis zurück.</p>
    $$F(s)=\int_0^\infty f(t)\,e^{-st}\,dt$$
    <p>Für jedes s wird die Funktion mit e<sup>−st</sup> gewichtet. Die <b>Fläche</b> unter dem Produkt ist der Wert F(s). Trägt man ihn für alle s auf, entsteht die Bildfunktion.</p>
    <p>Das s ist allgemein komplex. Hier genügen positive reelle Werte.</p>`,
  aufgaben: [
    "Ziehen Sie den Griff auf der Bildfunktion. Wie ändert sich die Fläche links?",
    "Sprung bei s = 0,5: Schätzen Sie die Fläche und vergleichen Sie mit 1/s.",
    "Stellen Sie auf Rampe. Um wie viel wächst F, wenn Sie s halbieren?",
  ],
  bau(b) {
    const f = {
      Sprung: [() => 1, (s: number) => 1 / s, "1 / s"],
      Rampe: [(t: number) => t, (s: number) => 1 / s ** 2, "1 / s²"],
      "e-Funktion": [(t: number) => Math.exp(-t), (s: number) => 1 / (s + 1), "1 / (s + 1)"],
      Sinus: [Math.sin, (s: number) => 1 / (s ** 2 + 1), "1 / (s² + 1)"],
    } as const;
    const pl = b.plot([1], [1, 1]);
    const art = b.wahl("Zeitfunktion f(t)", Object.keys(f) as (keyof typeof f)[]);
    const s = b.schieber("s", 0.3, 3, 1, "1/s");
    pl.onZieh = (_, x) => { s.wert = x; };
    const t = linspace(0, 12, 600), sx = linspace(0.3, 3, 200);
    b.zeichne(() => {
      const [zeit, bild, formel] = f[art.wert];
      const p = t.map((q) => zeit(q) * Math.exp(-s.wert * q));
      pl.zeige(
        { titel: "Zeitbereich", xName: "t in s", xr: [0, 12], yr: art.wert === "Sinus" ? [-1.1, 1.1] : [0, art.wert === "Rampe" ? 4 : 1.1], flaechen: [{ x: t, y0: 0, y1: p, farbe: "#fbe3cd" }],
          kurven: [{ name: "f(t)", x: t, y: t.map(zeit), farbe: F.x }, { name: "Gewicht", x: t, y: t.map((q) => Math.exp(-s.wert * q)), farbe: F.grau, strich: true }, { name: "Produkt", x: t, y: p, farbe: F.y }] },
        { titel: "Bildfunktion F(s)", xName: "s in 1/s", xr: [0, 3.1], yr: [0, bild(0.3) * 1.05], kurven: [{ name: "F(s)", x: sx, y: sx.map(bild), farbe: F.y }], griffe: [{ id: "s", x: s.wert, y: bild(s.wert), farbe: F.y }] });
      b.werte(["Bildfunktion F(s)", formel], ["Fläche unter dem Produkt", zahl(bild(s.wert), 3)]);
    });
  },
};

const pole: Versuch = {
  id: "pole",
  titel: "Pole verraten das Verhalten",
  text: `<p>Die <b>Pole</b> sind die Nullstellen des Nenners einer Übertragungsfunktion. Ihre Lage in der s-Ebene verrät, wie sich das Glied verhält:</p>
    <p><b>Stabil</b> ist es, wenn alle Pole links der imaginären Achse liegen. Jede beschränkte Eingangsgröße führt dann zu einer beschränkten Ausgangsgröße.</p>
    <p><b>Schwingen</b> kann es, wenn Pole einen Imaginärteil haben. Sie treten dann immer paarweise auf.</p>
    <p><b>Nullstellen</b> des Zählers ändern die Form der Antwort, aber nicht die Stabilität.</p>`,
  aufgaben: [
    "Ziehen Sie den Pol nach links und rechts. Wann wird die Antwort schneller?",
    "Ziehen Sie ihn auf die reelle Achse. Was geschieht mit der Schwingung?",
    "Ziehen Sie ihn über die imaginäre Achse nach rechts.",
    "Schalten Sie die Nullstelle ein und ziehen Sie sie nach rechts. Wohin bewegt sich die Antwort zuerst?",
  ],
  bau(b) {
    const pl = b.plot([1], [1.2, 1]);
    let re = -0.5, im = 1.5, n = -1;
    const mit = b.schalter("Nullstelle");
    const doppel = b.wahl("Pole", ["Polpaar", "einzelner reeller Pol"]);
    const rund = (v: number) => Math.round(v * 20) / 20;
    pl.onZieh = (id, x, y) => {
      if (id === "n") n = Math.min(Math.max(rund(x), -3), 1.5) || 0.05;
      else { re = Math.min(Math.max(rund(x), -3), 1); im = Math.min(Math.max(rund(y), 0), 3); }
      b.frisch();
    };
    const t = linspace(0, 15, 1000);
    b.zeichne(() => {
      const eins = doppel.wert !== "Polpaar";
      const oben = eins ? 0 : im;
      const den = eins ? [1, -re] : [1, -2 * re, re * re + im * im];
      const K = Math.abs(den.at(-1)!) || 1;
      const g = tf(mit.wert ? [-K / n, K] : [K], den);
      const v = stepResponse(g, t);
      const art = re < 0 ? "stabil" : re > 0 ? "instabil" : oben ? "Dauerschwingung" : "integrierend";
      pl.zeige(
        { titel: "s-Ebene", xName: "Realteil in 1/s", xr: [-3.2, 1.5], yr: [-3.2, 3.2], gleich: true, baender: [LINKS], linien: [{ x: 0 }, { y: 0 }],
          punkte: [{ x: re, y: -oben, farbe: F.y, kreuz: true, name: "Pole" }, ...(mit.wert ? [{ x: n, y: 0, farbe: F.x, name: "Nullstelle" }] : [])],
          griffe: [{ id: "p", x: re, y: oben, farbe: F.y }, ...(mit.wert ? [{ id: "n", x: n, y: 0, farbe: F.x }] : [])] },
        { titel: "Sprungantwort", xName: "t in s", xr: [0, 15], yr: [-1, 3], kurven: [{ x: t, y: v, farbe: F.x }], linien: re < 0 ? [{ y: 1, text: "Endwert" }] : [] });
      b.werte(["Verhalten", art, re < 0], ["Schwingt", oben ? "ja" : "nein"], ["G(s)", bruch(g)],
        ...(!eins && re < 0 ? [["Dämpfung d", zahl(-re / Math.hypot(re, im), 2)] as [string, string]] : []));
    });
  },
};

const schaltungen: Versuch = {
  id: "schaltungen",
  titel: "Glieder zusammenschalten",
  text: String.raw`<p>Im Bildbereich wird aus dem mühsamen Rechnen mit Differenzialgleichungen eine einfache Algebra:</p>
    <p><b>Reihe:</b></p> $$G=G_1\cdot G_2$$ <p><b>Parallel:</b></p> $$G=G_1+G_2$$ <p><b>Kreis</b> mit negativer Rückführung:</p> $$G=\frac{G_1}{1+G_1\,G_2}$$
    <p>Der <b>Endwertsatz</b> liefert den Beharrungswert nach einem Einheitssprung ohne Rücktransformation: Setzen Sie s = 0 in G(s) ein. Das gilt nur für stabile Glieder.</p>`,
  aufgaben: [
    "Schalten Sie zwei P-T1 in Reihe, parallel und im Kreis. Vergleichen Sie Endwert und Tempo.",
    "Setzen Sie ein I-Glied als G₁ in den Kreis mit einem P-Glied als G₂. Welches Glied entsteht?",
    "Bauen Sie im Kreis etwas Schwingendes, obwohl kein Einzelglied schwingt.",
  ],
  bau(b) {
    const ARTEN = ["P", "I", "P-T1"] as const;
    const bild = b.szene(male, 0.6);
    const pl = b.plot();
    const a1 = b.wahl("Glied 1", ARTEN, "P-T1"), a2 = b.wahl("Glied 2", ARTEN, "P-T1");
    const K1 = b.schieber("K_1", 0.1, 10, 2, "", 1), K2 = b.schieber("K_2", 0.1, 10, 1, "", 1);
    const T1 = b.schieber("T_1", 0.1, 5, 1, "s", 1), T2 = b.schieber("T_2", 0.1, 5, 2, "s", 1);
    const art = b.wahl("Schaltung", ["Reihe", "Parallel", "Kreis"]);
    const baue = (a: string, K: Schieber, T: Schieber) => {
      T.aktiv = a === "P-T1";
      return a === "P" ? tf([K.wert]) : a === "I" ? tf([K.wert], [1, 0]) : lag(K.wert, [T.wert]);
    };
    const t = linspace(0, 20, 1200);
    b.zeichne(() => {
      const g1 = baue(a1.wert, K1, T1), g2 = baue(a2.wert, K2, T2);
      const g = { Reihe: () => series(g1, g2), Parallel: () => parallel(g1, g2), Kreis: () => feedback(g1, g2) }[art.wert]!();
      const ende = finalValue(g);
      pl.zeige({ titel: "Sprungantwort der ganzen Schaltung", xName: "t in s", kurven: [{ x: t, y: stepResponse(g, t), farbe: F.x }], linien: ende === undefined ? [] : [{ y: ende, text: "Endwert" }] });
      b.werte(["G(s)", bruch(g)], ["Endwert nach dem Endwertsatz", ende === undefined ? "keiner, das Glied ist nicht stabil" : zahl(ende, 2)]);
      bild.neu();
    });
    function male(c: CanvasRenderingContext2D, bb: number, hh: number): void {
      skizze(c, bb, hh, 520, 170, (s) => {
        const t1 = `G_1: ${a1.wert}`, t2 = `G_2: ${a2.wert}`;
        if (art.wert === "Reihe") {
          s.pfeil(F.x, [40, 85], [130, 85]); s.pfeil(F.x, [220, 85], [300, 85]); s.pfeil(F.x, [390, 85], [480, 85]);
          s.kasten(130, 62, t1); s.kasten(300, 62, t2);
        } else if (art.wert === "Parallel") {
          s.pfeil(F.x, [40, 85], [120, 85], [120, 40], [215, 40]); s.pfeil(F.x, [120, 85], [120, 130], [215, 130]);
          s.pfeil(F.x, [305, 40], [390, 40], [390, 74]); s.pfeil(F.x, [305, 130], [390, 130], [390, 96]); s.pfeil(F.x, [401, 85], [480, 85]);
          s.kasten(215, 17, t1); s.kasten(215, 107, t2); s.summe(390, 85);
        } else {
          s.pfeil(F.x, [40, 40], [109, 40]); s.pfeil(F.x, [131, 40], [215, 40]); s.pfeil(F.x, [305, 40], [480, 40]);
          s.pfeil(F.x, [400, 40], [400, 130], [305, 130]); s.pfeil(F.x, [215, 130], [120, 130], [120, 51]);
          s.kasten(215, 17, t1); s.kasten(215, 107, t2); s.summe(120, 40, true);
        }
      });
    }
  },
};

const hurwitzVersuch: Versuch = {
  id: "hurwitz",
  titel: "Schneller mit Hurwitz",
  text: String.raw`<p>Die Pole eines Nenners höheren Grades von Hand zu berechnen ist mühsam. Für die Frage „stabil oder nicht?“ genügt das <b>Hurwitz-Kriterium</b>. Es braucht nur die Koeffizienten:</p>
    $$a_4s^4+a_3s^3+a_2s^2+a_1s+a_0=0$$
    <p>Alle Koeffizienten müssen positiv sein. Ab dem dritten Grad kommt eine zweite Bedingung hinzu. Sie steht unter dem Diagramm.</p>`,
  aufgaben: [
    "Senken Sie a_1 langsam. Welche Bedingung kippt, und wo liegen dann die Pole?",
    "Setzen Sie a_4 auf null. Nun gilt die Regel für den dritten Grad.",
    "Setzen Sie a_4 und a_3 auf null. Reicht jetzt die Vorzeichenprüfung?",
    "Finden Sie Werte, die alle positiv sind und trotzdem instabil.",
  ],
  bau(b) {
    const pl = b.plot([1], [1.2, 1]);
    const a = [2, 4, 5, 3, 1].map((v, i) => b.schieber(`a_${i}`, -1, 10, v, "", 1));
    const t = linspace(0, 30, 1500);
    b.zeichne(() => {
      const k = a.map((s) => s.wert);
      while (k.length && Math.abs(k.at(-1)!) < 1e-9) k.pop();
      if (k.length < 2) { pl.zeige({ titel: "Kein Polynom in s" }); b.werte(["Grad", "0"]); return; }
      const g = tf([k[0] || 1], [...k].reverse());
      const h = hurwitz(k);
      const p = poles(g);
      const r = Math.min(Math.max(...p.map((q) => Math.hypot(q.re, q.im)), 1) * 1.2, 12);
      pl.zeige(
        { titel: "Pole in der s-Ebene", xName: "Realteil in 1/s", xr: [-r, r * 0.6], yr: [-r, r], gleich: true, baender: [LINKS], linien: [{ x: 0 }, { y: 0 }], punkte: polPunkte(g) },
        { titel: "Sprungantwort", xName: "t in s", yr: [-1, 3], kurven: [{ x: t, y: stepResponse(g, t), farbe: F.x }] });
      b.werte(["Hurwitz", h.stable ? "stabil" : "nicht stabil", h.stable], ...h.checks.map((c) => [c.condition.replace(/-/g, "−"), c.ok ? "erfüllt" : "verletzt", c.ok] as [string, string, boolean]));
    });
  },
};

export default { titel: "Laplace-Transformation", versuche: [transformation, pole, schaltungen, hurwitzVersuch] } satisfies Kapitel;
