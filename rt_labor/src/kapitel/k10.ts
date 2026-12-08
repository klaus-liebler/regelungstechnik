import { lag, linspace, PidController, proportionalLoop, simulateLoop } from "@klaus-liebler/control-sim";
import type { Kapitel, Versuch } from "../buehne.ts";
import { F, zahl } from "../format.ts";

const licht: Versuch = {
  id: "lichtregelung",
  titel: "P-Regler im Kennlinienbild",
  text: String.raw`<p>Eine Lampe soll am Arbeitsplatz für 500 lux sorgen. Der P-Regler stellt umso mehr Leistung, je größer die Regeldifferenz ist:</p>
    $$y=K_{PR}\,(w-x)+y_0$$
    <p>Strecke und Regler haben je eine Kennlinie. Der Kreis stellt sich dort ein, wo sie sich <b>schneiden</b>.</p>
    <p>y₀ ist die Leistung im Arbeitspunkt. Weicht die Störung davon ab, bleibt eine <b>Regeldifferenz</b> zurück.</p>`,
  aufgaben: [
    "Lesen Sie ohne Störung den Arbeitspunkt ab.",
    "Durch das Fenster kommt Sonne, so viel wie 500 W Lampenleistung. Wie hell wird es?",
    "Erhöhen Sie K_PR. Wird die Regeldifferenz jemals null?",
    "Gleichen Sie die Sonne mit y₀ aus. Was müsste ein Regler dafür selbst tun?",
  ],
  bau(b) {
    const KS = 0.5, W = 500;
    const pl = b.plot();
    const KR = b.schieber("K_PR", 0, 10, 1.5, "W/lux", 1);
    const z = b.schieber("Sonne z", 0, 1500, 0, "W", 0);
    const y0 = b.schieber("Arbeitspunkt y₀", 0, 1500, 1000, "W", 0);
    b.zeichne(() => {
      const { x, y } = proportionalLoop(KS, KR.wert, W, z.wert, y0.wert);
      const X = [0, 1000];
      pl.zeige({ titel: "Beleuchtungsstärke x in lux", xName: "Lampenleistung y in W", xr: [0, 2000], yr: [0, 1000], linien: [{ y: W, text: "Sollwert" }],
        kurven: [{ name: "Strecke", x: [0, 2000], y: [KS * z.wert, KS * (2000 + z.wert)], farbe: F.x }, { name: "Regler", x: X.map((q) => KR.wert * (W - q) + y0.wert), y: X, farbe: F.y }],
        punkte: [{ x: y, y: x, farbe: F.tinte, text: `${zahl(x, 0)} lux` }] });
      b.werte(["Beleuchtungsstärke", zahl(x, 1, "lux")], ["Bleibende Regeldifferenz", zahl(W - x, 1, "lux"), Math.abs(W - x) < 25],
        ["Ohne Regler wären es", zahl(KS * (y0.wert + z.wert), 0, "lux")], ["Lampenleistung", y < 0 ? "negativ, also unmöglich" : zahl(y, 0, "W")]);
    });
  },
};

const loetkolben: Versuch = {
  id: "loetkolben",
  titel: "P-Regler am Lötkolben",
  text: String.raw`<p>Der Lötkolben ist ein P-T1. Mit einem P-Regler davor bleibt er eines, nur mit anderen Kennwerten:</p>
    $$K^*=\frac{K_{PS}K_{PR}}{1+K_{PS}K_{PR}}$$ $$T^*=\frac{T}{1+K_{PS}K_{PR}}$$
    <p>Je größer K_PR, desto schneller wird der Kreis und desto kleiner die bleibende Regeldifferenz. Das gilt nur, solange die Heizung nicht an ihre Grenze stößt.</p>
    <p>Der <b>Proportionalbereich</b> X_P ist die Regeldifferenz, bei der die volle Leistung erreicht ist: X_P = Y_H / K_PR.</p>`,
  aufgaben: [
    "Erhöhen Sie K_PR von 1 auf 10 W/K. Vergleichen Sie die Regeldifferenz.",
    "Heben Sie die Grenze auf. Welche Leistung bräuchte der Kolben am Anfang?",
    "Wird der Kolben mit Grenze wirklich so schnell, wie T* verspricht?",
  ],
  bau(b) {
    const KS = 10, T = 15, W = 300;
    const pl = b.plot([1.5, 1]);
    const KR = b.schieber("K_PR", 0.1, 10, 1, "W/K", 1, true);
    const YH = b.schieber("Größte Heizleistung Y_H", 40, 600, 600, "W", 0);
    const grenze = b.schalter("Heizleistung begrenzt", true);
    const t = linspace(0, 20, 8001);
    b.zeichne(() => {
      YH.aktiv = grenze.wert;
      const { x, y } = simulateLoop({ plant: lag(KS, [T]), t, setpoint: W, controller: new PidController({ KP: KR.wert, min: 0, max: grenze.wert ? YH.wert : Infinity }) });
      const k = KS * KR.wert;
      const ende = (W * k) / (1 + k);
      pl.zeige({ titel: "Erwärmung x in K", xr: [0, 20], yr: [0, 330], kurven: [{ name: "w", x: [0, 20], y: [W, W], farbe: F.w, strich: true }, { name: "x", x: t, y: x, farbe: F.x }] },
        { titel: "Heizleistung y in W", xName: "t in s", xr: [0, 20], kurven: [{ x: t, y, farbe: F.y }] });
      b.werte(["Beharrungswert", zahl(ende, 1, "K")], ["Bleibende Regeldifferenz", zahl(W - ende, 1, "K")], ["T* ohne Grenze", zahl(T / (1 + k), 2, "s")],
        ["Proportionalbereich X_P", grenze.wert ? zahl(YH.wert / KR.wert, 0, "K") : "ohne Grenze unendlich"]);
    });
  },
};

export default { titel: "P-Regler", versuche: [licht, loetkolben] } satisfies Kapitel;
