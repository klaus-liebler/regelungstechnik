import type { Kapitel, Versuch } from "../buehne.ts";
import { F, zahl } from "../format.ts";
import { schreibe, Verlauf } from "../plot.ts";

const klemme = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

const boot: Versuch = {
  id: "boot",
  titel: "Steuern oder regeln?",
  text: `<p>Beim <b>Steuern</b> stellen Sie das Ruder einmal ein und verlassen sich darauf, dass das Boot geradeaus fährt. Der Wirkungsweg ist offen: Niemand prüft, ob der Kurs noch stimmt.</p>
    <p>Beim <b>Regeln</b> werden Kurs und Abstand zur Sollroute fortlaufend gemessen. Der Autopilot bildet daraus einen Sollkurs zurück zur Route, vergleicht ihn mit dem Kurs und stellt das Ruder nach. Der Wirkungsablauf ist geschlossen.</p>
    <p>Solange nichts stört, sehen beide gleich aus. Den Unterschied machen die <b>Störgrößen</b>, hier der Seitenwind.</p>`,
  aufgaben: [
    "Fahren Sie ohne Wind mit „Steuerung“. Das Boot hält den Kurs.",
    "Geben Sie Wind dazu. Was passiert mit dem Kurs?",
    "Schalten Sie auf „Regelung“ um. Das Boot kehrt zur Sollroute zurück, auch wenn Sie den Wind weiter ändern.",
    "Übernehmen Sie selbst das Ruder. Sie sind jetzt der Regler.",
  ],
  bau(b) {
    const s = { t: 0, psi: 0, soll: 0, rate: 0, x: 0, y: 0, ruder: 0, summe: 0, spur: [] as [number, number][] };
    const v = new Verlauf(30);
    const bild = b.szene(male, 1.4);
    const pl = b.plot();
    const modus = b.wahl("Am Ruder", ["Steuerung: Ruder steht fest", "Regelung: Autopilot", "Sie selbst"]);
    const wind = b.schieber("Seitenwind", -10, 10, 0, "m/s", 1);
    const ruder = b.schieber("Ihr Ruder", -30, 30, 0, "°", 0);
    b.knoepfe(["Boot zurücksetzen", () => { Object.assign(s, { t: 0, psi: 0, soll: 0, rate: 0, x: 0, y: 0, ruder: 0, summe: 0, spur: [] }); v.leeren(); }]);
    b.zeichne(() => { ruder.aktiv = modus.wert === "Sie selbst"; });

    b.takt((dt) => {
      let ziel = modus.wert === "Sie selbst" ? ruder.wert : 0;
      // Autopilot als Kaskade: Aus dem Abstand zur Sollroute (und wie schnell er sich ändert) folgt ein Sollkurs,
      // der innere PID-Kursregler fährt ihn an. So kehrt das Boot zur Route zurück, statt nur parallel weiterzufahren.
      s.soll = 0;
      if (modus.wert.startsWith("Regelung")) {
        const quer = (60 * Math.sin((s.psi * Math.PI) / 180)) / 10;   // Quergeschwindigkeit in m/s
        s.soll = klemme(-3 * (s.y / 10) - 4 * quer, -30, 30);
        const e = s.soll - s.psi;
        s.summe = klemme(s.summe + 0.35 * e * dt, -25, 25);
        ziel = 1.2 * e + s.summe - 1.5 * s.rate;
      } else s.summe = 0;
      s.ruder += (klemme(ziel, -30, 30) - s.ruder) * Math.min(1, 5 * dt);
      const boee = wind.wert * (1 + 0.25 * Math.sin(1.7 * s.t));
      s.rate += ((0.9 * s.ruder + 1.6 * boee - s.rate) / 1.2) * dt;
      s.psi = klemme(s.psi + s.rate * dt, -85, 85);
      const a = (s.psi * Math.PI) / 180;
      s.x += 60 * Math.cos(a) * dt;
      s.y += 60 * Math.sin(a) * dt;
      s.t += dt;
      s.spur.push([s.x, s.y]);
      if (s.spur.length > 500) s.spur.shift();
      v.add(s.t, { w: s.soll, x: s.psi, y: s.ruder });
      pl.zeige({ titel: "Winkel in Grad", xName: "t in s", xr: v.xr, yr: [-60, 60], yTeil: 30,
        kurven: [v.kurve("w", "Sollkurs", F.w, true), v.kurve("x", "Kurs", F.x), v.kurve("y", "Ruder", F.y)] });
      b.werte(["Kurs", zahl(s.psi, 0, "°")], ["Ruder", zahl(s.ruder, 0, "°")], ["Abstand zur Sollroute", zahl(Math.abs(s.y) / 10, 1, "m")]);
      bild.neu();
    });

    function male(c: CanvasRenderingContext2D, br: number, h: number): void {
      c.fillStyle = "#d7ebf5";
      c.fillRect(0, 0, br, h);
      const bx = br * 0.42;
      const rand = h * 0.33;
      const kamera = s.y - klemme(s.y, -rand, rand);          // Kamera folgt erst am Rand
      const X = (x: number) => bx + x - s.x;
      const Y = (y: number) => h / 2 + y - kamera;
      c.lineCap = "round";
      c.strokeStyle = "#b3d5e6";
      c.lineWidth = 2;
      c.beginPath();
      for (let i = Math.floor((s.x - bx) / 90) - 1; X(i * 90) < br; i++) for (let j = Math.floor((kamera - h / 2) / 60); Y(j * 60) < h; j++) {
        const x = X(i * 90 + (Math.abs(j) % 2) * 45);
        c.moveTo(x, Y(j * 60 + 25));
        c.lineTo(x + 16, Y(j * 60 + 25));
      }
      c.stroke();
      c.strokeStyle = c.fillStyle = F.w;
      c.setLineDash([8, 6]);
      c.beginPath(); c.moveTo(0, Y(0)); c.lineTo(br, Y(0)); c.stroke();
      c.setLineDash([]);
      schreibe(c, "Sollroute", 10, Y(0) - 8);
      c.strokeStyle = "white";
      c.lineWidth = 4;
      c.beginPath();
      for (const [x, y] of s.spur) c.lineTo(X(x), Y(y));
      c.stroke();
      c.save();
      c.translate(X(s.x), Y(s.y));
      c.rotate((s.psi * Math.PI) / 180);
      const a = (s.ruder * Math.PI) / 180;
      c.strokeStyle = F.y;
      c.lineWidth = 5;
      c.beginPath(); c.moveTo(-30, 0); c.lineTo(-30 - 18 * Math.cos(a), 18 * Math.sin(a)); c.stroke();
      c.beginPath(); c.moveTo(40, 0); c.quadraticCurveTo(10, -18, -30, -13); c.lineTo(-30, 13); c.quadraticCurveTo(10, 18, 40, 0);
      c.fillStyle = "white"; c.fill();
      c.strokeStyle = F.tinte; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = F.x;
      c.beginPath(); c.roundRect(-18, -7, 22, 14, 3); c.fill();
      c.restore();
      if (Math.abs(wind.wert) > 0.05) {
        const r = Math.sign(wind.wert);
        const lang = 18 + 4 * Math.abs(wind.wert);
        c.strokeStyle = c.fillStyle = F.z;
        c.lineWidth = 3;
        c.beginPath();
        for (let i = 0; i < 4; i++) {
          const x = br - 120 + 26 * i;
          const y = h / 2 + (r * lang) / 2;
          c.moveTo(x, y - r * lang); c.lineTo(x, y);
          c.moveTo(x - 6, y - r * 8); c.lineTo(x, y); c.lineTo(x + 6, y - r * 8);
        }
        c.stroke();
        schreibe(c, "Wind", br - 96, h / 2 + lang / 2 + 22);
      }
    }
  },
};

