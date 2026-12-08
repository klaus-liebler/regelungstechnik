import { indizes, zahl } from "./format.ts";
import { Flaeche, Plot } from "./plot.ts";

export interface Versuch {
  id: string;
  titel: string;
  /** HTML; $$...$$ ist eine Formel, K_PR ein Index. */
  text: string;
  aufgaben: string[];
  bau(b: Buehne): void;
}
export interface Kapitel { titel: string; versuche: Versuch[] }

export interface Schieber { wert: number; aktiv: boolean; bereich(lo: number, hi: number, einheit?: string): void }
export interface Wahl<T extends string> { wert: T; aktiv: boolean }
export interface Schalter { wert: boolean }
export type Messwert = [name: string, wert: string, gut?: boolean];

const neu = <K extends keyof HTMLElementTagNameMap>(tag: K, klasse = "", html = ""): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  e.innerHTML = html;
  return e;
};
let nr = 0;

/** Versuchsfläche mit Diagrammen, Messwerten und Reglern. */
export class Buehne {
  readonly el = neu("section", "versuch");
  private flaeche: HTMLElement = neu("div", "flaeche");
  private readonly messung = neu("dl", "werte");
  private readonly pult = neu("div", "pult");
  private maler: () => void = () => {};
  private takter?: (dt: number) => void;
  private bild = 0;
  private lauf = 0;

  constructor() {
    this.el.append(this.flaeche, this.messung, this.pult);
  }

  // --- Anzeige ---
  plot(zeilen?: number[], spalten?: number[], gewicht = 1): Plot {
    return new Plot(this.kasten("plot", gewicht), zeilen, spalten);
  }

  szene(male: (ctx: CanvasRenderingContext2D, b: number, h: number) => void, gewicht = 1, klick?: (x: number, y: number) => void): Flaeche {
    const el = this.kasten("szene", gewicht);
    const f: Flaeche = new Flaeche(el, () => male(f.ctx, f.b, f.h));
    if (klick) {
      f.canvas.style.cursor = "pointer";
      f.canvas.addEventListener("click", (e) => klick(e.offsetX, e.offsetY));
    }
    return f;
  }

  kasten(klasse: string, gewicht = 1): HTMLElement {
    const el = neu("div", klasse);
    el.style.flexGrow = String(gewicht);
    this.flaeche.append(el);
    return el;
  }

  /** Alles, was inhalt anlegt, steht nebeneinander. */
  reihe(inhalt: () => void, gewicht = 1): void {
    const aussen = this.flaeche;
    this.flaeche = this.kasten("reihe", gewicht);
    inhalt();
    this.flaeche = aussen;
  }

  werte(...liste: Messwert[]): void {
    this.messung.innerHTML = liste.map(([name, wert, gut]) =>
      `<div><dt>${indizes(name)}</dt><dd class="${gut === undefined ? "" : gut ? "gut" : "schlecht"}">${indizes(wert)}</dd></div>`).join("");
  }

