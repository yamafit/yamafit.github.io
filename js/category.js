// カテゴリページ：?c=boots など。軽い一覧（data/list/<種類>.json。tools/build-map.mjs が作る）を読む
const CATS = {
  boots: { label: "登山靴", lead: "ローカットとミッドカットの違い、行き先に合う一足の選び方。", product: "boots", words: ["登山靴", "トレッキングシューズ", "シューズ", "ブーツ"] },
  pack: { label: "ザック", lead: "日帰りから泊まりまで、容量と背負い心地の選び方。", product: "pack", words: ["ザック", "バックパック", "リュック"] },
  poles: { label: "ポール", lead: "膝への負担や荷物の軽さに合わせた、トレッキングポールの選び方。", product: "poles", words: ["トレッキングポール", "ポール", "ストック"] },
  gtx: { label: "ゴアテックス", lead: "防水・透湿のゴアテックス製品を、ジャケット・パンツ・靴にまとめて比較できます。", product: null, words: ["ゴアテックス", "GORE-TEX"] },
  rain: { label: "レインウェア", lead: "耐水圧だけでなく、蒸れにくさで選ぶレインウェア。", product: "rain", words: ["レインウェア", "レインジャケット", "ゴアテックス", "GORE-TEX"] },
  down: { label: "ダウン", lead: "秋冬の山小屋や休憩の防寒から、雪山・街まで。フィルパワーや重さ、防水・防風の有無で選べるダウンジャケットとベスト。", product: null, words: ["ダウン", "ダウンジャケット", "ヌプシ", "フィルパワー"] },
  wear: { label: "ウェア", lead: "季節に合わせた重ね着と、街でも着られる山のウェア。", product: "wear", words: ["ジャケット", "ウェア", "フリース", "パンツ"] },
  pants: { label: "パンツ", lead: "動きやすさと撥水、街でも穿ける山のパンツの選び方。", product: "pants", words: ["パンツ", "トレッキングパンツ", "ショーツ", "タイツ", "レギンス"] },
  tent: { label: "テント泊", lead: "テントや寝具など、泊まりの装備を選ぶヒント。", product: "tent", words: ["テント", "シュラフ", "寝袋", "キャンプ"] },
};
document.addEventListener("DOMContentLoaded", async () => {
  const $ = (id) => document.getElementById(id), esc = escS;
  const params = new URLSearchParams(location.search), key = params.get("c"), k = CATS[key] ? key : "boots", cat = CATS[k];
  document.title = `${cat.label}｜ヤマフィット`;
  $("cat-title").textContent = cat.label; $("cat-lead").textContent = cat.lead; $("crumb").textContent = cat.label;
  $("cat-items-title").textContent = `${cat.label}をぜんぶ見る`;
  $("cat-nav").innerHTML = ["boots", "pack", "rain", "wear", "down", "gtx", "pants", "tent", "poles"].map((id) => [id, CATS[id]]).map(([id, c]) => `<a class="cat" href="category.html?c=${id}"${id === k ? ' aria-current="page"' : ""}>${c.label}</a>`).join("");
  $("cat-news-all").href = "articles.html?t=brand&q=" + encodeURIComponent(cat.words[0]);
  $("cat-nav").querySelector("[aria-current]").scrollIntoView({ block: "nearest", inline: "center" });

  let D; try { D = await fetch(`data/list/${k}.json`, { cache: "no-cache" }).then((r) => r.json()); } catch { $("cat-items").innerHTML = '<div class="empty">商品を読み込めませんでした。時間をおいて、もう一度開いてください。</div>'; return; }
  const all = D.items, yen = (n) => `¥${n.toLocaleString()}`, gram = (v) => (v >= 1000 ? `${+(v / 1000).toFixed(2)}kg` : `${v}g`);

  // 迷ったら、この3つ
  if (D.picks) {
    const seg = $("pick-g"), draw = () => { const g = PICKG.get(); $("picks").innerHTML = D.picks[g].map(pickCard).join(""); seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.g === g)); };
    seg.addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (b) { PICKG.set(b.dataset.g); draw(); } });
    draw(); $("cat-picks").hidden = false;
  }

  // ── しぼりこみ。条件は URL に残す（共有・戻るで元どおり） ──
  const st = { brand: params.get("b") || "", g: params.get("g") || "", sort: params.get("s") || "reco", price: null, weight_g: null };
  const PQ = { price: "p", weight_g: "w" };
  for (const r in PQ) { const m = (params.get(PQ[r]) || "").match(/^(\d*)-(\d*)$/); if (m && (m[1] || m[2])) st[r] = [Number(m[1] || 0), m[2] ? Number(m[2]) : Infinity]; }
  if (st.brand && !all.some((p) => p.brand === st.brand)) st.brand = "";
  const hitBy = (p, s) => (!s.brand || p.brand === s.brand) && (!s.g || p.gender === "unisex" || p.gender === s.g) && ["price", "weight_g"].every((r) => !s[r] || (p[r] && p[r] >= s[r][0] && p[r] <= s[r][1]));
  const sorter = { "price-asc": (a, b) => (a.price || 1e12) - (b.price || 1e12), "price-desc": (a, b) => (b.price || -1) - (a.price || -1), light: (a, b) => (a.weight_g || 1e12) - (b.weight_g || 1e12) };
  const GN = { mens: "メンズ", womens: "ウィメンズ" };
  const label = (r, v) => { const f = r === "price" ? yen : gram; return v[1] === Infinity ? `${f(v[0])}から` : v[0] <= 0 ? `${f(v[1])}まで` : `${f(v[0])}〜${f(v[1])}`; };
  const card = (p) => `<a class="gcard${p.out ? " is-gone" : ""}" href="products/${esc(p.id)}.html" data-product="${esc(p.id)}"><span class="gcard-img">${imgOrNone(p)}${p.out ? "<i>在庫なし</i>" : ""}</span><small>${esc(p.brand)}${GN[p.gender] ? `<em>${GN[p.gender]}</em>` : ""}</small><b>${esc(p.name)}</b><span class="facts">${keyFacts(p).map((x) => `<i>${esc(x)}</i>`).join("")}</span>${p.price ? `<span class="price-tag">${yen(p.price)}</span>` : '<span class="sub">価格の記載なし</span>'}</a>`;
  const line = (p) => `<a class="lrow" href="products/${esc(p.id)}.html" data-product="${esc(p.id)}"><span class="noimg">${catIcon(p)}</span><span class="lrow-t"><small>${esc(p.brand)}${GN[p.gender] ? `<em>${GN[p.gender]}</em>` : ""}</small><b>${esc(p.name)}</b><span class="facts">${keyFacts(p).map((x) => `<i>${esc(x)}</i>`).join("")}${p.out ? "<i>在庫なし</i>" : ""}</span></span>${p.price ? `<span class="price-tag">${yen(p.price)}</span>` : ""}</a>`;
  let nA = 12, nB = 20, openB = params.get("n") === "1"; // openB：写真のない商品を開いているか
  const save = () => { const q = new URLSearchParams({ c: k }); if (st.brand) q.set("b", st.brand); if (st.g) q.set("g", st.g); for (const r in PQ) if (st[r]) q.set(PQ[r], `${st[r][0] || ""}-${st[r][1] === Infinity ? "" : st[r][1]}`); if (st.sort !== "reco") q.set("s", st.sort); if (openB) q.set("n", "1"); history.replaceState(null, "", "category.html?" + q); };
  const draw = () => {
    const list = all.filter((p) => hitBy(p, st)); if (sorter[st.sort]) list.sort(sorter[st.sort]);
    const A = list.filter((p) => p.ai_image || p.image), B = list.filter((p) => !(p.ai_image || p.image));
    const on = [["g", st.g && GN[st.g]], ["price", st.price && label("price", st.price)], ["weight_g", st.weight_g && label("weight_g", st.weight_g)], ["brand", st.brand]].filter((x) => x[1]);
    $("cat-on").innerHTML = `<b>${list.length}点</b>` + on.map(([id, t]) => `<button type="button" data-off="${id}">${esc(t)}<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg><span class="sr">をはずす</span></button>`).join("");
    $("f-open").classList.toggle("is-on", on.length > 0);
    const more = (n, id) => (n > 0 ? `<button class="more-btn" type="button" id="${id}">もっと見る（残り${n}点）</button>` : "");
    $("cat-items").innerHTML = !list.length ? '<div class="empty">この条件に合う商品はありません。上の条件を1つはずしてみてください。</div>'
      : (A.length ? `<div class="gcards">${A.slice(0, nA).map(card).join("")}</div>${more(A.length - nA, "more-a")}` : "")
      + (!B.length ? "" : A.length && !openB ? `<button class="more-btn" type="button" id="open-b">写真のない商品も見る（${B.length}点）</button>`
        : `${A.length ? '<h3 class="grp-title" id="b-top" tabindex="-1">写真のない商品</h3>' : ""}<div class="lrows">${B.slice(0, nB).map(line).join("")}</div>${more(B.length - nB, "more-b")}`);
    const a = $("more-a"), b = $("more-b"); if (a) a.onclick = () => { nA += 12; draw(); }; if (b) b.onclick = () => { nB += 20; draw(); };
    const o = $("open-b"); if (o) o.onclick = () => { openB = true; draw(); save(); $("b-top").focus({ preventScroll: true }); };
  };
  const reset = () => { nA = 12; nB = 20; draw(); save(); };
  $("cat-sort").value = st.sort; $("cat-sort").addEventListener("change", (e) => { st.sort = e.target.value; reset(); });
  $("cat-on").addEventListener("click", (e) => { const b = e.target.closest("[data-off]"); if (!b) return; const id = b.dataset.off; st[id] = id === "brand" || id === "g" ? "" : null; reset(); });

  // しぼりこみの画面：動かすたびに、合う数が下のボタンに出る
  const dlg = $("f-sheet"), tmp = {};
  const stops = (vals, unit) => { const a = [...vals].sort((x, y) => x - y), n = Math.min(24, a.length), s = new Set([Math.floor(a[0] / unit) * unit]); for (let i = 1; i < n; i++) s.add(Math.round(a[Math.round((a.length - 1) * i / n)] / unit) * unit); s.add(Math.ceil(a[a.length - 1] / unit) * unit); return [...s].sort((x, y) => x - y); };
  const R = [...dlg.querySelectorAll(".hani-one")].map((el) => { const r = el.dataset.r, v = all.map((p) => p[r]).filter(Boolean); el.hidden = v.length < 6; return { el, r, f: r === "price" ? yen : gram, stops: v.length < 6 ? [0, 1] : stops(v, r === "price" ? 1000 : 10), out: el.querySelector("output"), bar: el.querySelector("i"), in: [...el.querySelectorAll("input")] }; });
  const gs = [["", "すべて"], ["mens", "メンズ"], ["womens", "ウィメンズ"]].filter(([v]) => !v || all.some((p) => p.gender === v));
  const drawF = () => {
    R.forEach((r) => { const m = r.stops.length - 1, [a, b] = r.in.map((x) => +x.value), lo = Math.min(a, b), hi = Math.max(a, b);
      tmp[r.r] = lo === 0 && hi === m ? null : [lo === 0 ? 0 : r.stops[lo], hi === m ? Infinity : r.stops[hi]];
      r.out.textContent = `${r.f(r.stops[lo])} 〜 ${r.f(r.stops[hi])}`; r.bar.style.left = `${lo / m * 100}%`; r.bar.style.right = `${100 - hi / m * 100}%`; r.in.forEach((x) => x.setAttribute("aria-valuetext", r.f(r.stops[+x.value]))); });
    const n = all.filter((p) => hitBy(p, tmp)).length, ok = $("f-ok"); ok.textContent = n ? `${n}点を見る` : "合う商品がありません"; ok.disabled = !n;
    $("f-g").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.g === tmp.g));
    const sel = $("f-brand"), cnt = {}; all.filter((p) => hitBy(p, { ...tmp, brand: "" })).forEach((p) => { cnt[p.brand] = (cnt[p.brand] || 0) + 1; }); if (tmp.brand) cnt[tmp.brand] ||= 0;
    sel.innerHTML = '<option value="">すべてのブランド</option>' + Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([b, c]) => `<option value="${esc(b)}">${esc(b)}（${c}）</option>`).join(""); sel.value = tmp.brand;
  };
  const near = (r, v, up) => { if (v === Infinity) return r.stops.length - 1; let i = 0; r.stops.forEach((s, j) => { if (Math.abs(s - v) < Math.abs(r.stops[i] - v)) i = j; }); return v === 0 && !up ? 0 : i; };
  $("f-g").innerHTML = gs.map(([v, t]) => `<button type="button" class="chip" data-g="${v}">${t}</button>`).join(""); $("f-g").hidden = gs.length < 3;
  $("f-open").addEventListener("click", () => { Object.assign(tmp, st); R.forEach((r) => { r.in.forEach((x) => { x.max = r.stops.length - 1; }); r.in[0].value = st[r.r] ? near(r, st[r.r][0]) : 0; r.in[1].value = st[r.r] ? near(r, st[r.r][1], true) : r.stops.length - 1; }); drawF(); dlg.showModal(); document.body.style.overflow = "hidden"; });
  let on = false; R.forEach((r) => r.in.forEach((x) => x.addEventListener("input", () => { if (!on) { on = true; requestAnimationFrame(() => { on = false; drawF(); }); } })));
  $("f-g").addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (b) { tmp.g = b.dataset.g; drawF(); } });
  $("f-brand").addEventListener("change", (e) => { tmp.brand = e.target.value; drawF(); });
  $("f-clear").addEventListener("click", () => { tmp.g = tmp.brand = ""; R.forEach((r) => { r.in[0].value = 0; r.in[1].value = r.stops.length - 1; }); drawF(); });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close("x"); });
  dlg.addEventListener("close", () => { document.body.style.overflow = ""; if (dlg.returnValue === "ok") { Object.assign(st, { g: tmp.g, brand: tmp.brand, price: tmp.price, weight_g: tmp.weight_g }); reset(); $("cat-items-sec").scrollIntoView({ block: "start" }); } dlg.returnValue = ""; });
  draw();

  // この種類の記事
  try {
    const hit = (await fetch("data/articles.json", { cache: "no-cache" }).then((r) => r.json())).filter((a) => (k === "gtx" ? /ゴアテックス/.test(a.title) : k === "down" ? /ダウン|防寒着/.test(a.title) : (a.cats || []).includes(k))).sort((a, b) => (a.week ? 1 : 0) - (b.week ? 1 : 0) || b.date.localeCompare(a.date)).slice(0, 4);
    const ic = { boots: "boot", pack: "pack-l", poles: "poles", pants: "pants", tent: "tent", rain: "shell", gtx: "shell", down: "down-hood" }[k] || "jacket";
    $("cat-articles").innerHTML = hit.map((a) => `<a class="a-card" href="articles/${esc(a.slug)}.html"><span class="a-card-img${a.image ? "" : " a-card-img--none"}">${a.image ? `<img src="${esc(thumbOf(a.image, true))}" alt="" loading="lazy">` : iconImg(ic)}</span><b>${esc(a.title)}</b></a>`).join("");
    $("cat-art-sec").hidden = !hit.length;
  } catch {}
});
