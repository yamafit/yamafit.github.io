// 使い方: node tools/build-product-pages.mjs   data/master/*.json → products/<id>.html（商品詳細ページ）
// 構成：基本情報／主な特徴／メーカー公表の仕様／ヤマフィットの評価（メリット・デメリット・向いている人・向いていない人・購入前の注意点）／参考情報源／購入先
// 購入リンク（楽天など）は js/shop.js が表示時に作る。URLが未確認のものは作らない。
import { iconOf } from "./icon-of.mjs";
import fs from "node:fs";
import { SITE_URL, esc, head, chrome, thumb } from "./shell.mjs";
import { ARTICLES } from "../content/articles.mjs";

export const CAT_LABEL = { boots: "シューズ（登山靴）", pack: "ザック", rain: "アウター（レインウェア）", wear: "アウター（ウェア）", pants: "パンツ", poles: "ポール", tent: "テント" };
const SEASON = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" };
const USES = { low: "低山", mid: "中級山岳", hut: "山小屋泊", tent: "テント泊", winter: "冬山", town: "街歩き" };
const GENDER = { mens: "メンズ", womens: "ウィメンズ", unisex: "ユニセックス" };
const CONCERN = { knee: "膝への負担", cold: "寒さ", sweat: "蒸れ", light: "軽さ", budget: "価格" };

