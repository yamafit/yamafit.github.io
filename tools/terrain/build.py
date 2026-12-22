#!/usr/bin/env python3
"""ホームの鳥瞰図（山並み）の地形画像を作り直す。
  python3 tools/terrain/build.py
山の高さ＝そのカテゴリ（ブランド）の商品点数。点数が大きく変わったときだけ実行すればよい（札の点数は毎日 data/map.json で更新される）。
出力：img/map/kinds.png・img/map/brands.png（赤＝高さの上位8bit・緑＝下位8bit・青＝登山道までの近さ）と data/map-peaks.json（頂上の位置）
"""
import json, math, os, subprocess, struct, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(ROOT)
W, H = 704, 352
exe = "/tmp/yamafit-terrain"
subprocess.check_call(["gcc", "-O3", "-march=native", "-ffast-math", "-o", exe, "tools/terrain/terrain.c", "-lm"])
m = json.load(open("data/map.json"))

def layout(n, seed):
    """左から右へ、奥と手前を行き来しながら並べる"""
    out = []
    zig = [.40, .60, .34, .56, .42, .64, .38, .58, .46, .62, .40, .56]
    for i in range(n):
        x = .085 + (1 - .17) * (i / (n - 1))
        out.append((x, zig[(i + seed) % len(zig)]))
    return out

def bake(name, items, seed):
    mx = max(x["n"] for x in items)
    pos = layout(len(items), seed)
    lines, peaks = [], []
    for (x, y), it in zip(pos, items):
        h = .30 + .70 * math.sqrt(it["n"] / mx)
        r = .30 + .36 * h
        lines.append(f"{x} {y} {h} {r}")
        peaks.append([x, y])
    raw = subprocess.run([exe, str(W), str(H), "260000"], input=(f"{len(items)}\n" + "\n".join(lines)).encode(), stdout=subprocess.PIPE, check=True).stdout
    h = np.frombuffer(raw, dtype=np.float32).reshape(H, W).copy()
    h = np.clip(h, 0, None); h /= h.max()
    # 頂上を、近くの一番高い所に合わせ直す
    out = []
    for x, y in peaks:
        cx, cy = int(x * W), int(y * H); R = 16
        y0, x0 = max(0, cy - R), max(0, cx - R)
        w = h[y0:cy + R, x0:cx + R]; j, i = np.unravel_index(w.argmax(), w.shape)
        out.append([round((x0 + i) / (W - 1), 4), round((y0 + j) / (H - 1), 4), round(float(w.max()), 4)])
    # 登山道：頂上から頂上へ、登り下りがなるべく小さい道をさがす（ダイクストラ法を粗い格子で）
    import heapq
    S = 4; g = h[::S, ::S]; gh, gw = g.shape
    path = []
    for a, b in zip(out[:-1], out[1:]):
        s = (int(a[1] * (gh - 1)), int(a[0] * (gw - 1))); t = (int(b[1] * (gh - 1)), int(b[0] * (gw - 1)))
        dist = {s: 0}; prev = {}; q = [(0, s)]
        while q:
            d, u = heapq.heappop(q)
            if u == t: break
            if d > dist[u]: continue
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    v = (u[0] + dy, u[1] + dx)
                    if (dy, dx) == (0, 0) or not (0 <= v[0] < gh and 0 <= v[1] < gw): continue
                    c = math.hypot(dx, dy) * (1 + 60 * abs(g[v] - g[u]) + 5 * (1 - g[v]))
                    if d + c < dist.get(v, 1e18): dist[v] = d + c; prev[v] = u; heapq.heappush(q, (d + c, v))
        seg = [t]
        while seg[-1] != s: seg.append(prev[seg[-1]])
        path += seg[::-1]
    P = np.array(path, dtype=np.float32) * S
    k = np.ones(5) / 5
    P = np.stack([np.convolve(np.pad(P[:, i], 2, mode="edge"), k, mode="valid") for i in (0, 1)], 1)
    dm = np.full((H, W), 99.0, np.float32); yy, xx = np.mgrid[0:H, 0:W]
    for (y1, x1), (y2, x2) in zip(P[:-1], P[1:]):
        X0, X1 = int(max(0, min(x1, x2) - 6)), int(min(W, max(x1, x2) + 7)); Y0, Y1 = int(max(0, min(y1, y2) - 6)), int(min(H, max(y1, y2) + 7))
        X, Y = xx[Y0:Y1, X0:X1], yy[Y0:Y1, X0:X1]; vx, vy = x2 - x1, y2 - y1; L = vx * vx + vy * vy or 1
        t = np.clip(((X - x1) * vx + (Y - y1) * vy) / L, 0, 1)
        dm[Y0:Y1, X0:X1] = np.minimum(dm[Y0:Y1, X0:X1], np.hypot(X - x1 - t * vx, Y - y1 - t * vy))
    v = np.round(h * 65535).astype(np.uint32)
    rgb = np.zeros((H, W, 3), np.uint8); rgb[..., 0] = v >> 8; rgb[..., 1] = v & 255; rgb[..., 2] = np.clip(255 - dm * 42, 0, 255)
    os.makedirs("img/map", exist_ok=True); Image.fromarray(rgb).save(f"img/map/{name}.png")
    return [{"key": it["key"], "x": o[0], "y": o[1], "h": o[2]} for it, o in zip(items, out)]

peaks = {"kinds": bake("kinds", m["kinds"], 0), "brands": bake("brands", m["brands"], 3)}
json.dump(peaks, open("data/map-peaks.json", "w"), ensure_ascii=False, indent=1)
print({k: len(v) for k, v in peaks.items()}, [os.path.getsize(f"img/map/{k}.png") for k in peaks])
