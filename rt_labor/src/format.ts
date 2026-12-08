import temml from "temml";

/** Jede Größe des Regelkreises behält in allen Experimenten ihre Farbe. */
export const F = {
  x: "#0082c8", y: "#d96a00", e: "#12946a", z: "#8a4fc7", w: "#4a5560",
  tinte: "#1d252c", grau: "#5f6b76", linie: "#dde3e8", hell: "#9ccbe6", wahl: "#ffe3c2",
} as const;

/** Zahl mit Dezimalkomma und schmalem Leerzeichen vor der Einheit. */
export function zahl(v: number | undefined, stellen = 2, einheit = ""): string {
  if (v === undefined || Number.isNaN(v)) return "–";
  let text = Number.isFinite(v) ? v.toFixed(stellen) : "∞";
  if (Number(text) === 0) text = text.replace("-", "");
  text = text.replace(".", ",").replace("-", "−");
  return einheit ? `${text} ${einheit}` : text;
}

/** Zahl mit drei gültigen Stellen, für Ablesungen beliebiger Größenordnung. */
export const kurz = (v: number): string => {
  const a = Math.abs(v);
  return zahl(v, a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3);
};

const INDEX = /([A-Za-zΔωφα])_([A-Za-z0-9∞%Σ]+)/g;

/** K_PR wird zu K mit tiefgestelltem PR. */
export const indizes = (text: string): string => text.replace(INDEX, "<i>$1</i><sub>$2</sub>");

/** Zerlegt einen Text für die Zeichenfläche in normale und tiefgestellte Stücke. */
export function stuecke(text: string): { text: string; tief: boolean }[] {
  return text.replace(INDEX, "$1\u0001$2\u0002").split(/(\u0001[^\u0002]*\u0002)/).filter(Boolean)
    .map((s) => (s.startsWith("\u0001") ? { text: s.slice(1, -1), tief: true } : { text: s, tief: false }));
}

/** Erklärtext: $$...$$ wird als Formel gesetzt. */
export const setze = (html: string): string => html.split("$$")
  .map((teil, i) => (i % 2 ? `<div class="formel">${temml.renderToString(teil.trim(), { displayMode: true })}</div>` : indizes(teil))).join("");
