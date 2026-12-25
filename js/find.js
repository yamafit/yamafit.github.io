// カテゴリ（下のバー）：カテゴリから探す／ブランドから探す。
// ブランドを選ぶと、そのブランドの商品を カテゴリ → ウェアの種類 → 性別 で絞り込める。条件は URL に残す（?b=ブランド&c=wear&t=fleece&g=mens&s=price-asc）
const escF2 = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const normF = (s) => String(s).normalize("NFKC").toLowerCase().replace(/[\s・\-ー]/g, "");

const FCATS = [
  ["boots", "登山靴"], ["pack", "ザック"], ["wear", "ウェア"], ["rain", "レインウェア"], ["pants", "パンツ"], ["poles", "ポール"], ["tent", "テント泊"],
];
// ウェアの種類（上から順に当てはめる）
const WEAR_TYPES = [
  ["vest", "ベスト", /ベスト|vest/i],
  ["insul", "ダウン・中綿", /ダウン|インサレーション|中綿|アトム|atom|プリマロフト|primaloft|insulat|サーモボール|ナノパフ|nano puff/i],
  ["fleece", "フリース", /フリース|ボア|パイル|ポーラテック|polartec|fleece|クラシックレトロ|シンチラ/i],
  ["shirt", "シャツ・Tシャツ", /シャツ|tee|t-shirt|スリーブ|クルー|トップ|ポロ|ジップネック|ハーフジップ|ロンT|フーディー?$/i],
  ["jacket", "ジャケット・パーカ", /ジャケット|シェル|パーカ|アノラック|ウインド|ウィンド|ブレーカー|jacket|hoody|フーディ|コート/i],
];
const wearType = (p) => (WEAR_TYPES.find(([, , re]) => re.test(p.name)) || ["other"])[0];
// カテゴリから探すのタイル（category.html へ）
const TILES = [
  ["boots", "登山靴", (p) => p.category === "boots"], ["pack", "ザック", (p) => p.category === "pack"], ["wear", "ウェア", (p) => p.category === "wear"],
  ["rain", "レインウェア", (p) => p.category === "rain"], ["pants", "パンツ", (p) => p.category === "pants"],
  ["down", "ダウン", (p) => ["wear", "rain"].includes(p.category) && /ダウン|\d{3,4}\s?FP/i.test(p.name) && !/パンツ|スカート|ボタンダウン/.test(p.name)],
  ["gtx", "ゴアテックス", (p) => /gore|ゴア|gtx/i.test([p.name, p.waterproof, p.material].join(" "))],
  ["poles", "ポール", (p) => p.category === "poles"], ["tent", "テント泊", (p) => p.category === "tent"],
];
const TILE_ICON = {
  boots: '<path d="M7 4h5v7l6 3c1.5.7 2 1.7 2 3v2H4V4z"/><path d="M4 16h16"/>',
  pack: '<rect x="6" y="6" width="12" height="15" rx="3"/><path d="M9 6V4h6v2M9 13h6"/>',
  wear: '<path d="M8 3l4 2 4-2 4 4-3 3v11H7V10L4 7z"/>',
  rain: '<path d="M4 13a8 8 0 0116 0z"/><path d="M12 13v6a2 2 0 01-4 0"/>',
  pants: '<path d="M7 3h10l1 18h-4l-2-11-2 11H6z"/>',
  down: '<path d="M8 3l4 2 4-2 4 4-3 3v11H7V10L4 7z"/><path d="M7 11h10M7 15h10"/>',
  gtx: '<path d="M12 3c3 4 6 7 6 11a6 6 0 01-12 0c0-4 3-7 6-11z"/>',
  poles: '<path d="M8 3l2 18M16 3l-2 18M7 7h3M14 7h3"/>',
  tent: '<path d="M12 4L3 20h18z"/><path d="M12 4v16M9 20l3-6 3 6"/>',
};

