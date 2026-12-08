import "./style.css";
import { Buehne, type Versuch } from "./buehne.ts";
import { indizes, setze } from "./format.ts";
import { KAPITEL } from "./kapitel/index.ts";

const nav = document.getElementById("nav")!;
const seite = document.getElementById("seite")!;
const alle = KAPITEL.flatMap((k) => k.versuche);
const fertig = new Map<string, { el: HTMLElement; buehne: Buehne }>();
let offen: { el: HTMLElement; buehne: Buehne } | undefined;

nav.innerHTML = `
  <header><button type="button" id="menue" aria-expanded="false">Inhalt</button><strong>Regelungstechnik-Labor</strong></header>
  <ol id="inhalt">${KAPITEL.map((k) => `<li><details name="kapitel"><summary>${k.titel}</summary><ul>${
    k.versuche.map((v) => `<li><a href="#${v.id}">${v.titel}</a></li>`).join("")}</ul></details></li>`).join("")}</ol>
  <footer><button type="button" id="zurueck">Zurück</button><button type="button" id="weiter">Weiter</button>
  <button type="button" id="text" aria-pressed="false">Nur Versuch</button></footer>`;

const menue = document.getElementById("menue")!;
const klappen = (auf: boolean) => { nav.classList.toggle("auf", auf); menue.setAttribute("aria-expanded", String(auf)); };
menue.addEventListener("click", () => klappen(!nav.classList.contains("auf")));

function baue(v: Versuch): { el: HTMLElement; buehne: Buehne } {
  const el = document.createElement("article");
  el.innerHTML = `<section class="text"><h1>${v.titel}</h1>${setze(v.text)}
    <div class="aufgaben"><h2>Ausprobieren</h2><ol>${v.aufgaben.map((a) => `<li>${indizes(a)}</li>`).join("")}</ol></div></section>`;
  const buehne = new Buehne();
  el.append(buehne.el);
  seite.append(el);
  v.bau(buehne);
  return { el, buehne };
}

function zeige(): void {
  const v = alle.find((q) => q.id === location.hash.slice(1)) ?? alle[0]!;
  offen?.buehne.stopp();
  if (offen) offen.el.hidden = true;
  offen = fertig.get(v.id);
  if (!offen) fertig.set(v.id, (offen = baue(v)));
  offen.el.hidden = false;
  offen.buehne.start();
  document.title = `${v.titel} – Regelungstechnik-Labor`;
  for (const a of nav.querySelectorAll("a")) {
    const hier = a.hash === `#${v.id}`;
    if (hier) { a.setAttribute("aria-current", "page"); a.closest("details")!.open = true; a.scrollIntoView({ block: "nearest" }); }
    else a.removeAttribute("aria-current");
  }
  const i = alle.indexOf(v);
  for (const [id, j] of [["zurueck", i - 1], ["weiter", i + 1]] as const) {
    const k = document.getElementById(id) as HTMLButtonElement;
    k.disabled = !alle[j];
    k.onclick = () => { location.hash = alle[j]!.id; };
  }
  klappen(false);
  window.scrollTo(0, 0);
}

const text = document.getElementById("text")!;
text.addEventListener("click", () => {
  const an = document.body.classList.toggle("ohne-text");
  text.setAttribute("aria-pressed", String(an));
});
window.addEventListener("hashchange", zeige);
zeige();
