import type { Kapitel, Versuch } from "../buehne.ts";
import { F } from "../format.ts";

type Id = "w" | "v" | "e" | "R" | "m" | "A" | "y" | "G" | "z" | "S" | "x" | "M" | "r";

const ELEMENTE: Record<Id, [name: string, erklaerung: string]> = {
  w: ["Führungsgröße w", "Der Sollwert, dem die Regelgröße folgen soll."],
  v: ["Vergleichsglied", "Bildet die Differenz aus Führungsgröße und Rückführgröße."],
  e: ["Regeldifferenz e", "e = w − r. Sie ist null, wenn der Istwert stimmt."],
  R: ["Regelglied", "Berechnet aus der Regeldifferenz, was zu tun ist. Mit dem Vergleichsglied bildet es den Regler."],
  m: ["Reglerausgangsgröße m", "Das Signal, das der Regler an den Steller gibt."],
  A: ["Steller", "Setzt das Reglersignal in eine Verstellung um. Regler und Steller bilden die Regeleinrichtung."],
  y: ["Stellgröße y", "Die Größe, mit der die Regeleinrichtung auf die Strecke wirkt."],
  G: ["Stellglied", "Greift in den Energie- oder Massenstrom ein. Steller und Stellglied bilden die Stelleinrichtung."],
  z: ["Störgröße z", "Wirkt unerwünscht von außen. Ohne Störgrößen bräuchte man oft keine Regelung."],
  S: ["Regelstrecke", "Das Ding, das geregelt werden soll."],
  x: ["Regelgröße x", "Der Istwert, der fortlaufend erfasst wird."],
  M: ["Messglied", "Misst die Regelgröße. Arbeitet es fehlerfrei und ohne Verzögerung, lässt man es weg."],
  r: ["Rückführgröße r", "Das Messsignal, das zum Vergleichsglied zurückgeführt wird."],
};
/** In der Steuerkette heißen einige Elemente anders. */
const KETTE: Partial<typeof ELEMENTE> = {
  R: ["Steuerglied", "Bildet aus der Führungsgröße das Stellsignal, ohne das Ergebnis zu prüfen."],
  S: ["Steuerstrecke", "Das Ding, das gesteuert werden soll."],
  A: ["Steller", "Setzt das Signal in eine Verstellung um. Steuerglied und Steller bilden die Steuereinrichtung."],
  y: ["Stellgröße y", "Die Größe, mit der die Steuereinrichtung auf die Strecke wirkt."],
  m: ["Ausgangsgröße m des Steuerglieds", "Das Signal, das an den Steller geht."],
  z: ["Störgröße z", "Wirkt von außen. Die Steuerung bemerkt sie nicht."],
  w: ["Führungsgröße w", "Der gewünschte Wert."],
};
const NUR_KREIS = new Set<Id>(["v", "e", "x", "r", "M"]);

const BEISPIELE: Record<string, Record<Id, string>> = {
  Raumheizung: { w: "gewünschte 21 °C", v: "Vergleich im Thermostat", e: "2 K zu kalt", R: "Raumregler", m: "Spannung 0 bis 10 V", A: "Ventilantrieb", y: "Hub des Ventilstößels", G: "Heizkörperventil", z: "offenes Fenster, Sonne", S: "Heizkörper und Raum", x: "Raumtemperatur", M: "Temperatursensor", r: "Sensorsignal" },
  "Schiff auf Kurs": { w: "Sollkurs 270°", v: "Blick auf Kompass und Karte", e: "5° vom Kurs ab", R: "Steuermann", m: "Drehung am Steuerrad", A: "Rudermaschine", y: "Ruderwinkel", G: "Ruder", z: "Wind und Strömung", S: "Schiff", x: "tatsächlicher Kurs", M: "Kompass", r: "Kompassanzeige" },
  Lüftung: { w: "800 ppm CO₂", v: "Vergleich im Luftgüteregler", e: "400 ppm zu viel", R: "Luftgüteregler", m: "Spannung 0 bis 10 V", A: "Frequenzumrichter", y: "Motordrehzahl", G: "Ventilator", z: "Anzahl der Personen", S: "Raumluft", x: "CO₂-Konzentration", M: "Luftgütesensor", r: "Sensorsignal" },
  Tempomat: { w: "eingestellte 120 km/h", v: "Vergleich im Steuergerät", e: "4 km/h zu langsam", R: "PID-Regler im Steuergerät", m: "Momentenanforderung", A: "Klappenantrieb", y: "Klappenstellung", G: "Drosselklappe", z: "Steigung, Gegenwind", S: "Motor und Fahrzeug", x: "Geschwindigkeit", M: "Raddrehzahlsensor", r: "Sensorsignal" },
};

