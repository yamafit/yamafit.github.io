// 使い方: node tools/build-articles.mjs
// content/articles.mjs（原稿）から、articles/<slug>.html・articles.html・data/articles.json・sitemap.xml を作る。
import fs from "node:fs";
import { ARTICLES, AUTHOR } from "../content/articles.mjs";
import { SITE_URL, esc, V, head, chrome, thumb } from "./shell.mjs";
fs.mkdirSync("articles", { recursive: true });
const bySlug = Object.fromEntries(ARTICLES.map((a) => [a.slug, a]));
// 一覧のカード（写真は軽い版）。rel は記事フォルダまでの道
const CARD_IC = (a) => { const t = `${a.category || ""} ${a.title}`; return /靴|シューズ|サイズ選び/.test(t) ? "boot" : /ポール/.test(t) ? "poles" : /ザック|持ち物|装備/.test(t) ? "pack-l" : /テント/.test(t) ? "tent" : /レイン|雨|ゴアテックス/.test(t) ? "shell" : /パンツ/.test(t) ? "pants" : /ダウン/.test(t) ? "down-hood" : /フリース/.test(t) ? "fleece" : "jacket"; };
const card = (a, rel = "articles/", note = "") => `<a class="a-card" href="${rel}${a.slug}.html">${a.image ? `<span class="a-card-img"><img src="${rel ? "" : "../"}${esc(thumb(a.image, true))}" alt="" width="400" height="300" loading="lazy"></span>` : `<span class="a-card-img a-card-img--none"><img class="ic" src="${rel ? "" : "../"}img/icon/${CARD_IC(a)}.svg" alt="" width="120" height="120" loading="lazy"></span>`}<span class="news-meta">${note || `<span class="news-brand">${esc(a.category)}</span><span>${a.date.slice(5).replace("-", "/").replace(/^0/, "").replace("/0", "/")}</span>`}</span><b>${esc(a.title)}</b></a>`;
// 扱いが終わって商品ページが無くなった商品は、記事の購入先に出さない（リンク切れを防ぐ）
const HAVE = new Set(JSON.parse(fs.readFileSync("data/product-pages.json", "utf8")));
for (const src of ARTICLES) {
  const a = { ...src, products: (src.products || []).filter((id) => HAVE.has(id)) };
  const c = chrome("../");
  // 見出しで見た目を変える：メリット＝✓、デメリット・注意＝！、まとめ＝囲み
  const listCls = (h) => /デメリット|注意|弱点/.test(h) ? "article-list article-list--con" : /メリット|特徴|ポイント|良い/.test(h) ? "article-list article-list--pro" : "article-list";
  // 「向いている人・向いていない人」は2つの色付きの枠に分ける（good / bad。古い書き方の記事も読み分ける）
  const fitSplit = (s) => {
    if (s.good || s.bad) return { good: s.good || [], bad: s.bad || [] };
    const p = s.p || [], ul = s.ul || [];
    if (ul.length && p.length === 2 && /向いている/.test(p[0]) && /向いていない/.test(p[1])) {
      const n = s.split ?? Math.ceil(ul.length / 2);
      return { good: ul.slice(0, n), bad: ul.slice(n) };
    }
    const good = p.filter((t) => /^向いている/.test(t)).map((t) => t.replace(/^向いているのは、?/, ""));
    const bad = p.filter((t) => /^向いていない/.test(t)).map((t) => t.replace(/^向いていないのは、?/, ""));
    if (good.length || bad.length) return { good: [...good, ...(ul.length ? ul : [])], bad };
    return null;
  };
  const fitBox = (f) => `<div class="fit-grid">
    <div class="fit fit--good"><h3 class="fit-h"><span class="fit-ic">◎</span>向いている人</h3><ul>${f.good.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
    <div class="fit fit--bad"><h3 class="fit-h"><span class="fit-ic">△</span>向いていない人</h3><ul>${f.bad.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
  </div>`;
  // 表のセルは文字か {t, href}（記事内の見出しや商品ページへのリンク）
  const cell = (d) => d && typeof d === "object" ? (d.href ? `<a href="${esc(d.href)}">${esc(d.t)}</a>` : esc(d.t)) : esc(d);
  const sections = a.sections.map((s) => (s.h === "導入" ? { ...s, p: (s.p || []).filter((t) => t !== a.lead), lead: true } : s)).filter((s) => !s.lead || (s.p || []).length || s.ul || s.table);
  const body = sections.map((s) => /向いて/.test(s.h) && fitSplit(s) ? `<section>
  <h2 class="article-h2">${esc(s.h)}</h2>
  ${fitBox(fitSplit(s))}
</section>` : `<section${s.id ? ` id="${esc(s.id)}" style="scroll-margin-top: 120px"` : ""}${/まとめ/.test(s.h) ? ' class="sec-summary"' : ""}>
  ${s.lead ? "" : `<h2 class="article-h2">${esc(s.h)}</h2>`}
  ${(s.p || []).map((t) => { const m = /特徴|メリット/.test(s.h) && !/デメリット/.test(s.h) && String(t).match(/^([^。]{2,30})。(.+)$/); return m ? `<p class="body-text"><b class="pt-h">${esc(m[1])}</b>${esc(m[2])}</p>` : `<p class="body-text">${esc(t)}</p>`; }).join("\n  ")}
  ${s.ul ? `<ul class="${listCls(s.h)}">${s.ul.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
  ${s.table ? `<div class="table-wrap"><table class="table"><thead><tr>${s.table.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${s.table.rows.map((r) => `<tr>${r.map((d) => `<td>${cell(d)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""}
  ${s.note ? `<p class="sub">${esc(s.note)}</p>` : ""}
  ${s.products && s.products.some((id) => HAVE.has(id)) ? `<div class="prod-list" data-products="${s.products.filter((id) => HAVE.has(id)).join(",")}">${s.products.filter((id) => HAVE.has(id)).map((id) => `<a href="../products/${esc(id)}.html">商品ページを見る</a>`).join(" ")}</div>` : ""}
</section>`).join("\n");
  const ld = `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "Article", headline: a.title, datePublished: a.date, dateModified: a.date, author: { "@type": "Organization", name: AUTHOR }, publisher: { "@type": "Organization", name: "YAMAFIT" } })}</script>\n`;
  const related = (a.related || []).map((s) => bySlug[s]).filter(Boolean);
  // 記事の写真（毎朝の画像生成で入る。AIで作ったイメージであることを必ず添える）
  const hero = a.image ? `<figure class="a-fig">
    <img src="../${esc(a.image)}" alt="${esc(a.image_alt || a.title)}" width="${a.image_w || 1280}" height="${a.image_h || 1600}"${(a.image_h || 1600) > (a.image_w || 1280) * 1.5 ? ' style="max-width: 400px"' : ""} loading="eager" fetchpriority="high" data-vt>
    <figcaption>${esc(a.image_caption || "画像はAIで作成したイメージです。実際の商品とは細部が異なる場合があります。")}</figcaption>
  </figure>` : "";
  // 記事の動画（縦長。押すまで読み込まない）
  const video = a.video ? `<figure class="a-fig">
    <video src="../${esc(a.video)}" ${a.video_poster ? `poster="../${esc(a.video_poster)}" ` : ""}controls playsinline preload="none" width="1080" height="1920" style="max-width: 360px; background: #000"></video>
    <figcaption>${esc(a.video_caption || "映像はAIで作成したイメージです。")}</figcaption>
  </figure>` : "";
  const og = a.image && SITE_URL ? `<meta property="og:image" content="${SITE_URL}${esc(a.image)}">\n<meta name="twitter:card" content="summary_large_image">\n` : "";
  fs.writeFileSync(`articles/${a.slug}.html`, `${head(a.title, a.desc, `/articles/${a.slug}.html`, og + ld)}
${c.top}
<main class="doc doc--wide doc--article">
  <div class="a-head">
    <div class="crumb"><a href="../index.html">ホーム</a> ／ <a href="../articles.html">記事</a> ／ ${esc(a.category)}</div>
    <h1 class="article-title">${a.title.includes("：") ? `<span class="t1">${esc(a.title.split("：")[0])}</span>${esc(a.title.split("：").slice(1).join("："))}` : esc(a.title)}</h1>
    <div class="meta"><span>${AUTHOR}</span><span>${a.date} 公開</span><span class="pr-badge">PR</span></div>
  </div>
  <div class="a-grid">
  <div class="a-intro">
  ${hero}
  ${video}
  <p class="body-text">${esc(a.lead)}</p>
  </div>
  ${a.products && a.products.length ? `<aside class="a-side" aria-label="この記事で紹介する商品"><div class="a-side-in top-pick"><div class="prod-list" data-products="${a.products[0]}" data-noimg><a href="../products/${esc(a.products[0])}.html">商品ページを見る</a></div><div class="buy-inline" data-pid="${esc(a.products[0])}"></div></div></aside>` : ""}
  <div class="a-body">
  ${body}
  ${a.products && a.products.length > 1 ? `<section>
    <h2 class="article-h2">この記事で紹介した商品</h2>
    <p class="sub" style="margin-bottom: 12px">価格・重量・在庫は各ブランド公式サイトの記載（確認日つき）にもとづきます。商品を押すと、購入先を選べます。</p>
    <div class="prod-list" data-products="${a.products.join(",")}">${a.products.map((id) => `<a href="../products/${esc(id)}.html">商品ページを見る</a>`).join(" ")}</div>
  </section>` : a.products && a.products.length ? `<section>
    <h2 class="article-h2">購入先</h2>
    <div class="buy-inline" data-pid="${esc(a.products[0])}"></div>
    <p style="margin-top: 14px"><a class="link-more" href="../products/${esc(a.products[0])}.html"><span>商品の仕様をくわしく見る</span></a></p>
  </section>` : ""}
  <div class="notice">
    <div class="notice-head"><span class="pr-badge">PR</span><span>広告・免責について</span></div>
    <p>この記事にはアフィリエイト広告が含まれます。リンク先での購入により、当サイトが報酬を受け取る場合があります。山行の前には、最新の気象とルートの状況を必ずご確認ください。</p>
  </div>
  </div>
  </div>
  ${related.length ? `<section><h2 class="h-section">あわせて読みたい</h2><div class="a-cards">${related.slice(0, 4).map((r) => card(r, "")).join("")}</div></section>` : ""}
  <a class="ig-banner" href="https://www.instagram.com/yama_fit2026/" target="_blank" rel="noopener">
    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>
    <span class="ig-banner-text"><b>毎朝7時、Instagramでも紹介しています</b><small>@yama_fit2026</small></span>
    <span class="ig-banner-btn">フォローする</span>
  </a>
</main>
${c.bottom}`);
}

// 記事一覧
{
  const c = chrome("");
  fs.writeFileSync("articles.html", `${head("記事一覧", "登山靴・レインウェア・ザック・ポールなど、登山装備の選び方をまとめた記事の一覧です。", "/articles.html")}
${c.top}
<main class="doc doc--wide">
  <div class="stack" style="gap: 10px">
    <div class="crumb"><a href="index.html">ホーム</a> ／ 記事</div>
    <h1>記事</h1>
  </div>
  <div class="viewsw a-sw" id="a-sw" role="group" aria-label="記事の切り替え"><button type="button" data-t="" aria-pressed="true">ヤマフィットの記事</button><button type="button" data-t="brand" aria-pressed="false">ブランドの記事</button></div>
  <section class="a-pane" id="pane-yf" aria-label="ヤマフィットの記事">
  <p class="doc-lead">登山装備の選び方を、初心者の目線でまとめています。</p>
  <div class="cats" id="a-filter" role="group" aria-label="種類でしぼる">${["すべて", ...new Set(ARTICLES.map((a) => a.category))].map((x, i) => `<button type="button" class="cat" data-cat="${i ? esc(x) : ""}"${i ? "" : ' aria-current="page"'}>${esc(x)}</button>`).join("")}</div>
  <div class="a-cards" id="a-all">${[...ARTICLES].sort((a, b) => b.date.localeCompare(a.date)).map((a) => card(a).replace('class="a-card"', `class="a-card" data-cat="${esc(a.category)}"`)).join("")}</div>
  </section>
  <section class="a-pane" id="pane-brand" aria-label="ブランドの記事" hidden>
  <p class="doc-lead">モンベルやノースフェイスなど、アウトドアブランドの名前が出てくるニュースを、いろいろなサイトから自動で集めています。</p>
  <form class="search" id="search-form" role="search"><label for="q" class="sr">ブランドの記事を検索</label><input class="input" id="q" type="search" placeholder="ブランド名・キーワードで検索" autocomplete="off"><button type="submit" aria-label="検索"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></button></form>
  <div class="cats" id="brand-chips" role="group" aria-label="ブランドでしぼる"></div>
  <div><div class="row-between"><span class="sub" id="news-count"></span><span class="sub" id="news-updated"></span></div>
  <div class="news" id="news-list" aria-live="polite"><div class="empty">読み込み中…</div></div></div>
  <p class="news-note">タイトルと出典だけを出しています。押すと、その記事のサイトが開きます。リンク先の内容について、ヤマフィットは責任を負いません。</p>
  </section>
</main>
${c.bottom.replace("</body>", `<script src="js/news.js?v=${V}"></script>\n</body>`)}`);
}
// 記事が扱うカテゴリー（カテゴリーページの「記事」欄で使う）
const PROD_CAT = Object.fromEntries((JSON.parse(fs.readFileSync("data/products.json", "utf8")).products || []).map((p) => [p.id, p.category]));
const LABEL_CAT = { "登山靴": "boots", "ザック": "pack", "レインウェア": "rain", "ウェア": "wear", "パンツ": "pants", "トレッキングポール": "poles", "ポール": "poles", "テント泊": "tent" };
const catsOf = (a) => [...new Set([LABEL_CAT[a.category], ...(a.products || []).map((id) => PROD_CAT[id])].filter(Boolean))];
fs.writeFileSync("data/articles.json", JSON.stringify(ARTICLES.map((a) => ({ slug: a.slug, title: a.title, category: a.category, date: a.date, desc: a.desc, cats: catsOf(a), ...((a.products || []).length === 1 ? { pid: a.products[0] } : {}), ...(a.week ? { week: a.week, day: a.day, slot: a.slot } : {}), ...(a.image ? { image: a.image } : {}) })), null, 1));

// 今週の7選（管理アプリの週間選定から公開された記事を、週ごと・曜日順に並べる）
{
  const c = chrome("");
  const DAYS = ["月", "火", "水", "木", "金", "土", "日"];
  const SLOT = { outer: "アウター", pack: "ザック", shoes: "シューズ" };
  const md = (s) => { const [, m, d] = s.split("-").map(Number); return `${m}/${d}`; };
  const addDays = (s, n) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const weeks = {};
  for (const a of ARTICLES.filter((x) => x.week)) (weeks[a.week] ||= []).push(a);
  const keys = Object.keys(weeks).sort().reverse();
  const block = (w, i) => `<section>
    <h2 class="h-section">${md(w)}〜${md(addDays(w, 6))}${i === 0 ? "　いまの週" : ""}</h2>
    <div class="a-cards">${weeks[w].sort((a, b) => (a.day ?? 0) - (b.day ?? 0)).map((a) => card(a, "articles/", `<span class="news-brand">${a.day != null ? DAYS[a.day] + "曜" : ""}</span><span>${md(a.date)}</span><span>${esc(SLOT[a.slot] || a.category)}</span>`)).join("")}</div>
  </section>`;
  fs.writeFileSync("weekly.html", `${head("今週の7選", "季節と天気に合わせて選んだ登山装備を、アウター3・ザック2・シューズ2の7つ、1日1つずつ紹介します。", "/weekly.html")}
${c.top}
<main class="doc doc--wide">
  <div class="stack" style="gap: 10px">
    <div class="crumb"><a href="index.html">ホーム</a> ／ 今週の7選</div>
    <h1>今週の7選</h1>
    <p class="doc-lead">季節と天気に合わせて選んだ登山装備を、アウター3・ザック2・シューズ2の7つ、1日1つずつ紹介します。</p>
  </div>
  ${keys.length ? keys.map(block).join("\n") : '<div class="empty">今週の記事は準備中です。公開され次第、ここに並びます。</div>'}
  <p><a class="link-more" href="articles.html"><span>記事一覧へ</span></a></p>
</main>
${c.bottom}`);
}

// ホーム（index.html）の「Instagramで紹介した商品」に、最新の8点を直接書く（検索エンジンもたどれる。表示は js/home.js が昼の商品と価格を足して並べ直す）
{
  const byId = Object.fromEntries((JSON.parse(fs.readFileSync("data/products.json", "utf8")).products || []).map((p) => [p.id, p]));
  const latest = [...ARTICLES].filter((a) => a.week && a.image).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const inner = latest.map((a) => { const p = byId[(a.products || [])[0]]; return `<a class="rcard" href="articles/${a.slug}.html"><span class="rcard-img"><img src="${esc(thumb(a.image, true))}" alt="" width="480" height="480" loading="lazy"></span><small>${esc(p ? p.brand : a.category)}</small><b>${esc(p ? p.name : a.title.split("：")[0])}</b>${p && p.price ? `<span class="price-tag">¥${p.price.toLocaleString()}</span>` : ""}</a>`; }).join("");
  let h = fs.readFileSync("index.html", "utf8");
  h = h.replace(/<!--feed-->[\s\S]*?<!--\/feed-->/, `<!--feed-->${inner}<!--/feed-->`);
  fs.writeFileSync("index.html", h);
}

// sitemap / robots
const pages = ["index.html", "articles.html", "weekly.html", "about.html", "contact.html", "privacy.html", "products.html", "osusume.html", "tiktok.html", "categories.html", ...(fs.existsSync("t") ? fs.readdirSync("t").filter((f) => f.endsWith(".html")).sort().map((f) => `t/${f}`) : []), ...(fs.existsSync("tokushu") ? fs.readdirSync("tokushu").filter((f) => f.endsWith(".html")).map((f) => `tokushu/${f}`) : []), ...JSON.parse(fs.readFileSync("data/product-pages.json", "utf8")).map((id) => `products/${id}.html`), ...ARTICLES.map((a) => `articles/${a.slug}.html`), ...["boots", "pack", "poles", "rain", "wear", "pants", "tent"].map((k) => `category.html?c=${k}`)];
if (SITE_URL) {
  fs.writeFileSync("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => { const a = p.startsWith("articles/") && bySlug[p.slice(9, -5)]; return `  <url><loc>${SITE_URL}${p === "index.html" ? "" : p}</loc>${a && a.date ? `<lastmod>${a.date}</lastmod>` : ""}</url>`; }).join("\n")}\n</urlset>\n`);
  fs.writeFileSync("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}sitemap.xml\n`);
}
console.log(`記事 ${ARTICLES.length}本`);
