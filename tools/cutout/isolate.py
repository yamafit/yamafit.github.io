#!/usr/bin/env python3
"""背景を消した画像（cut.mjs の出力）から、いちばん大きい「商品」だけを残して img/cut/<名前>.webp にする。
説明の札・丸い拡大写真・引き出し線は、細いつながりを切って落とす。
  python3 tools/cutout/isolate.py <cut.mjs の出力フォルダ> [名前 …]
"""
import glob, json, os, sys
import cv2, numpy as np
import mend as MEND
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "img", "cut"); os.makedirs(OUT, exist_ok=True)
ERASE = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "erase.json"), encoding="utf-8"))
LINES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "lines.json"), encoding="utf-8"))
el = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))

def unline(im, lines, width=10):
    """説明の引き出し線（lines.json。先頭が商品の上の丸い点）を、まわりの生地の色で塗り直す"""
    h, w = im.shape[:2]; a = im[:, :, 3].copy(); m = np.zeros((h, w), np.uint8); dot = m.copy()
    for l in lines:
        cv2.polylines(m, [np.array(l, np.int32)], False, 255, width); cv2.circle(dot, tuple(l[0]), 13, 255, -1)
    m |= dot
    if not m.any(): return im
    solid = (a > 128).astype(np.uint8); rest = solid.copy(); rest[m > 0] = 0
    pad = lambda i: cv2.copyMakeBorder(i, 40, 40, 40, 40, cv2.BORDER_REPLICATE)
    c1 = cv2.morphologyEx(pad(rest), cv2.MORPH_CLOSE, el(25))[40:-40, 40:-40]; c2 = cv2.morphologyEx(pad(rest), cv2.MORPH_CLOSE, el(41))[40:-40, 40:-40]
    fill = np.where(dot > 0, c2, c1).astype(np.uint8)
    body = np.where(m > 0, fill, solid).astype(np.uint8)
    inside = cv2.erode(solid, el(5)); band = cv2.dilate(m, el(25)); hole = (((m > 0) & (body > 0)) | ((band > 0) & (inside == 0))).astype(np.uint8) * 255
    rgb = cv2.inpaint(im[:, :, :3], hole, 5, cv2.INPAINT_TELEA)
    out = im.copy(); t = cv2.GaussianBlur(((m > 0) & (body > 0)).astype(np.float32), (0, 0), 1.0)[..., None]; t = np.maximum(t, ((m > 0) & (body > 0))[..., None])
    out[:, :, :3] = (rgb * t + im[:, :, :3] * (1 - t)).astype(np.uint8); out[:, :, 3] = np.where(m > 0, body * 255, a)
    return out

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

def touch(im, t):
    """仕上げの手直し（切り抜いたあとの 0〜1 の位置）。t＝まわりの色で塗る、k＝黒で塗る、x＝消す"""
    h, w = im.shape[:2]; k = max(h, w) / 640; Q = lambda l: [(round(l[i] * w), round(l[i + 1] * h)) for i in range(0, len(l), 2)]
    def mask(ls):
        m = np.zeros((h, w), np.uint8)
        for l in ls:
            if len(l) == 3: cv2.circle(m, Q(l[:2])[0], round(l[2] * k), 255, -1); continue
            q = Q(l)
            if len(q) == 1: cv2.circle(m, q[0], round(11 * k), 255, -1)
            else: cv2.polylines(m, [np.array(q, np.int32)], False, 255, round(13 * k))
        return m
    im = im.copy(); m = mask(t.get("t", []))
    if m.any():
        near = cv2.dilate(m, el(31)); hole = np.where((m > 0) | ((near > 0) & (cv2.erode(im[:, :, 3], el(5)) < 200)), 255, 0).astype(np.uint8)
        r = cv2.inpaint(im[:, :, :3].copy(), hole, 5, cv2.INPAINT_TELEA); im[:, :, :3] = np.where(m[..., None] > 0, r, im[:, :, :3])
    im[:, :, :3][mask(t.get("k", [])) > 0] = (30, 27, 26)  # 黒い生地の上に残った線
    im[:, :, 3][mask(t.get("x", [])) > 0] = 0
    return im

if __name__ == "__main__":
    src = sys.argv[1]; names = sys.argv[2:] or sorted(os.path.basename(f)[:-4] for f in glob.glob(os.path.join(src, "*.png")))
    for n in names:
        out = os.path.join(OUT, n + ".webp"); er = ERASE.get(n, [])
        if er is False:
            if os.path.exists(out): os.remove(out)
            continue
        im = cv2.imread(os.path.join(src, n + ".png"), cv2.IMREAD_UNCHANGED); H, W = im.shape[:2]
        solid = ERASE.get("_solid", {}).get(n); src0 = os.path.join(src, "..", "all", n + ".png")
        if solid and os.path.exists(src0):  # 白い生地が背景といっしょに消えたところを、元の写真から戻す
            z = np.zeros((H, W), np.uint8); cv2.fillPoly(z, [np.array([[x * W, y * H] for x, y in solid], np.int32)], 255); o = cv2.imread(src0)
            im[:, :, :3] = np.where((z > 0)[..., None], o, im[:, :, :3]); im[:, :, 3] = np.maximum(im[:, :, 3], z)
        im = unline(im, LINES.get(n, []), 17 if n in LINES.get("_wide", []) else 10)
        for r in er:
            if len(r) == 3: cv2.circle(im, (round(r[0] * W), round(r[1] * H)), round(r[2] * W), (0, 0, 0, 0), -1)
            else: im[round(r[1] * H):round(r[3] * H), round(r[0] * W):round(r[2] * W), 3] = 0
        poly = ERASE.get("_fill", {}).get(n)
        if poly:  # 札で隠れていた所を、まわりの生地で補う
            z = np.zeros((H, W), np.uint8); cv2.fillPoly(z, [np.array([[x * W, y * H] for x, y in poly], np.int32)], 255); z[im[:, :, 3] > 200] = 0; z = cv2.dilate(z, el(7))
            ys, xs = np.where(z > 0); q = 60; Y0, Y1, X0, X1 = max(0, ys.min() - q), ys.max() + q, max(0, xs.min() - q), xs.max() + q
            hole = np.where((z > 0) | (cv2.erode(im[:, :, 3], el(7)) < 200), 255, 0).astype(np.uint8)
            im[Y0:Y1, X0:X1, :3] = cv2.inpaint(im[Y0:Y1, X0:X1, :3].copy(), hole[Y0:Y1, X0:X1], 5, cv2.INPAINT_TELEA); im[:, :, 3] = np.maximum(im[:, :, 3], z)
        im = isolate(im)
        if im is None: print("商品が見つからない", n); continue
        if n in LINES.get("_touch", {}): im = touch(im, LINES["_touch"][n])
        if n in MEND.SPEC: im = MEND.mend(im, MEND.SPEC[n])
        s = min(1, 640 / max(im.shape[:2])); im = cv2.resize(im, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
        cv2.imwrite(out, im, [cv2.IMWRITE_WEBP_QUALITY, 84])
