import { interp, lag, linspace, response, tf, type TransferFunction } from "@klaus-liebler/control-sim";
import type { Kapitel, Versuch } from "../buehne.ts";
import { F, zahl } from "../format.ts";

/** Gleichung, Übertragungsfunktion, Beispiele, wirksame Parameter */
const GLIEDER = {
  P: ["v = K·u", "K", "Kettengetriebe am Fahrrad, Drosselventil, Spannungsteiler", "K"],
  I: ["v = K·∫u dt", "K / s", "Bierglas am Zapfhahn, Badewanne", "K"],
  D: ["v = K·u′", "K·s", "Strom in einen idealen Kondensator (Gedankenmodell)", "K"],
  Totzeit: ["v(t) = K·u(t − T_t)", "K·e<sup>−s·Tt</sup>", "Förderband, langes Rohr", "K Tt"],
  "D-T1": ["T·v′ + v = K·u′", "K·s / (T·s + 1)", "Kondensator mit Widerstand", "K T"],
  "P-T1": ["T·v′ + v = K·u", "K / (T·s + 1)", "RC-Glied, Rührkessel, Druckbehälter, Feder mit Dämpfer", "K T"],
  "P-T2": ["T²·v″ + 2dT·v′ + v = K·u", "K / (T²s² + 2dT·s + 1)", "Heizkörper mit Raum, Feder-Masse-Dämpfer", "K T d"],
  "P-Tn": ["n gleiche P-T1 in Reihe", "K / (T·s + 1)<sup>n</sup>", "Strecken mit mehreren Speichern", "K T n"],
} as const;

const baukasten: Versuch = {
  id: "baukasten",
  titel: "Baukasten der Übertragungsglieder",
  text: `<p>Motor und Heizung haben wenig gemeinsam, aber ihr <b>Klemmenverhalten</b> ist ähnlich. Deshalb lassen sich fast alle Strecken aus wenigen Bausteinen zusammensetzen.</p>
    <p><b>Elementar</b> sind P-, I-, D- und Totzeitglied. <b>Zusammengesetzt</b>, aber häufig, sind D-T1, P-T1, P-T2 und P-Tn.</p>
    <p>Sein Symbol verdankt ein Glied seiner <b>Sprungantwort</b>: Was kommt heraus, wenn der Eingang von 0 auf 1 springt?</p>
    <p>Beim P-T1 sind nach T etwa 63 %, nach 3T etwa 95 % und nach 5T über 99 % erreicht.</p>`,
  aufgaben: [
    "Gehen Sie alle Glieder mit dem Sprung durch und merken Sie sich die Form.",
    "P-T1: Verändern Sie T und K. Was ändert sich am Verlauf, was am Endwert?",
    "P-T2: Ab welcher Dämpfung d schwingt nichts mehr über?",
    "P-Tn: Erhöhen Sie n. Der Verlauf ähnelt immer mehr einer Totzeit.",
    "Geben Sie einen Sinus auf alle Glieder. Welche Frequenz hat der Ausgang?",
  ],
  bau(b) {
    const pl = b.plot([1, 2]);
    const glied = b.wahl("Glied", Object.keys(GLIEDER) as (keyof typeof GLIEDER)[], "P-T1");
    const sig = b.wahl("Eingang", ["Sprung", "Impuls", "Rampe", "Sinus"]);
    const K = b.schieber("Beiwert K", 0.1, 3, 1);
    const T = b.schieber("Zeitkonstante T", 0.1, 3, 1, "s");
    const d = b.schieber("Dämpfung d", 0, 2, 0.5);
    const n = b.schieber("Ordnung n", 1, 10, 3, "", 0);
    const Tt = b.schieber("Totzeit T_t", 0, 4, 1.5, "s");
    const f = b.schieber("Kreisfrequenz des Sinus", 0.5, 8, 2, "1/s", 1);
    const t = linspace(-1, 12, 2601);
    const dt = t[1]! - t[0]!;
    b.zeichne(() => {
      const art = glied.wert;
      const [dgl, G, beispiel, parameter] = GLIEDER[art];
      const wirkt = parameter.split(" ");
      for (const [name, s] of Object.entries({ K, T, d, n, Tt })) s.aktiv = wirkt.includes(name);
      f.aktiv = sig.wert === "Sinus";
      const u = t.map((s) => {
        if (s < -1e-9) return 0;
        return sig.wert === "Sprung" ? 1 : sig.wert === "Impuls" ? (s < 0.1 - 1e-9 ? 10 : 0) : sig.wert === "Rampe" ? 0.3 * s : Math.sin(f.wert * s);
      });
      const k = K.wert, Z = T.wert;
      const mitG = (g: TransferFunction) => response(g, u, t);
      let summe = 0;
      const v = {
        P: () => u.map((q) => k * q),
        I: () => u.map((q, i) => (summe += i ? (k * (q + u[i - 1]!) * dt) / 2 : 0)),
        D: () => u.map((q, i) => (i ? (k * (q - u[i - 1]!)) / dt : 0)),
        Totzeit: () => t.map((s) => (s - Tt.wert < -1 ? 0 : k * interp(s - Tt.wert, t, u))),
        "D-T1": () => mitG(tf([k, 0], [Z, 1])),
        "P-T1": () => mitG(lag(k, [Z])),
        "P-T2": () => mitG(tf([k], [Z * Z, 2 * d.wert * Z, 1])),
        "P-Tn": () => mitG(lag(k, Array(n.wert).fill(Z))),
      }[art]();
      const nadel = art === "D" && (sig.wert === "Sprung" || sig.wert === "Impuls");
      const marken = art === "P-T1" && sig.wert === "Sprung";
      pl.zeige(
        { titel: "Eingang u", xr: [-1, 12], kurven: [{ x: t, y: u, farbe: F.y }] },
        { titel: `Ausgang v (${art})${nadel ? ": unendlich hoch, unendlich schmal" : ""}`, xName: "t in s", xr: [-1, 12], ...(nadel ? { yr: [sig.wert === "Impuls" ? -1.2 : -0.2, 1.2] as [number, number] } : {}),
          kurven: [{ name: "v", x: t, y: v, farbe: F.x }, ...(marken ? [{ x: [0, Z, 12], y: [0, k, k], farbe: F.grau, strich: true, breite: 1.3 }] : [])],
          punkte: marken ? [[1, "63 %"], [3, "95 %"]].filter(([q]) => (q as number) * Z < 12).map(([q, text]) => ({ x: (q as number) * Z, y: k * (1 - Math.exp(-(q as number))), farbe: F.x, text: text as string })) : [] });
      b.werte(["Gleichung", dgl], ["G(s)", G], ["Beispiele", beispiel]);
    });
  },
};

