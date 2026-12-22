// 記事：本文中の商品カード（商品マスターの最新データ）を表示する。ホームの一覧は tools/build-articles.mjs が HTML に書く
const escA = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

document.addEventListener("DOMContentLoaded", async () => {
  // 商品カード
  const lists = document.querySelectorAll(".prod-list[data-products]");
  if (lists.length) {
    // 載っている商品の分だけ読む（shop.js の loadOne と同じ小さいデータ）
    const ids = [...new Set([...lists].flatMap((el) => el.dataset.products.split(",")))];
    const byId = Object.fromEntries((await Promise.all(ids.map((id) => fetch(`${SITE_BASE}data/item/${encodeURIComponent(id)}.json`, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null)))).filter(Boolean).map((p) => [p.id, p]));
    if (ids.some((id) => !byId[id])) try { (await (await fetch(SITE_BASE + "data/products.json", { cache: "no-cache" })).json()).products.forEach((p) => { byId[p.id] ||= p; }); } catch {}
    lists.forEach((el) => {
      el.innerHTML = el.dataset.products.split(",").map((id) => byId[id]).filter(Boolean).map((p) => {
        const meta = [p.weight_g ? `重量 ${p.weight_g.toLocaleString()}g` : "", p.capacity_l ? `容量 ${p.capacity_l}L` : ""].filter(Boolean).join("・");
        const checked = ((p.offers || []).find((o) => o.checked_at) || {}).checked_at;
        return `<a class="prod-card" href="#" data-product="${escA(p.id)}">
          ${el.dataset.noimg !== undefined ? "" : p.ai_image ? `<span class="prod-img"><img src="${SITE_BASE}${escA(thumbOf(p.ai_image, true))}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${SITE_BASE}${escA(p.ai_image)}'"></span>` : `<span class="prod-img"><span class="noimg">${catIcon(p)}</span></span>`}
          <span class="eyebrow">${escA(p.brand)}</span><b>${escA(p.name)}</b>
          ${/^[\d,.]+g$/.test(tidySpec(p.spec)) ? "" : `<span class="spec">${escA(tidySpec(p.spec))}</span>`}
          <span class="price-row">${p.price ? `<span class="price-tag">¥${p.price.toLocaleString()}<small>（税込）</small></span>` : '<span class="sub">価格：不明</span>'}${meta ? `<span class="spec-mini">${escA(meta)}</span>` : ""}</span>
          <span class="cta-pill">購入先を見る</span>${checked ? `<span class="prod-cta"><small>価格は公式の記載（${escA(checked)} 確認）</small></span>` : ""}</a>`;
      }).join("") || '<p class="sub">商品情報を読み込めませんでした。</p>';
    });
  }
});
