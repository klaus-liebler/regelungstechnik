import { controlQuality, feedback, lag, linspace, pidTf, series, simulateLoop, PidController, stepResponse, tf, type TransferFunction } from "@klaus-liebler/control-sim";
import type { Kapitel, Versuch } from "../buehne.ts";
import { F, zahl } from "../format.ts";
import { skizze } from "../skizze.ts";

const guete: Versuch = {
  id: "guete",
  titel: "Wie gut regelt der Kreis?",
  text: `<p>Ein Regelkreis hat zwei Aufgaben. Beim <b>Führungsverhalten</b> soll x einer neuen Führungsgröße schnell folgen. Beim <b>Störverhalten</b> soll x möglichst nichts von der Störung merken.</p>
    <p>Die Gütemaße machen das messbar:</p>
    <p><b>Überschwingweite x_m:</b> größte Abweichung vom Sollwert.</p>
    <p><b>Anregelzeit T_cr:</b> bis x das Toleranzband zum ersten Mal erreicht.</p>
    <p><b>Ausregelzeit T_cs:</b> bis x dauerhaft im Toleranzband bleibt.</p>
    <p><b>Bleibende Regeldifferenz:</b> was am Ende noch fehlt.</p>`,
  aufgaben: [
    "Erhöhen Sie K_PR. Welche Gütemaße werden besser, welche schlechter?",
    "Schalten Sie den I-Anteil ab. Was bleibt am Ende übrig?",
    "Finden Sie Werte mit höchstens 10 % Überschwingen und kleinster Ausregelzeit.",
    "Wechseln Sie zur Störung. Passen Ihre Werte auch hier?",
  ],
  bau(b) {
    const pl = b.plot();
    const art = b.wahl("Sprung", ["Führungsgröße w", "Störgröße z"]);
    const KR = b.schieber("K_PR", 0.2, 8, 2.5, "", 1);
    const TN = b.schieber("Nachstellzeit T_N", 1, 20, 4, "s", 1);
    const tol = b.schieber("Toleranz ±", 1, 10, 5, "%", 0);
    const mitI = b.schalter("I-Anteil", true);
    const t = linspace(0, 40, 2001);
    b.zeichne(() => {
      TN.aktiv = mitI.wert;
      const fuehrung = art.wert.startsWith("F");
      const w = fuehrung ? 1 : 0;
      const { x } = simulateLoop({ plant: lag(1, [2, 1, 0.5]), t, setpoint: w, inputDisturbance: 1 - w, controller: new PidController({ KP: KR.wert, TN: mitI.wert ? TN.wert : Infinity }) });
      const q = controlQuality(t, x, w, 0, tol.wert / 100);
      const zeiten = ([["T_cr", q.riseTime], ["T_cs", q.settlingTime]] as [string, number | undefined][]).flatMap(([text, z]) => (z ? [{ x: q.start + z, text }] : []));
      pl.zeige({ titel: "Regelgröße x", xName: "t in s", xr: [0, 40], yr: fuehrung ? [-0.05, 2] : [-0.8, 1], baender: [{ y: [w - tol.wert / 100, w + tol.wert / 100], farbe: "#e9f4ea" }],
        linien: zeiten, kurven: [{ name: "w", x: [0, 40], y: [w, w], farbe: F.w, strich: true }, { name: "x", x: t, y: x, farbe: F.x }] });
      b.werte(["Überschwingweite x_m", zahl(100 * q.overshoot, 0, "%")], ["Anregelzeit T_cr", zahl(q.riseTime, 1, "s")],
        ["Ausregelzeit T_cs", q.settlingTime === undefined ? "wird nicht erreicht" : zahl(q.settlingTime, 1, "s")], ["Regeldifferenz am Ende", zahl(100 * q.steadyError, 1, "%")]);
    });
  },
};