const masters = fs.readdirSync("data/master").filter((f) => f.endsWith(".json")).flatMap((f) => JSON.parse(fs.readFileSync(`data/master/${f}`, "utf8").replace(/\uFFFDu/g, "㎡")).products);
const dateOf = (p) => ((p.offers || []).find((o) => o.checked_at) || {}).checked_at || (p.sources && p.sources[0] && p.sources[0].checked_at) || "不明";
const host = (u) => { try { return new URL(u).hostname; } catch { return u; } };
const li = (a, v) => (a && a.length ? `<ul class="article-list${v ? " article-list--" + v : ""}">${a.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "");
const row = (k, v) => (v === null || v === undefined || v === "" ? "" : `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`);
const unknown = (v) => (v === null || v === undefined || v === "" ? "不明（公式ページに記載なし）" : v);

fs.mkdirSync("products", { recursive: true });
for (const f of fs.readdirSync("products")) if (f.endsWith(".html")) fs.unlinkSync(`products/${f}`);
// 今週の7選で作った写真（AI生成）。build-products.mjs が data/product-images.json に記録する（記事が入れ替わっても残す）
const RKI = fs.existsSync("data/rakuten-images.json") ? JSON.parse(fs.readFileSync("data/rakuten-images.json", "utf8")) : {}; // 楽天の販売ページの画像（AIの写真が無い商品だけ使う）
const IMGS = fs.existsSync("data/product-images.json") ? JSON.parse(fs.readFileSync("data/product-images.json", "utf8")) : {};

const articlesOf = (p) => ARTICLES.filter((a) => a.products.some((id) => { const q = masters.find((m) => m.id === id); return q && q.category === p.category; })).slice(0, 3);
const ids = [];
// 同じ種類の中での位置：山の形＝その重さ（価格）の商品がいくつあるか、旗＝この商品
const KIND = { boots: "登山靴", pack: "ザック", rain: "レインウェア", wear: "ウェア", pants: "パンツ", poles: "ポール", tent: "テント" };
const ridge = (vals, v) => {
  const s = [...vals].sort((a, b) => a - b), n = s.length, lo = s[Math.floor(n * .02)], hi = Math.max(s[Math.ceil(n * .97) - 1], lo * 1.2), W = 360, H = 92, K = 45, bw = (hi - lo) / 9;
  const at = (x) => s.reduce((t, q) => t + Math.exp(-(((q - x) / bw) ** 2) * 1.6), 0);
  const ys = Array.from({ length: K + 1 }, (_, i) => at(lo + (hi - lo) * i / K)), mx = Math.max(...ys);
  const pt = ys.map((y, i) => [Math.round(W * i / K), Math.round(H - y / mx * 62)]);
  const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo))), px = Math.round(W * t), py = Math.round(H - at(lo + (hi - lo) * t) / mx * 62), dir = px > W - 34 ? -1 : 1;
  const line = pt.map((q) => q.join(" ")).join("L");
  return { svg: `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="yama-f" d="M0 ${H}L${line}L${W} ${H}Z"/><path class="yama-l" d="M${line}"/><g class="hata" transform="translate(${px} ${py})"><path d="M0 0V-28" stroke="#17305C" stroke-width="2"/><path d="M0 -29H${26 * dir}L${19 * dir} -21.5L${26 * dir} -14H0Z" fill="#FFC61A" stroke="#17305C" stroke-width="1.5" stroke-linejoin="round"/></g></svg>`, lo, hi };
};
const ichi = (p) => {
  const one = (get, unit, less, more, ask) => {
    const v = get(p); if (!v) return "";
    let peers = masters.filter((q) => q.category === p.category && get(q)), name = KIND[p.category];
    // ザックは、容量が近いものどうしで比べる
    if (p.category === "pack" && p.capacity_l) { const near = peers.filter((q) => q.capacity_l && Math.abs(q.capacity_l - p.capacity_l) <= Math.max(5, p.capacity_l * .25)); if (near.length >= 12) { peers = near; name = `${p.capacity_l}L前後のザック`; } }
    if (peers.length < 12) return "";
    const vals = peers.map(get), r = vals.filter((x) => x < v).length + 1, n = vals.length, g = ridge(vals, v), light = r <= n / 2;
    return `<div class="ichi-one"><p>${esc(name)}${n}点のうち、${light ? less : more}ほうから<b>${light ? r : n - vals.filter((x) => x <= v).length + 1}</b>番目</p>${g.svg}<div class="ichi-ax"><span>${less} ${unit(g.lo)}</span><span>${unit(g.hi)} ${more}</span></div></div>`;
  };
  const a = one((q) => q.weight_g, (x) => `${x.toLocaleString()}g`, "軽い", "重い"), b = one((q) => q.price, (x) => `¥${x.toLocaleString()}`, "価格が低い", "価格が高い");
  return a || b ? `<section><h2 class="article-h2">同じ種類の中での位置</h2><div class="ichi${a && b ? " ichi--2" : ""}">${a}${b}</div><p class="sub" style="margin-top: 10px">山が高いところほど、その重さ・価格の商品がたくさんあります。旗がこの商品です。このサイトに載せている商品の中での順番です。</p></section>` : "";
};
for (const p of masters) {
  const e = p.evaluation || {};
  const checked = dateOf(p);
  const title = `${p.brand} ${p.name}`;
  const desc = `${title}の価格・重量・素材などの公式記載と、メリット・デメリット、向いている人・向いていない人をまとめました（${checked} 確認）。`;
  const same = masters.filter((q) => q.id !== p.id && q.category === p.category && q.brand === p.brand).sort((a, b) => (IMGS[b.id] ? 1 : 0) - (IMGS[a.id] ? 1 : 0)).slice(0, 4);
  const peers = masters.filter((q) => q.id !== p.id && q.category === p.category && q.brand !== p.brand).sort((a, b) => (IMGS[b.id] ? 1 : 0) - (IMGS[a.id] ? 1 : 0) || Math.abs((a.price || 1e9) - (p.price || 0)) - Math.abs((b.price || 1e9) - (p.price || 0))).slice(0, 4);
  const stock = (p.offers || []).some((o) => o.in_stock === true) ? "公式ストアで在庫ありと確認できました" : (p.offers || []).some((o) => o.in_stock === false) ? "確認時点で在庫なしでした" : "在庫は確認できていません";
  const notes = [
    e.fit && !/^不明/.test(e.fit) ? `サイズ感：${e.fit}` : null,
    p.size_note ? `サイズ：${p.size_note}` : null,
    `価格・在庫・仕様は変わります。${checked} 時点の確認内容で、${stock}。購入前に各販売サイトで最新情報をご確認ください。`,
    ...(e.cons || []).filter((c) => !/^不明/.test(c)).map((c) => `デメリットの再掲：${c}`).slice(0, 0),
    "山行の前には、最新の気象とルートの状況を必ずご確認ください。",
  ].filter(Boolean);
  const cs = (e.concerns || []).map((c) => CONCERN[c]).filter(Boolean);
  const rel = (list) => list.map((q) => `<a class="prod-card" href="${q.id}.html">${IMGS[q.id] && fs.existsSync(IMGS[q.id].image) ? `<span class="prod-img"><img src="../${esc(thumb(IMGS[q.id].image, true))}" alt="" width="400" height="300" loading="lazy"></span>` : `<span class="prod-img"><span class="noimg"><img class="ic" src="../img/icon/${iconOf(q)}.svg" alt="" width="120" height="120" loading="lazy"></span></span>`}<span class="eyebrow">${esc(q.brand)}</span><b>${esc(q.name)}</b><span class="prod-meta">${q.price ? `¥${q.price.toLocaleString()}（税込）` : "価格：不明"}</span></a>`).join("");
  const ld = `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "Product", name: title, brand: { "@type": "Brand", name: p.brand }, description: e.summary || desc })}</script>\n`;
  const c = chrome("../");
  fs.writeFileSync(`products/${p.id}.html`, `${head(title, desc, `/products/${p.id}.html`, ld)}
