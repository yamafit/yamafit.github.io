// ホームのアイテム検索：data/products.json から探す（カテゴリ名・仕様・ブランド・商品名など）
const KEYWORDS = {
  boots: ["登山靴", "靴", "シューズ", "ブーツ", "トレッキングシューズ", "ミッドカット", "ローカット"],
  poles: ["トレッキングポール", "ポール", "ストック", "杖"],
  rain: ["レインウェア", "レインジャケット", "レインパンツ", "雨具", "カッパ", "ゴアテックス"],
  wear: ["ウェア", "ジャケット", "フリース", "ダウン", "シャツ", "インナー"],
  tent: ["テント", "テント泊", "シェルター", "タープ"],
  pants: ["パンツ", "トレッキングパンツ", "ズボン", "ショーツ", "タイツ"],
  pack: ["ザック", "リュック", "バックパック", "バッグ"],
};
const LABEL = { boots: "登山靴", poles: "トレッキングポール", pack: "ザック", pants: "パンツ", rain: "レインウェア", wear: "ウェア", tent: "テント" };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const norm = (s) => String(s).normalize("NFKC").toLowerCase();

document.addEventListener("DOMContentLoaded", async () => {
  const form = document.getElementById("item-search");
  if (!form) return;
  const input = document.getElementById("item-q");
  const box = document.getElementById("item-results");
  let products = [], loaded = null;
  const loadItems = () => (loaded ||= fetch("data/find.json", { cache: "no-cache" }).then((r) => r.json()).then((d) => { products = d; }).catch(() => {}));
  input.addEventListener("focus", loadItems, { once: true });
  // スマホでは、結果が見えるように検索の箱を上へ寄せる
  input.addEventListener("focus", () => { if (innerWidth < 900) setTimeout(() => form.scrollIntoView({ behavior: "smooth", block: "start" }), 250); });

  const haystack = (p) => norm([LABEL[p.category], ...(KEYWORDS[p.category] || []), p.brand, p.name, p.t].join(" "));

  async function render() {
    if (input.value.trim()) await loadItems();
    const raw = input.value.trim();
    if (!raw) { box.hidden = true; return; }
    const words = norm(raw).split(/\s+/).filter(Boolean);
    const hit = products.filter((p) => words.every((w) => haystack(p).includes(w))).slice(0, 30);
    const rows = hit.map((p) => {
      return `<a class="res-item" href="products/${esc(p.id)}.html" data-product="${esc(p.id)}"><div class="res-row">${imgOrNone(p)}<span class="res-text">
        <span class="eyebrow">${LABEL[p.category]}</span>
        <b>${esc(p.brand)} ${esc(p.name)}</b>
        <span class="spec">${keyFacts(p).map(esc).join("　")}</span>${p.price ? `<span class="price-tag" style="font-size:17px">¥${p.price.toLocaleString()}</span>` : ""}</span></div></a>`;
    }).join("");
    box.innerHTML = `<div class="res-head"><span>「${esc(raw)}」のアイテム ${hit.length}件</span><button type="button" id="res-close">閉じる</button></div>
      ${rows || '<div class="empty" style="padding: 12px 0">見つかりませんでした。「登山靴」「ザック」「ポール」などで探してみてください。</div>'}
      <a class="res-more" href="articles.html?t=brand&q=${encodeURIComponent(raw)}">「${esc(raw)}」が出てくるブランドの記事を見る</a>`;
    box.hidden = false;
    document.getElementById("res-close").addEventListener("click", () => { box.hidden = true; input.value = ""; });
  }

  input.addEventListener("input", render);
  form.addEventListener("submit", (e) => { e.preventDefault(); render(); });
  document.querySelectorAll("[data-q]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault(); input.value = a.dataset.q; render(); input.focus();
  }));
});
