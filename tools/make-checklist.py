#!/usr/bin/env python3
"""装備チェックリストのカルーセル画像（1080x1350・4:5）を作る。写真やAI画像は使わず、文字と図形だけで作る。

使い方:
  python3 tools/make-checklist.py content/checklists/<日付>.json

入力（JSON）:
  {
    "date": "2026-12-24",
    "title": "冬の低山 日帰りの持ち物",      # 表紙の大見出し
    "lead": "出発前に5つだけ見直そう",          # 表紙の小見出し
    "items": [                                  # 3〜7個
      {"h": "保温着", "b": "休憩で体が冷える前に羽織る1枚。ダウンや化繊わたの軽いもの", "ex": "例：ノース・フェイス サンダージャケット"},
      ...
    ],
    "end": "保存して出発前に見直してね"         # 最後のページの一言（省略可）
  }

出力: img/checklist/<日付>-1.jpg（表紙）, -2.jpg（一覧）, -3.jpg〜（1項目1枚）, 最後（まとめ）
      と content/carousel/checklist-<日付>.json の images に使えるパスの一覧を表示する。
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1350
GREEN, DARK, ORANGE, CREAM, GRAY = (46, 94, 62), (24, 34, 28), (236, 120, 34), (247, 243, 234), (110, 116, 112)
FONT_DIR = "/usr/share/fonts/opentype/noto/"
for cand in [FONT_DIR, "/usr/share/fonts/opentype/noto-cjk/", "/usr/share/fonts/noto-cjk/"]:
    if os.path.exists(cand + "NotoSansCJK-Bold.ttc"):
        FONT_DIR = cand
        break


def font(weight, size):
    return ImageFont.truetype(FONT_DIR + f"NotoSansCJK-{weight}.ttc", size, index=0)


def wrap(d, text, f, maxw):
    lines, cur = [], ""
    for ch in text:
        if d.textlength(cur + ch, font=f) <= maxw or (ch in "、。）」』,." and cur):
            cur += ch
        else:
            lines.append(cur)
            cur = ch
    if cur:
        lines.append(cur)
    return lines


def fit(d, text, weight, size, maxw, min_size=28):
    while size > min_size and d.textlength(text, font=font(weight, size)) > maxw:
        size -= 2
    return font(weight, size)


def base(page, total):
    im = Image.new("RGB", (W, H), CREAM)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W, 18), fill=GREEN)
    d.text((60, 52), "ヤマフィット｜装備チェックリスト", font=font("Bold", 30), fill=GREEN)
    # PR は全ページの右上に表示（紹介した商品があるため）
    d.rounded_rectangle((W - 150, 44, W - 60, 92), 10, fill=DARK)
    d.text((W - 105, 68), "PR", font=font("Black", 30), fill=(255, 255, 255), anchor="mm")
    d.text((W - 60, H - 60), f"{page}/{total}", font=font("Bold", 28), fill=GRAY, anchor="rs")
    return im, d


def cover(spec, total):
    im, d = base(1, total)
    tw = d.textlength("保存して使える", font=font("Bold", 30))
    d.rounded_rectangle((60, 330, 60 + tw + 56, 386), 28, fill=ORANGE)
    d.text((60 + (tw + 56) / 2, 358), "保存して使える", font=font("Bold", 30), fill=(255, 255, 255), anchor="mm")
    y = 430
    lines = []
    for part in spec["title"].split("\n"):  # 「\n」で改行位置を指定できる
        lines += wrap(d, part, font("Black", 96), W - 120)
    for line in lines[:3]:
        d.text((60, y), line, font=font("Black", 96), fill=DARK)
        y += 124
    y += 20
    for line in wrap(d, spec.get("lead", ""), font("Bold", 46), W - 120)[:2]:
        d.text((60, y), line, font=font("Bold", 46), fill=GREEN)
        y += 64
    d.text((60, H - 160), f"持ち物 {len(spec['items'])}つ ▶ スワイプ", font=font("Bold", 40), fill=ORANGE)
    return im


def overview(spec, total):
    im, d = base(2, total)
    d.text((60, 150), "チェックリスト", font=font("Black", 64), fill=DARK)
    y = 270
    step = min(150, (H - 380) // max(1, len(spec["items"])))
    for i, it in enumerate(spec["items"], 1):
        d.rounded_rectangle((60, y, 124, y + 64), 12, outline=GREEN, width=5)
        d.text((150, y + 32), f"{i}. {it['h']}", font=fit(d, f"{i}. {it['h']}", "Bold", 52, W - 220), fill=DARK, anchor="lm")
        y += step
    return im


def item(spec, i, it, total):
    im, d = base(i + 2, total)
    d.text((60, 170), f"{i:02d}", font=font("Black", 150), fill=ORANGE)
    d.text((60, 380), it["h"], font=fit(d, it["h"], "Black", 84, W - 120), fill=DARK)
    d.rectangle((60, 500, 180, 508), fill=GREEN)
    y = 560
    for line in wrap(d, it["b"], font("Medium", 46), W - 120)[:7]:
        d.text((60, y), line, font=font("Medium", 46), fill=DARK)
        y += 70
    if it.get("ex"):
        y = max(y + 40, H - 300)
        d.rounded_rectangle((60, y, W - 60, y + 120), 20, fill=(255, 255, 255), outline=(220, 214, 200), width=3)
        d.text((90, y + 60), it["ex"], font=fit(d, it["ex"], "Bold", 38, W - 180), fill=GREEN, anchor="lm")
    return im


def ending(spec, total):
    im, d = base(total, total)
    d.text((W // 2, 430), "出発前にもう一度", font=font("Black", 72), fill=DARK, anchor="mm")
    d.text((W // 2, 530), spec.get("end", "保存して出発前に見直してね"), font=fit(d, spec.get("end", "保存して出発前に見直してね"), "Bold", 46, W - 160), fill=GREEN, anchor="mm")
    d.rounded_rectangle((90, 680, W - 90, 820), 70, fill=ORANGE)
    d.text((W // 2, 750), "紹介した商品はプロフィールのリンクから", font=fit(d, "紹介した商品はプロフィールのリンクから", "Bold", 44, W - 260), fill=(255, 255, 255), anchor="mm")
    d.text((W // 2, 900), "一緒に行く人にも送ってみて", font=font("Bold", 40), fill=GRAY, anchor="mm")
    return im


def main():
    spec = json.load(open(sys.argv[1], encoding="utf-8"))
    items = spec["items"]
    if not 3 <= len(items) <= 7:
        raise SystemExit("items は3〜7個にしてください")
    total = len(items) + 3
    out = "img/checklist"
    os.makedirs(out, exist_ok=True)
    pages = [cover(spec, total), overview(spec, total)] + [item(spec, i, it, total) for i, it in enumerate(items, 1)] + [ending(spec, total)]
    paths = []
    for n, im in enumerate(pages, 1):
        p = f"{out}/{spec['date']}-{n}.jpg"
        im.save(p, quality=90)
        paths.append(p)
    print(json.dumps(paths, ensure_ascii=False))


if __name__ == "__main__":
    main()
