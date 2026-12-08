import { F, indizes, kurz, stuecke, zahl } from "./format.ts";

type Daten = ArrayLike<number>;
export interface Kurve { name?: string; x: Daten; y: Daten; farbe: string; strich?: boolean; breite?: number }
export interface Punkt { x: number; y: number; farbe: string; name?: string; text?: string; kreuz?: boolean; eckig?: boolean }
export interface Griff { id: string; x: number; y: number; farbe?: string }
export interface Achse {
  titel: string;
  xName?: string;
  kurven?: Kurve[];
  punkte?: Punkt[];
  griffe?: Griff[];
  /** Hilfslinien über die ganze Breite oder Höhe. */
  linien?: { x?: number; y?: number; text?: string }[];
  baender?: { x?: [number, number]; y?: [number, number]; farbe: string }[];
  flaechen?: { x: Daten; y0: Daten | number; y1: Daten; farbe: string }[];
  xr?: [number, number];
  yr?: [number, number];
  logx?: boolean;
  /** Gleicher Maßstab auf beiden Achsen. */
  gleich?: boolean;
  /** Fester Teilstrichabstand der Ordinate. */
  yTeil?: number;
}

interface Feld { a: Achse; l: number; o: number; b: number; h: number; xr: [number, number]; yr: [number, number]; px(x: number): number; py(y: number): number; vx(p: number): number; vy(p: number): number }

const SCHRIFT = 13;
const schrift = (groesse = SCHRIFT, fett = false) => `${fett ? "600 " : ""}${groesse}px "Segoe UI", system-ui, sans-serif`;

/** Text mit tiefgestellten Indizes. Liefert die Breite; zeichnet nur, wenn x angegeben ist. */
export function schreibe(ctx: CanvasRenderingContext2D, text: string, x?: number, y = 0, groesse = SCHRIFT, fett = false): number {
  let breite = 0;
  ctx.textAlign = "left";
  for (const s of stuecke(text)) {
    ctx.font = schrift(s.tief ? groesse * 0.78 : groesse, fett);
    if (x !== undefined) ctx.fillText(s.text, x + breite, y + (s.tief ? groesse * 0.22 : 0));
    breite += ctx.measureText(s.text).width;
  }
  return breite;
}

/** Runder Teilstrichabstand für etwa n Striche. */
function teilung(spanne: number, n: number): number {
  const roh = spanne / Math.max(n, 1);
  const zehner = 10 ** Math.floor(Math.log10(roh));
  return ([1, 2, 5, 10].find((f) => f * zehner >= roh * 0.999) ?? 10) * zehner;
}

function striche(lo: number, hi: number, d: number): number[] {
  const r: number[] = [];
  for (let k = Math.ceil(lo / d - 1e-9); k * d <= hi + d * 1e-9; k++) r.push(k * d);
  return r;
}

function spanne(werte: Iterable<Daten | number>): [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const w of werte) {
    const d = typeof w === "number" ? [w] : w;
    for (let i = 0; i < d.length; i++) {
      const v = d[i]!;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  }
  if (!Number.isFinite(lo)) return [0, 1];
  return lo === hi ? [lo - 0.5, hi + 0.5] : [lo, hi];
}

