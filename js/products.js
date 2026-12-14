// 商品一覧：検索・カテゴリー・ブランド（複数）・価格帯などで絞り込む。条件は URL に残す（共有・戻るで復元）。
const escP = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const normP = (s) => String(s).normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const SEASONP = { spring: "春", summer: "夏", autumn: "秋", winter: "冬" };

// カテゴリーのまとまり（アウター = レインウェア + ウェア）
const GROUPS = [
  ["all", "すべて", null],
  ["rain", "レインウェア", ["rain"]],
  ["wear", "ウェア", ["wear"]],
  ["outer", "アウター", ["rain", "wear"], true], // 古いリンク用（ボタンは出さない）
  ["pants", "パンツ", ["pants"]],
  ["boots", "シューズ", ["boots"]],
  ["pack", "ザック", ["pack"]],
  ["poles", "ポール", ["poles"]],
  ["tent", "テント", ["tent"]],
];
// 一覧の見え方（ボタンで切り替え、次に開いたときも同じにする）
const VIEWS = [["grid", "タイル"], ["list", "リスト"], ["detail", "くわしく"]];
const VIEW_ICON = {
  grid: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/></svg>',
  list: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="5" width="5" height="5" rx="1"/><rect x="4" y="14" width="5" height="5" rx="1"/><path d="M12 7.5h8M12 16.5h8"/></svg>',
  detail: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="4" width="16" height="9" rx="1"/><path d="M4 17h16M4 20.5h10"/></svg>',
};
const loadView = () => { try { return localStorage.getItem("pf-view") || ""; } catch { return ""; } };
const saveView = (v) => { try { localStorage.setItem("pf-view", v); } catch {} };
// 商品の写真：今週の7選で作ったAI画像、なければ楽天市場で見つけた同じ商品の画像
const photoOf = (p) => p.ai_image ? { src: SITE_BASE + p.ai_image, rk: null } : p.rakuten_image ? { src: p.rakuten_image.src, rk: p.rakuten_image } : null;
const rkHref = (u) => (typeof SITE !== "undefined" && SITE.rakutenLink ? SITE.rakutenLink(u) : u);
// 追加の絞り込み。ここに足せば画面に出る（重量・防水・容量などは、今後ここに追加する）
const GTX = (p) => /gore|ゴア|gtx/i.test([p.name, p.waterproof, p.material].join(" "));
const FILTERS = [
  { id: "price", label: "価格帯", type: "select", options: [["", "指定なし"], ["0-10000", "1万円以下"], ["10000-20000", "1〜2万円"], ["20000-40000", "2〜4万円"], ["40000-", "4万円以上"]],
    test: (p, v) => { const [a, b] = v.split("-"); return p.price != null && p.price >= Number(a || 0) && (b === "" || p.price <= Number(b)); } },
  { id: "gtx", label: "ゴアテックス製のみ", type: "check", test: (p) => GTX(p) },
];

