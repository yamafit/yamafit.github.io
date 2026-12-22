#!/usr/bin/env python3
"""一覧用の軽い写真を作る（img/articles・img/products の大きい画像から）。
  python3 tools/make_thumbs.py          まだ無いもの・元の画像が新しくなったものだけ
  python3 tools/make_thumbs.py --all    全部作り直す
できるもの（img/thumb/）：
  <フォルダ>-<名前>.webp    全体（幅600px・カード用）
  <フォルダ>-<名前>-c.webp  商品だけ（一覧用）。img/cut/<商品id>.webp があれば、切り抜きを淡い面（#F1F5F9）に置いた正方形。
                            無ければ元の画像の真ん中（4:3）
attach_image.py が画像を入れるときに自動で実行する。無い場合、サイトは元の画像を使う。
"""
import glob, json, os, re, sys
from PIL import Image
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.makedirs("img/thumb", exist_ok=True)
prods = json.load(open("data/products.json", encoding="utf-8"))["products"]
cat = {p["id"]: p["category"] for p in prods}
try:
    for a in json.load(open("data/articles.json", encoding="utf-8")):
        cat[a["slug"]] = (a.get("cats") or [""])[0]
except FileNotFoundError:
    pass
def on_tile(cut):
    """切り抜いた商品を、css の --mist と同じ色の正方形に置く"""
    a = Image.open(cut).convert("RGBA"); S = 480
    al = a.getchannel("A"); bottom = sum(1 for v in al.crop((0, a.height - 2, a.width, a.height)).tobytes() if v > 128) / (2 * a.width)
    clipped = bottom > .45 and a.height > a.width * .8  # 下が画面の外へ切れている上着など
    k = min(S * .80 / a.width, S * (.86 if clipped else .80) / a.height); a = a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS)
    t = Image.new("RGB", (S, S), "#F1F5F9"); t.paste(a, ((S - a.width) // 2, S - a.height if clipped else (S - a.height) // 2), a)
    return t

only = set(sys.argv[sys.argv.index("--cut") + 1:]) if "--cut" in sys.argv else None
made = 0
for f in sorted(glob.glob("img/articles/*.jpg") + glob.glob("img/products/*.jpg")):
    name = os.path.basename(f)[:-4]; base = f"img/thumb/{os.path.basename(os.path.dirname(f))}-{name}"
    pid = re.sub(r"^\d{4}-\d\d-\d\d-", "", name); cut = f"img/cut/{pid}.webp"
    if only is not None:
        if pid not in only: continue
    elif "--all" not in sys.argv and os.path.exists(base + "-c.webp") and os.path.getmtime(base + "-c.webp") >= os.path.getmtime(f):
        continue
    im = Image.open(f).convert("RGB"); w, h = im.size
    im.resize((600, round(600 * h / w)), Image.LANCZOS).save(base + ".webp", quality=74, method=5)
    if os.path.exists(cut):
        on_tile(cut).save(base + "-c.webp", quality=84, method=5); made += 1
        continue
    if h > w * 1.5:  # 縦長の動画の画面
        box = (0, h * .30, w, h * .30 + w * .75)
    elif cat.get(name) == "boots":
        box = (w * .15, h * .16, w * .85, h * .16 + w * .525)
    else:
        box = (w * .26, h * .185, w * .74, h * .185 + w * .36)
    im.crop(tuple(round(v) for v in box)).resize((400, 300), Image.LANCZOS).save(base + "-c.webp", quality=76, method=5)
    made += 1
print(f"小さい写真 {made} 枚")