/** Zeichenfläche, die sich selbst an Größe und Bildschirmauflösung anpasst. */
export class Flaeche {
  readonly canvas = document.createElement("canvas");
  readonly ctx = this.canvas.getContext("2d")!;
  b = 0;
  h = 0;
  constructor(readonly el: HTMLElement, private readonly male: () => void) {
    el.append(this.canvas);
    new ResizeObserver(() => this.neu()).observe(el);
  }
  neu(): void {
    const { clientWidth: b, clientHeight: h } = this.el;
    if (!b || !h) return;
    const dpr = window.devicePixelRatio || 1;
    if (this.canvas.width !== Math.round(b * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(b * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    this.b = b;
    this.h = h;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.clearRect(0, 0, b, h);
    this.male();
  }
}

/** Ein oder mehrere Diagramme in einem Raster, mit Ablesecursor und ziehbaren Griffen. */
export class Plot {
  onZieh?: (id: string, x: number, y: number) => void;
  private achsen: Achse[] = [];
  private felder: Feld[] = [];
  private readonly flaeche: Flaeche;
  private readonly tafel = document.createElement("div");
  private maus?: { x: number; y: number };
  private zieht?: string;

  constructor(readonly el: HTMLElement, private readonly zeilen: number[] = [1], private readonly spalten: number[] = [1]) {
    this.flaeche = new Flaeche(el, () => this.male());
    this.tafel.className = "tafel";
    el.append(this.tafel);
    const c = this.flaeche.canvas;
    const ort = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    c.addEventListener("pointerdown", (e) => {
      const g = this.naechster(ort(e), e.pointerType === "mouse" ? 18 : 30);
      if (!g) return;
      this.zieht = g;
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener("pointermove", (e) => {
      const p = ort(e);
      if (this.zieht) return this.ziehe(this.zieht, p.x, p.y);
      c.style.cursor = this.naechster(p, 18) ? "grab" : "";
      this.maus = p;
      this.flaeche.neu();
    });
    const los = () => { this.zieht = undefined; };
    c.addEventListener("pointerup", los);
    c.addEventListener("pointercancel", los);
    c.addEventListener("pointerleave", () => { this.maus = undefined; this.flaeche.neu(); });
    // Griffe lassen sich auch mit den Pfeiltasten verschieben, die Leertaste wechselt den Griff.
    let nr = 0;
    c.addEventListener("keydown", (e) => {
      const alle = this.felder.flatMap((f) => (f.a.griffe ?? []).map((g) => ({ f, g })));
      const schritt = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key];
      if (!alle.length || (!schritt && e.key !== " ")) return;
      e.preventDefault();
      if (!schritt) { nr++; return; }
      const { f, g } = alle[nr % alle.length]!;
      this.ziehe(g.id, f.px(g.x) + schritt[0]!, f.py(g.y) + schritt[1]!);
    });
  }

  zeige(...achsen: Achse[]): void {
    this.achsen = achsen;
    const c = this.flaeche.canvas;
    const griffe = achsen.some((a) => a.griffe?.length);
    c.tabIndex = griffe ? 0 : -1;
    c.style.touchAction = griffe ? "none" : "pan-y";
    c.setAttribute("role", "img");
    c.setAttribute("aria-label", `Diagramm: ${achsen.map((a) => a.titel).join(", ")}${griffe ? ". Griffe mit den Pfeiltasten verschieben, Leertaste wechselt den Griff" : ""}`);
    this.flaeche.neu();
  }

  private ziehe(id: string, x: number, y: number): void {
    const f = this.felder.find((q) => q.a.griffe?.some((g) => g.id === id));
    if (f) this.onZieh?.(id, f.vx(x), f.vy(y));
  }

  private naechster(p: { x: number; y: number }, radius: number): string | undefined {
    let id: string | undefined;
    for (const f of this.felder) for (const g of f.a.griffe ?? []) {
      const d = Math.hypot(f.px(g.x) - p.x, f.py(g.y) - p.y);
      if (d < radius) { radius = d; id = g.id; }
    }
    return id;
  }

  private male(): void {
    const { b, h } = this.flaeche;
    const summe = (v: number[]) => v.reduce((s, q) => s + q, 0);
    this.felder = [];
    let o = 0;
    this.zeilen.forEach((z, i) => {
      const hoehe = (h * z) / summe(this.zeilen);
      let l = 0;
      this.spalten.forEach((s, j) => {
        const breite = (b * s) / summe(this.spalten);
        const a = this.achsen[i * this.spalten.length + j];
        if (a) this.felder.push(this.achse(a, l, o, breite, hoehe));
        l += breite;
      });
      o += hoehe;
    });
    this.ablesen();
  }

  private achse(a: Achse, l0: number, o0: number, breite: number, hoehe: number): Feld {
    const { ctx } = this.flaeche;
    const eintraege = [
      ...(a.kurven ?? []).filter((k) => k.name).map((k) => ({ name: k.name!, farbe: k.farbe, strich: k.strich, punkt: false })),
      ...(a.punkte ?? []).filter((k) => k.name).map((k) => ({ name: k.name!, farbe: k.farbe, strich: false, punkt: true })),
    ];
    // Legende neben dem Titel; passt sie nicht, bekommt sie eigene Zeilen darunter.
    const ganz = breite - 66;
    const zeilen: typeof eintraege[] = [];
    let eigeneZeile = false;
    if (eintraege.length > 1) {
      const breiten = eintraege.map((q) => schreibe(ctx, q.name) + 42);
      if (schreibe(ctx, a.titel, undefined, 0, SCHRIFT, true) + 24 + breiten.reduce((s, q) => s + q, 0) <= ganz) zeilen.push(eintraege);
      else {
        eigeneZeile = true;
        let rest = 0;
        eintraege.forEach((q, i) => {
          if (breiten[i]! > rest || !zeilen.length) { zeilen.push([]); rest = ganz; }
          zeilen.at(-1)!.push(q);
          rest -= breiten[i]!;
        });
      }
    }
    const l = l0 + 52;
    const o = o0 + 32 + (eigeneZeile ? 18 * zeilen.length : 0);
    const w = Math.max(breite - 52 - 14, 20);
    const hh = Math.max(o0 + hoehe - o - (a.xName ? 42 : 24), 20);

    const aufTeil = (r: [number, number]): [number, number] => { const p = (r[1] - r[0]) * 0.06; return [r[0] - p, r[1] + p]; };
    let xr = a.xr ?? spanne((a.kurven ?? []).map((k) => k.x));
    let yr = a.yr ?? aufTeil(spanne([...(a.kurven ?? []).map((k) => k.y), ...(a.punkte ?? []).map((p) => p.y), ...(a.linien ?? []).flatMap((q) => (q.y === undefined ? [] : [q.y]))]));
    if (a.gleich) {
      const m = Math.max((xr[1] - xr[0]) / w, (yr[1] - yr[0]) / hh);
      const mx = (xr[0] + xr[1]) / 2, my = (yr[0] + yr[1]) / 2;
      xr = [mx - (m * w) / 2, mx + (m * w) / 2];
      yr = [my - (m * hh) / 2, my + (m * hh) / 2];
    }
    const X = a.logx ? Math.log10 : (v: number) => v;
    const x0 = X(xr[0]);
    const x1 = X(xr[1]);
    const f: Feld = {
      a, l, o, b: w, h: hh, xr, yr,
      px: (v) => l + ((X(v) - x0) / (x1 - x0)) * w,
      py: (v) => o + hh - ((v - yr[0]) / (yr[1] - yr[0])) * hh,
      vx: (p) => { const v = x0 + ((p - l) / w) * (x1 - x0); return a.logx ? 10 ** v : v; },
      vy: (p) => yr[0] + ((o + hh - p) / hh) * (yr[1] - yr[0]),
    };

    ctx.fillStyle = F.tinte;
    schreibe(ctx, a.titel, l, o0 + 19, SCHRIFT, true);
    zeilen.forEach((zeile, i) => {
      let x = eigeneZeile ? l : l0 + breite - 14 - zeile.reduce((s, q) => s + schreibe(ctx, q.name) + 42, 0) + 16;
      const y = eigeneZeile ? o0 + 37 + 18 * i : o0 + 19;
      for (const q of zeile) {
        ctx.strokeStyle = ctx.fillStyle = q.farbe;
        ctx.lineWidth = 2.5;
        ctx.setLineDash(q.strich ? [5, 3] : []);
        ctx.beginPath();
        if (q.punkt) { ctx.arc(x + 12, y - 4, 4.5, 0, 7); ctx.fill(); }
        else { ctx.moveTo(x, y - 4); ctx.lineTo(x + 20, y - 4); ctx.stroke(); }
        ctx.fillStyle = F.grau;
        x += 26 + schreibe(ctx, q.name, x + 26, y) + 16;
      }
    });
    ctx.setLineDash([]);

    // Raster und Beschriftung
    const ydelta = a.yTeil ?? teilung(yr[1] - yr[0], hh / 42);
    const xdelta = a.logx ? 1 : teilung(x1 - x0, w / 72);
    const stellen = (d: number) => Math.max(0, -Math.floor(Math.log10(d) + 1e-9));
    ctx.lineWidth = 1;
    ctx.font = schrift(12);
    for (const v of striche(yr[0], yr[1], ydelta)) {
      const y = Math.round(f.py(v)) + 0.5;
      ctx.strokeStyle = Math.abs(v) < ydelta * 1e-6 ? "#aab4bc" : F.linie;
      ctx.beginPath(); ctx.moveTo(l, y); ctx.lineTo(l + w, y); ctx.stroke();
      ctx.fillStyle = F.grau;
      ctx.textAlign = "right";
      ctx.fillText(zahl(v, stellen(ydelta)), l - 7, y + 4);
    }
    for (const v of striche(x0, x1, xdelta)) {
      const x = Math.round(l + ((v - x0) / (x1 - x0)) * w) + 0.5;
      ctx.strokeStyle = !a.logx && Math.abs(v) < xdelta * 1e-6 ? "#aab4bc" : F.linie;
      ctx.beginPath(); ctx.moveTo(x, o); ctx.lineTo(x, o + hh); ctx.stroke();
      ctx.fillStyle = F.grau;
      ctx.textAlign = "center";
      ctx.fillText(a.logx ? zahl(10 ** v, Math.max(0, -v)) : zahl(v, stellen(xdelta)), x, o + hh + 16);
    }
    if (a.xName) {
      const n = schreibe(ctx, a.xName, undefined);
      schreibe(ctx, a.xName, l + w - n, o + hh + 34);
    }

    ctx.save();
    ctx.beginPath(); ctx.rect(l, o, w, hh); ctx.clip();
    for (const q of a.baender ?? []) {
      ctx.fillStyle = q.farbe;
      const [ax, bx] = q.x ? [f.px(q.x[0]), f.px(q.x[1])] : [l, l + w];
      const [ay, by] = q.y ? [f.py(q.y[1]), f.py(q.y[0])] : [o, o + hh];
      ctx.globalCompositeOperation = "multiply";
      ctx.fillRect(ax, ay, bx - ax, by - ay);
      ctx.globalCompositeOperation = "source-over";
    }
    const klemme = (v: number) => Math.min(Math.max(v, o - 5000), o + hh + 5000);
    for (const q of a.flaechen ?? []) {
      ctx.fillStyle = q.farbe;
      ctx.beginPath();
      for (let i = 0; i < q.x.length; i++) ctx.lineTo(f.px(q.x[i]!), klemme(f.py(q.y1[i]!)));
      for (let i = q.x.length - 1; i >= 0; i--) ctx.lineTo(f.px(q.x[i]!), klemme(f.py(typeof q.y0 === "number" ? q.y0 : q.y0[i]!)));
      ctx.fill();
    }
    for (const q of a.linien ?? []) {
      ctx.strokeStyle = F.grau;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      if (q.y !== undefined) { ctx.moveTo(l, f.py(q.y)); ctx.lineTo(l + w, f.py(q.y)); }
      if (q.x !== undefined) { ctx.moveTo(f.px(q.x), o); ctx.lineTo(f.px(q.x), o + hh); }
      ctx.stroke();
      ctx.setLineDash([]);
      if (q.text) {
        ctx.fillStyle = F.grau;
        if (q.y !== undefined) schreibe(ctx, q.text, l + 6, f.py(q.y) - 5);
        else schreibe(ctx, q.text, f.px(q.x!) + 5, o + 14);
      }
    }
    for (const k of a.kurven ?? []) {
      ctx.strokeStyle = k.farbe;
      ctx.lineWidth = k.breite ?? 2;
      ctx.lineJoin = "round";
      ctx.setLineDash(k.strich ? [6, 4] : []);
      ctx.beginPath();
      for (let i = 0; i < k.x.length; i++) {
        const y = k.y[i]!;
        if (Number.isFinite(y)) ctx.lineTo(f.px(k.x[i]!), klemme(f.py(y)));
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
    for (const p of a.punkte ?? []) this.punkt(f, p);
    for (const g of a.griffe ?? []) {
      ctx.beginPath(); ctx.arc(f.px(g.x), f.py(g.y), 8, 0, 7);
      ctx.fillStyle = g.farbe ?? F.tinte; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = "white"; ctx.stroke();
      ctx.beginPath(); ctx.arc(f.px(g.x), f.py(g.y), 10.5, 0, 7);
      ctx.lineWidth = 1.5; ctx.strokeStyle = g.farbe ?? F.tinte; ctx.stroke();
    }
    return f;
  }

  private punkt(f: Feld, p: Punkt): void {
    const { ctx } = this.flaeche;
    const x = f.px(p.x);
    const y = f.py(p.y);
    if (x < f.l - 6 || x > f.l + f.b + 6 || y < f.o - 6 || y > f.o + f.h + 6) return;
    ctx.strokeStyle = p.farbe;
    ctx.fillStyle = p.farbe;
    ctx.beginPath();
    if (p.kreuz) {
      ctx.lineWidth = 2.5;
      ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6); ctx.moveTo(x - 6, y + 6); ctx.lineTo(x + 6, y - 6);
      ctx.stroke();
    } else {
      if (p.eckig) ctx.rect(x - 5, y - 5, 10, 10);
      else ctx.arc(x, y, 5, 0, 7);
      ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = "white"; ctx.stroke();
    }
    if (p.text) {
      ctx.fillStyle = F.tinte;
      const n = schreibe(ctx, p.text);
      schreibe(ctx, p.text, x + 10 + n < f.l + f.b ? x + 10 : x - 10 - n, y + 16 < f.o + f.h ? y + 16 : y - 9);
    }
  }

  private ablesen(): void {
    const m = this.maus;
    const f = m && !this.zieht ? this.felder.find((q) => m.x >= q.l && m.x <= q.l + q.b && m.y >= q.o && m.y <= q.o + q.h) : undefined;
    const x = f ? f.vx(m!.x) : 0;
    const zeilen = !f ? [] : (f.a.kurven ?? []).flatMap((k) => {
      const n = k.x.length;
      if (!k.name || n < 10 || x < k.x[0]! || x > k.x[n - 1]!) return [];
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const q = (lo + hi) >> 1; if (k.x[q]! <= x) lo = q; else hi = q; }
      const t = (x - k.x[lo]!) / (k.x[hi]! - k.x[lo]! || 1);
      return [`<span style="color:${k.farbe}">●</span> ${indizes(k.name)} <b>${kurz(k.y[lo]! + t * (k.y[hi]! - k.y[lo]!))}</b>`];
    });
    this.tafel.hidden = !zeilen.length;
    if (!f || !zeilen.length) return;
    const { ctx, b } = this.flaeche;
    ctx.strokeStyle = F.grau;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(m!.x, f.o); ctx.lineTo(m!.x, f.o + f.h); ctx.stroke();
    this.tafel.innerHTML = `${indizes(f.a.xName ?? "Abszisse")}: ${kurz(x)}<br>${zeilen.join("<br>")}`;
    const n = this.tafel.offsetWidth;
    this.tafel.style.left = `${m!.x + 14 + n < b ? m!.x + 14 : m!.x - 14 - n}px`;
    this.tafel.style.top = `${f.o + 6}px`;
  }
}

/** Gleitendes Zeitfenster für laufende Versuche. */
export class Verlauf {
  t: number[] = [];
  werte: Record<string, number[]> = {};
  constructor(readonly dauer: number) {}
  add(t: number, werte: Record<string, number>): void {
    this.t.push(t);
    for (const k in werte) (this.werte[k] ??= []).push(werte[k]!);
    while (this.t[0]! < t - this.dauer) {
      this.t.shift();
      for (const k in this.werte) this.werte[k]!.shift();
    }
  }
  leeren(): void { this.t = []; this.werte = {}; }
  get xr(): [number, number] { const e = Math.max(this.t.at(-1) ?? 0, this.dauer); return [e - this.dauer, e]; }
  kurve(k: string, name: string, farbe: string, strich = false): Kurve { return { name, x: this.t, y: this.werte[k] ?? [], farbe, strich }; }
}