${c.top}
<main class="doc doc--wide doc--product">
  <div class="crumb"><a href="../index.html">ホーム</a> ／ <a href="../category.html?c=${p.category}">${esc(KIND[p.category] || p.category)}</a> ／ <a href="../categories.html?b=${encodeURIComponent(p.brand)}">${esc(p.brand)}</a></div>
  <div class="p-top${IMGS[p.id] && fs.existsSync(IMGS[p.id].image) || RKI[p.id] && RKI[p.id].image ? "" : " p-top--ic"}">
    ${IMGS[p.id] && fs.existsSync(IMGS[p.id].image) ? `<figure class="a-fig">
      <img src="../${esc(IMGS[p.id].image)}" alt="${esc(p.brand + " " + p.name)}の特徴をまとめたイメージ画像（AI生成）" width="${IMGS[p.id].w}" height="${IMGS[p.id].h}" loading="eager" fetchpriority="high" data-vt>
      <figcaption>画像はAIで作成したイメージです。実際の商品とは細部が異なる場合があります。${IMGS[p.id].article ? `<br><a href="../articles/${esc(IMGS[p.id].article)}.html">この商品の紹介記事を読む</a>` : ""}</figcaption>
    </figure>` : RKI[p.id] && RKI[p.id].image ? `<figure class="a-fig">
      <img src="${esc(RKI[p.id].image)}" alt="${esc(p.brand + " " + p.name)}" width="400" height="400" loading="eager" referrerpolicy="no-referrer" onerror="this.parentNode.remove()">
      <figcaption>画像：楽天市場の販売ページ（${esc(RKI[p.id].shop || "")}）より。色・仕様は販売ページでご確認ください。</figcaption>
    </figure>` : `<figure class="a-fig p-ic"><span class="noimg"><img class="ic" src="../img/icon/${iconOf(p)}.svg" alt="" width="120" height="120"></span><figcaption>種類を表すイラストです。実際の色や形は、購入先の写真でご確認ください。</figcaption></figure>`}
    <div class="p-info">
      <span class="p-brand">${esc(p.brand)}</span>
      <h1 class="article-title">${esc(p.name)}</h1>
      <p class="body-text">${esc(e.summary || "")}</p>
      ${p.price ? `<div class="price-big">¥${p.price.toLocaleString()}<small>税込（${checked} 確認）</small></div>` : `<p class="sub">価格は公式ページに記載がありません（${checked} 確認）</p>`}
      <div id="buy" data-pid="${esc(p.id)}"></div>
    </div>
  </div>

  ${ichi(p)}

  <div class="p-cols">
  <section>
    <h2 class="article-h2">基本情報</h2>
    <div class="table-wrap"><table class="table table--kv"><tbody>
      ${row("ブランド", p.brand)}${row("カテゴリー", CAT_LABEL[p.category] || p.category)}${row("対象", GENDER[p.gender])}
      ${row("価格", p.price ? `¥${p.price.toLocaleString()}（税込・${checked} 確認）` : "不明（公式ページに記載なし）")}
    </tbody></table></div>
  </section>

  <section>
    <h2 class="article-h2">メーカー公表の仕様</h2>
    <p class="sub" style="margin-bottom: 8px">ブランド公式ページの記載をそのまま整理しています。記載がない項目は「不明」とし、推測では書きません。</p>
    <div class="table-wrap"><table class="table table--kv"><tbody>
      ${row("重量", unknown(p.weight_g ? `${p.weight_g.toLocaleString()}g${p.weight_note ? "（" + p.weight_note + "）" : ""}` : null))}
      ${row("素材", unknown(p.material))}
      ${row("防水・撥水", unknown(p.waterproof))}
      ${p.capacity_l ? row("容量", `${p.capacity_l}L`) : ""}
      ${p.warmth ? row("保温", p.warmth) : ""}
      ${row("サイズ展開", unknown(p.size_note))}
    </tbody></table></div>
  </section>
  </div>

  <section class="p-feat">
    <h2 class="article-h2">良いところ</h2>
    ${li(e.pros && e.pros.length ? e.pros : [], "pro")}
    <p class="sub">用途・季節の目安：${esc([(e.season || []).map((s) => SEASON[s]).filter(Boolean).join("・") || "通年", (e.uses || []).map((u) => USES[u]).filter(Boolean).join("・")].filter(Boolean).join("／"))}${cs.length ? `　気になりやすい点への対応：${esc(cs.join("・"))}` : ""}</p>
  </section>

  <section>
    <h2 class="article-h2">気をつけたいところと、向き不向き</h2>
    <p class="sub" style="margin-bottom: 8px">上の公式記載をもとにヤマフィットが整理した評価です。メディアやユーザーの評価・レビューは、まだ収集していないため掲載していません。</p>
    <h3 class="article-h3">デメリット</h3>${li(e.cons, "con")}
    <div class="fit-grid" style="margin-top: 32px">
    <div class="fit fit--good"><h3 class="fit-h">向いている人</h3><ul>${(e.good_for && e.good_for.length ? e.good_for : ["不明（公式の記載から判断できません）"]).map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
    <div class="fit fit--bad"><h3 class="fit-h">向いていない人</h3><ul>${(e.not_for && e.not_for.length ? e.not_for : ["不明（公式の記載から判断できません）"]).map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
    </div>
    <h3 class="article-h3" style="margin-top: 36px">購入前の注意点</h3>${li(notes)}
  </section>

  <section>
    <h2 class="article-h2">参考情報源と確認日</h2>
    <ul class="article-list">${(p.sources || []).map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(host(s.url))}（公式ページ）</a>　<span class="mono">${esc(s.checked_at)} 確認</span></li>`).join("")}</ul>
  </section>

  <div class="notice">
    <div class="notice-head"><span class="pr-badge">PR</span><span>広告・免責について</span></div>
    <p>このページにはアフィリエイト広告が含まれます。リンク先での購入により、当サイトが報酬を受け取る場合があります。掲載順や評価は、報酬の有無や大小では決めていません。</p>
  </div>

  ${same.length ? `<section><h2 class="h-section">${esc(p.brand)}のほかの${esc(KIND[p.category])}</h2><div class="prod-list prod-list--4">${rel(same)}</div></section>` : ""}
  ${peers.length ? `<section><h2 class="h-section">ほかのブランドの${esc(KIND[p.category])}</h2><div class="prod-list prod-list--4">${rel(peers)}</div></section>` : ""}
  ${articlesOf(p).length ? `<section><h2 class="h-section">関連する記事</h2>${articlesOf(p).map((a) => `<a class="news-item" href="../articles/${a.slug}.html"><span class="news-meta"><span class="news-brand">${esc(a.category)}</span><span>${a.date}</span></span><span class="news-title">${esc(a.title)}</span></a>`).join("")}</section>` : ""}
  <div id="insta"></div>
</main>
${c.bottom}`);
  ids.push(p.id);
}
fs.writeFileSync("data/product-pages.json", JSON.stringify(ids));

