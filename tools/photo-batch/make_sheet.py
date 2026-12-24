#!/usr/bin/env python3
"""4商品をまとめて写真にするための参照シートと指示文を作る（2026-12-24）
使い方: python3 -I tools/photo-batch/make_sheet.py <見本フォルダ> <回> <出力フォルダ>
  見本フォルダ：tools/photo-ref.mjs が集めた画像と info.json（リポジトリには入れない）
  回：content/photo-batches.json の番号（1から）"""
import json, sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
src, n, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
ids = json.load(open(os.path.join(root, "content/photo-batches.json")))["batches"][n - 1]["ids"]
info = json.load(open(os.path.join(src, "info.json")))
S, C = 1600, 800
W = Image.new("RGB", (S, S), "white"); d = ImageDraw.Draw(W)
f = ImageFont.load_default(44)
for k, i in enumerate(ids):
    im = Image.open(os.path.join(src, info[i]["file"])).convert("RGBA")
    bg = Image.new("RGBA", im.size, im.getpixel((3, im.height - 4))); bg.alpha_composite(im); im = bg.convert("RGB")
    a = np.asarray(im).astype(int); base = a[-4, 3]
    if info[i]["brand"] == "カリマー":  # 左上の「NEW」の札を消す
        h, w = a.shape[:2]; a[: int(h * .14), : int(w * .23)] = base
    m = np.abs(a - base).max(2) > 14
    m[:4] = m[-4:] = False; m[:, :4] = m[:, -4:] = False
    ys = np.where(m.sum(1) > 3)[0]; xs = np.where(m.sum(0) > 3)[0]
    p = 14; box = (max(xs[0] - p, 0), max(ys[0] - p, 0), min(xs[-1] + p, a.shape[1]), min(ys[-1] + p, a.shape[0]))
    im = Image.fromarray(a.astype("uint8")).crop(box); s = min(660 / im.width, 660 / im.height); im = im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)
    x, y = k % 2 * C, k // 2 * C
    d.rectangle((x, y, x + C, y + C), fill=tuple(int(v) for v in base)); W.paste(im, (x + (C - im.width) // 2, y + (C - im.height) // 2 + 15))
    d.text((x + 24, y + 16), str(k + 1), fill=(120, 120, 120), font=f)
d.line((C, 0, C, S), fill=(200, 200, 200), width=3); d.line((0, C, S, C), fill=(200, 200, 200), width=3)
os.makedirs(out, exist_ok=True); W.save(os.path.join(out, f"写真4商品_{n:02d}.png"))
G = {"mens": "メンズ", "womens": "ウィメンズ", "unisex": "男女兼用"}
pos = ["左上", "右上", "左下", "右下"]
T = "添付の参照シートにある4つの商品を、1枚の正方形の画像（縦横2048px以上、作れる最大の大きさ）にまとめた、商品だけの写真を作ってください。画像は1枚だけ作ります。\n\n【4つの商品と置く場所】（参照シートと同じ場所）\n"
T += "".join(f"{k + 1}. {pos[k]}：{info[i]['brand']} {info[i]['name']}（{G.get(info[i]['gender'], '')}）\n" for k, i in enumerate(ids))
T += """
【守ること】
* 背景は、画像全体を真っ白（#FFFFFF）の1色にする。マス目の線、枠、床、影、グラデーションは入れない。
* 4つとも、それぞれのマスの真ん中に、同じくらいの大きさで置く。商品どうしは大きく離し、画像の端にも余白を取る。商品の上下左右を切らない。
* 形・色・丈・ポケットやファスナーの位置と数・切り替え・ベルトやひもは、参照シートの商品とまったく同じにする。無い部品を足さず、ある部品を消さない。色を変えない。
* 商品の向きは、参照シートと同じにする。
* 商品本体に付いている小さなマークは、参照シートと同じ場所・同じ大きさのままにする。大きくしたり、増やしたりしない。
* 生地のしわや縫い目まで分かる、明るくはっきりした商品写真にする。
* 人物・手・マネキン・ハンガーは入れない。
* 文字・番号・ラベル・指示線・拡大図・アイコンは、一切入れない（参照シートの左上の番号も入れない）。
"""
open(os.path.join(out, f"写真4商品_{n:02d}_指示.txt"), "w").write(T)
