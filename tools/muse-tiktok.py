#!/usr/bin/env python3
"""MUSE のリール（Instagram に出した30秒の縦動画）を、TikTok 用に作り直す。

使い方:
  python3 tools/muse-tiktok.py <元の動画.mp4> <出力.mp4> --hook "ゴアテックスは失敗作から生まれた" [--num T12] [--mute]

やること（TikTok の「新しい編集のない転載」に当たらないように）:
  1. 最後の「いいね・フォロー」画面（Instagram 向け。止まった1枚の画面）を見つけて切る。見つからなければ最後の3秒を切る
  2. 1080x1920 にそろえ、左上に「PR」を最初から最後まで出す
  3. 最初の2.5秒、上に TikTok 向けのつかみの一文を大きく出す
  4. 最後に2秒の締めの画面（「フォローで次回も」。--num があれば「商品の仕様は『ヤマフィット T12』で検索」も小さく）
  音はそのまま残す（--mute で消す）。TikTok のアプリで音源を付け直してもよい。
"""
import argparse, json, os, subprocess, shutil, tempfile
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageStat

W, H = 1080, 1920
FONT_DIR = "/usr/share/fonts/opentype/noto/"
for cand in [os.environ.get("FONT_DIR", ""), FONT_DIR, "/usr/share/fonts/opentype/noto-cjk/", "/usr/share/fonts/noto-cjk/"]:
    if cand and os.path.exists(cand + "NotoSansCJK-Bold.ttc"):
        FONT_DIR = cand
        break
ORANGE = (240, 120, 30)
SAFE_L, SAFE_R = 60, 150


def font(w, s):
    return ImageFont.truetype(FONT_DIR + f"NotoSansCJK-{w}.ttc", s, index=0)


def run(cmd):
    subprocess.run(cmd, check=True)


def duration(f):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", f], capture_output=True, text=True, check=True).stdout
    return float(json.loads(out)["format"]["duration"])


def has_audio(f):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", f], capture_output=True, text=True).stdout
    return bool(out.strip())


def find_outro(src, dur, tmp):
    """最後の6秒を0.1秒ごとに見て、「場面が切り替わったあと最後まで止まっている」区間（1.5〜5秒）の始まりを返す"""
    look = min(6.0, dur - 1)
    d = os.path.join(tmp, "probe")
    os.makedirs(d)
    run(["ffmpeg", "-v", "error", "-ss", f"{dur - look:.2f}", "-i", src, "-vf", "fps=10,scale=72:128,format=gray", os.path.join(d, "%04d.png")])
    fr = [Image.open(os.path.join(d, f)) for f in sorted(os.listdir(d))]
    if len(fr) < 20:
        return None
    diff = [ImageStat.Stat(ImageChops.difference(fr[i], fr[i + 1])).mean[0] for i in range(len(fr) - 1)]
    for i, dv in enumerate(diff):
        rest = diff[i + 1:]
        seg = len(rest) / 10.0
        if dv > 12 and 1.5 <= seg <= 5.0 and rest and max(rest) < 3.0:
            return dur - look + (i + 1) / 10.0
    return None