const ORTE = {
  Reglereingang: ["z_R", 105, "Verhält sich wie ein falscher Sollwert. x folgt ihr."],
  Versorgung: ["z_V", 270, "Wirkt vor der Strecke, etwa eine schwankende Vorlauftemperatur."],
  Last: ["z_L", 455, "Wirkt direkt auf die Regelgröße, etwa ein Zug am Fenster."],
  Sensor: ["z_F", 0, "Der Regler glaubt dem Messfehler. x läuft in die Gegenrichtung."],
} as const;

const stoerorte: Versuch = {
  id: "stoerorte",
  titel: "Wo greift die Störung an?",
  text: String.raw`<p>Störungen können an jeder Stelle in den Kreis gelangen. Die Antwort hängt davon ab, durch welche Glieder die Störung muss, bis sie bei x ankommt. Allen gemeinsam ist der Nenner:</p>
    $$\frac{x}{z}=\frac{\text{Weg von z nach x}}{1+G_R\,G_S}$$
    <p>Im Beharrungszustand gleicht ein PI-Regler Störungen an Versorgung und Last vollständig aus. Einen Messfehler kann kein Regler erkennen.</p>`,
  aufgaben: [
    "Lassen Sie die Störung nacheinander an allen vier Stellen angreifen.",
    "Welche Störungen regelt der PI-Regler ganz aus, welche nie?",
    "Erhöhen Sie K_PR. Bei welcher Störung hilft das nicht?",
  ],
  bau(b) {
    const bild = b.szene(male, 0.7);
    const pl = b.plot();
    const ort = b.wahl("Angriffsort", Object.keys(ORTE) as (keyof typeof ORTE)[], "Versorgung");
    const KR = b.schieber("K_PR", 0.2, 8, 2, "", 1);
    const mitI = b.schalter("I-Anteil", true);
    const t = linspace(0, 30, 1200);
    b.zeichne(() => {
      const R = pidTf({ KP: KR.wert, TN: mitI.wert ? 4 : Infinity });
      const S = lag(1, [3, 1]);
      const eins = tf([1]);
      const fuehr = feedback(series(R, S));
      const g: TransferFunction = {
        Reglereingang: () => fuehr,
        Versorgung: () => feedback(S, R),
        Last: () => feedback(eins, series(R, S)),
        Sensor: () => tf(fuehr.num.map((q) => -q), fuehr.den),
      }[ort.wert]();
      const x = stepResponse(g, t);
      pl.zeige({ titel: "Regelgröße x nach einem Störsprung um 1", xName: "t in s", xr: [0, 30], yr: [-1.6, 1.6], kurven: [{ x: t, y: x, farbe: F.x }] });
      b.werte([ORTE[ort.wert][2], `x am Ende: ${zahl(x.at(-1), 2)}`]);
      bild.neu();
    });
    function male(c: CanvasRenderingContext2D, bb: number, hh: number): void {
      skizze(c, bb, hh, 620, 190, (s) => {
        s.pfeil(F.x, [10, 70], [49, 70]);
        s.pfeil(F.x, [71, 70], [94, 70]);
        s.pfeil(F.x, [116, 70], [150, 70]);
        s.pfeil(F.x, [225, 70], [259, 70]);
        s.pfeil(F.x, [281, 70], [325, 70]);
        s.pfeil(F.x, [415, 70], [444, 70]);
        s.pfeil(F.x, [466, 70], [600, 70]);
        s.pfeil(F.x, [530, 70], [530, 155], [311, 155]);
        s.pfeil(F.x, [289, 155], [60, 155], [60, 81]);
        s.kasten(150, 47, "Regler", 75);
        s.kasten(325, 47, "Strecke");
        s.summe(60, 70, true);
        for (const x of [105, 270, 455]) s.summe(x, 70);
        s.summe(300, 155);
        s.text(20, 60, "w");
        s.text(585, 60, "x");
        const [name, x] = ORTE[ort.wert];
        if (x) { s.pfeil(F.z, [x, 12], [x, 59]); s.text(x + 18, 24, name, F.z, 17); }
        else { s.pfeil(F.z, [300, 187], [300, 166]); s.text(322, 186, name, F.z, 17); }
      });
    }
  },
};

