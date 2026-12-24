#!/usr/bin/env python3
"""4商品を1枚にまとめた写真（白い背景）を切り分けて、それぞれの商品の写真としてサイトに入れる（2026-12-24）
使い方: python3 tools/photo-batch/attach.py <回> <画像ファイル>
できるもの：img/cut/<商品id>.webp（背景なし）、img/products/<商品id>.jpg、一覧用の写真、data/product-images.json の記録（plain:true＝説明の入っていない写真）
白い商品は背景と区別しにくいので、できた切り抜きを必ず目で見る。
"""
import datetime, json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
n, src = int(sys.argv[1]), sys.argv[2]
B = json.load(open("content/photo-batches.json", encoding="utf-8")); ids = B["batches"][n - 1]["ids"]
P = {p["id"]: p for p in json.load(open("data/products.json", encoding="utf-8"))["products"]}
reg = json.load(open("data/product-images.json", encoding="utf-8"))
today = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=9)).strftime("%Y-%m-%d")
full = Image.open(src).convert("RGB"); a = np.asarray(full).astype(int); H, W = a.shape[:2]
bgc = np.median(np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3)]), axis=0)
lab, k = nd.label(np.abs(a - bgc).max(2) <= 9)   # 背景に近い色の、ひとつながりの場所
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
size = np.bincount(lab.ravel())
bg = np.isin(lab, [i for i in range(1, k + 1) if i in edge or size[i] > W * H * .00012])  # 外側と、すき間（ひもの輪など）
fg = nd.binary_opening(~bg, iterations=1)
L, m = nd.label(nd.binary_dilation(fg, iterations=3)); L = L * fg
boxes = nd.find_objects(L); area = np.bincount(L.ravel(), minlength=m + 1)
for q, i in enumerate(ids):
    if i not in P: sys.exit(f"商品がありません: {i}")
    qx, qy = q % 2, q // 2; keep = []
    for j in range(1, m + 1):
        if boxes[j - 1] is None or area[j] < W * H * .00004: continue
        s = boxes[j - 1]; cy, cx = (s[0].start + s[0].stop) / 2 / H, (s[1].start + s[1].stop) / 2 / W
        if (cx >= .5) == bool(qx) and (cy >= .5) == bool(qy): keep.append(j)
    mask = np.isin(L, keep); ys, xs = np.where(mask)
    if len(ys) < W * H * .01: sys.exit(f"{q + 1}番の商品が見つかりません")
    y0, y1, x0, x1 = ys.min() - 3, ys.max() + 4, xs.min() - 3, xs.max() + 4
    if min(y0, x0) < 0 or y1 > H or x1 > W: print(f"注意: {i} が画像の端で切れています")
    y0, x0 = max(y0, 0), max(x0, 0)
    c = a[y0:y1, x0:x1]; mk = mask[y0:y1, x0:x1]
    core = nd.binary_erosion(mk, iterations=2)       # ふちは白が混ざるので、内側の色を延ばして塗る
    idx = nd.distance_transform_edt(~core, return_distances=False, return_indices=True)
    rgb = np.where(core[..., None], c, c[idx[0], idx[1]]).astype("uint8")
    al = Image.fromarray((nd.binary_erosion(mk, iterations=1) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(.8))
    cut = Image.fromarray(rgb).convert("RGBA"); cut.putalpha(al)
    s = 640 / max(cut.size); cut = cut.resize((round(cut.width * s), round(cut.height * s)), Image.LANCZOS)
    cut.save(f"img/cut/{i}.webp", quality=88, method=6)
    page = Image.new("RGB", (1280, 1600), "white"); s = min(1040 / cut.width, 1300 / cut.height)
    big = cut.resize((round(cut.width * s), round(cut.height * s)), Image.LANCZOS)
    page.paste(big, ((1280 - big.width) // 2, (1600 - big.height) // 2), big); page.save(f"img/products/{i}.jpg", quality=86, optimize=True)
    p = P[i]; old = reg.get(i) or {}
    if old and not old.get("plain"): sys.exit(f"{i} には説明つきの写真がもうあります")
    reg[i] = {"image": f"img/products/{i}.jpg", "w": 1280, "h": 1600, "article": "", "date": today, "plain": True, "alt": f"{p['brand']} {p['name']}のイメージ画像（AI生成）"}
    print("○", i, cut.size)
def save(f, v, nl): open(f, "w", encoding="utf-8").write(json.dumps(v, ensure_ascii=False, indent=1) + nl)
save("data/product-images.json", reg, "\n")
B["batches"][n - 1]["done"] = today; save("content/photo-batches.json", B, "")
for c in ["python3 tools/make_thumbs.py --cut " + " ".join(ids), "node tools/build-articles.mjs", "node tools/build-products.mjs", "node tools/build-product-pages.mjs", "node tools/build-map.mjs", "node tools/apply-shell.mjs"]:
    subprocess.run(c, shell=True, check=True, stdout=subprocess.DEVNULL)
print("サイトを作り直しました。切り抜きを目で見てから、commit → push")