const dusche: Versuch = {
  id: "dusche",
  titel: "Regelschwingungen unter der Dusche",
  text: `<p>Sie sind hier der Regler. Die <b>Regelgröße</b> ist die Wassertemperatur, die <b>Stellgröße</b> Ihr Mischerhebel. Das Wasser braucht eine Weile bis zum Duschkopf.</p>
    <p>Rückkopplung kann stabilisieren, muss es aber nicht. Schwingungen entstehen durch <b>große Verzögerungen</b> und <b>zu große Verstärkung</b>, also durch zu heftige Reaktionen.</p>`,
  aufgaben: [
    "Bringen Sie das Wasser auf 38 °C (grünes Band) und halten Sie es dort.",
    "Erhöhen Sie die Laufzeit im Rohr auf 5 s. Wird es schwerer?",
    "Drücken Sie „Jemand spült“ und fangen Sie die Störung ab.",
    "Reagieren Sie absichtlich heftig. Beobachten Sie die Schwingung.",
  ],
  bau(b) {
    const start = () => ({ t: 0, x: 15, z: 0, gut: 0, rohr: [[0, 15]] as [number, number][] });
    let s = start();
    const v = new Verlauf(40);
    const pl = b.plot([2.4, 1]);
    const mischer = b.schieber("Mischer, kalt bis heiß", 0, 100, 10, "%", 0);
    const Tt = b.schieber("Laufzeit im Rohr", 0, 6, 2.5, "s", 1);
    b.knoepfe(["Jemand spült", () => { s.z = [-9, -7, 8][Math.floor(Math.random() * 3)]!; }], ["Neu beginnen", () => { s = start(); v.leeren(); }]);
    b.takt((dt) => {
      s.t += dt;
      s.z *= Math.exp(-dt / 12);
      s.rohr.push([s.t, 10 + 0.5 * mischer.wert + s.z]);
      while (s.rohr.length > 1 && s.rohr[1]![0] <= s.t - Tt.wert) s.rohr.shift();
      s.x += ((s.rohr[0]![1] - s.x) / 0.8) * dt;
      const drin = s.x >= 37 && s.x <= 39;
      if (drin) s.gut += dt;
      v.add(s.t, { w: 38, x: s.x, y: mischer.wert });
      pl.zeige(
        { titel: "Wassertemperatur in °C", xr: v.xr, yr: [10, 60], baender: [{ y: [37, 39], farbe: "#cdebd9" }],
          kurven: [v.kurve("w", "Sollwert", F.w, true), v.kurve("x", "Istwert", F.x)] },
        { titel: "Mischerhebel in %", xName: "t in s", xr: v.xr, yr: [0, 100], yTeil: 50, kurven: [v.kurve("y", "Mischer", F.y)] });
      b.werte(["Temperatur", zahl(s.x, 1, "°C"), drin], ["Regeldifferenz", zahl(38 - s.x, 1, "K")], ["Zeit im grünen Band", zahl((100 * s.gut) / s.t, 0, "%")]);
    });
  },
};

export default { titel: "Faszination Regelungstechnik", versuche: [boot, dusche] } satisfies Kapitel;
