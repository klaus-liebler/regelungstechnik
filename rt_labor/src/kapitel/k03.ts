import { lag, linspace, response, tf } from "@klaus-liebler/control-sim";
import type { Kapitel, Versuch } from "../buehne.ts";
import { F, zahl } from "../format.ts";

const signal: Versuch = {
  id: "einheitssignal",
  titel: "Größe und Einheitssignal",
  text: `<p>Eine <b>Größe</b> (etwa die Raumtemperatur) wird als <b>Signal</b> übertragen (etwa als Spannung). Üblich sind normierte Einheitssignale: 0 bis 10 V, 4 bis 20 mA oder 0,2 bis 1 bar.</p>
    <p>Umgerechnet wird mit zwei Dreisätzen: erst das Signal in Prozent seiner Spanne, dann die Prozent in die Größe.</p>
    <p>Ein Vorteil von 4 bis 20 mA: Bei 0 mA weiß der Regler, dass die Leitung unterbrochen ist.</p>`,
  aufgaben: [
    "−20 bis 80 °C werden mit 4 bis 20 mA übertragen. Wie warm ist es bei 13 mA? Rechnen Sie zuerst selbst und stellen Sie dann 13 mA ein.",
    "0 bis 50 °C werden mit 0 bis 10 V übertragen. Welche Spannung gehört zu 25 °C?",
  ],
  bau(b) {
    const ARTEN = { "4 bis 20 mA": [4, 20, "mA"], "0 bis 10 V": [0, 10, "V"], "0,2 bis 1 bar": [0.2, 1, "bar"] } as const;
    const pl = b.plot();
    const art = b.wahl("Signal", Object.keys(ARTEN) as (keyof typeof ARTEN)[]);
    const s = b.schieber("Signalwert", 4, 20, 8, "mA");
    const lo = b.schieber("Messbereich von", -50, 100, -20, "°C", 0);
    const hi = b.schieber("Messbereich bis", -40, 300, 80, "°C", 0);
    let vorher = art.wert;
    b.zeichne(() => {
      const [a0, a1, einheit] = ARTEN[art.wert];
      if (art.wert !== vorher) { vorher = art.wert; s.bereich(a0, a1, einheit); }
      const oben = Math.max(hi.wert, lo.wert + 1);
      const anteil = (s.wert - a0) / (a1 - a0);
      const wert = lo.wert + anteil * (oben - lo.wert);
      pl.zeige({ titel: "Temperatur in °C", xName: `Signal in ${einheit}`, xr: [a0, a1],
        kurven: [{ x: [a0, a1], y: [lo.wert, oben], farbe: F.x }, { x: [s.wert, s.wert, a0], y: [lo.wert, wert, wert], farbe: F.grau, strich: true, breite: 1.3 }],
        punkte: [{ x: s.wert, y: wert, farbe: F.y, text: zahl(wert, 1, "°C") }] });
      b.werte(["Signal", zahl(s.wert, 2, einheit)], ["Anteil der Spanne", zahl(100 * anteil, 2, "%")], ["Temperatur", zahl(wert, 2, "°C")]);
    });
  },
};

