// 記事ページ（articles.html）：「ヤマフィットの記事」と「ブランドの記事」の切り替え。ブランドの記事は data/news.json（自動更新）を、開いたときに読む
const escN = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const normN = (s) => String(s).normalize("NFKC").toLowerCase();

function agoN(iso) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
  if (m < 60) return `${m || 1}分前`;
  if (m < 1440) return `${Math.floor(m / 60)}時間前`;
  const d = new Date(iso);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}
const row = (n) => `<a class="news-item" href="${escN(n.url)}" target="_blank" rel="noopener">
  <span class="news-meta"><span class="news-brand">${escN(n.brands.join("・"))}</span><span>${escN(n.source || "")}</span><span>${agoN(n.date)}</span></span>
  <span class="news-title">${escN(n.title)}</span></a>`;

document.addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id), sw = $("a-sw"); if (!sw) return;
  const par = new URLSearchParams(location.search), panes = { "": $("pane-yf"), brand: $("pane-brand") };
  const q = $("q"), chips = $("brand-chips"), list = $("news-list");
  let tab = par.get("t") === "brand" ? "brand" : "", brand = "", items = null, n = 20;
  q.value = par.get("q") || "";

  const render = () => {
    if (!items) return;
    const words = normN(q.value).split(/\s+/).filter(Boolean);
    const hit = items.filter((x) => (!brand || x.brands.includes(brand)) && words.every((w) => normN(x.title + " " + x.brands.join(" ") + " " + (x.source || "")).includes(w)));
    $("news-count").textContent = `${hit.length}件`;
    list.innerHTML = hit.length ? hit.slice(0, n).map(row).join("") + (hit.length > n ? `<button class="more-btn" type="button">もっと見る（残り${hit.length - n}件）</button>` : "") : '<div class="empty">合う記事がありません。キーワードかブランドを変えてみてください。</div>';
  };
  let loading;
  const load = () => (loading ||= fetch("data/news.json", { cache: "no-cache" }).then((r) => r.json()).then((d) => {
    items = d.items; const c = {}; items.forEach((x) => x.brands.forEach((b) => { c[b] = (c[b] || 0) + 1; }));
    chips.innerHTML = ["", ...Object.keys(c).sort((a, b) => c[b] - c[a])].map((b) => `<button class="cat" type="button" data-b="${escN(b)}"${b ? "" : ' aria-current="page"'}>${escN(b || "すべて")}</button>`).join("");
    $("news-updated").textContent = `${new Date(d.updated).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" })} 更新`;
    render();
  }).catch(() => { loading = null; list.innerHTML = '<div class="empty">記事を読み込めませんでした。時間をおいて、もう一度開いてください。</div>'; }));

  const show = () => {
    for (const k in panes) panes[k].hidden = k !== tab;
    sw.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.t === tab));
    if (tab) load();
  };
  // 選んだほうは URL に残す（戻る・共有で同じほうが開く）
  const save = () => history.replaceState(null, "", "articles.html" + (tab ? "?t=brand" + (q.value ? "&q=" + encodeURIComponent(q.value) : "") : ""));
  sw.addEventListener("click", (e) => {
    const b = e.target.closest("[data-t]"); if (!b || b.dataset.t === tab) return;
    tab = b.dataset.t; show(); save();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) panes[tab].animate([{ opacity: .2, transform: `translate3d(${tab ? 16 : -16}px,0,0)` }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.22,.9,.24,1)" });
  });
  q.addEventListener("input", () => { n = 20; render(); });
  q.addEventListener("change", save);
  $("search-form").addEventListener("submit", (e) => { e.preventDefault(); q.blur(); render(); save(); });
  chips.addEventListener("click", (e) => { const c = e.target.closest("[data-b]"); if (!c) return; brand = c.dataset.b; n = 20; chips.querySelectorAll("button").forEach((x) => (x === c ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"))); render(); });
  list.addEventListener("click", (e) => { if (e.target.closest(".more-btn")) { n += 20; render(); } });
  show();
});
