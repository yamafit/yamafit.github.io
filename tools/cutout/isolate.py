#!/usr/bin/env python3
"""背景を消した画像（cut.mjs の出力）から、いちばん大きい「商品」だけを残して img/cut/<名前>.webp にする。
説明の札・丸い拡大写真・引き出し線は、細いつながりを切って落とす。
  python3 tools/cutout/isolate.py <cut.mjs の出力フォルダ> [名前 …]
"""
import glob, json, os, sys
import cv2, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "img", "cut"); os.makedirs(OUT, exist_ok=True)
ERASE = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "erase.json"), encoding="utf-8"))
el = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))

def isolate(im, cutw=25):
    a = im[:, :, 3]; h, w = a.shape
    solid = (a > 128).astype(np.uint8)
    core = cv2.morphologyEx(solid, cv2.MORPH_OPEN, el(cutw))
    n, lab, st, ce = cv2.connectedComponentsWithStats(core)
    if n < 2: return None
    # 大きくて、真ん中に近いもの
    best = max(range(1, n), key=lambda i: st[i, 4] * (1 - .55 * abs(ce[i][0] / w - .5) * 2))
    keep = (lab == best).astype(np.uint8)
    # 切り落とした細い部分（ひも・ループ）を、商品のすぐ近くだけ戻す
    grown = keep
    for _ in range(5): grown = cv2.dilate(grown, el(7)) & solid
    grown = cv2.dilate(grown, el(5))
    na = cv2.GaussianBlur((a * grown).astype(np.uint8), (0, 0), .8)
    ys, xs = np.where(na > 16); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    out = im.copy(); out[:, :, 3] = na
    return out[y0:y1, x0:x1]

if __name__ == "__main__":
    src = sys.argv[1]; names = sys.argv[2:] or sorted(os.path.basename(f)[:-4] for f in glob.glob(os.path.join(src, "*.png")))
    for n in names:
        out = os.path.join(OUT, n + ".webp"); er = ERASE.get(n, [])
        if er is False:
            if os.path.exists(out): os.remove(out)
            continue
        im = cv2.imread(os.path.join(src, n + ".png"), cv2.IMREAD_UNCHANGED); H, W = im.shape[:2]
        for r in er:
            if len(r) == 3: cv2.circle(im, (round(r[0] * W), round(r[1] * H)), round(r[2] * W), (0, 0, 0, 0), -1)
            else: im[round(r[1] * H):round(r[3] * H), round(r[0] * W):round(r[2] * W), 3] = 0
        im = isolate(im)
        if im is None: print("商品が見つからない", n); continue
        s = min(1, 640 / max(im.shape[:2])); im = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
        cv2.imwrite(out, im, [cv2.IMWRITE_WEBP_QUALITY, 84])