document.addEventListener("DOMContentLoaded", async () => {
  const listEl = document.getElementById("pf-list");
  let products = [];
  try { products = (await (await fetch(SITE_BASE + "data/products.json", { cache: "no-cache" })).json()).products; } catch { listEl.innerHTML = '<div class="empty">商品を読み込めませんでした。</div>'; return; }

  const qs = new URLSearchParams(location.search);
  const state = { q: qs.get("q") || "", g: qs.get("g") || "all", brands: new Set((qs.get("brand") || "").split(",").filter(Boolean)), sort: qs.get("sort") || "", view: qs.get("view") || loadView() || "grid", f: {} };
  FILTERS.forEach((f) => { state.f[f.id] = qs.get(f.id) || ""; });

  const brandNames = [...new Set(products.map((p) => p.brand))];
  document.getElementById("pf-q").value = state.q;
  document.getElementById("pf-sort").value = state.sort;
  const catsEl = document.getElementById("pf-cats"), brandsEl = document.getElementById("pf-brands"), extraEl = document.getElementById("pf-extra");
  const drawControls = () => {
    catsEl.innerHTML = GROUPS.filter((g) => !g[3] || g[0] === state.g).map(([id, label]) => `<button type="button" class="cat" data-g="${id}" ${id === state.g ? 'aria-current="page" style="border-color: var(--green); background: var(--green-tint); font-weight: 700"' : ""}>${label}</button>`).join("");
    brandsEl.innerHTML = brandNames.map((b) => `<label><input type="checkbox" value="${escP(b)}" ${state.brands.has(b) ? "checked" : ""}>${escP(b)}</label>`).join("");
    extraEl.innerHTML = FILTERS.map((f) => f.type === "select"
      ? `<label for="pf-${f.id}"><b>${f.label}</b></label><select id="pf-${f.id}" data-f="${f.id}">${f.options.map(([v, l]) => `<option value="${v}" ${state.f[f.id] === v ? "selected" : ""}>${l}</option>`).join("")}</select>`
      : `<label class="pf-opt"><input type="checkbox" data-f="${f.id}" ${state.f[f.id] ? "checked" : ""}>${f.label}</label>`).join("");
  };

  const apply = () => {
    const words = normP(state.q).split(/[,、]/).filter(Boolean);
    const cats = (GROUPS.find((g) => g[0] === state.g) || GROUPS[0])[2];
    let r = products.filter((p) => {
      if (cats && !cats.includes(p.category)) return false;
      if (state.brands.size && !state.brands.has(p.brand)) return false;
      if (words.length) { const hay = normP([p.brand, p.name, p.id, p.spec, p.material].join(" ")); if (!words.every((w) => hay.includes(w))) return false; }
      return FILTERS.every((f) => !state.f[f.id] || f.test(p, state.f[f.id]));
    });
    if (state.sort === "price-asc") r.sort((a, b) => (a.price ?? 1e9) - (b.price ?? 1e9));
    else if (state.sort === "price-desc") r.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    else if (state.sort === "weight-asc") r.sort((a, b) => (a.weight_g ?? 1e9) - (b.weight_g ?? 1e9));
    return r;
  };

  let shown = 24;
  const viewEl = document.getElementById("pf-view");
  const drawViews = () => { viewEl.innerHTML = VIEWS.map(([id, label]) => `<button type="button" data-view="${id}" aria-pressed="${id === state.view}">${VIEW_ICON[id]}<span>${label}</span></button>`).join(""); };
  const img = (p, cls) => {
    const ph = photoOf(p), alt = escP(p.brand + " " + p.name);
    if (!ph) return `<a class="${cls} ph-none" href="${SITE_BASE}products/${escP(p.id)}.html" aria-hidden="true" tabindex="-1"><span>${escP(p.brand)}</span></a>`;
    if (ph.rk) return `<a class="${cls}" href="${escP(rkHref(ph.rk.url))}" target="_blank" rel="sponsored noopener" data-shop="rakuten" data-item="${escP(p.id)}"><img src="${escP(ph.src)}" alt="${alt}の商品画像（楽天市場）" loading="lazy"><i class="rk-badge">楽天</i></a>`;
    return `<a class="${cls}" href="${SITE_BASE}products/${escP(p.id)}.html"><img src="${escP(ph.src)}" alt="${alt}の特徴をまとめたイメージ（AI生成）" loading="lazy"></a>`;
  };
  const price = (p) => (p.price ? `¥${p.price.toLocaleString()}` : "価格：不明");
  const card = (p) => {
    const link = `${SITE_BASE}products/${escP(p.id)}.html`;
    if (state.view === "grid") return `<div class="ptile">${img(p, "ptile-img")}<a class="ptile-body" href="${link}"><span class="eyebrow">${escP(p.brand)}</span><b>${escP(p.name)}</b><span class="mono">${price(p)}</span></a></div>`;
    if (state.view === "list") return `<div class="prow">${img(p, "prow-img")}<a class="prow-body" href="${link}"><span class="eyebrow">${escP(p.brand)}</span><b>${escP(p.name)}</b><span class="mono">${price(p)}${p.weight_g ? `　${p.weight_g.toLocaleString()}g` : ""}</span></a><button type="button" data-product="${escP(p.id)}" aria-label="${escP(p.name)}の購入先を見る">購入先</button></div>`;
    const tags = [(p.season || []).map((s) => SEASONP[s]).filter(Boolean).join("・"), GTX(p) ? "ゴアテックス" : "", p.capacity_l ? `${p.capacity_l}L` : ""].filter(Boolean);
    const meta = [p.price ? `¥${p.price.toLocaleString()}（税込）` : "価格：不明", p.weight_g ? `重量 ${p.weight_g.toLocaleString()}g` : ""].filter(Boolean).join("　");
    return `<div class="pcard">${photoOf(p) ? img(p, "pcard-img") : ""}<span class="eyebrow">${escP(p.brand)}</span><b>${escP(p.name)}</b>
        <span class="spec">${escP(p.spec)}</span>
        ${tags.length ? `<span class="tags">${tags.map((t) => `<span class="tag">${escP(t)}</span>`).join("")}</span>` : ""}
        ${(p.features || []).length ? `<span class="sub">${escP(p.features[0])}</span>` : ""}
        <span class="mono" style="font-size:13px">${escP(meta)}</span>
        <span class="acts"><a href="${link}">詳しく見る</a><button type="button" data-product="${escP(p.id)}">購入先を見る</button></span></div>`;
  };
  const draw = () => {
    const r = apply();
    document.getElementById("pf-count").textContent = `${r.length}件`;
    document.getElementById("pf-bsel").textContent = state.brands.size ? [...state.brands].join("、") + "（タップで変更）" : "すべて（タップで選ぶ・複数可）";
    listEl.className = "pf-list pf-list--" + state.view;
    listEl.innerHTML = (r.length ? `<div class="pf-items">${r.slice(0, shown).map(card).join("")}</div>` : "") + (r.length > shown ? `<button class="btn" type="button" id="pf-more" style="margin-top: 12px; width: 100%; background: var(--surface); color: var(--ink); border: 1.5px solid var(--ink)">もっと見る（残り${r.length - shown}件）</button>` : "") || '<div class="empty">条件に合う商品がありません。条件をゆるめてみてください。</div>';
    const credit = document.getElementById("pf-credit");
    if (credit) credit.hidden = !r.slice(0, shown).some((p) => !p.ai_image && p.rakuten_image);
    const m = document.getElementById("pf-more"); if (m) m.addEventListener("click", () => { shown += 24; draw(); });
    const u = new URLSearchParams();
    if (state.q) u.set("q", state.q); if (state.g !== "all") u.set("g", state.g); if (state.brands.size) u.set("brand", [...state.brands].join(","));
    if (state.sort) u.set("sort", state.sort); if (state.view !== (loadView() || "grid")) u.set("view", state.view); FILTERS.forEach((f) => { if (state.f[f.id]) u.set(f.id, state.f[f.id]); });
    history.replaceState(null, "", u.toString() ? "?" + u : location.pathname);
  };

  drawControls(); drawViews(); draw();
  const reset = () => { shown = 24; draw(); };
  viewEl.addEventListener("click", (e) => { const b = e.target.closest("[data-view]"); if (!b) return; state.view = b.dataset.view; saveView(state.view); drawViews(); draw(); });
  document.getElementById("pf-q").addEventListener("input", (e) => { state.q = e.target.value; reset(); });
  document.getElementById("pf-sort").addEventListener("change", (e) => { state.sort = e.target.value; reset(); });
  catsEl.addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (b) { state.g = b.dataset.g; drawControls(); reset(); } });
  brandsEl.addEventListener("change", (e) => { e.target.checked ? state.brands.add(e.target.value) : state.brands.delete(e.target.value); reset(); });
  extraEl.addEventListener("change", (e) => { const id = e.target.dataset.f; if (!id) return; state.f[id] = e.target.type === "checkbox" ? (e.target.checked ? "1" : "") : e.target.value; reset(); });
});
