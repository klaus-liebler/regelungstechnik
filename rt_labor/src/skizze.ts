import { F } from "./format.ts";
import { schreibe } from "./plot.ts";

/** Werkzeuge für kleine Wirkungspläne in festen Koordinaten, eingepasst in die Zeichenfläche. */
export function skizze(c: CanvasRenderingContext2D, b: number, h: number, breite: number, hoehe: number, male: (s: Skizze) => void): void {
  const m = Math.min(b / breite, h / hoehe);
  c.save();
  c.translate((b - breite * m) / 2, (h - hoehe * m) / 2);
  c.scale(m, m);
  male(new Skizze(c));
  c.restore();
}

export class Skizze {
  constructor(readonly c: CanvasRenderingContext2D) {}

  /** Wirkungslinie mit Pfeilspitze am Ende. */
  pfeil(farbe: string, ...p: [number, number][]): void {
    const { c } = this;
    const [x1, y1] = p.at(-1)!;
    const [x0, y0] = p.at(-2)!;
    const w = Math.atan2(y1 - y0, x1 - x0);
    c.strokeStyle = c.fillStyle = farbe;
    c.lineWidth = 2.5;
    c.beginPath();
    for (const [x, y] of p.slice(0, -1)) c.lineTo(x, y);
    c.lineTo(x1 - 7 * Math.cos(w), y1 - 7 * Math.sin(w));
    c.stroke();
    c.beginPath();
    c.moveTo(x1, y1);
    for (const q of [-1, 1]) c.lineTo(x1 - 11 * Math.cos(w) + q * 5 * Math.sin(w), y1 - 11 * Math.sin(w) - q * 5 * Math.cos(w));
    c.fill();
  }

  kasten(x: number, y: number, text: string, b = 90, h = 46): void {
    const { c } = this;
    c.fillStyle = "#dcebf4";
    c.strokeStyle = F.tinte;
    c.lineWidth = 1.5;
    c.fillRect(x, y, b, h);
    c.strokeRect(x, y, b, h);
    this.text(x + b / 2, y + h / 2 + 5, text);
  }

  /** Additionsstelle, mit Minuszeichen am Eingang von unten. */
  summe(x: number, y: number, minus = false): void {
    const { c } = this;
    c.beginPath();
    c.arc(x, y, 11, 0, 7);
    c.fillStyle = "white";
    c.fill();
    c.strokeStyle = F.tinte;
    c.lineWidth = 1.5;
    c.stroke();
    if (minus) this.text(x + 16, y + 26, "−", F.tinte, 18);
  }

  text(x: number, y: number, text: string, farbe: string = F.tinte, groesse = 15): void {
    const { c } = this;
    c.fillStyle = farbe;
    schreibe(c, text, x - schreibe(c, text, undefined, 0, groesse) / 2, y, groesse);
  }
}
