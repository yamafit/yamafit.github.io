#!/usr/bin/env python3
"""切り抜きの欠け（説明の札が商品に重なっていた所）を直す。直し方は tools/cutout/mend.json（位置は切り抜き後の 0〜1）。
  python3 tools/cutout/mend.py            書いてある商品をぜんぶ
  python3 tools/cutout/mend.py <商品id> … 指定した商品だけ（isolate.py からも自動で呼ばれる）
  x      [左,上,右,下] か [[x,y],…]     消す
  mirror [軸のx, 左,上,右,下]            反対側の袖などを左右反転して入れる（上着だけ。ロゴのある所には使わない）
  fillm  [軸のx, [x,y],…]                反対側を反転して、欠けている所だけに入れる（形は [x,y] の囲み）
  down   [左,上,右,下]                    すぐ上の生地をそのまま下へのばす（裾の欠け）
  poly   [[r,g,b], [x,y], …]              単色でぬる（黒い靴底・黒い生地だけ）
"""
import json, os, sys
import cv2, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SPEC = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "mend.json"), encoding="utf-8"))

def mend(im, ops):
    h, w = im.shape[:2]; im = im.copy()
    soft = lambda pts: cv2.GaussianBlur(cv2.fillPoly(np.zeros((h, w), np.uint8), [np.array([[x * w, y * h] for x, y in pts], np.int32)], 255, cv2.LINE_AA), (0, 0), .9)
    box = lambda r: [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]
    for op, v in ops:
        if op == "x":
            m = soft(v if isinstance(v[0], list) else box(v)); im[:, :, 3] = (im[:, :, 3] * (1 - m / 255.)).astype(np.uint8)
        elif op == "mirror":
            M = np.float32([[-1, 0, 2 * v[0] * w], [0, 1, 0]]); f = cv2.warpAffine(im, M, (w, h)); m = soft(box(v[1:]))[..., None] / 255.
            al = lambda i: i[:, :, 3:4].astype(np.float32) / 255; a = al(f) * m + al(im) * (1 - m)
            rgb = (f[:, :, :3] * al(f) * m + im[:, :, :3] * al(im) * (1 - m)) / np.maximum(a, 1e-3)
            im = np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8)
        elif op == "fillm":
            f = cv2.warpAffine(im, np.float32([[-1, 0, 2 * v[0] * w], [0, 1, 0]]), (w, h)); m = soft(v[1:])[..., None] / 255.; keep = im[:, :, 3:4] / 255.
            im[:, :, :3] = np.where(m > 0, im[:, :, :3] * keep + f[:, :, :3] * (1 - keep), im[:, :, :3]).astype(np.uint8)
            im[:, :, 3] = np.maximum(im[:, :, 3], (m[..., 0] * f[:, :, 3]).astype(np.uint8))
        elif op == "down":
            x0, y0, x1, y1 = [round(q * s) for q, s in zip(v, (w, h, w, h))]; n = y1 - y0; im[y0:y1, x0:x1] = im[y0 - n:y0, x0:x1][::-1]; im[y0:y1, x0:x1, 3] = 255
        elif op == "poly":
            m = soft(v[1:])[..., None] / 255.; keep = im[:, :, 3:4] / 255.; m2 = m * (1 - keep); r, g, b = v[0]
            im[:, :, :3] = (im[:, :, :3] * (1 - m2) + np.array([b, g, r]) * m2).astype(np.uint8); im[:, :, 3] = np.maximum(im[:, :, 3], (m[..., 0] * 255).astype(np.uint8))
    return im

if __name__ == "__main__":
    for n in sys.argv[1:] or [k for k in SPEC if k[0] != "_"]:
        f = os.path.join(ROOT, "img", "cut", n + ".webp")
        if n in SPEC and os.path.exists(f): cv2.imwrite(f, mend(cv2.imread(f, cv2.IMREAD_UNCHANGED), SPEC[n]), [cv2.IMWRITE_WEBP_QUALITY, 90])