// 商品一覧（products.html）に、すべての商品ページへのリンクをHTMLで直接書く（検索エンジンがたどれるように。2026-12-06）
// 画面の一覧は js が作るので、ここはブランド別に折りたたんだ一覧にする
{
  const made = new Set(ids);
  const byBrand = {};
  for (const p of masters) if (made.has(p.id)) (byBrand[p.brand] ||= []).push(p);
  const block = `<!--all-products-->
  <details class="all-products" style="margin-top: 24px">
    <summary><b>すべての商品（ブランド別・${ids.length}件）</b></summary>
    ${Object.keys(byBrand).sort((a, b) => a.localeCompare(b, "ja")).map((b) => `<h3 style="margin: 14px 0 6px; font-size: 15px">${esc(b)}</h3>
    <ul style="margin: 0; padding-left: 18px; line-height: 1.9">${byBrand[b].sort((x, y) => x.name.localeCompare(y.name, "ja")).map((p) => `<li><a href="products/${p.id}.html">${esc(p.name)}</a></li>`).join("")}</ul>`).join("\n    ")}
  </details>
  <!--/all-products-->`;
  const f = "products.html";
  let h = fs.readFileSync(f, "utf8");
  if (h.includes("<!--all-products-->")) h = h.replace(/<!--all-products-->[\s\S]*?<!--\/all-products-->/, block);
  else h = h.replace('<div id="pf-list"></div>', `<div id="pf-list"></div>\n  ${block}`);
  fs.writeFileSync(f, h);
}
console.log(`商品ページ ${ids.length}件`);
