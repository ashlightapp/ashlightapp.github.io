// The side list. Without this script, every part is simply shown below the other.
const tabs = [...document.querySelectorAll('[role="tab"]')];
const pane = (tab) => document.getElementById(tab.getAttribute("aria-controls"));
const pick = (tab, focus) => {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    pane(t).classList.toggle("on", on);
  }
  if (focus) tab.focus();
};
document.documentElement.classList.add("js");
pick(tabs[0]);
tabs.forEach((tab, i) => {
  tab.addEventListener("click", () => pick(tab));
  tab.addEventListener("keydown", (e) => {
    const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(tabs[(to + tabs.length) % tabs.length], true);
  });
});

// Prices come from the shop itself, so this page can never show an old one. Until it opens, the page says so.
const SHOP = location.hostname === "127.0.0.1" ? "http://127.0.0.1:8093" : "https://app-804a9dc99f9869a8.up.railway.app";
fetch(SHOP + "/shop").then((r) => (r.ok ? r.json() : null)).then((shop) => {
  if (!shop?.open) return;
  for (const p of shop.prices) {
    const tile = document.querySelector(`[data-plan="${CSS.escape(p.id)}"]`);
    if (!tile) continue;
    tile.querySelector(".price").textContent = p.price;
    tile.append(Object.assign(document.createElement("a"), { href: `${SHOP}/buy?plan=${encodeURIComponent(p.id)}`, textContent: "Get it" }));
  }
  document.querySelector(".buy strong").textContent = shop.prices[0]?.price ?? "Plans";
  const note = document.getElementById("planNote");
  note.textContent = note.textContent.replace("Not on sale yet. ", "Payment is handled by Stripe. ");
}).catch(() => {});