const BLOECKE: [Id, number, number, number, number][] = [["R", 250, 105, 130, 90], ["A", 450, 105, 112, 90], ["G", 622, 105, 136, 90], ["S", 794, 105, 122, 90], ["M", 438, 265, 136, 80]];
const SIGNALE: [Id, number, number][] = [["w", 60, 126], ["e", 212, 126], ["m", 415, 126], ["y", 592, 126], ["x", 960, 126], ["z", 830, 52], ["r", 290, 281]];
const BREITE = 1000;
const HOEHE = 370;

const wirkungsplan: Versuch = {
  id: "wirkungsplan",
  titel: "Der Regelkreis als Wirkungsplan",
  text: `<p>Ein <b>Wirkungsplan</b> ist ein vereinfachtes Modell. Er zeigt, was auf was wirkt, aber nicht, wie es aussieht. <b>Übertragungsglieder</b> sind Kästen mit Ein- und Ausgang, <b>Wirkungslinien</b> tragen die Größen von einem Glied zum nächsten.</p>
    <p>In der <b>Steuerkette</b> fehlt die Rückführung. Der <b>Regelkreis</b> schließt sich erst über Messglied und Vergleichsglied.</p>`,
  aufgaben: [
    "Klicken Sie auf Kästen und Buchstaben. Darunter steht, was sie bedeuten.",
    "Wechseln Sie das Beispiel. Der Plan bleibt gleich, nur die Dinge ändern sich.",
    "Stellen Sie auf „Abfragen“ und finden Sie die gesuchten Elemente.",
    "Schalten Sie auf „Steuerkette“. Welche Teile entfallen?",
  ],
  bau(b) {
    const bild = b.szene(male, 1, klick);
    const beispiel = b.wahl("Beispiel", Object.keys(BEISPIELE));
    const modus = b.wahl("Modus", ["Regelkreis erkunden", "Steuerkette erkunden", "Abfragen"]);
    let gewaehlt: Id | undefined = "x";
    let frage: Id | undefined;
    let richtig = 0;
    let versuche = 0;
    let letzte: [string, string, boolean] | undefined;
    const kette = () => modus.wert.startsWith("Steuer");

    function neueFrage(): void {
      const rest = (Object.keys(ELEMENTE) as Id[]).filter((k) => k !== frage);
      frage = rest[Math.floor(Math.random() * rest.length)];
      gewaehlt = undefined;
    }

    b.zeichne(() => {
      if (modus.wert === "Abfragen") {
        if (!frage) neueFrage();
        b.werte(["Klicken Sie auf", ELEMENTE[frage!][0]], ["Richtig", `${richtig} von ${versuche}`], ...(letzte ? [letzte] : []));
      } else {
        frage = letzte = undefined;
        richtig = versuche = 0;
        if (!gewaehlt || (kette() && NUR_KREIS.has(gewaehlt))) gewaehlt = "S";
        const [name, was] = (kette() && KETTE[gewaehlt]) || ELEMENTE[gewaehlt];
        b.werte([was, `${name}: ${BEISPIELE[beispiel.wert]![gewaehlt]}`]);
      }
      bild.neu();
    });

    function lage(): [m: number, dx: number, dy: number] {
      const m = Math.min(bild.b / BREITE, bild.h / HOEHE);
      return [m, (bild.b - BREITE * m) / 2, (bild.h - HOEHE * m) / 2];
    }

    function klick(px: number, py: number): void {
      const [m, dx, dy] = lage();
      const x = (px - dx) / m;
      const y = (py - dy) / m;
      let t = BLOECKE.find(([, bx, by, bb, hh]) => x >= bx && x <= bx + bb && y >= by && y <= by + hh)?.[0];
      if (Math.hypot(x - 150, y - 150) < 28) t = "v";
      t ??= SIGNALE.map(([id, a, c]) => ({ id, d: Math.hypot(x - a, y - c) })).filter((q) => q.d < 38).sort((p, q) => p.d - q.d)[0]?.id;
      if (!t || (kette() && NUR_KREIS.has(t))) return;
      if (frage) {
        versuche++;
        if (t === frage) { richtig++; letzte = ["Letzte Antwort", "richtig", true]; neueFrage(); }
        else letzte = ["Letzte Antwort", `das ist: ${ELEMENTE[t][0]}`, false];
      } else gewaehlt = t;
      b.frisch();
    }

    function male(c: CanvasRenderingContext2D): void {
      const [m, dx, dy] = lage();
      c.save();
      c.translate(dx, dy);
      c.scale(m, m);
      const pfeil = (...p: [number, number][]) => {
        c.strokeStyle = c.fillStyle = F.x;
        c.lineWidth = 4;
        const [x1, y1] = p.at(-1)!;
        const [x0, y0] = p.at(-2)!;
        const a = Math.atan2(y1 - y0, x1 - x0);
        c.beginPath();
        p.slice(0, -1).forEach(([x, y]) => c.lineTo(x, y));
        c.lineTo(x1 - 9 * Math.cos(a), y1 - 9 * Math.sin(a));
        c.stroke();
        c.beginPath();
        c.moveTo(x1, y1);
        for (const s of [-1, 1]) c.lineTo(x1 - 15 * Math.cos(a) + s * 8 * Math.sin(a), y1 - 15 * Math.sin(a) - s * 8 * Math.cos(a));
        c.fill();
      };
      const k = kette();
      pfeil([20, 150], [k ? 250 : 130, 150]);
      for (const [a, e] of [[380, 450], [562, 622], [758, 794], [916, 992]] as const) pfeil([a, 150], [e, 150]);
      pfeil([855, 20], [855, 105]);
      c.textAlign = "center";
      c.textBaseline = "middle";
      if (!k) {
        pfeil([170, 150], [250, 150]);
        pfeil([938, 150], [938, 305], [574, 305]);
        pfeil([438, 305], [150, 305], [150, 170]);
        c.beginPath(); c.arc(150, 150, 20, 0, 7);
        c.fillStyle = gewaehlt === "v" ? F.wahl : "white"; c.fill();
        c.strokeStyle = F.tinte; c.lineWidth = 2; c.stroke();
        c.fillStyle = F.tinte; c.font = '24px "Segoe UI", sans-serif';
        c.fillText("−", 168, 188);
      }
      for (const [id, x, y, bb, hh] of BLOECKE) {
        if (k && id === "M") continue;
        c.fillStyle = gewaehlt === id ? F.wahl : "#dcebf4";
        c.fillRect(x, y, bb, hh);
        c.strokeStyle = F.tinte; c.lineWidth = 2; c.strokeRect(x, y, bb, hh);
        c.fillStyle = F.tinte; c.font = '16px "Segoe UI", sans-serif';
        const zeilen: string[] = [];
        for (const wort of (frage ? "?" : BEISPIELE[beispiel.wert]![id]).split(" ")) {
          const neu = zeilen.length ? `${zeilen.at(-1)} ${wort}` : wort;
          if (zeilen.length && c.measureText(neu).width <= bb - 8) zeilen[zeilen.length - 1] = neu;
          else zeilen.push(wort);
        }
        zeilen.forEach((z, i) => c.fillText(z, x + bb / 2, y + hh / 2 + (i - (zeilen.length - 1) / 2) * 20, bb - 6));
      }
      for (const [id, x, y] of SIGNALE) {
        if (k && (id === "e" || id === "r")) continue;
        if (gewaehlt === id) { c.fillStyle = F.wahl; c.beginPath(); c.arc(x, y, 18, 0, 7); c.fill(); }
        c.fillStyle = F.tinte; c.font = 'italic 28px "Segoe UI", sans-serif';
        c.fillText(id, x, y);
      }
      c.restore();
    }
  },
};

export default { titel: "Grafische Modellbildung", versuche: [wirkungsplan] } satisfies Kapitel;