document.addEventListener("DOMContentLoaded", async () => {
  const root = document.getElementById("find");
  let products = [], brandsMeta = [], recoOrder = {};
  try { products = (await (await fetch(SITE_BASE + "data/products.json", { cache: "no-cache" })).json()).products; } catch { root.innerHTML = '<div class="empty">商品を読み込めませんでした。</div>'; return; }
  try { brandsMeta = (await (await fetch(SITE_BASE + "data/brands.json", { cache: "no-cache" })).json()).brands; } catch {}
  const a8b = window.yfA8Brands ? await window.yfA8Brands() : {};
  try { const rec = await (await fetch(SITE_BASE + "data/recommendations.json", { cache: "no-cache" })).json(); Object.values(rec.categories || {}).flat().forEach((x, i) => { if (!(x.id in recoOrder)) recoOrder[x.id] = i; }); } catch {}
  const meta = Object.fromEntries(brandsMeta.map((b) => [b.name, b]));
  const byBrand = {};
  products.forEach((p) => (byBrand[p.brand] ||= []).push(p));
  const brandList = Object.keys(byBrand).sort((a, b) => byBrand[b].length - byBrand[a].length || a.localeCompare(b, "ja"));
  const arrow = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

  const qs = new URLSearchParams(location.search);
  const st = { b: qs.get("b") || "", c: qs.get("c") || "", t: qs.get("t") || "", g: qs.get("g") || "", s: qs.get("s") || "reco", tab: qs.get("tab") || "brand" };
  if (st.b && !byBrand[st.b]) st.b = "";

  // ── ブランドを選ぶ前：カテゴリのタイル＋ブランドの一覧 ──
  const used = new Set();
  const tileImg = (id, fn) => { const p = products.find((x) => fn(x) && x.ai_image && !used.has(x.id) && !(id === "wear" && /ダウン/.test(x.name)) && !/sperro/.test(x.id) && !(id === "boots" && /ラバー/.test(x.name))); if (!p) return `<span class="noimg">${catIcon(id)}</span>`; used.add(p.id); return `<img src="${SITE_BASE}${escF2(thumbOf(p.ai_image, true))}" alt="" width="400" height="300" loading="lazy">`; };
  const drawHub = () => {
    document.title = "カテゴリ｜ヤマフィット";
    const tiles = TILES.map(([id, label, fn]) => `<a class="ftile" href="${SITE_BASE}category.html?c=${id}">${tileImg(id, fn)}<b>${label}</b><small>${products.filter(fn).length}</small></a>`).join("");
    const brandRow = (b) => {
      const mine = byBrand[b];
      const cats = FCATS.filter(([c]) => mine.some((p) => p.category === c)).map(([c, l]) => `${l} ${mine.filter((p) => p.category === c).length}`).join("・");
      return `<a class="fbrand" href="?b=${encodeURIComponent(b)}" data-key="${escF2(normF([b, ...((meta[b] || {}).aliases || [])].join(" ")))}"><span class="fbrand-text"><b>${escF2(b)}</b><small>${escF2(cats)}</small></span><span class="fbrand-n">${mine.length}件</span>${arrow}</a>`;
    };
    root.innerHTML = `
      <div class="stack" style="gap: 8px">
        <div class="crumb"><a href="${SITE_BASE}index.html">ホーム</a> ／ カテゴリ</div>
        <h1>カテゴリ</h1>
        <p class="doc-lead">ブランドを選ぶと、そのブランドのウェア・パンツ・ザックなどを種類ごとに写真つきで見られます。</p>
      </div>
      <div class="ftabs" role="tablist">
        <button type="button" role="tab" data-tab="brand" aria-selected="${st.tab !== "cat"}">ブランドから探す</button>
        <button type="button" role="tab" data-tab="cat" aria-selected="${st.tab === "cat"}">カテゴリから探す</button>
      </div>
      <section id="f-brand"${st.tab === "cat" ? " hidden" : ""}>
        <div class="search" style="margin-bottom: 8px"><label for="f-bq" class="sr">ブランド名でしぼる</label><input class="input" id="f-bq" type="search" placeholder="ブランド名でしぼる（例：ミレー、arc）" autocomplete="off"></div>
        <div id="f-brands">${brandList.map(brandRow).join("")}</div>
        <div class="empty" id="f-bnone" hidden>そのブランドは、まだ掲載していません。</div>
      </section>
      <section id="f-cat"${st.tab === "cat" ? "" : " hidden"}>
        <div class="ftiles">${tiles}</div>
        <p style="margin-top: 14px"><a class="link-more" href="${SITE_BASE}products.html"><span>全商品を条件で絞り込む（商品一覧）</span></a></p>
      </section>`;
    root.querySelector(".ftabs").addEventListener("click", (e) => {
      const t = e.target.closest("[data-tab]"); if (!t) return;
      st.tab = t.dataset.tab;
      root.querySelectorAll(".ftabs [data-tab]").forEach((x) => x.setAttribute("aria-selected", String(x === t)));
      root.querySelector("#f-brand").hidden = st.tab === "cat";
      root.querySelector("#f-cat").hidden = st.tab !== "cat";
      history.replaceState(null, "", st.tab === "cat" ? "?tab=cat" : location.pathname);
    });
    const bq = root.querySelector("#f-bq");
    bq.addEventListener("input", () => {
      const w = normF(bq.value); let n = 0;
      root.querySelectorAll(".fbrand").forEach((a) => { const hit = !w || a.dataset.key.includes(w); a.hidden = !hit; if (hit) n++; });
      root.querySelector("#f-bnone").hidden = n > 0;
    });
  };

  // ── ブランドを選んだ後：カテゴリ → 種類 → 性別・並び順 → 商品 ──
  const drawBrand = () => {
    const b = st.b, mine = byBrand[b], m = meta[b] || {};
    document.title = `${b}の商品｜ヤマフィット`;
    const cats = FCATS.filter(([c]) => mine.some((p) => p.category === c));
    if (st.c && !cats.some(([c]) => c === st.c)) st.c = "";
    root.innerHTML = `
      <div class="stack" style="gap: 8px">
        <div class="crumb"><a href="${SITE_BASE}index.html">ホーム</a> ／ <a href="${SITE_BASE}categories.html">カテゴリ</a> ／ ${escF2(b)}</div>
        <h1>${escF2(b)}の商品</h1>
        <p class="sub"><a href="${SITE_BASE}categories.html">‹ ほかのブランドを選ぶ</a></p>
      </div>
      <div class="fchips" id="f-cats" aria-label="カテゴリ"></div>
      <div class="fchips fchips--sub" id="f-types" aria-label="ウェアの種類" hidden></div>
      <div class="filter-bar">
        <div class="sel-row">
          <label class="sel"><span>性別</span><select id="f-g"><option value="">すべて</option><option value="mens">メンズ</option><option value="womens">ウィメンズ</option></select></label>
          <label class="sel"><span>並び順</span><select id="f-s"><option value="reco">おすすめ順</option><option value="price-asc">安い順</option><option value="price-desc">高い順</option><option value="light">軽い順</option></select></label>
        </div>
      </div>
      <div class="list-tools"><span class="sub" id="f-count" role="status"></span><div id="f-view"></div></div>
      <div id="f-list"></div>
      <section id="f-more-links" style="margin-top: 8px"></section>`;
    const listEl = root.querySelector("#f-list");
    VIEW.attach(listEl, root.querySelector("#f-view"));
    root.querySelector("#f-g").value = st.g;
    root.querySelector("#f-s").value = st.s;

    const inCat = (p) => !st.c || p.category === st.c;
    const inGender = (p) => !st.g || p.gender === st.g || p.gender === "unisex";
    const drawChips = () => {
      const base = mine.filter(inGender);
      root.querySelector("#f-cats").innerHTML = [["", "すべて"], ...cats].map(([c, l]) => { const n = base.filter((p) => !c || p.category === c).length; return `<button type="button" data-c="${c}" aria-pressed="${st.c === c}"${n ? "" : " disabled"}>${l}<small>${n}</small></button>`; }).join("");
      const typesEl = root.querySelector("#f-types");
      if (st.c === "wear") {
        const w = base.filter((p) => p.category === "wear");
        const types = [...WEAR_TYPES.map(([id, l]) => [id, l]), ["other", "その他"]].filter(([id]) => w.some((p) => wearType(p) === id));
        if (st.t && !types.some(([id]) => id === st.t)) st.t = "";
        typesEl.innerHTML = [["", "ウェアすべて"], ...types].map(([id, l]) => `<button type="button" data-t="${id}" aria-pressed="${st.t === id}">${l}<small>${id ? w.filter((p) => wearType(p) === id).length : w.length}</small></button>`).join("");
        typesEl.hidden = types.length < 2;
      } else { st.t = ""; typesEl.hidden = true; }
    };
    const sorter = {
      reco: (a, b2) => (recoOrder[a.id] ?? 1e9) - (recoOrder[b2.id] ?? 1e9) || (b2.ai_image ? 1 : 0) - (a.ai_image ? 1 : 0) || (b2.image ? 1 : 0) - (a.image ? 1 : 0),
      "price-asc": (a, b2) => (a.price || 1e12) - (b2.price || 1e12),
      "price-desc": (a, b2) => (b2.price || -1) - (a.price || -1),
      light: (a, b2) => (a.weight_g || 1e12) - (b2.weight_g || 1e12),
    };
    const PAGE = 30;
    let shown = PAGE;
    const row = (p) => `<a class="res-item" href="#" data-product="${escF2(p.id)}"><div class="res-row">${imgOrNone(p)}<span class="res-text">
      <span class="eyebrow">${escF2((FCATS.find(([c]) => c === p.category) || [, ""])[1])}</span><b>${escF2(p.name)}</b><span class="spec">${escF2(tidySpec(p.spec))}</span>${p.price ? `<span class="price-tag" style="font-size:18px">¥${p.price.toLocaleString()}<small>（税込）</small></span>` : '<span class="sub">価格：不明</span>'}</span></div></a>`;
    const save = () => {
      const u = new URLSearchParams({ b });
      if (st.c) u.set("c", st.c); if (st.t) u.set("t", st.t); if (st.g) u.set("g", st.g); if (st.s !== "reco") u.set("s", st.s);
      history.replaceState(null, "", "?" + u.toString());
    };
    const draw = () => {
      const list = mine.filter((p) => inCat(p) && inGender(p) && (!st.t || wearType(p) === st.t)).sort(sorter[st.s] || sorter.reco);
      const label = st.t ? [...WEAR_TYPES, ["other", "その他"]].find(([id]) => id === st.t)[1] : st.c ? FCATS.find(([c]) => c === st.c)[1] : "すべて";
      root.querySelector("#f-count").textContent = `${label}：${list.length}件`;
      listEl.innerHTML = list.length ? list.slice(0, shown).map(row).join("") +
        (list.length > shown ? `<button class="btn" type="button" id="f-more" style="margin-top: 12px; width: 100%; background: var(--mist-2); color: var(--ink)">もっと見る（残り${list.length - shown}件）</button>` : "")
        : '<div class="empty">条件に合う商品がありません。性別を「すべて」に戻してください。</div>';
      const more = listEl.querySelector("#f-more");
      if (more) more.addEventListener("click", () => { shown += PAGE; draw(); });
      save();
    };
    // 楽天で探す・公式サイト
    const rk = typeof SITE !== "undefined" && SITE.rakutenLink ? (() => {
      const w = st.c === "wear" ? "ジャケット" : st.c === "pants" ? "パンツ" : st.c === "boots" ? "登山靴" : st.c === "pack" ? "ザック" : st.c === "rain" ? "レインウェア" : "";
      const dest = `https://search.rakuten.co.jp/search/mall/${encodeURIComponent((b + " " + w).trim())}/`;
      const l = window.yfRakutenBrandLink ? window.yfRakutenBrandLink(a8b, dest) : { href: SITE.rakutenLink(dest), img: "", rel: "sponsored noopener" };
      return `<a class="menu-row fbrand" href="${escF2(l.href)}" target="_blank" rel="${l.rel}" data-shop="rakuten" data-item="find-${escF2(b)}-${st.c || "all"}"><span class="fbrand-text"><b>楽天市場で${escF2(b)}をさがす <span class="pr-badge">PR</span></b><small>ここに無い商品も探せます</small></span>${arrow}</a>${window.yfPixel ? window.yfPixel(l.img) : ""}`;
    })() : "";
    const drawLinks = () => {
      root.querySelector("#f-more-links").innerHTML = rk + (m.site ? `<a class="fbrand" href="${escF2(m.site)}" target="_blank" rel="noopener"><span class="fbrand-text"><b>${escF2(b)}の公式サイト</b></span>${arrow}</a>` : "");
    };
    root.querySelector("#f-cats").addEventListener("click", (e) => { const t = e.target.closest("[data-c]"); if (!t || t.disabled) return; st.c = t.dataset.c; st.t = ""; shown = PAGE; drawChips(); draw(); drawLinks(); });
    root.querySelector("#f-types").addEventListener("click", (e) => { const t = e.target.closest("[data-t]"); if (!t) return; st.t = t.dataset.t; shown = PAGE; drawChips(); draw(); });
    root.querySelector("#f-g").addEventListener("change", (e) => { st.g = e.target.value; shown = PAGE; drawChips(); draw(); });
    root.querySelector("#f-s").addEventListener("change", (e) => { st.s = e.target.value; shown = PAGE; draw(); });
    drawChips(); draw(); drawLinks();
  };

  if (st.b) drawBrand(); else drawHub();
});