const kennfeld: Versuch = {
  id: "kennfeld",
  titel: "Linearisieren im Kennlinienfeld",
  text: String.raw`<p>Der Volumenstrom einer Pumpe hängt von Drehzahl und Druckdifferenz ab. Jede Kurve gehört zu einer Drehzahl, wie Höhenlinien auf einer Wanderkarte.</p>
    <p>Im Betrieb bleibt die Pumpe in der Nähe ihres <b>Arbeitspunkts</b>. Dort ersetzt man das Kennfeld durch Tangenten:</p>
    $$\Delta\dot{V}\approx K_n\,\Delta n+K_p\,\Delta p$$
    <p>Ab jetzt zählen nur noch <b>Abweichungen</b> vom Arbeitspunkt. Aus Sicht des Reglers ist er das neue Nullniveau.</p>`,
  aufgaben: [
    "Ziehen Sie den schwarzen Arbeitspunkt auf 5 m³/h und 40 kPa. Welche Drehzahl ist nötig?",
    "Erhöhen Sie die Drehzahl um 100 1/min. Vergleichen Sie Kennfeld und lineares Modell.",
    "Wie groß darf die Abweichung werden, bis der Fehler 10 % übersteigt?",
    "Verschieben Sie den Arbeitspunkt nach links. Ändern sich die Beiwerte?",
  ],
  bau(b) {
    const P0 = 65, NENN = 2580; // p = P0·(n/NENN)² − V²
    const druck = (n: number, V: number) => P0 * (n / NENN) ** 2 - V * V;
    const pl = b.plot();
    const dn = b.schieber("Drehzahländerung Δn", -800, 800, 100, "1/min", 0);
    const dp = b.schieber("Druckänderung Δp", -20, 20, 0, "kPa", 1);
    let V0 = 4, p0 = 50;
    pl.onZieh = (_, x, y) => {
      V0 = Math.min(Math.max(x, 1), 9);
      p0 = Math.min(Math.max(y, 5), 70);
      b.frisch();
    };
    const V = linspace(0, 10, 200);
    const kurve = (n: number) => { const x = V.filter((q) => druck(n, q) >= 0); return { x, y: x.map((q) => druck(n, q)) }; };
    b.zeichne(() => {
      const n0 = NENN * Math.sqrt((p0 + V0 * V0) / P0);
      const Kp = -1 / (2 * V0);
      const Kn = (P0 * n0) / (NENN ** 2 * V0);
      const pNeu = p0 + dp.wert;
      const echt = Math.sqrt(Math.max(P0 * ((n0 + dn.wert) / NENN) ** 2 - pNeu, 0));
      const linear = V0 + Kn * dn.wert + Kp * dp.wert;
      const schar = [1000, 1400, 1800, 2200, 2600, 3000];
      pl.zeige({ titel: "Druckdifferenz in kPa", xName: "Volumenstrom in m³/h", xr: [0, 10], yr: [0, 100],
        kurven: [
          ...schar.map((n) => ({ ...kurve(n), farbe: F.hell, breite: 1.4 })),
          { name: "Kennlinie", ...kurve(n0), farbe: F.x },
          { name: "Tangente", x: [V0 - 2, V0 + 2], y: [p0 - 2 / Kp, p0 + 2 / Kp], farbe: F.y },
        ],
        punkte: [
          ...schar.map((n) => ({ x: 0, y: druck(n, 0), farbe: F.hell, text: `${n} 1/min` })),
          { x: echt, y: pNeu, farbe: F.x, eckig: true, name: "neu laut Kennfeld" },
          { x: linear, y: pNeu, farbe: F.y, name: "neu laut linearem Modell" },
        ],
        griffe: [{ id: "ap", x: V0, y: p0 }] });
      const fehler = (100 * Math.abs(linear - echt)) / Math.max(echt, 0.1);
      b.werte(["Arbeitspunkt", `${zahl(V0, 1, "m³/h")}, ${zahl(p0, 0, "kPa")}, ${zahl(n0, 0, "1/min")}`],
        ["K_n je 100 1/min", zahl(100 * Kn, 2, "m³/h")], ["K_p je kPa", zahl(Kp, 2, "m³/h")], ["Fehler", zahl(fehler, 1, "%"), fehler < 10]);
    });
  },
};

export default { titel: "Elementare Übertragungsglieder", versuche: [baukasten, kennfeld] } satisfies Kapitel;