def wrap(draw, text, f, maxw, n):
    lines, cur = [], ""
    for ch in text:
        if draw.textlength(cur + ch, font=f) <= maxw or (ch in "、。）」』？！?!" and cur):
            cur += ch
        else:
            lines.append(cur)
            cur = ch
    if cur:
        lines.append(cur)
    return lines[:n]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("out")
    ap.add_argument("--hook", default="")
    ap.add_argument("--num", default="")
    ap.add_argument("--mute", action="store_true")
    a = ap.parse_args()

    tmp = tempfile.mkdtemp()
    try:
        dur = duration(a.src)
        cut = find_outro(a.src, dur, tmp)
        how = "見つけた"
        if cut is None:
            cut, how = max(1.0, dur - 3.0), "見つからないので最後の3秒"
        print(f"元の長さ {dur:.1f}秒 → {cut:.1f}秒で切る（いいね・フォロー画面を{how}）")

        dr = ImageDraw.Draw(Image.new("RGB", (10, 10)))
        # 重ねる画像1：PR（ずっと）
        pr = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(pr)
        d.rounded_rectangle((SAFE_L, 150, SAFE_L + 86, 200), 10, fill=(20, 20, 20, 225), outline=(255, 255, 255, 255), width=3)
        d.text((SAFE_L + 43, 175), "PR", font=font("Black", 34), fill=(255, 255, 255, 255), anchor="mm")
        pr.save(os.path.join(tmp, "pr.png"))
        # 重ねる画像2：つかみの一文（最初の2.5秒）
        hk = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        if a.hook:
            d = ImageDraw.Draw(hk)
            size = 66
            while size > 40:
                f = font("Black", size)
                ls = wrap(dr, a.hook, f, W - SAFE_L - SAFE_R, 3)
                if len(ls) <= 2:
                    break
                size -= 4
            y = 300
            d.rounded_rectangle((SAFE_L - 24, y - 24, W - SAFE_R + 40, y + len(ls) * (size + 16) + 8), 28, fill=(10, 14, 12, 190))
            for k, ln in enumerate(ls):
                d.text((SAFE_L, y + k * (size + 16)), ln, font=f, fill=(255, 255, 255, 255), anchor="la")
        hk.save(os.path.join(tmp, "hook.png"))

        # 本編：切って、9:16にそろえて、PRとつかみを重ねる
        main_mp4 = os.path.join(tmp, "main.mp4")
        vf = (f"[0:v]scale={W}:{H}:force_original_aspect_ratio=decrease,pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:color=0x0c100e,setsar=1,fps=30[v0];"
              f"[v0][1:v]overlay=0:0[v1];[v1][2:v]overlay=0:0:enable='lt(t,2.5)'[v]")
        cmd = ["ffmpeg", "-y", "-v", "error", "-t", f"{cut:.2f}", "-i", a.src, "-loop", "1", "-i", os.path.join(tmp, "pr.png"), "-loop", "1", "-i", os.path.join(tmp, "hook.png"),
               "-filter_complex", vf, "-map", "[v]"]
        if has_audio(a.src) and not a.mute:
            cmd += ["-map", "0:a", "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-ac", "2"]
        else:
            cmd += ["-f", "lavfi", "-t", f"{cut:.2f}", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100", "-map", "3:a", "-c:a", "aac"]
        cmd += ["-t", f"{cut:.2f}", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "21", main_mp4]
        run(cmd)

        # 締めの画面（2秒）：本編の最後の画面をぼかして、文字を載せる
        last = os.path.join(tmp, "last.png")
        run(["ffmpeg", "-y", "-v", "error", "-sseof", "-0.2", "-i", main_mp4, "-frames:v", "1", last])
        bg = Image.open(last).convert("RGB").filter(ImageFilter.GaussianBlur(24))
        bg = Image.blend(bg, Image.new("RGB", (W, H), (12, 16, 14)), 0.5).convert("RGBA")
        bg = Image.alpha_composite(bg, pr)
        d = ImageDraw.Draw(bg)
        cx = (SAFE_L + W - SAFE_R) / 2
        d.rounded_rectangle((SAFE_L - 10, 860, W - SAFE_R + 50, 1060), 40, fill=ORANGE + (250,))
        d.text((cx + 20, 960), "フォローで次回も", font=font("Black", 64), fill=(255, 255, 255, 255), anchor="mm")
        if a.num:
            d.text((cx + 20, 1130), f"商品の仕様は「ヤマフィット {a.num}」で検索", font=font("Bold", 38), fill=(255, 255, 255, 255), anchor="mm")
        end_png = os.path.join(tmp, "end.png")
        bg.convert("RGB").save(end_png)
        end_mp4 = os.path.join(tmp, "end.mp4")
        run(["ffmpeg", "-y", "-v", "error", "-loop", "1", "-t", "2", "-i", end_png, "-f", "lavfi", "-t", "2", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
             "-vf", "fps=30,format=yuv420p", "-c:v", "libx264", "-crf", "21", "-c:a", "aac", "-b:a", "128k", "-ar", "44100", "-ac", "2", "-shortest", end_mp4])

        lst = os.path.join(tmp, "list.txt")
        open(lst, "w").write(f"file '{main_mp4}'\nfile '{end_mp4}'\n")
        run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "21",
             "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", a.out])
        print("TikTok用に作り直しました:", a.out, f"{cut + 2:.1f}秒")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
