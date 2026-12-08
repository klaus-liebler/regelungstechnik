import { chienHronesReswick, type ControllerType, controlQuality, inflectionTangent, lag, linspace, PidController, samal, simulateLoop, stepResponse, tSum, type Tuning, ultimateGain, zieglerNicholsOscillation, zieglerNicholsStep } from "@klaus-liebler/control-sim";
import type { Kapitel, Versuch } from "../buehne.ts";
import { F, zahl } from "../format.ts";

const TYPEN = ["P", "PI", "PID"] as const satisfies ControllerType[];
const beschreibe = (r: Tuning) => `K_PR = ${zahl(r.KP, 2)}${r.TN < Infinity ? `, T_N = ${zahl(r.TN, 1, "s")}` : ""}${r.TV ? `, T_V = ${zahl(r.TV, 1, "s")}` : ""}`;

const art = (r: Tuning) => (r.TV ? "PID" : r.TN < Infinity ? "PI" : "P");

const schwingversuch: Versuch = {
  id: "schwingversuch",
  titel: "Schwingversuch nach Ziegler und Nichols",
  text: `<p>Dieses Verfahren braucht kein Streckenmodell und geht auch bei Strecken ohne Ausgleich:</p>
    <p>1. Nur den P-Anteil verwenden und K_PR erhöhen, bis der Kreis gleichmäßig schwingt. Das ist K_krit.</p>
    <p>2. Die Dauer einer Schwingung messen. Das ist T_krit.</p>
    <p>3. Reglerwerte aus der Tabelle berechnen.</p>
    <p>Die Anlage muss dabei gefahrlos schwingen dürfen.</p>`,
  aufgaben: [
    "Erhöhen Sie K_PR, bis die Schwingung weder ab- noch zunimmt.",
    "Ziehen Sie die Griffe auf zwei benachbarte Höchstwerte.",
    "Drücken Sie „Werte übernehmen“ und probieren Sie P, PI und PID.",
    "Holen Sie eine neue Strecke und führen Sie den Versuch allein durch.",
  ],
  bau(b) {
    const ENDE = 50;
    const pl = b.plot([1, 1]);
    const KR = b.schieber("K_PR im Versuch", 0.5, 40, 4, "", 2, true);
    const typ = b.wahl("Reglertyp", TYPEN, "PID");
    let zk = [1, 2, 3];
    let g = { a: 10, b: 14 };
    let krit: { K: number; T: number } | undefined;
    b.knoepfe(["Werte übernehmen", () => { krit = { K: KR.wert, T: Math.max(Math.abs(g.b - g.a), 0.1) }; }],
      ["Neue Strecke", () => { zk = [1, 2, 3].map((m) => m * (0.4 + 1.2 * Math.random())); krit = undefined; }]);
    const t = linspace(0, ENDE, 5001);
    pl.onZieh = (id, x) => { g = { ...g, [id]: Math.min(Math.max(x, 0), ENDE) }; b.frisch(); };
    b.zeichne(() => {
      const plant = lag(1, zk);
      const { x } = simulateLoop({ plant, t, setpoint: 1, controller: new PidController({ KP: KR.wert }) });
      const v = KR.wert / ultimateGain(plant)!.K;
      const zustand = v < 0.97 ? "klingt ab, K_PR erhöhen" : v > 1.03 ? "klingt auf, K_PR verringern" : "Dauerschwingung";
      const r = krit && zieglerNicholsOscillation(typ.wert, krit.K, krit.T);
      const erg = r && simulateLoop({ plant, t, setpoint: 1, inputDisturbance: (s) => (s >= ENDE / 2 ? -0.5 : 0), controller: new PidController(r) });
      const soll = { name: "w", x: [0, ENDE], y: [1, 1], farbe: F.w, strich: true };
      pl.zeige({ titel: "Schwingversuch: Regelgröße x", xr: [0, ENDE], yr: [-0.5, 2.5], linien: [{ x: g.a }, { x: g.b }], kurven: [soll, { name: "x", x: t, y: x, farbe: F.x }],
        griffe: [{ id: "a", x: g.a, y: 2.2 }, { id: "b", x: g.b, y: 2.2 }] },
        { titel: erg ? `${typ.wert}-Regler aus der Tabelle, Störung nach der Hälfte der Zeit` : "Ergebnis erscheint nach „Werte übernehmen“", xName: "t in s", xr: [0, ENDE], yr: [-0.2, 2.2], kurven: erg ? [soll, { name: "x", x: t, y: erg.x, farbe: F.x }] : [] });
      b.werte(["Schwingung", zustand, zustand === "Dauerschwingung"], ["Abstand der Griffe", zahl(Math.abs(g.b - g.a), 1, "s")],
        ...(krit && r ? [["K_krit und T_krit", `${zahl(krit.K, 1)} und ${zahl(krit.T, 1, "s")}`], [`${typ.wert}-Regler`, beschreibe(r)]] as [string, string][] : []));
    });
  },
};

const REGELN = ["Ziegler-Nichols", "Chien, Hrones, Reswick", "Samal", "T-Summe normal", "T-Summe schnell"] as const;

