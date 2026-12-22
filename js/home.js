// ホーム：横に送る道具の台／きょうの2点（朝7時・昼12時）／今週の7選／重さと値段で探す／特集／診断の入口
(() => {
  const escH = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const J = (u) => fetch(SITE_BASE + u, { cache: "no-cache" }).then((r) => r.json());
  const now = new Date(Date.now() + 9 * 3600e3), today = now.toISOString().slice(0, 10), hour = now.getUTCHours();
  const yen = (n) => `¥${n.toLocaleString()}`;
  const $ = (id) => document.getElementById(id);
  const photo = (path, crop, alt = "") => `<img src="${escH(SITE_BASE + thumbOf(path, crop))}" data-full="${escH(SITE_BASE + path)}" alt="${escH(alt)}" loading="lazy" onerror="if(this.dataset.full){this.src=this.dataset.full;this.dataset.full=''}">`;
  const md = (s) => { const [, m, d] = s.split("-").map(Number); return `${m}/${d}`; };
  const addDays = (s, n) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // ヘッダー：空の上では透明、下へ送ったら白
  const head = document.querySelector(".is-home .header"), hero = document.querySelector(".hero");
  if (head && hero) new IntersectionObserver(([e]) => head.classList.toggle("is-solid", !e.isIntersecting), { rootMargin: "-60px 0px 0px 0px" }).observe(document.getElementById("hero-h"));

  // 道具の台：横に送る動きはブラウザのスクロールそのもの。大きさや背景の動きは CSS（animation-timeline）が受け持つ
  const stage = $("stage");
  if (stage) {
    const bg = $("hero-img"), gears = [...stage.children], gw = () => gears[0].offsetWidth, now = () => Math.round(stage.scrollLeft / gw());
    const size = () => { hero.style.setProperty("--pan", `${Math.min(0, hero.clientWidth - bg.offsetWidth)}px`); }; size(); bg.addEventListener("load", size); addEventListener("resize", size);
    const [prev, next] = document.querySelectorAll(".stage-btn");
    const go = (n) => stage.scrollTo({ left: n * gw(), behavior: calm ? "auto" : "smooth" });
    prev.addEventListener("click", () => go(now() - 1)); next.addEventListener("click", () => go(now() + 1));
    const ends = () => { prev.disabled = now() <= 0; next.disabled = now() >= gears.length - 1; }; ends();
    stage.addEventListener("scroll", ends, { passive: true });
    // animation-timeline が使えないブラウザだけ、同じ動きをここで付ける
    if (!calm && !CSS.supports("animation-timeline: view()")) {
      const im = gears.map((g) => g.querySelector(".gear-img")), tx = gears.map((g) => g.querySelector(".gear-t")); let on = false;
      const draw = () => { on = false; const w = gw(), W = stage.clientWidth, x = stage.scrollLeft, half = (W + w) / 2;
        gears.forEach((_, i) => { const t = Math.max(-1, Math.min(1, (i * w - x) / half)), k = Math.abs(t); im[i].style.transform = `translate3d(${(-34 * t).toFixed(2)}%,0,0) scale(${(1 - .5 * k).toFixed(3)})`; tx[i].style.opacity = Math.max(0, Math.min(1, 1 - (k - .08) / .44)).toFixed(2); });
        const pan = parseFloat(hero.style.getPropertyValue("--pan")) || 0; bg.style.transform = `translate3d(${(pan * x / Math.max(1, stage.scrollWidth - W)).toFixed(1)}px,0,0)`; };
      stage.addEventListener("scroll", () => { if (!on) { on = true; requestAnimationFrame(draw); } }, { passive: true }); addEventListener("resize", draw); bg.addEventListener("load", draw); draw();
    }
  }

  // 特集：期間が過ぎたものは外す
  document.querySelectorAll(".ita[data-to]").forEach((a) => { a.hidden = today < a.dataset.from || today > a.dataset.to; });
  // 診断：1問目はここで答える（js/diagnosis.js と同じ場所に覚える）
  document.querySelectorAll("[data-terrain]").forEach((a) => a.addEventListener("click", () => { try { const k = "yamafit.answers", v = JSON.parse(sessionStorage.getItem(k) || "{}"); sessionStorage.setItem(k, JSON.stringify({ ...v, terrain: a.dataset.terrain })); } catch {} }));

  // きょうの2点と今週の7選
  Promise.all([J("data/articles.json"), J("data/noon-picks.json").catch(() => ({})), J("data/home.json").catch(() => ({ products: {} }))]).then(async ([all, noon, home]) => {
    const auto = all.filter((a) => a.week); if (!auto.length) return;
    const t = auto.find((a) => a.date === today) || [...auto].filter((a) => a.date <= today).sort((a, b) => b.date.localeCompare(a.date))[0];
    const cards = [];
    if (t) cards.push(`<a class="kyo-one" href="${SITE_BASE}articles/${escH(t.slug)}.html"><span class="kyo-time">${t.date === today ? "7:00" : md(t.date)}</span><span class="kyo-img" ${t.image ? "" : 'hidden'}>${t.image ? photo(t.image, true, "") : ""}</span><b>${escH(t.title)}</b><span class="link-more">記事を読む</span></a>`);
    const n = noon[today]; let p = n && n.image && (home.products || {})[n.id];
    if (n && n.image && !p) p = ((await J("data/products.json").catch(() => ({ products: [] }))).products || []).find((x) => x.id === n.id);
    if (p) cards.push(`<a class="kyo-one" href="${SITE_BASE}products/${escH(n.id)}.html"><span class="kyo-time">12:00</span><span class="kyo-img">${photo(n.image, true, "")}</span><b>${escH(p.brand)}<br>${escH(p.name)}</b>${p.price ? `<span class="price-tag">${yen(p.price)}<small>税込</small></span>` : ""}<span class="link-more">商品を見る</span></a>`);
    else cards.push(`<div class="kyo-one"><span class="kyo-time">12:00</span><span class="kyo-img kyo-wait">${iconImg("pack-l")}<br>${hour < 12 ? "昼の1点は、正午に出します。" : "今日の昼の1点は、準備ができしだい出します。"}</span></div>`);
    $("kyo").innerHTML = cards.join(""); $("kyo-sec").hidden = false;
    if (p && hour >= 12 && innerWidth < 760) requestAnimationFrame(() => { const k = $("kyo"); k.scrollLeft = k.scrollWidth; });

    const DAYS = ["月", "火", "水", "木", "金", "土", "日"], SLOT = ["アウター", "ザック", "アウター", "シューズ", "アウター", "ザック", "シューズ"], SLOT_IC = ["shell", "pack-s", "down-hood", "boot", "fleece", "pack-l", "shoe"];
    const week = auto.map((a) => a.week).sort().pop(), by = Object.fromEntries(auto.filter((a) => a.week === week).map((a) => [a.day, a]));
    $("week").innerHTML = DAYS.map((d, i) => { const a = by[i], date = addDays(week, i), cls = `day${date === today ? " is-today" : ""}`; const h = `<span class="day-h"><b>${d}</b><span>${md(date)}</span></span>`;
      return a ? `<a class="${cls}" href="${SITE_BASE}articles/${escH(a.slug)}.html">${h}<span class="day-img">${a.image ? photo(a.image, true, "") : iconImg(SLOT_IC[i])}</span><span class="day-t">${escH(a.title.split("：")[0])}</span></a>`
        : `<div class="${cls} is-yet">${h}<span class="day-img">${iconImg(SLOT_IC[i])}</span><span class="day-t" style="font-weight:400;color:var(--ink-sub)">${SLOT[i]}<br>${date < today ? "準備中" : "朝7時に出します"}</span></div>`; }).join("");
    $("week-sec").hidden = false;
    const cur = $("week").querySelector(".is-today"); if (cur && innerWidth < 1040) requestAnimationFrame(() => { $("week").scrollLeft = Math.max(0, cur.offsetLeft - 20); });
  }).catch(() => {});

  // 重さと値段で探す（data/plot.json：[id, ブランド, 商品名, 重さ, 価格, 写真]）。つまみで範囲を決めると、合う商品が並ぶ
  const KN = { boots: "登山靴", pack: "ザック", rain: "レインウェア", wear: "ウェア", pants: "パンツ", tent: "テント" };
  J("data/plot.json").then((D) => {
    const cats = $("kura-cats"), list = $("hani-list"), more = $("hani-more"); if (!cats) return;
    const keys = Object.keys(KN).filter((k) => (D[k] || []).length > 9), PAGE = 6;
    const g = (v) => (v >= 1000 ? `${+(v / 1000).toFixed(2)}kg` : `${v}g`), R = [...document.querySelectorAll(".hani-one")].map((el) => ({ el, i: el.dataset.r === "w" ? 3 : 4, fmt: el.dataset.r === "w" ? g : yen, out: el.querySelector("output"), bar: el.querySelector("i"), in: [...el.querySelectorAll("input")], stops: [] }));
    let key = "", sort = "w", shown = PAGE;
    cats.innerHTML = keys.map((k) => `<button class="cat" type="button" data-k="${k}">${KN[k]}</button>`).join("");
    // 目盛り：商品の多いところほど細かく（どこを動かしても一覧が変わるように）
    const stops = (vals, unit) => { const a = [...vals].sort((x, y) => x - y), n = Math.min(24, a.length), s = new Set([Math.floor(a[0] / unit) * unit]); for (let i = 1; i < n; i++) s.add(Math.round(a[Math.round((a.length - 1) * i / n)] / unit) * unit); s.add(Math.ceil(a[a.length - 1] / unit) * unit); return [...s].sort((x, y) => x - y); };
    const range = (r) => { const [a, b] = r.in.map((x) => +x.value); return [r.stops[Math.min(a, b)], r.stops[Math.max(a, b)]]; };
    const draw = () => {
      const lim = R.map((r) => { const v = range(r), [a, b] = r.in.map((x) => +x.value), m = r.stops.length - 1; r.out.textContent = `${r.fmt(v[0])} 〜 ${r.fmt(v[1])}`; r.bar.style.left = `${Math.min(a, b) / m * 100}%`; r.bar.style.right = `${100 - Math.max(a, b) / m * 100}%`; r.in.forEach((x) => x.setAttribute("aria-valuetext", r.fmt(r.stops[+x.value]))); return v; });
      const hit = D[key].filter((x) => R.every((r, j) => x[r.i] >= lim[j][0] && x[r.i] <= lim[j][1])).sort((a, b) => (sort === "w" ? a[3] - b[3] || a[4] - b[4] : a[4] - b[4] || a[3] - b[3]));
      $("hani-n").textContent = hit.length;
      list.innerHTML = hit.slice(0, shown).map((x) => `<a class="hani-item" href="${SITE_BASE}products/${escH(x[0])}.html">${x[5] ? photo(x[5], true) : `<span class="noimg">${iconImg(x[6])}</span>`}<span class="hani-t"><small>${escH(x[1])}</small><b>${escH(x[2])}</b><span class="hani-v"><span>${g(x[3])}</span><span>${yen(x[4])}</span></span></span></a>`).join("") || '<p class="empty">この範囲の商品はありません。つまみを広げてください。</p>';
      more.hidden = hit.length <= shown; more.textContent = `もっと見る（残り${hit.length - shown}点）`;
    };
    const pick = (k) => { key = k; shown = PAGE; cats.querySelectorAll("[data-k]").forEach((x) => (x.dataset.k === k ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current")));
      R.forEach((r) => { r.stops = stops(D[k].map((x) => x[r.i]), r.i === 3 ? 10 : 1000); r.in.forEach((x, j) => { x.max = r.stops.length - 1; x.value = j ? r.stops.length - 1 : 0; }); }); draw(); };
    let on = false; const later = () => { shown = PAGE; if (!on) { on = true; requestAnimationFrame(() => { on = false; draw(); }); } };
    R.forEach((r) => r.in.forEach((x) => x.addEventListener("input", later)));
    cats.addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b) pick(b.dataset.k); });
    $("hani-sort").addEventListener("click", (e) => { const b = e.target.closest("[data-s]"); if (!b) return; sort = b.dataset.s; shown = PAGE; $("hani-sort").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); draw(); });
    more.addEventListener("click", () => { shown += 12; draw(); });
    $("kura-sec").hidden = false; pick(keys[0]);
  }).catch(() => {});
})();
