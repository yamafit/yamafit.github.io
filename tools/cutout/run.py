#!/usr/bin/env python3
"""商品画像（説明つきの画像）から商品だけを切り抜いて img/cut/<商品id>.webp を作り、一覧用の写真も作り直す。
  初回だけ：cd tools/cutout && npm install        （道具の用意。node_modules は git に入れない）
  python3 tools/cutout/run.py                     まだ切り抜きが無い商品をぜんぶ
  python3 tools/cutout/run.py <商品id> …          指定した商品だけ作り直す
線が残ったときは tools/cutout/lines.json の _touch（切り抜き後の 0〜1 の位置）に足す。札がくっついて残ったときは tools/cutout/erase.json に消す場所を書いて、もう一度実行する。
切り抜きが無い商品は、これまでどおり元の画像の真ん中を一覧に使う（サイトは動く）。
"""
import json, os, re, subprocess, sys, tempfile
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); os.chdir(ROOT)
imgs = {i: v["image"] for i, v in json.load(open("data/product-images.json", encoding="utf-8")).items()}
for f in os.listdir("img/products"):
    if f.endswith(".jpg"): imgs.setdefault(f[:-4], "img/products/" + f)
want = sys.argv[1:] or [i for i in imgs if not os.path.exists(f"img/cut/{i}.webp")]
erase = json.load(open(os.path.join(HERE, "erase.json"), encoding="utf-8")); want = [i for i in want if i in imgs and erase.get(i) is not False]
if not want: print("切り抜くものはありません"); sys.exit()
tmp = tempfile.mkdtemp(); a, b = tmp + "/all", tmp + "/cut"; os.mkdir(a); os.mkdir(b)
for i in want:
    im = Image.open(imgs[i]).convert("RGB"); w, h = im.size
    if h > w * 1.5: continue  # 縦長の動画の画面
    im.crop((0, int(h * .05), w, int(h * erase.get("_bottom", {}).get(i, .60)))).save(f"{a}/{i}.png")
subprocess.run(["node", os.path.join(HERE, "cut.mjs"), a, b], check=True, cwd=HERE)
subprocess.run([sys.executable, os.path.join(HERE, "find_lines.py"), a, b], check=True)  # 引き出し線を見つけて lines.json に足す
subprocess.run([sys.executable, os.path.join(HERE, "isolate.py"), b], check=True)
subprocess.run([sys.executable, "tools/make_thumbs.py", "--cut", *want], check=True)