  // --- Regler ---
  schieber(text: string, lo: number, hi: number, start: number, einheit = "", stellen = 2, log = false): Schieber {
    const id = `r${++nr}`;
    const el = neu("div", "regler", `<label for="${id}">${indizes(text)}</label><input type="range" id="${id}" min="0" max="1000" step="1">
      <span class="feld"><input type="text" inputmode="decimal"><span></span></span>`);
    const [leiste, feld] = el.querySelectorAll("input") as unknown as [HTMLInputElement, HTMLInputElement];
    const name = el.querySelector("label")!.textContent!;
    const einheitEl = el.querySelector(".feld > span")!;
    feld.setAttribute("aria-label", `${name}, Zahlenwert`);
    einheitEl.textContent = einheit;
    let wert = start;
    const runden = (v: number) => Number(v.toFixed(stellen));
    const zeigen = () => {
      const a = log ? Math.log(wert / lo) / Math.log(hi / lo) : (wert - lo) / (hi - lo);
      leiste.value = String(Math.round(a * 1000));
      feld.value = zahl(wert, stellen).replace("−", "-");
      leiste.setAttribute("aria-valuetext", zahl(wert, stellen, einheitEl.textContent!));
    };
    const setze = (v: number) => {
      wert = Math.min(Math.max(runden(v), lo), hi);
      zeigen();
      this.frisch();
    };
    leiste.addEventListener("input", () => {
      const a = Number(leiste.value) / 1000;
      setze(log ? lo * (hi / lo) ** a : lo + a * (hi - lo));
    });
    feld.addEventListener("change", () => { const v = parseFloat(feld.value.replace(",", ".")); setze(Number.isNaN(v) ? wert : v); });
    feld.addEventListener("focus", () => feld.select());
    zeigen();
    this.pult.append(el);
    return {
      get wert() { return wert; },
      set wert(v) { setze(v); },
      get aktiv() { return !leiste.disabled; },
      set aktiv(an) { leiste.disabled = feld.disabled = !an; el.classList.toggle("aus", !an); },
      bereich(l, h, e) {
        const a = (wert - lo) / (hi - lo);
        [lo, hi] = [l, h];
        if (e !== undefined) einheitEl.textContent = e;
        wert = runden(l + a * (h - l));
        zeigen();
      },
    };
  }

  wahl<T extends string>(text: string, optionen: readonly T[], start: T = optionen[0]!): Wahl<T> {
    const el = neu("div", "regler wahl");
    const id = `r${++nr}`;
    el.innerHTML = `<label for="${id}">${indizes(text)}</label><select id="${id}">${optionen.map((o) => `<option>${o}</option>`).join("")}</select>`;
    const s = el.querySelector("select")!;
    s.value = start;
    s.addEventListener("change", () => this.frisch());
    this.pult.append(el);
    return {
      get wert() { return s.value as T; },
      set wert(v) { s.value = v; s.dispatchEvent(new Event("change")); },
      get aktiv() { return !s.disabled; },
      set aktiv(an) { s.disabled = !an; el.classList.toggle("aus", !an); },
    };
  }

  schalter(text: string, start = false): Schalter {
    const el = neu("label", "regler schalter", `<input type="checkbox"> <span>${indizes(text)}</span>`);
    const c = el.querySelector("input")!;
    c.checked = start;
    c.addEventListener("change", () => this.frisch());
    this.pult.append(el);
    return { get wert() { return c.checked; }, set wert(v) { c.checked = v; c.dispatchEvent(new Event("change")); } };
  }

  knoepfe(...liste: [string, () => void][]): void {
    const el = neu("div", "regler knoepfe");
    for (const [text, f] of liste) {
      const k = neu("button", "", text);
      k.type = "button";
      k.addEventListener("click", () => { f(); this.frisch(); });
      el.append(k);
    }
    this.pult.append(el);
  }

  // --- Ablauf ---
  /** Wird nach jeder Änderung an einem Regler aufgerufen, höchstens einmal je Bild. */
  zeichne(f: () => void): void { this.maler = f; }
  /** Laufender Versuch: f(dt) je Bild, solange die Seite sichtbar ist. */
  takt(f: (dt: number) => void): void { this.takter = f; }

  frisch(): void {
    if (!this.bild) this.bild = requestAnimationFrame(() => { this.bild = 0; this.maler(); });
  }

  start(): void {
    this.maler();
    if (!this.takter) return;
    let vorher = performance.now();
    const runde = (jetzt: number) => {
      const dt = Math.min(Math.max((jetzt - vorher) / 1000, 0), 0.1);
      vorher = jetzt;
      if (dt > 0) this.takter!(dt);
      this.lauf = requestAnimationFrame(runde);
    };
    this.lauf = requestAnimationFrame(runde);
  }

  stopp(): void { cancelAnimationFrame(this.lauf); }
}
