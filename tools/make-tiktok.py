#!/usr/bin/env python3
"""解説画像（4:5）から、TikTok 用の縦動画（1080x1920・9:16）を作る。Instagram 用（make-reel.py）とは別の編集にする。

使い方:
  python3 tools/make-tiktok.py <画像> <出力.mp4> --hook "冬の低山、休憩で冷えない？" --num T10 \
      --feat "見出し|説明文" --feat "見出し|説明文" ...

構成（TikTok の画面の上下・右端の操作ボタンに文字が重ならない位置に置く）:
  ・上：つかみの一文（最初から最後まで出す）と、左上の「PR」（動画のあいだずっと出す）
  ・中央：解説画像（動かさない）。左上に「画像はAIで作成したイメージです」を小さく出し続ける
  ・特徴の札を1枚ずつ（右から入る0.5秒・読む4.0秒）
  ・最後の3秒：「詳しい仕様は『ヤマフィット T10』で検索」
  ・音は無音。TikTok のアプリで音源を付けて公開する（ビジネス用の商用音源など）。Instagram 用の「いいね・フォロー」画面は入れない
"""
import argparse, subprocess, os, shutil
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS = 1080, 1920, 30
FONT_DIR = "/usr/share/fonts/opentype/noto/"
for cand in [os.environ.get("FONT_DIR", ""), FONT_DIR, "/usr/share/fonts/opentype/noto-cjk/", "/usr/share/fonts/noto-cjk/"]:
    if cand and os.path.exists(cand + "NotoSansCJK-Bold.ttc"):
        FONT_DIR = cand
        break

ORANGE = (240, 120, 30)
SAFE_L, SAFE_R = 60, 150  # 右側はいいね・コメントのボタンがあるので広めに空ける


