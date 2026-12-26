// 商品をクリック → 購入先（Amazon / 楽天市場 / Yahoo!ショッピング）の選択シートを出す
// アフィリエイトURLは data/products.json の affiliate に入れる。GA4が有効なら、クリックをイベントとして記録する。
const SHOPS = [["amazon", "Amazon"], ["rakuten", "楽天市場"], ["yahoo", "Yahoo!ショッピング"]];
const escS = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const track = (name, params) => { try { if (window.gtag) window.gtag("event", name, params); } catch {} };

// A8.netの画面で発行したリンク（data/a8-issued.json。キーは「店|飛び先」）。商品データと一緒に読み、ボタンを作る前にそろえる
let A8_ISSUED = {};
let a8Promise = null;
const loadA8 = () => (a8Promise ||= fetch(SITE_BASE + "data/a8-issued.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : {})).then((d) => { A8_ISSUED = (d && d.links) || {}; }).catch(() => {}));

let productsPromise = null;
const loadProducts = () => (productsPromise ||= Promise.all([fetch(SITE_BASE + "data/products.json", { cache: "no-cache" }).then((r) => r.json()), loadA8()]).then(([d]) => d.products));

// 1商品だけ必要なときは小さいデータを読む。無ければ全部入りから探す
const oneCache = {};
const loadOne = (id) => (oneCache[id] ||= Promise.all([productsPromise ? productsPromise.then((a) => a.find((x) => x.id === id)) : fetch(`${SITE_BASE}data/item/${encodeURIComponent(id)}.json`, { cache: "no-cache" }).then((r) => { if (!r.ok) throw 0; return r.json(); }).catch(() => loadProducts().then((a) => a.find((x) => x.id === id))), loadA8()]).then(([p]) => p));

let overlay = null, lastFocus = null;
function close() { if (!overlay) return; overlay.hidden = true; document.body.style.overflow = ""; if (lastFocus) lastFocus.focus(); }

const SHOP_LABEL = { official: "公式サイト", amazon: "Amazon", rakuten: "楽天市場", yahoo: "Yahoo!ショッピング", himaraya: "ヒマラヤ", alpen: "アルペン" };
const SHOP_ORDER = { amazon: 0, rakuten: 1, yahoo: 2, himaraya: 3, alpen: 4, official: 5 };
const arrowS = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';
// 写真：今週の7選で作ったAIの写真（ai_image）を優先。無ければ image（楽天市場の販売ページの画像。tools/fetch-rakuten-images.mjs が探す）
const imgSrc = (p) => (p.ai_image ? SITE_BASE + thumbOf(p.ai_image, true) : p.image || "");
const imgTag = (p, cls) => imgSrc(p) ? `<img class="thumb ${cls || ""}" src="${escS(imgSrc(p))}" alt="${escS(p.brand + " " + p.name)}" loading="lazy" referrerpolicy="no-referrer" data-full="${p.ai_image ? escS(SITE_BASE + p.ai_image) : ""}" onerror="if(this.dataset.full){this.src=this.dataset.full;this.dataset.full=''}else noPhoto(this,'${escS(p.icon || "")}')">` : "";
const imgOrNone = (p, cls) => imgTag(p, cls) || `<div class="noimg">${catIcon(p)}</div>`;

// 購入先の並び：在庫あり → 未確認 → 在庫なし。同じ状態なら Amazon・楽天・Yahoo!・公式の順
function rankOffers(p) {
  const state = (o) => (o.in_stock === true ? 0 : o.in_stock === null || o.in_stock === undefined ? 1 : 2);
  const offers = (p.offers && p.offers.length ? p.offers : SHOPS.map(([k]) => ({ shop: k, url: "", affiliate_url: (p.affiliate || {})[k] || "", in_stock: null })))
    .filter((o) => o.url || o.affiliate_url);
  // 楽天：全商品に「楽天市場で検索」のアフィリエイトリンクを付ける（SITE.rakutenLink が入っているときだけ）
  // 楽天：画像を探したときに見つかった販売ページがあれば、検索ではなくその商品ページへ
  if (SITE.rakutenLink && p.rakuten_url && !offers.some((o) => o.shop === "rakuten" && o.affiliate_url)) {
    offers.push({ shop: "rakuten", url: p.rakuten_url, affiliate_url: SITE.rakutenLink(p.rakuten_url), in_stock: null });
  }
  if (SITE.rakutenLink && !offers.some((o) => o.shop === "rakuten" && o.affiliate_url)) {
    const q = encodeURIComponent(`${p.brand} ${p.name}`.replace(/\s*(Men's|Women's|ウィメンズ|メンズ|レディース|ユニセックス)\s*/g, " ").trim());
    const dest = `https://search.rakuten.co.jp/search/mall/${q}/`;
    offers.push({ shop: "rakuten", url: dest, affiliate_url: SITE.rakutenLink(dest), in_stock: null });
  }
  // ヒマラヤ・アルペン：その商品名で各公式通販を検索するアフィリエイトリンク（A8.net経由）
  const kw = `${p.brand} ${p.name}`.replace(/\s*(Men's|Women's|ウィメンズ|メンズ|レディース|ユニセックス)\s*/g, " ").trim();
  if (SITE.himarayaLink && !offers.some((o) => o.shop === "himaraya")) {
    const dest = "https://www.himaraya.co.jp/search?q=" + encodeURIComponent(kw).replace(/%20/g, "+");
    offers.push({ shop: "himaraya", url: dest, affiliate_url: SITE.himarayaLink(dest), in_stock: null });
  }
  if (SITE.alpenLink && !offers.some((o) => o.shop === "alpen")) {
    const dest = "https://store.alpen-group.jp/Form/Product/ProductList.aspx?swrd=" + encodeURIComponent(kw).replace(/%20/g, "+");
    offers.push({ shop: "alpen", url: dest, affiliate_url: SITE.alpenLink(dest), in_stock: null });
  }
  // A8の画面で発行したリンクがある店は、そのリンクと計測画像をそのまま使う（同じ店・同じ飛び先のときだけ）
  for (const o of offers) {
    const a8 = A8_ISSUED[`${o.shop}|${o.url}`];
    if (a8 && a8.href) { o.affiliate_url = a8.href; o.a8_img = a8.img || ""; o.a8_issued = true; }
  }
  // その店に置いていない商品は、ボタンを出さない（data/hide-shops.json）
  return offers.filter((o) => !(p.hide_shops || []).includes(o.shop)).sort((a, b) => state(a) - state(b) || (SHOP_ORDER[a.shop] ?? 9) - (SHOP_ORDER[b.shop] ?? 9));
}

// 購入先ボタン（シートと商品ページで共通）。在庫あり → 未確認 → 在庫なし の順
// A8の表示計測（1px画像）。A8経由のリンクのときだけ付ける
const a8Pixel = (o) => {
  const src = o.a8_issued ? o.a8_img : (SITE.a8Pixel || {})[o.shop];
  return src && /a8\.net/.test(o.affiliate_url || "") ? `<img src="${escS(src)}" width="1" height="1" alt="" style="position:absolute;width:1px;height:1px;border:0;opacity:0;pointer-events:none">` : "";
};
// いちばん上に大きいボタン（広告リンクのうち、商品ページへ直接行けるもの → 楽天）、その下に残りの店を小さく並べる
const isSearch = (o) => /search\.rakuten|\/search\?|ProductList\.aspx/.test(decodeURIComponent(o.url || ""));
function offerButtons(p) {
  const id = p.id;
  const offers = rankOffers(p);
  const anyStock = offers.some((o) => o.in_stock !== false);
  const direct = (o) => o.affiliate_url && o.in_stock !== false;
  const main = offers.find((o) => direct(o) && o.in_stock === true) || offers.find((o) => direct(o) && !isSearch(o)) || offers.find((o) => o.shop === "rakuten") || offers[0];
  const one = (o, big) => {
    const label = SHOP_LABEL[o.shop] || o.shop, note = o.in_stock === true ? '<small class="stock stock-ok">在庫あり</small>' : o.in_stock === false ? "<small>在庫なし</small>" : "";
    return `<a class="shop-btn${big ? " shop-btn--main" : ""}${o.in_stock === false ? " is-out" : ""}" href="${escS(o.affiliate_url || o.url)}" target="_blank" rel="${o.a8_issued ? "nofollow " : ""}${o.affiliate_url ? "sponsored " : ""}noopener" data-shop="${o.shop}" data-item="${escS(id)}"><span>${big ? `${label}で${isSearch(o) ? "さがす" : "見る"}` : label}</span>${note}${big ? arrowS : ""}</a>${a8Pixel(o)}`;
  };
  const rest = offers.filter((o) => o !== main);
  const buttons = main ? `${one(main, true)}${rest.length ? `<div class="shop-more"><span class="sub">ほかの店</span><div>${rest.map((o) => one(o)).join("")}</div></div>` : ""}` : '<span class="shop-btn is-off"><span>購入先</span><small>未設定</small></span>';
  return { offers, anyStock, buttons };
}

// 「迷ったら、この3つ」のカード（ホームと種類のページで共通）
const pickCard = ({ label, why, p }) => `<article class="pick"><a class="pick-a" href="${SITE_BASE}products/${escS(p.id)}.html"><span class="pick-img">${imgOrNone(p)}</span><span class="pick-t"><span class="pick-l">${escS(label)}</span><small>${escS(p.brand)}</small><b>${escS(p.name)}</b><span class="facts">${keyFacts(p).map((x) => `<i>${escS(x)}</i>`).join("")}</span><span class="price-tag">¥${p.price.toLocaleString()}<small>税込</small></span></span></a><p>${escS(why)}</p><div class="pick-b"><button class="btn" type="button" data-product="${escS(p.id)}">購入先を見る</button><a href="${SITE_BASE}products/${escS(p.id)}.html">くわしく</a></div></article>`;
// メンズ／ウィメンズ。選んだものは次のページでも使う
const PICKG = { get() { try { return localStorage.getItem("yf-g") === "w" ? "w" : "m"; } catch { return "m"; } }, set(v) { try { localStorage.setItem("yf-g", v); } catch {} } };

async function openSheet(id, trigger) {
  const p = await loadOne(id).catch(() => null);
  if (!p) return;
  track("select_item", { item_id: id, item_name: `${p.brand} ${p.name}`, item_category: p.category });
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.className = "sheet-overlay";
    overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !overlay.hidden) close(); });
    document.body.appendChild(overlay);
  }
  const { offers, anyStock, buttons } = offerButtons(p);
  // どこにも在庫がないときは、同じカテゴリの代わりの商品を出す
  const alts = anyStock ? [] : (await loadProducts().catch(() => [])).filter((x) => x.category === p.category && x.id !== id && (x.offers || []).some((o) => o.in_stock !== false)).slice(0, 2);
  const altHtml = alts.length ? `<div class="sheet-alt"><h3>在庫のある、近い商品</h3>${alts.map((a) => `<a class="res-item" href="#" data-product="${escS(a.id)}"><div class="res-row">${imgOrNone(a, "thumb--sm")}<span class="res-text"><b>${escS(a.brand)} ${escS(a.name)}</b><span class="spec">${escS(a.spec)}</span></span></div></a>`).join("")}</div>` : "";
  const checked = (offers.find((o) => o.checked_at) || {}).checked_at || "不明";
  const outMsg = anyStock ? "" : '<p class="news-note" style="color: var(--accent)">いま確認できた販売先では、在庫がありません。入荷は公式サイトでご確認ください。</p>';
  overlay.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="購入先を選ぶ">
    <div class="sheet-head"><b>購入先を選ぶ</b><button class="icon-btn" type="button" aria-label="閉じる"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <a class="sheet-top" href="${SITE_BASE}products/${escS(id)}.html">${imgOrNone(p)}<span class="sheet-item"><small>${escS(p.brand)}</small><b>${escS(p.name)}</b><span class="facts">${keyFacts(p).map((x) => `<i>${escS(x)}</i>`).join("")}</span>${p.price ? `<span class="price-tag">¥${p.price.toLocaleString()}<small>税込</small></span>` : ""}</span></a>
    ${outMsg}<div class="sheet-shops">${buttons}</div>${p.ai_article ? `<a class="sheet-detail" href="${SITE_BASE}articles/${escS(p.ai_article)}.html">この商品の紹介記事を読む</a>` : ""}<a class="sheet-detail" href="${SITE_BASE}products/${escS(id)}.html">良いところ・気をつけたいところを見る</a>${altHtml}
    <p class="news-note"><span class="pr-badge">PR</span> アフィリエイトリンクを含みます。価格・在庫は確認時点（${checked}）の情報で、変わることがあります。商品の画像・仕様は各公式サイトの記載にもとづきます。</p></div>`;
  overlay.querySelector(".icon-btn").addEventListener("click", close);
  lastFocus = trigger || null;
  overlay.hidden = false;
  document.body.style.overflow = "hidden";
  overlay.querySelector(".icon-btn").focus();
}

document.addEventListener("click", (e) => {
  const trigger = e.target.closest("[data-product]");
  if (trigger && !(e.metaKey || e.ctrlKey || e.shiftKey)) { e.preventDefault(); openSheet(trigger.dataset.product, trigger); return; }
  const shop = e.target.closest("a[data-shop]");
  if (shop && shop.getAttribute("href") !== "#") track("affiliate_click", { item_id: shop.dataset.item || "", shop: shop.dataset.shop, entry: window.yfEntry ? window.yfEntry() : "other", page: location.pathname });
  if (shop && shop.getAttribute("href") === "#") e.preventDefault();
});

// 記事：導入のすぐ後と、最後の商品欄に、購入先ボタンをそのまま並べる（1回押せば各ショップへ）
document.addEventListener("DOMContentLoaded", async () => {
  const boxes = document.querySelectorAll(".buy-inline[data-pid]");
  if (!boxes.length) return;
  boxes.forEach(async (box) => {
    const p = await loadOne(box.dataset.pid).catch(() => null);
    if (!p) return;
    const { buttons } = offerButtons(p);
    box.innerHTML = `<div class="buy-list">${buttons}</div><p class="news-note"><span class="pr-badge">PR</span> アフィリエイトリンクを含みます。価格・在庫は各ショップでご確認ください。</p>`;
  });
});

// 商品ページ：購入先ボタンと Instagram への導線
document.addEventListener("DOMContentLoaded", async () => {
  const buy = document.getElementById("buy");
  if (!buy) return;
  const p = await loadOne(buy.dataset.pid).catch(() => null);
  if (!p) { buy.innerHTML = '<p class="sub">購入先を読み込めませんでした。</p>'; return; }
  const { anyStock, buttons } = offerButtons(p);
  const checked = ((p.offers || []).find((o) => o.checked_at) || {}).checked_at || "不明";
  buy.innerHTML = `${anyStock ? "" : '<p class="news-note" style="color: var(--accent)">いま確認できた販売先では、在庫がありません。入荷は公式サイトでご確認ください。</p>'}<div class="buy-list">${buttons}</div>
    <p class="news-note"><span class="pr-badge">PR</span> アフィリエイトリンクを含みます。価格・在庫は確認時点（${checked}）の情報で、変わることがあります。</p>`;
  const insta = document.getElementById("insta");
  if (insta && SITE.instagramUrl) insta.innerHTML = `<a class="shop-btn" href="${escS(SITE.instagramUrl)}" target="_blank" rel="noopener"><span>Instagramでも紹介しています</span>${arrowS}</a>`;
});