const lti: Versuch = {
  id: "lti",
  titel: "Prüfstand: linear und zeitinvariant?",
  text: String.raw`<p>Ein Übertragungsglied ist <b>linear</b>, wenn Überlagerungs- und Verstärkungsprinzip gelten:</p>
    $$v(u_1+u_2)=v(u_1)+v(u_2)$$ $$v(k\cdot u_1)=k\cdot v(u_1)$$
    <p>Es ist <b>zeitinvariant</b>, wenn ein später gegebenes Signal nur eine später kommende, sonst gleiche Antwort auslöst (Verschiebungsprinzip).</p>
    <p>Beides zusammen ergibt ein <b>LTI-Glied</b>. Für LTI-Glieder genügt eine einzige Sprungantwort, um ihr Verhalten vollständig zu kennen.</p>`,
  aufgaben: [
    "Prüfen Sie das RC-Glied mit allen drei Tests.",
    "Die Kennlinie v = 2·u + 1 ist eine Gerade. Ist das Glied auch linear? Was hilft dagegen?",
    "Die Begrenzung besteht manche Tests bei kleinen Signalen. Was heißt das für die Praxis?",
    "Welches Glied fällt nur beim Verschiebungsprinzip durch?",
  ],
  bau(b) {
    const t = linspace(0, 12, 1201);
    const dt = t[1]!;
    type Glied = (u: Float64Array) => Float64Array;
    const verschiebe = (u: Float64Array, tv: number, anfang = 0): Float64Array => {
      const n = Math.round(tv / dt);
      return u.map((_, i) => (i < n ? anfang : u[i - n]!));
    };
    const GLIEDER: Record<string, Glied> = {
      "P-T1 (RC-Glied)": (u) => response(lag(1, [0.8]), u, t),
      "P-Glied, v = 2·u": (u) => u.map((v) => 2 * v),
      "I-Glied": (u) => response(tf([1], [1, 0]), u, t),
      Totzeitglied: (u) => verschiebe(u, 1),
      "Kennlinie v = 2·u + 1": (u) => u.map((v) => 2 * v + 1),
      "Quadrat v = u²": (u) => u.map((v) => v * v),
      "Begrenzung auf ±1": (u) => u.map((v) => Math.min(Math.max(v, -1), 1)),
      "Verkalkende Heizung": (u) => u.map((v, i) => v * Math.exp(-t[i]! / 8)),
    };
    const pl = b.plot([1, 1.5]);
    const glied = b.wahl("Übertragungsglied", Object.keys(GLIEDER));
    const test = b.wahl("Test", ["Überlagerung", "Verstärkung", "Verschiebung"]);
    const h1 = b.schieber("Sprunghöhe u_1", -2, 2, 0.6, "", 1);
    const h2 = b.schieber("Sprunghöhe u_2", -2, 2, 0.8, "", 1);
    const k = b.schieber("Faktor k", 0.5, 4, 2, "", 1);
    const tv = b.schieber("Verschiebung", 0.5, 5, 2, "s", 1);
    b.zeichne(() => {
      h2.aktiv = test.wert === "Überlagerung";
      k.aktiv = test.wert === "Verstärkung";
      tv.aktiv = test.wert === "Verschiebung";
      const f = GLIEDER[glied.wert]!;
      const u1 = t.map((s) => (s >= 1 ? h1.wert : 0));
      let u2: Float64Array, ist: Float64Array, soll: Float64Array, namen: [string, string, string];
      if (test.wert === "Überlagerung") {
        u2 = t.map((s) => (s >= 4 && s < 8 ? h2.wert : 0));
        const a = f(u1), c = f(u2);
        ist = f(u1.map((v, i) => v + u2[i]!));
        soll = a.map((v, i) => v + c[i]!);
        namen = ["u_2", "Antwort auf u_1 + u_2", "Summe der Antworten"];
      } else if (test.wert === "Verstärkung") {
        u2 = u1.map((v) => k.wert * v);
        ist = f(u2);
        soll = f(u1).map((v) => k.wert * v);
        namen = ["k·u_1", "Antwort auf k·u_1", "k-fache Antwort auf u_1"];
      } else {
        u2 = verschiebe(u1, tv.wert);
        ist = f(u2);
        const a = f(u1);
        soll = verschiebe(a, tv.wert, a[0]);
        namen = ["verschobenes u_1", "Antwort darauf", "verschobene Antwort auf u_1"];
      }
      const abw = ist.reduce((m, v, i) => Math.max(m, Math.abs(v - soll[i]!)), 0);
      const ok = abw < 1e-6;
      pl.zeige(
        { titel: "Eingang", kurven: [{ name: "u_1", x: t, y: u1, farbe: F.x }, { name: namen[0], x: t, y: u2, farbe: F.y }] },
        { titel: "Ausgang", xName: "t in s", kurven: [{ name: namen[2], x: t, y: soll, farbe: F.hell, breite: 7 }, { name: namen[1], x: t, y: ist, farbe: F.tinte, breite: 1.8 }] });
      b.werte([`${test.wert}sprinzip`, ok ? "erfüllt" : "verletzt", ok], ["Größte Abweichung", zahl(ok ? 0 : abw, 2)]);
    });
  },
};

const ausgleich: Versuch = {
  id: "ausgleich",
  titel: "Mit und ohne Ausgleich",
  text: `<p>Drehen Sie ein Ventil auf und lassen es offen. Im Raum stellt sich irgendwann eine feste Temperatur ein: Je wärmer er ist, desto mehr Wärme geht verloren. Das ist eine Strecke <b>mit Ausgleich</b>.</p>
    <p>Die Badewanne kennt keinen Beharrungszustand. Der Pegel steigt, solange Wasser zuläuft. Das ist eine Strecke <b>ohne Ausgleich</b>.</p>`,
  aufgaben: [
    "Verdoppeln Sie die Ventilöffnung. Was verdoppelt sich links, was rechts?",
    "Schließen Sie das Ventil nach 20 min. Welche Größe kehrt zurück, welche nicht?",
    "Verlängern Sie die Beobachtung. Welche Kurve fände ohne Überlauf kein Ende?",
  ],
  bau(b) {
    const pl = b.plot([1], [1, 1]);
    const u = b.schieber("Ventilöffnung", 0, 100, 40, "%", 0);
    const dauer = b.schieber("Beobachtung", 10, 180, 60, "min", 0);
    const zu = b.schalter("Ventil nach 20 min schließen");
    const rand = b.schalter("Wanne läuft bei 45 cm über", true);
    b.zeichne(() => {
      const t = linspace(0, dauer.wert, 600);
      const ein = t.map((s) => (zu.wert && s > 20 ? 0 : u.wert));
      const raum = response(lag(0.16, [15]), ein, t).map((v) => 15 + v);
      const wanne = response(tf([0.02], [1, 0]), ein, t).map((v) => (rand.wert ? Math.min(v, 45) : v));
      const ende = 15 + 0.16 * ein.at(-1)!;
      pl.zeige(
        { titel: "Raumtemperatur in °C", xName: "t in min", yr: [14, 33], linien: [{ y: ende, text: "Beharrungswert" }], kurven: [{ name: "Raum", x: t, y: raum, farbe: F.x }] },
        { titel: "Wasserstand in cm", xName: "t in min", yr: [0, Math.max(50, wanne.at(-1)! * 1.05)], linien: rand.wert ? [{ y: 45, text: "Überlauf" }] : [], kurven: [{ name: "Wanne", x: t, y: wanne, farbe: F.x }] });
      b.werte(["Beharrungswert im Raum", zahl(ende, 1, "°C")], ["Wasserstand am Ende", zahl(wanne.at(-1), 1, "cm")]);
    });
  },
};

export default { titel: "Eigenschaften von Übertragungsgliedern", versuche: [signal, lti, ausgleich] } satisfies Kapitel;