const kaskade: Versuch = {
  id: "kaskade",
  titel: "Kaskadenregelung",
  text: `<p>Ein Lüftungsgerät heizt einen Raum. Schwankt die Vorlauftemperatur des Heizregisters, merkt ein einfacher Raumregler das erst, wenn der Raum schon kälter ist.</p>
    <p>Die <b>Kaskade</b> misst zusätzlich die Zulufttemperatur. Ein schneller <b>Folgeregler</b> hält sie fest, bevor der Raum etwas merkt. Der langsame <b>Führungsregler</b> gibt ihm nur noch den Sollwert vor.</p>
    <p>Das klappt, wenn der innere Kreis deutlich schneller ist als der äußere.</p>`,
  aufgaben: [
    "Lassen Sie die Vorlauftemperatur absinken. Vergleichen Sie beide Kurven.",
    "Öffnen Sie stattdessen das Fenster. Wie viel nützt die Kaskade jetzt?",
    "Verringern Sie die Verstärkung des Folgereglers. Wann verschwindet der Vorteil?",
  ],
  bau(b) {
    const pl = b.plot([1, 1]);
    const was = b.wahl("Ereignis", ["Vorlauf wird kälter", "Fenster geht auf", "Sollwert steigt"]);
    const KF = b.schieber("Folgeregler K_P", 0.5, 10, 6, "", 1);
    const KR = b.schieber("Führungsregler K_P", 0.5, 8, 4, "", 1);
    const einfach = b.schieber("Einfacher Regler K_P", 0.5, 8, 3, "", 1);
    const t = linspace(0, 120, 1500);
    b.zeichne(() => {
      const luft = lag(1, [2, 0.5]);
      const raum = lag(1, [20, 2]);
      /** regler: vom Regelfehler bis zum Heizregister; heizung: von dort bis zur Zuluft. Liefert Raum und Zuluft. */
      const kreis = (regler: TransferFunction, heizung: TransferFunction): [Float64Array, Float64Array] => {
        const zuluft = series(regler, heizung);
        const [x, l, fx, fl] = {
          V: () => [feedback(series(heizung, raum), regler), feedback(heizung, series(regler, raum)), -5, -5] as const,
          F: () => [feedback(raum, zuluft), feedback(series(raum, zuluft)), -5, 5] as const,
          S: () => [feedback(series(zuluft, raum)), feedback(zuluft, raum), 1, 1] as const,
        }[was.wert[0] as "V" | "F" | "S"]();
        return [stepResponse(x, t).map((q) => fx * q), stepResponse(l, t).map((q) => fl * q)];
      };
      const [x1, l1] = kreis(pidTf({ KP: einfach.wert, TN: 20 }), luft);
      const folge = tf([KF.wert]);
      const [x2, l2] = kreis(series(pidTf({ KP: KR.wert, TN: 20 }), folge), feedback(luft, folge));
      const namen = (a: Float64Array, c: Float64Array) => [{ name: "einfacher Regelkreis", x: t, y: a, farbe: F.y }, { name: "Kaskade", x: t, y: c, farbe: F.x }];
      pl.zeige({ titel: "Änderung der Raumtemperatur in K", kurven: namen(x1, x2) }, { titel: "Änderung der Zulufttemperatur in K", xName: "t in min", kurven: namen(l1, l2) });
      const max = (v: Float64Array) => v.reduce((m, q) => Math.max(m, Math.abs(q - (was.wert.startsWith("S") ? 1 : 0))), 0);
      if (was.wert.startsWith("S")) b.werte(["Überschwingen einfach", zahl(Math.max(...x1) - 1, 2, "K")], ["Überschwingen Kaskade", zahl(Math.max(...x2) - 1, 2, "K")]);
      else b.werte(["Größte Abweichung einfach", zahl(max(x1), 2, "K")], ["Größte Abweichung Kaskade", zahl(max(x2), 2, "K")]);
    });
  },
};

export default { titel: "Regelkreise", versuche: [guete, stoerorte, kaskade] } satisfies Kapitel;
