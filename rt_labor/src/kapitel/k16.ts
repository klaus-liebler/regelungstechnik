import { linspace } from "@klaus-liebler/control-sim";
import type { Kapitel, Versuch } from "../buehne.ts";
import { F, zahl } from "../format.ts";

/** Wärmeabgabe eines Heizkörpers über dem Volumenstrom, beides bezogen auf den Nennwert. */
const heizkoerper = (v: number, a = 0.2) => v / (a + (1 - a) * v);

const ventil: Versuch = {
  id: "ventil",
  titel: "Linear oder gleichprozentig?",
  text: `<p>Ventile gibt es mit <b>linearer</b> und mit <b>gleichprozentiger</b> Kennlinie. Beim gleichprozentigen ändert jeder Millimeter Hub den Durchfluss um denselben Prozentsatz.</p>
    <p>Das klingt umständlich, passt aber zum Heizkörper: Schon wenig Wasser liefert viel Wärme, mehr Wasser bringt kaum noch etwas. Beide Krümmungen heben sich weitgehend auf.</p>
    <p>Für den Regler zählt nur die Kette aus Ventil und Heizkörper. Ist sie annähernd gerade, genügt ein Satz Reglerwerte für alle Betriebspunkte.</p>`,
  aufgaben: [
    "Wählen Sie das lineare Ventil. Wie viel Wärme kommt schon bei 20 % Hub?",
    "Wechseln Sie auf gleichprozentig und vergleichen Sie rechts.",
    "Wie stark schwankt die Steigung der Kette? Was bedeutet das für den Regler?",
  ],
  bau(b) {
    const pl = b.plot([1], [1, 1, 1]);
    const art = b.wahl("Ventil", ["linear", "gleichprozentig"]);
    const hub = b.schieber("Hub", 0, 100, 20, "%", 0);
    const x = linspace(0, 100, 201);
    const kennlinien = { linear: (h: number) => h / 100, gleichprozentig: (h: number) => 25 ** (h / 100 - 1) };
    b.zeichne(() => {
      const f = kennlinien[art.wert];
      const v = 100 * f(hub.wert), q = 100 * heizkoerper(v / 100);
      const kette = x.map((h) => 100 * heizkoerper(f(h)));
      const steigung = Array.from({ length: 160 }, (_, i) => (kette[i + 21]! - kette[i + 20]!) / 0.5);
      const bild = (titel: string, xName: string, y: Float64Array, px: number, py: number) => ({ titel, xName, xr: [0, 100] as [number, number], yr: [0, 105] as [number, number], kurven: [{ x, y, farbe: F.x }], punkte: [{ x: px, y: py, farbe: F.y, text: `${zahl(py, 0)} %` }] });
      pl.zeige(bild("Durchfluss in %", "Hub in %", x.map((h) => 100 * f(h)), hub.wert, v), bild("Wärme in %", "Durchfluss in %", x.map((h) => 100 * heizkoerper(h / 100)), v, q), bild("Kette: Wärme in %", "Hub in %", kette, hub.wert, q));
      b.werte(["Wärmeabgabe", zahl(q, 0, "%")], ["Steilste zu flachster Stelle (10 bis 90 % Hub)", `${zahl(Math.max(...steigung) / Math.min(...steigung), 1)} zu 1`]);
    });
  },
};

const thermostat: Versuch = {
  id: "thermostat",
  titel: "Das Thermostatventil",
  text: `<p>Ein Thermostatventil ist ein <b>P-Regler ohne Hilfsenergie</b>. Eine Flüssigkeit im Kopf dehnt sich mit der Raumtemperatur aus, etwa 0,22 mm je Kelvin, und schließt das Ventil.</p>
    <p>Die <b>Auslegungsregeldifferenz</b> ist der Abstand zwischen der Temperatur, bei der das Ventil ganz schließt, und der Temperatur beim Nenndurchfluss. Üblich sind 0,5 bis 1 K.</p>
    <p>Vom ganzen Hub von 2 mm wird deshalb meist nur ein kleiner Teil genutzt. Das Ventil arbeitet nahe der Schließstellung.</p>`,
  aufgaben: [
    "Lesen Sie den Hub bei −10 °C Außentemperatur ab.",
    "Lassen Sie es draußen 10 °C werden. Um wie viel steigt die Raumtemperatur?",
    "Sechs Gäste bringen 600 W mit. Was macht das Ventil?",
    "Vergrößern Sie die Auslegungsregeldifferenz. Regelt das Ventil besser oder schlechter?",
  ],
  bau(b) {
    const VERLUST = 1000 / 30; // W/K: 1000 W halten den Raum bei −10 °C außen auf 20 °C
    const pl = b.plot();
    const soll = b.schieber("Solltemperatur", 16, 26, 20, "°C", 1);
    const ad = b.schieber("Auslegungsregeldifferenz", 0.3, 3, 1, "K", 1);
    const aussen = b.schieber("Außentemperatur", -15, 20, -10, "°C", 0);
    const gaeste = b.schieber("Wärme durch Personen und Sonne", 0, 1500, 0, "W", 0);
    b.zeichne(() => {
      const hub = (T: number) => Math.min(Math.max(0.22 * (soll.wert + ad.wert - T), 0), 2);
      const heizung = (T: number) => 1000 * heizkoerper(hub(T) / (0.22 * ad.wert));
      const bedarf = (T: number) => VERLUST * (T - aussen.wert) - gaeste.wert;
      let lo = -20, hi = 80;
      for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (heizung(m) > bedarf(m)) lo = m; else hi = m; }
      const T = linspace(14, 30, 400);
      pl.zeige({ titel: "Heizleistung in W", xName: "Raumtemperatur in °C", xr: [14, 30], yr: [-50, 1500], linien: [{ x: soll.wert, text: "Sollwert" }],
        kurven: [{ name: "Wärmebedarf des Raums", x: T, y: T.map(bedarf), farbe: F.x }, { name: "Heizkörper mit Thermostat", x: T, y: T.map(heizung), farbe: F.y }], punkte: [{ x: lo, y: heizung(lo), farbe: F.tinte, text: zahl(lo, 1, "°C") }] });
      b.werte(["Raumtemperatur", zahl(lo, 1, "°C")], ["Abweichung vom Sollwert", zahl(lo - soll.wert, 1, "K")], ["Ventilhub", `${zahl(hub(lo), 2, "mm")} von 2 mm`], ["Heizleistung", zahl(heizung(lo), 0, "W")]);
    });
  },
};

export default { titel: "Technische Komponenten", versuche: [ventil, thermostat] } satisfies Kapitel;
