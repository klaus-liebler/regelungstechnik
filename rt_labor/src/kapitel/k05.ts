import { governorAcceleration, GRAVITY, Tank } from "@klaus-liebler/control-sim";
import type { Kapitel, Versuch } from "../buehne.ts";
import { F, zahl } from "../format.ts";
import { Verlauf } from "../plot.ts";

const VOLL = 0.16;
const klemme = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

const fuellstand: Versuch = {
  id: "fuellstand",
  titel: "Füllstandsstrecke mit Torricelli",
  text: String.raw`<p>Das Kochrezept: System als Übertragungsglied festlegen, Vorgänge als Gleichungen beschreiben, ineinander einsetzen, bei Bedarf linearisieren.</p>
    <p>Die Massenbilanz im Tank und das Gesetz von Torricelli liefern:</p>
    $$\dot{h}=c_2\,u_p-c_1\,A_{ab}\,\sqrt{h}$$
    <p>Wegen der Wurzel ist das Modell <b>nichtlinear</b>. Um einen Arbeitspunkt herum ersetzt man sie durch ihre Tangente:</p>
    $$\Delta\dot{h}=c_2\,\Delta u_p-c_1\sqrt{h_0}\,\Delta A_{ab}-\frac{c_1A_{ab0}}{2\sqrt{h_0}}\,\Delta h$$
    <p>Die Zeit läuft hier 25-mal schneller.</p>`,
  aufgaben: [
    "Drücken Sie „Arbeitspunkt hier setzen“. Beide Modelle starten im Beharrungszustand.",
    "Ändern Sie die Pumpenspannung um 0,3 V. Beide Modelle decken sich fast.",
    "Ändern Sie sie um 2 V. Warum liegt das lineare Modell nun daneben?",
    "Ab welcher Spannung läuft der Tank über?",
  ],
  bau(b) {
    const tank = new Tank();
    const v = new Verlauf(500);
    let t = 0, h = 0, hl = 0;
    let bild!: ReturnType<typeof b.szene>, pl!: ReturnType<typeof b.plot>;
    b.reihe(() => {
      bild = b.szene(male, 2);
      pl = b.plot([1], [1], 5);
    });
    const u = b.schieber("Pumpenspannung u_p", 0, 9, 4, "V", 1);
    const A = b.schieber("Abflussquerschnitt", 2, 12, 6, "mm²", 1);
    let ap = { h: tank.steadyLevel(4, 6e-6), pump: 4, outlet: 6e-6 };
    b.knoepfe(["Arbeitspunkt hier setzen", () => {
      const ruhe = tank.steadyLevel(u.wert, A.wert * 1e-6);
      if (ruhe < 0.002 || ruhe >= VOLL) return;
      ap = { h: ruhe, pump: u.wert, outlet: A.wert * 1e-6 };
      h = hl = ruhe;
    }], ["Tank leeren", () => { t = h = hl = 0; v.leeren(); }]);
    b.takt((dt) => {
      const ab = A.wert * 1e-6;
      for (let i = 0; i < 10; i++) {
        h = klemme(h + 2.5 * dt * tank.rate(h, u.wert, ab), 0, VOLL);
        hl = klemme(hl + 2.5 * dt * tank.linearRate(hl, u.wert, ab, ap), 0, VOLL);
      }
      t += 25 * dt;
      v.add(t, { h: 100 * h, l: 100 * hl });
      const ruhe = tank.steadyLevel(u.wert, ab);
      pl.zeige({ titel: "Füllstand in cm", xName: "t in s", xr: v.xr, yr: [0, 18], kurven: [v.kurve("h", "Torricelli", F.x), v.kurve("l", "linearisiert", F.y, true)] });
      b.werte(["Füllstand", zahl(100 * h, 1, "cm")], ["Beharrungswert", ruhe >= VOLL ? "läuft über" : zahl(100 * ruhe, 1, "cm")],
        ["Arbeitspunkt", `${zahl(ap.pump, 1, "V")}, ${zahl(100 * ap.h, 1, "cm")}`], ["Fehler des linearen Modells", zahl(100 * (hl - h), 1, "cm")]);
      bild.neu();
    });

    function male(c: CanvasRenderingContext2D, bb: number, hh: number): void {
      const m = Math.min(bb / 220, hh / 300);
      c.save();
      c.translate((bb - 220 * m) / 2, (hh - 300 * m) / 2);
      c.scale(m, m);
      const hoehe = (180 * h) / VOLL;
      const u0 = u.wert;
      const ab = A.wert;
      c.fillStyle = "#8cc9ea";
      c.fillRect(70, 230 - hoehe, 90, hoehe);
      if (u0 > 0) c.fillRect(110 - u0 / 2, 16, 1 + u0, 214 - hoehe);
      if (h > 0.0005) c.fillRect(114 - ab / 2, 230, 2 + ab, 62);
      if (h >= VOLL - 1e-6) c.fillRect(176, 52, 7, 240);
      c.strokeStyle = F.tinte;
      c.lineWidth = 3;
      for (const zug of [[[70, 30], [70, 230], [106, 230]], [[124, 230], [160, 230], [160, 58], [180, 58]], [[180, 48], [160, 48], [160, 30]]]) {
        c.beginPath();
        for (const [x, y] of zug) c.lineTo(x!, y!);
        c.stroke();
      }
      c.fillStyle = F.grau;
      c.font = '13px "Segoe UI", sans-serif';
      c.textAlign = "right";
      c.fillText("Pumpe", 98, 20);
      c.fillText("Abfluss", 98, 262);
      c.textAlign = "left";
      c.fillText("Überlauf", 168, 40);
      c.restore();
    }
  },
};

