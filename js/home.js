// ホーム：横に送る道具の台／Instagramで紹介した商品／迷ったら、この3つ／診断の入口／特集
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

  // Instagramで紹介した商品：朝（記事）と昼（商品）を、新しい順に1列で
  const home = J("data/home.json").catch(() => ({ products: {}, picks: {} }));
  Promise.all([J("data/articles.json"), J("data/noon-picks.json").catch(() => ({})), home]).then(async ([all, noon, H]) => {
    const yest = addDays(today, -1), feed = [];
    for (const a of all) if (a.week && a.image && a.date <= today) feed.push({ d: a.date, h: 7, href: `articles/${a.slug}.html`, id: a.pid, img: a.image, t: a.title.split("：")[0] });
    for (const [d, n] of Object.entries(noon)) if (n && n.image && (d < today || (d === today && hour >= 12))) feed.push({ d, h: 12, href: `products/${n.id}.html`, id: n.id, img: n.image });
    feed.sort((a, b) => b.d.localeCompare(a.d) || b.h - a.h); const top = feed.slice(0, 10); if (!top.length) return;
    const P = await Promise.all(top.map((x) => (x.id ? (H.products || {})[x.id] || J(`data/item/${x.id}.json`).catch(() => null) : null)));
    $("feed").innerHTML = top.map((x, i) => { const p = P[i]; if (!p && !x.t) return ""; const day = x.d === today ? "きょう" : x.d === yest ? "きのう" : md(x.d);
      return `<a class="rcard" href="${SITE_BASE}${escH(x.href)}"><span class="rcard-img">${photo(x.img, true)}<i${x.d === today ? ' class="is-new"' : ""}>${day} ${x.h === 7 ? "朝" : "昼"}</i></span><small>${escH(p ? p.brand : "")}</small><b>${escH(p ? p.name : x.t)}</b>${p && p.price ? `<span class="price-tag">${yen(p.price)}</span>` : ""}</a>`; }).join("");
  }).catch(() => {});

  // 迷ったら、この3つ
  home.then((H) => {
    const box = $("picks"), tabs = $("pick-tabs"), seg = $("pick-g"), all = $("pick-all"); if (!box || !H.picks || !H.picks.boots) return;
    const KN = { boots: "登山靴", pack: "ザック", rain: "レインウェア", down: "ダウン" }; let k = "boots", g = PICKG.get();
    tabs.innerHTML = Object.keys(KN).filter((x) => H.picks[x]).map((x) => `<button class="cat" type="button" data-k="${x}">${KN[x]}</button>`).join("");
    const draw = () => { box.innerHTML = H.picks[k][g].map(pickCard).join("");
      tabs.querySelectorAll("button").forEach((b) => (b.dataset.k === k ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"))); seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.g === g));
      all.href = `${SITE_BASE}category.html?c=${k}`; all.querySelector("span").innerHTML = `${KN[k]}をぜんぶ見る<small>値段・重さ・ブランドでしぼれます</small>`; };
    const swap = () => { draw(); if (!calm) box.animate([{ opacity: .2, transform: "translate3d(14px,0,0)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.22,.9,.24,1)" }); };
    tabs.addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (b && b.dataset.k !== k) { k = b.dataset.k; swap(); } });
    seg.addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (b && b.dataset.g !== g) { g = b.dataset.g; PICKG.set(g); swap(); } });
    draw(); $("pick-sec").hidden = false;
  });
})();