const vergleich: Versuch = {
  id: "einstellregeln",
  titel: "Einstellregeln im Vergleich",
  text: `<p>Diese Regeln brauchen nur eine Sprungantwort der Strecke. Die ersten drei nutzen Verzugszeit T_e und Ausgleichszeit T_b der Wendetangente, die <b>T-Summen-Regel</b> die Summe aller Zeitkonstanten.</p>
    <p>Wie schwer die Strecke zu regeln ist, verrät der <b>Schwierigkeitsgrad</b> T_e/T_b: unter 0,1 gut, bis 0,3 mäßig, darüber schwer.</p>
    <p>Alle Regeln sind Faustformeln. Sie liefern einen guten Startpunkt für die Feinarbeit von Hand.</p>
    <p>Die PID-Werte nach <b>Samal</b> haben einen sehr großen D-Anteil. Sie eignen sich nur für Strecken ohne Totzeit.</p>`,
  aufgaben: [
    "Vergleichen Sie zwei Regeln beim Sollwertsprung und bei der Störung nach 80 s.",
    "Erhöhen Sie die Totzeit. Wie ändert sich der Schwierigkeitsgrad?",
    "Wählen Sie Samal, PID und 20 % Überschwingen. Vergleichen Sie die Totzeiten 0 s und 1 s.",
    "Welche Regel fordert die größte Stellgröße?",
    "Wählen Sie bei Chien, Hrones und Reswick andere Ziele. Was ändert sich?",
  ],
  bau(b) {
    const ENDE = 160;
    const zk = [8, 2, 1];
    const pl = b.plot([1.5, 1]);
    const ra = b.wahl("Regel A", REGELN, "Ziegler-Nichols");
    const rb = b.wahl("Regel B", REGELN, "T-Summe normal");
    const typ = b.wahl("Reglertyp", TYPEN, "PI");
    const tot = b.schieber("Totzeit der Strecke", 0, 8, 1, "s", 1);
    const ziel = b.wahl("Ziel (CHR, Samal)", ["Führung", "Störung"]);
    const ueber = b.wahl("Verlauf (CHR, Samal)", ["aperiodisch", "20 % Überschwingen"]);
    const t = linspace(0, ENDE, 8001);
    const tangente = inflectionTangent(t, stepResponse(lag(1, zk), t), 0, 1);
    b.zeichne(() => {
      const modell = { KS: 1, Te: tangente.Te + tot.wert, Tb: tangente.Tb };
      const summe = zk.reduce((p, q) => p + q, tot.wert);
      const goal = { overshoot: ueber.wert === "aperiodisch" ? 0 : 20, goal: ziel.wert === "Führung" ? "reference" : "disturbance" } as const;
      ziel.aktiv = ueber.aktiv = [ra.wert, rb.wert].some((r) => r === REGELN[1] || r === REGELN[2]);
      const lauf = (name: (typeof REGELN)[number]) => {
        const r = {
          "Ziegler-Nichols": () => zieglerNicholsStep(typ.wert, modell),
          "Chien, Hrones, Reswick": () => chienHronesReswick(typ.wert, modell, goal),
          Samal: () => samal(typ.wert, modell, goal),
          "T-Summe normal": () => tSum(typ.wert, 1, summe),
          "T-Summe schnell": () => tSum(typ.wert, 1, summe, true),
        }[name]();
        const { x, y } = simulateLoop({ plant: lag(1, zk), deadTime: tot.wert, t, setpoint: 1, inputDisturbance: (s) => (s >= ENDE / 2 ? -0.5 : 0), controller: new PidController(r) });
        const ts = controlQuality(t.slice(0, 4000), x.slice(0, 4000), 1, 0, 0.05).settlingTime;
        return { x, y, r, ts: ts === undefined ? "nicht ausgeregelt" : `nach ${zahl(ts, 0, "s")} ausgeregelt` };
      };
      const A = lauf(ra.wert), B = lauf(rb.wert);
      const kurven = (k: "x" | "y") => [{ name: `A: ${ra.wert}`, x: t, y: A[k], farbe: F.x }, { name: `B: ${rb.wert}`, x: t, y: B[k], farbe: F.y }];
      const S = modell.Te / modell.Tb;
      pl.zeige({ titel: "Regelgröße x", xr: [0, ENDE], yr: [-0.1, 2], linien: [{ y: 1 }], kurven: kurven("x") }, { titel: "Stellgröße y", xName: "t in s", xr: [0, ENDE], yr: [-1, 8], kurven: kurven("y") });
      b.werte(["Schwierigkeitsgrad T_e/T_b", `${zahl(S, 2)}, ${S < 0.1 ? "gut" : S < 0.3 ? "mäßig" : "schwer"}`], [`Regel A (${art(A.r)}), ${A.ts}`, beschreibe(A.r)], [`Regel B (${art(B.r)}), ${B.ts}`, beschreibe(B.r)]);
    });
  },
};

export default { titel: "Einstellen von PID-Reglern", versuche: [schwingversuch, vergleich] } satisfies Kapitel;