const pendel: Versuch = {
  id: "pendel",
  titel: "Fliehkraftpendel",
  text: String.raw`<p>Momentenbilanz am Aufhängepunkt: Die Fliehkraft zieht die Kugel nach außen, die Schwerkraft nach unten, die Reibung bremst.</p>
    $$\ddot{\varphi}=\frac{\omega^2}{2}\sin(2\varphi)-\frac{g}{l}\sin\varphi-\frac{d_P}{m\,l^2}\,\dot{\varphi}$$
    <p>Auch dieses Modell ist nichtlinear. Ein Gleichgewicht mit gehobener Kugel gibt es erst, wenn ω² größer ist als g/l.</p>
    <p>James Watt hat mit diesem Pendel Dampfmaschinen geregelt: Dreht die Maschine zu schnell, hebt sich die Kugel und drosselt den Dampf.</p>`,
  aufgaben: [
    "Erhöhen Sie ω langsam von 0. Ab wann hebt sich die Kugel?",
    "Ändern Sie ω sprunghaft und beobachten Sie das Einschwingen.",
    "Verringern Sie die Reibung. Was bedeutet das für eine Regelung?",
  ],
  bau(b) {
    const v = new Verlauf(15);
    let t = 0, phi = 0.05, dphi = 0, dreh = 0;
    let bild!: ReturnType<typeof b.szene>, pl!: ReturnType<typeof b.plot>;
    b.reihe(() => { bild = b.szene(male); pl = b.plot(); });
    const om = b.schieber("Drehzahl ω", 0, 16, 8, "1/s", 1);
    const l = b.schieber("Pendellänge l", 0.1, 0.5, 0.3, "m");
    const d = b.schieber("Reibung", 0, 6, 1.2, "1/s", 1);
    const grad = (r: number) => (r * 180) / Math.PI;
    b.takt((dt) => {
      const w = om.wert;
      for (let i = 0; i < 20; i++) {
        dphi += (dt / 20) * governorAcceleration(phi, dphi, w, l.wert, d.wert);
        phi += (dt / 20) * dphi;
      }
      if (Math.abs(phi) < 0.002) phi = 0.002; // winzige Auslenkung, sonst bleibt die Kugel ewig hängen
      t += dt;
      dreh += w * dt;
      const ruhe = w * w * l.wert > GRAVITY ? grad(Math.acos(GRAVITY / (w * w * l.wert))) : 0;
      v.add(t, { x: Math.abs(grad(phi)), w: ruhe });
      pl.zeige({ titel: "Winkel φ in Grad", xName: "t in s", xr: v.xr, yr: [0, 92], yTeil: 15, kurven: [v.kurve("w", "Gleichgewicht", F.w, true), v.kurve("x", "φ", F.x)] });
      b.werte(["Winkel φ", zahl(Math.abs(grad(phi)), 0, "°")], ["Gleichgewicht", zahl(ruhe, 0, "°")], ["Kugel hebt sich ab", zahl(Math.sqrt(GRAVITY / l.wert), 1, "1/s")]);
      bild.neu();
    });

    function male(c: CanvasRenderingContext2D, bb: number, hh: number): void {
      const m = Math.min(bb / 340, hh / 260);
      c.save();
      c.translate(bb / 2, (hh - 260 * m) / 2);
      c.scale(m, m);
      c.lineCap = "round";
      c.strokeStyle = F.tinte;
      c.lineWidth = 5;
      c.beginPath(); c.moveTo(0, 12); c.lineTo(0, 245); c.stroke();
      const laenge = 80 + 160 * l.wert;
      for (const seite of [0, Math.PI]) {
        const x = laenge * Math.sin(phi) * Math.cos(dreh + seite);
        const y = 20 + laenge * Math.cos(phi);
        c.strokeStyle = F.grau; c.lineWidth = 3;
        c.beginPath(); c.moveTo(0, 20); c.lineTo(x, y); c.stroke();
        c.beginPath(); c.arc(x, y, 12 + 2.5 * Math.sin(dreh + seite), 0, 7);
        c.fillStyle = F.y; c.fill();
        c.strokeStyle = F.tinte; c.lineWidth = 1.5; c.stroke();
      }
      c.restore();
    }
  },
};

export default { titel: "Mathematische Modellbildung", versuche: [fuellstand, pendel] } satisfies Kapitel;
