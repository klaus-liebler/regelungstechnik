import { lag, linspace, simulateLoop, TwoPointController, twoPointTimes } from "@klaus-liebler/control-sim";
import type { Kapitel, Versuch } from "../buehne.ts";
import { F, zahl } from "../format.ts";

const STRECKEN: Record<string, number[]> = { "P-T1 (2 s)": [2], "P-T3 (1, 3, 6 s)": [1, 3, 6] };

const zweipunkt: Versuch = {
  id: "zweipunkt",
  titel: "Zweipunktregler",
  text: String.raw`<p>Bügeleisen, Heizlüfter und Raumthermostat kennen nur „an“ und „aus“. Die Regelgröße pendelt deshalb ständig um den Sollwert.</p>
    <p>Die <b>Schaltdifferenz</b> x_sd (Hysterese) verhindert pausenloses Schalten. Beim P-T1 ist die Schaltdauer berechenbar:</p>
    $$t_{ein}=T\ln\frac{x_{max}-x_u}{x_{max}-x_o}$$ $$t_{aus}=T\ln\frac{x_o}{x_u}$$
    <p>Dabei sind x_u und x_o die untere und die obere Schaltschwelle.</p>
    <p>Der <b>Leistungsüberschuss</b> sagt, wie viel mehr die Heizung kann, als im Mittel nötig ist. 100 % sind ein guter Kompromiss.</p>`,
  aufgaben: [
    "Verkleinern Sie die Schaltdifferenz. Was muss der Schalter nun aushalten?",
    "Setzen Sie sie beim P-T3 auf null. Warum funktioniert das hier trotzdem?",
    "Erhöhen Sie den Leistungsüberschuss auf 300 %. Wie ändern sich Anlaufzeit und Schwankung?",
    "Fügen Sie eine Totzeit hinzu. Warum schwankt x nun über die Schwellen hinaus?",
  ],
  bau(b) {
    const pl = b.plot([2, 1]);
    const strecke = b.wahl("Strecke", Object.keys(STRECKEN));
    const sd = b.schieber("Schaltdifferenz x_sd", 0, 1, 0.5);
    const ueber = b.schieber("Leistungsüberschuss", 10, 300, 100, "%", 0);
    const tot = b.schieber("Totzeit", 0, 2, 0, "s", 1);
    b.zeichne(() => {
      const zk = STRECKEN[strecke.wert]!;
      const ymax = 1 + ueber.wert / 100;
      const ende = zk.length > 1 ? 80 : 16;
      const t = linspace(0, ende, 8001);
      const { x, y } = simulateLoop({ plant: lag(1, zk), deadTime: tot.wert, t, setpoint: 1, controller: new TwoPointController(0, ymax, sd.wert) });
      const u = 1 - sd.wert / 2, o = 1 + sd.wert / 2;
      const schaltet = o < ymax;
      const mitte = t.length >> 1;
      const ein = [...y.keys()].filter((k) => k > mitte && y[k]! > y[k - 1]!);
      const rest = x.slice(mitte);
      const anlauf = x.findIndex((q) => q >= 1);
      const formel = zk.length === 1 && !tot.wert && sd.wert > 0 && schaltet ? twoPointTimes(zk[0]!, ymax, 0, u, o) : undefined;
      // Schaltspiele aus dem Abstand der Einschaltpunkte
      const dauer = ein.length > 1 ? (t[ein.at(-1)!]! - t[ein[0]!]!) / (ein.length - 1) : undefined;
      pl.zeige({ titel: "Regelgröße x", xr: [0, ende], yr: [0, Math.max(2, Math.max(...x) * 1.05)], baender: [{ y: [u, o], farbe: "#e9f4ea" }], kurven: [{ name: "w", x: [0, ende], y: [1, 1], farbe: F.w, strich: true }, { name: "x", x: t, y: x, farbe: F.x }] },
        { titel: "Stellgröße y", xName: "t in s", xr: [0, ende], yr: [-0.2, 4.2], kurven: [{ x: t, y, farbe: F.y }] });
      b.werte(["Schwankung ΔX", schaltet ? zahl(Math.max(...rest) - Math.min(...rest), 2) : "Heizung zu schwach, sie schaltet nie ab"],
        ["Dauer eines Schaltspiels", dauer === undefined ? "–" : dauer < 0.05 ? "fast null, der Schalter rattert" : zahl(dauer, 2, "s"), dauer === undefined || dauer >= 0.05],
        ["Anlaufzeit", anlauf < 0 ? "–" : zahl(t[anlauf], 1, "s")], ...(formel ? [["Formel: t_ein und t_aus", `${zahl(formel.on, 2, "s")} und ${zahl(formel.off, 2, "s")}`] as [string, string]] : []));
    });
  },
};

export default { titel: "Unstetige Regler", versuche: [zweipunkt] } satisfies Kapitel;