def font(weight, size):
    return ImageFont.truetype(FONT_DIR + f"NotoSansCJK-{weight}.ttc", size, index=0)


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def wrap(draw, text, f, maxw, max_lines):
    lines, cur = [], ""
    for ch in text:
        if draw.textlength(cur + ch, font=f) <= maxw or (ch in "、。）」』,.？！?!" and cur):
            cur += ch
        else:
            lines.append(cur)
            cur = ch
    if cur:
        lines.append(cur)
    if len(lines) > max_lines:
        lines = lines[:max_lines]
        while lines[-1] and draw.textlength(lines[-1] + "…", font=f) > maxw:
            lines[-1] = lines[-1][:-1]
        lines[-1] += "…"
    return lines


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("image")
    ap.add_argument("out")
    ap.add_argument("--hook", required=True, help="最初から出す、つかみの一文")
    ap.add_argument("--num", default="", help="サイトの動画番号（例 T10）")
    ap.add_argument("--feat", action="append", default=[], help="見出し|説明文")
    ap.add_argument("--end", default="", help="最後の案内（省略時は「詳しい仕様は『ヤマフィット T10』で検索」）")
    a = ap.parse_args()

    tmp = ImageDraw.Draw(Image.new("RGB", (10, 10)))
    src = Image.open(a.image).convert("RGB")
    iw, ih = src.size

    # 背景：同じ画像を大きくぼかして全体に敷く。中央に画像そのもの（幅いっぱい）
    s = max(W / iw, H / ih)
    bg = src.resize((int(iw * s), int(ih * s)), Image.LANCZOS)
    bg = bg.crop(((bg.width - W) // 2, (bg.height - H) // 2, (bg.width - W) // 2 + W, (bg.height - H) // 2 + H))
    bg = Image.blend(bg.filter(ImageFilter.GaussianBlur(30)), Image.new("RGB", (W, H), (12, 16, 14)), 0.45)
    s2 = W / iw
    fg = src.resize((W, int(ih * s2)), Image.LANCZOS)
    img_top = 440
    if img_top + fg.height > H - 300:
        fg = fg.crop((0, 0, W, H - 300 - img_top))
    base = bg.copy()
    base.paste(fg, (0, img_top))
    base = base.convert("RGBA")

    # 上の帯：PR とつかみの一文、AIイメージの注記（動画のあいだずっと）
    top = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    td = ImageDraw.Draw(top)
    f_pr = font("Black", 34)
    td.rounded_rectangle((SAFE_L, 150, SAFE_L + 86, 200), 10, fill=(255, 255, 255, 235))
    td.text((SAFE_L + 43, 175), "PR", font=f_pr, fill=(20, 20, 20, 255), anchor="mm")
    hook_w = W - SAFE_L - SAFE_R
    size = 64
    while size > 40:
        f_hook = font("Black", size)
        lines = wrap(td, a.hook, f_hook, hook_w, 2)
        if not lines[-1].endswith("…"):
            break
        size -= 4
    y = 222 if len(lines) == 2 else 255
    for k, ln in enumerate(lines):
        td.text((SAFE_L, y + k * (size + 14)), ln, font=f_hook, fill=(255, 255, 255, 255), anchor="la",
                stroke_width=6, stroke_fill=(10, 14, 12, 255))
    f_note = font("Bold", 26)
    note = "※画像はAIで作成したイメージです。実物と細部が異なる場合があります"
    nw = td.textlength(note, font=f_note)
    td.rounded_rectangle((SAFE_L - 10, img_top - 48, SAFE_L + nw + 14, img_top - 8), 10, fill=(0, 0, 0, 150))
    td.text((SAFE_L + 2, img_top - 28), note, font=f_note, fill=(255, 255, 255, 240), anchor="lm")
    base = Image.alpha_composite(base, top)

    feats = []
    for x in a.feat[:4]:
        h, _, b = x.partition("|")
        if h.strip():
            feats.append((h.strip(), b.strip()))

    f_num, f_cnt, f_body = font("Black", 40), font("Bold", 28), font("Medium", 36)
    bw = W - SAFE_L - SAFE_R + 40
    text_x, textw = 140, bw - 140 - 30
    card_bottom = H - 420  # 下のキャプションに重ならない位置

    def card(j, x_off, alpha):
        h, b = feats[j]
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        od = ImageDraw.Draw(ov)
        sz = 52
        while sz > 30 and tmp.textlength(h, font=font("Black", sz)) > textw - 50:
            sz -= 2
        fh = font("Black", sz)
        lines = wrap(tmp, b, f_body, textw, 3) if b else []
        bh = 116 + 50 * len(lines) + (10 if lines else 0)
        bx0, by0 = SAFE_L - 20 + int(x_off), card_bottom - bh
        A = lambda v: int(v * alpha)
        od.rounded_rectangle((bx0, by0, bx0 + bw, by0 + bh), 32, fill=(18, 24, 20, A(238)))
        od.rounded_rectangle((bx0, by0, bx0 + 14, by0 + bh), 7, fill=ORANGE + (A(255),))
        od.ellipse((bx0 + 36, by0 + 28, bx0 + 108, by0 + 100), fill=ORANGE + (A(255),))
        od.text((bx0 + 72, by0 + 64), str(j + 1), font=f_num, fill=(255, 255, 255, A(255)), anchor="mm")
        od.text((bx0 + text_x, by0 + 64), h, font=fh, fill=(255, 255, 255, A(255)), anchor="lm")
        od.text((bx0 + bw - 24, by0 + 22), f"{j + 1}/{len(feats)}", font=f_cnt, fill=(255, 196, 92, A(255)), anchor="ra")
        for k, ln in enumerate(lines):
            od.text((bx0 + text_x, by0 + 114 + 50 * k), ln, font=f_body, fill=(225, 230, 225, A(255)), anchor="la")
        return ov

    end_text = a.end or (f"詳しい仕様は「ヤマフィット {a.num}」で検索" if a.num else "詳しい仕様は「ヤマフィット」で検索")

    def end_card(alpha):
        ov = Image.new("RGBA", (W, H), (0, 0, 0, int(120 * alpha)))
        od = ImageDraw.Draw(ov)
        y0 = 980
        od.rounded_rectangle((SAFE_L - 10, y0, W - SAFE_R + 50, y0 + 300), 40, fill=ORANGE + (int(250 * alpha),))
        f1 = font("Bold", 40)
        od.text(((SAFE_L - 10 + W - SAFE_R + 50) / 2, y0 + 70), "動画で紹介した商品の一覧", font=f1, fill=(255, 255, 255, int(255 * alpha)), anchor="mm")
        sz = 64
        while sz > 36 and tmp.textlength(end_text, font=font("Black", sz)) > W - SAFE_L - SAFE_R:
            sz -= 2
        lines = wrap(tmp, end_text, font("Black", sz), W - SAFE_L - SAFE_R, 2)
        for k, ln in enumerate(lines):
            od.text(((SAFE_L - 10 + W - SAFE_R + 50) / 2, y0 + 160 + k * (sz + 12)), ln, font=font("Black", sz), fill=(255, 255, 255, int(255 * alpha)), anchor="mm")
        return ov

    t_intro, slide_in, hold, slide_out, t_end_card = 1.2, 0.5, 4.0, 0.5, 3.2
    per = slide_in + hold
    t_feat_end = t_intro + per * len(feats) + (slide_out if feats else 0)
    total = t_feat_end + t_end_card
    n = int(total * FPS)

    tmpdir = os.path.join(os.path.dirname(os.path.abspath(a.out)), "_tiktok_frames")
    shutil.rmtree(tmpdir, ignore_errors=True)
    os.makedirs(tmpdir)
    for i in range(n):
        t = i / FPS
        fr = base
        if feats and t_intro <= t < t_feat_end:
            lt = t - t_intro
            j = min(len(feats) - 1, int(lt / per))
            u = lt - j * per
            if u < slide_in:
                k = ease(u / slide_in)
                if j > 0:
                    fr = Image.alpha_composite(fr, card(j - 1, -k * W, 1 - k))
                fr = Image.alpha_composite(fr, card(j, (1 - k) * W, k))
            elif j == len(feats) - 1 and u > per:
                k = ease((u - per) / slide_out)
                fr = Image.alpha_composite(fr, card(j, -k * W, 1 - k))
            else:
                fr = Image.alpha_composite(fr, card(j, 0, 1.0))
        elif t >= t_feat_end:
            fr = Image.alpha_composite(fr, end_card(ease((t - t_feat_end) / 0.4)))
        fr.convert("RGB").save(os.path.join(tmpdir, f"{i:04d}.jpg"), quality=92)

    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(tmpdir, "%04d.jpg"),
           "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
           "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-profile:v", "high", "-crf", "21",
           "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", a.out]
    subprocess.run(cmd, check=True)
    shutil.rmtree(tmpdir, ignore_errors=True)
    print("TikTok用の動画を作りました:", a.out, f"{total:.1f}秒")


if __name__ == "__main__":
    main()
