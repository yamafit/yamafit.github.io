#!/usr/bin/env python3
"""写真が無い商品に出す、種類ごとのイラスト（img/icon/<種類>.svg）を描く。どの商品にどれを出すかは js/site.js の iconOf が決める。
  python3 tools/icons.py
"""
import os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); os.makedirs("img/icon", exist_ok=True)
INK = "#22375C"
PAL = {"rain": ("#4C8FD6", "#2F69AC", "#A9CDF0"), "wear": ("#E08A4A", "#B9632A", "#F6C9A4"), "down": ("#D9663F", "#AC4424", "#F3B49C"), "fleece": ("#8FA36B", "#697D47", "#CBD8B0"),
       "shirt": ("#5FA8A0", "#3C807A", "#B4DAD5"), "pants": ("#7C8AA8", "#55637F", "#BAC4D8"), "pack": ("#4FA07A", "#317556", "#AEDBC5"), "boots": ("#B27A48", "#825329", "#E2BE98"), "tent": ("#F0B23E", "#C98618", "#FBE0A6"), "pole": ("#5B7FB5", "#37598C", "#B5C9E6")}
def out(name, pal, body, defs=""):
    m, d, l = PAL[pal]
    s = body.replace("{m}", m).replace("{d}", d).replace("{l}", l).replace("{i}", INK)
    open(f"img/icon/{name}.svg", "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" stroke-linejoin="round" stroke-linecap="round">{defs.replace("{d}", d)}{s}</svg>\n')
mir = lambda s: s + f'<g transform="matrix(-1 0 0 1 120 0)">{s}</g>'
ln = lambda d, c="{d}", w=2.4: f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}"/>'

# ── 上着 ──
SLEEVE = "M76 35C89 38 95 46 98 60L105 94C105.600 97 104.400 98.800 101.600 99.400L94.500 101C91.800 101.600 90.200 100.600 89.500 98L80 62Z"
BODY = "M44 35C52 39 68 39 76 35L84 58V103C84 106 82.500 107.500 79.500 107.500H40.500C37.500 107.500 36 106 36 103V58Z"
sleeve = lambda f="{m}": mir(f'<path d="{SLEEVE}" fill="{f}"/><path d="M89 95.500L104.500 92 105 94C105.600 97 104.400 98.800 101.600 99.400L94.500 101C91.800 101.600 90.200 100.600 89.500 98Z" fill="{{d}}"/>' + ln("M81.500 62L86 82"))
hood = '<path d="M43 37C40.500 20 48 10.500 60 10.500S79.500 20 77 37C70 43.500 50 43.500 43 37Z" fill="{m}"/><path d="M50 35C47.500 23 52 17 60 17S72.500 23 70 35C66 39.500 54 39.500 50 35Z" fill="{i}"/>' + ln("M46.500 20C52 13.500 68 13.500 73.500 20")
collar = '<path d="M46 36L48 22.500C54 25.500 66 25.500 72 22.500L74 36C68 41 52 41 46 36Z" fill="{m}"/><path d="M48 22.500C54 25.500 66 25.500 72 22.500 68 19 52 19 48 22.500Z" fill="{i}"/>'
zipp = lambda y=39: ln(f"M60 {y}V107", "{l}", 3)
pocket = mir(ln("M75.500 72L71.500 88", "{d}", 3))
CLIP = f'<defs><clipPath id="b"><path d="{BODY}"/></clipPath><clipPath id="s"><path d="{SLEEVE}"/></clipPath></defs>'
quilt = '<g clip-path="url(#b)">' + "".join(ln(f"M34 {y}C44 {y+6} 52 {y+6} 60 {y}C68 {y+6} 76 {y+6} 86 {y}") for y in range(50, 104, 12)) + "</g>" + mir('<g clip-path="url(#s)">' + "".join(ln(f"M76 {y}C84 {y+3} 92 {y+1} 106 {y-6}") for y in range(56, 98, 12)) + "</g>")
body = f'<path d="{BODY}" fill="{{m}}"/>'
yoke = '<path d="M44 35C52 39 68 39 76 35L82.500 54C70 58 50 58 37.500 54Z" fill="{d}" opacity=".32"/>'
out("shell", "rain", sleeve() + body + yoke + hood + zipp() + pocket, CLIP)
out("jacket", "wear", sleeve() + body + yoke + collar + zipp(38) + pocket, CLIP)
out("wind", "wear", sleeve() + body + hood + zipp() + pocket, CLIP)
out("down", "down", sleeve() + body + quilt + collar + zipp(38), CLIP)
out("down-hood", "down", sleeve() + body + quilt + hood + zipp(), CLIP)
VEST = "M46 35C53 39 67 39 74 35L82 40C78 50 79 58 85 64V103C85 106 83.500 107.500 80.500 107.500H39.500C36.500 107.500 35 106 35 103V64C41 58 42 50 38 40Z"
vclip = f'<defs><clipPath id="b"><path d="{VEST}"/></clipPath></defs>'
out("vest", "wear", f'<path d="{VEST}" fill="{{m}}"/>' + collar + zipp(38) + pocket, vclip)
out("vest-down", "down", f'<path d="{VEST}" fill="{{m}}"/>' + quilt.split("<path d=\"M76")[0].split("<g clip-path=\"url(#s)\"")[0] + collar + zipp(38), vclip)
dots = '<g clip-path="url(#b)">' + "".join(f'<circle cx="{x + (y // 9 % 2) * 5}" cy="{y}" r="1.5" fill="{{l}}"/>' for y in range(63, 106, 9) for x in range(38, 86, 10)) + "</g>"
chest = '<path d="M66 48H78.500V61H68C66.800 61 66 60.200 66 59Z" fill="{d}"/>'
out("fleece", "fleece", sleeve() + body + dots + collar + zipp(38) + chest, CLIP)
out("fleece-hood", "fleece", sleeve() + body + dots + hood + zipp() + chest, CLIP)
crew = '<path d="M47 35.500C51 44 69 44 73 35.500 68 33 52 33 47 35.500Z" fill="{i}"/>' + ln("M46 36C50 47 70 47 74 36", "{d}", 3.4)
hem = '<path d="M36 100H84V103C84 106 82.500 107.500 79.500 107.500H40.500C37.500 107.500 36 106 36 103Z" fill="{d}"/>'
out("sweat", "fleece", sleeve() + body + crew + hem)
out("base", "shirt", sleeve() + body + crew + mir(ln("M80 48C74 62 74 90 77 107", "{l}", 2.4)))
half = '<path d="M46 36L48 23C54 26 66 26 72 23L74 36C68 41 52 41 46 36Z" fill="{m}"/><path d="M48 23C54 26 66 26 72 23 68 19.500 52 19.500 48 23Z" fill="{i}"/>' + ln("M60 26V60", "{l}", 3) + ln("M57 60H63", "{l}", 3)
out("half", "shirt", sleeve() + body + half + hem)
SS = "M75 35C88 37 96 44 101 58L103.500 65C104.300 67.300 103.500 69 101.300 69.800L89 74C86.800 74.700 85.300 74 84.500 71.800L80 58Z"
scol = '<path d="M48 34L60 45 53.500 52 43.500 38Z" fill="{l}"/><path d="M72 34L60 45 66.500 52 76.500 38Z" fill="{l}"/>' + ln("M60 46V107", "{d}") + "".join(f'<circle cx="60" cy="{y}" r="1.900" fill="{{l}}"/>' for y in (60, 73, 86, 98)) + '<path d="M66.500 58H78V70L72.250 73.500 66.500 70Z" fill="{d}" opacity=".5"/>'
out("shirt", "shirt", sleeve() + body + scol)
out("tee", "shirt", mir(f'<path d="{SS}" fill="{{m}}"/>' + ln("M85 72.500L103 66.500", "{d}", 3)) + body + crew)
out("shirt-short", "shirt", mir(f'<path d="{SS}" fill="{{m}}"/>' + ln("M85 72.500L103 66.500", "{d}", 3)) + body + scol)
# 上下セット・ザックカバー・帽子
PANT = "M39 12H81C82.500 12 83.300 12.800 83.500 14.300L90 103C90.200 106 88.800 107.500 86 107.500H72.500C70 107.500 68.700 106.300 68.400 103.800L61.500 48H58.500L51.600 103.800C51.300 106.300 50 107.500 47.500 107.500H34C31.200 107.500 29.800 106 30 103L36.500 14.300C36.700 12.800 37.500 12 39 12Z"
belt = '<path d="M39 12H81C82.500 12 83.300 12.800 83.500 14.300L84 22H36L36.500 14.300C36.700 12.800 37.500 12 39 12Z" fill="{d}"/>'
fly = ln("M60 22V44", "{d}")
out("suit", "rain", f'<g transform="translate(-13 -3) scale(.78)">{sleeve() + body + yoke + hood + zipp() + pocket}</g><g transform="translate(53 46) scale(.6)"><path d="{PANT}" fill="{{d}}"/>' + belt.replace("{d}", "{i}") + "</g>", CLIP)
out("cover", "rain", '<path d="M26 98C18 58 30 16 60 16S102 58 94 98C93 104 88 107 82 107H38C32 107 27 104 26 98Z" fill="{m}"/>' + ln("M27 95C40 88 80 88 93 95", "{l}", 3) + ln("M60 17C50 40 48 66 50 90M60 17C70 40 72 66 70 90", "{d}") + '<path d="M44 34C48 27 53 24 58 23" fill="none" stroke="{l}" stroke-width="4"/>')
# ── パンツ ──
def pants(name, pal, extra="", b=belt + fly, path=PANT): out(name, pal, f'<path d="{path}" fill="{{m}}"/>' + b + extra, f'<defs><clipPath id="b"><path d="{path}"/></clipPath></defs>')
knee = mir(ln("M66.500 62C73 66 80 66 86.500 62", "{d}"))
ppk = mir(ln("M78 24L83.500 38", "{d}", 3))
pants("pants", "pants", ppk + knee)
pants("pants-rain", "rain", mir(ln("M83 30L88 100", "{l}", 3)) + knee)
pants("pants-down", "down", '<g clip-path="url(#b)">' + "".join(ln(f"M28 {y}C40 {y+6} 50 {y+6} 60 {y}C70 {y+6} 80 {y+6} 92 {y}") for y in range(34, 106, 12)) + "</g>")
pants("jogger", "pants", ppk + mir('<path d="M68 99H89.500L90 103C90.200 106 88.800 107.500 86 107.500H72.500C70 107.500 68.700 106.300 68.400 103.800Z" fill="{d}"/>'))
SHORT = "M37 30H83C84.600 30 85.500 30.900 85.700 32.500L92 82C92.300 84.800 91 86.500 88.200 86.800L69 88.500C66.500 88.700 65.200 87.600 64.900 85.200L61.500 62H58.500L55.100 85.200C54.800 87.600 53.500 88.700 51 88.500L31.800 86.800C29 86.500 27.700 84.800 28 82L34.300 32.500C34.500 30.900 35.400 30 37 30Z"
pants("shorts", "pants", mir(ln("M79 41L85 54", "{d}", 3) + ln("M66.500 80L89.500 78", "{d}")), '<path d="M37 30H83C84.600 30 85.500 30.900 85.700 32.500L86.700 40H33.300L34.300 32.500C34.500 30.900 35.400 30 37 30Z" fill="{d}"/>' + ln("M60 40V58"), SHORT)
CROP = "M39 18H81C82.500 18 83.300 18.800 83.500 20.300L88.500 84C88.700 87 87.300 88.500 84.500 88.500H72C69.500 88.500 68.200 87.300 67.900 84.800L61.500 50H58.500L52.100 84.800C51.800 87.300 50.500 88.500 48 88.500H35.500C32.700 88.500 31.300 87 31.500 84L36.500 20.300C36.700 18.800 37.500 18 39 18Z"
pants("crop", "pants", mir(ln("M78 30L83.500 43", "{d}", 3) + ln("M69 81H87.500", "{d}")), '<path d="M39 18H81C82.500 18 83.300 18.800 83.500 20.300L84 28H36L36.500 20.300C36.700 18.800 37.500 18 39 18Z" fill="{d}"/>' + ln("M60 28V46"), CROP)
TIGHT = "M41 12H79C80.500 12 81.300 12.800 81.500 14.300C83.500 40 82 72 76.500 104C76.100 106.300 74.800 107.500 72.500 107.500H67.500C65.200 107.500 64 106.300 64 104L61.500 46H58.500L56 104C56 106.300 54.800 107.500 52.500 107.500H47.500C45.200 107.500 43.900 106.300 43.500 104C38 72 36.500 40 38.500 14.300C38.700 12.800 39.500 12 41 12Z"
pants("tights", "pants", mir(ln("M78 24C79 50 75 76 70 104", "{l}", 2.6)), '<path d="M41 12H79C80.500 12 81.300 12.800 81.500 14.300L82 21H38L38.500 14.300C38.700 12.800 39.500 12 41 12Z" fill="{d}"/>', TIGHT)
bib = '<g transform="translate(11 26) scale(.82)">' + f'<path d="{PANT}" fill="{{m}}"/>' + knee + "</g>" + '<path d="M44 38V29C44 26.500 45.500 25 48 25H72C74.500 25 76 26.500 76 29V38L78.500 52H41.500Z" fill="{m}"/>' + mir(ln("M70 26L73 10", "{d}", 5)) + '<rect x="51" y="31" width="18" height="12" rx="2.500" fill="{d}"/>' + ln("M42 52H78", "{d}", 3)
out("bib", "rain", bib)
# ── ザック ──
def pack(name, big):
    if big:
        s = mir('<path d="M80 52C90 54 93 62 92 74L90 94C89.700 97 88 98.500 85 98.500H79Z" fill="{d}"/>') + '<path d="M35 38C35 34 38 32 42 32H78C82 32 85 34 85 38V98C85 104 81.500 108 75.500 108H44.500C38.500 108 35 104 35 98Z" fill="{m}"/><path d="M34 33C34 19 42 12 60 12S86 19 86 33C86 38 83 40.500 78 40.500H42C37 40.500 34 38 34 33Z" fill="{l}"/>' + ln("M52 12C52 5.500 68 5.500 68 12", "{d}", 4) + mir(ln("M72 34V60", "{i}", 4) + '<rect x="68" y="54" width="8" height="8" rx="1.500" fill="{i}"/>') + '<path d="M44 74H76V96C76 98.500 74.500 100 72 100H48C45.500 100 44 98.500 44 96Z" fill="{d}"/>' + ln("M44 74H76", "{l}", 3)
    else:
        s = mir('<path d="M82 60C90 62 91.500 68 90.500 76L89 96C88.700 99 87 100.500 84 100.500H80Z" fill="{d}"/>') + '<path d="M34 44C34 24 43 14 60 14S86 24 86 44V95C86 103 81.500 107.500 73.500 107.500H46.500C38.500 107.500 34 103 34 95Z" fill="{m}"/>' + ln("M51 15C51 6.500 69 6.500 69 15", "{d}", 4) + ln("M39 50C39 31 46 22.500 60 22.500S81 31 81 50", "{l}", 3) + '<path d="M43 66C43 62.500 45 60.500 48.500 60.500H71.500C75 60.500 77 62.500 77 66V93C77 96.500 75 98.500 71.500 98.500H48.500C45 98.500 43 96.500 43 93Z" fill="{d}"/>' + ln("M49 69H71", "{l}", 3) + ln("M71 69V75", "{l}", 3)
    out(name, "pack", s)
pack("pack-s", 0); pack("pack-l", 1)
out("shoulder", "pack", ln("M28 58C30 20 90 20 92 58", "{i}", 4.500) + '<path d="M22 56C22 52 24.500 50 28 50H92C95.500 50 98 52 98 56V90C98 97 94 101 87 101H33C26 101 22 97 22 90Z" fill="{m}"/><path d="M22 56C22 52 24.500 50 28 50H92C95.500 50 98 52 98 56V66H22Z" fill="{l}"/>' + ln("M30 66H90", "{d}", 3) + ln("M78 66V74", "{d}", 3) + '<rect x="36" y="76" width="48" height="16" rx="4" fill="{d}"/>')
out("roll", "pack", '<path d="M36 36H84L87 98C87.300 104 84 108 78 108H42C36 108 32.700 104 33 98Z" fill="{m}"/><path d="M33 22C33 18.500 35 16.500 38.500 16.500H81.500C85 16.500 87 18.500 87 22V32C87 35.500 85 37.500 81.500 37.500H38.500C35 37.500 33 35.500 33 32Z" fill="{l}"/>' + mir(ln("M75 18V58", "{i}", 4) + '<rect x="71" y="52" width="8" height="8" rx="1.500" fill="{i}"/>') + '<rect x="45" y="70" width="30" height="26" rx="4" fill="{d}"/>')
out("chalk", "pack", ln("M40 32C40 14 80 14 80 32", "{i}", 4) + '<path d="M36 36H84L80 96C79.500 103 75 107.500 68 107.500H52C45 107.500 40.500 103 40 96Z" fill="{m}"/><ellipse cx="60" cy="36" rx="25" ry="9" fill="{l}"/><ellipse cx="60" cy="36" rx="18" ry="5" fill="#fff"/><rect x="49" y="62" width="22" height="24" rx="4" fill="{d}"/>')
# ── 靴 ──
def boot(name, h):
    sole = '<path d="M17 92H104C105.500 92 106 93 106 94.500V99C106 102 104.500 103.500 101.500 103.500H96L93 100H88L85 103.500H78L75 100H70L67 103.500H50L47 100H42L39 103.500H24C19.500 103.500 17 101 17 97Z" fill="{i}"/>'
    if h == "mid":
        up = '<path d="M21 24C21 20.500 23 18.500 26.500 18.500H52C55 18.500 56.500 20 57 23L61 47C62.500 55 67 59.500 74 62.500L94 71C101.500 74.500 105.500 80 105.500 88V92H18.500C20.500 70 21.500 46 21 24Z" fill="{m}"/><path d="M21 24C21 20.500 23 18.500 26.500 18.500H52C55 18.500 56.500 20 57 23L58 29H21.200Z" fill="{d}"/>'
        lace = "".join(ln(f"M{a} {b}L{a+12} {b-3}", "{l}", 3.400) for a, b in ((44, 38), (46, 47), (49, 56))) + ln("M57 66L67 60", "{l}", 3.400) + ln("M66 71L76 65", "{l}", 3.400)
        heel = '<path d="M20.600 62C30 64 36 72 37 92H18.500C19.500 82 20.200 72 20.600 62Z" fill="{d}"/>'
    else:
        up = '<path d="M20 51C20 47.500 22 45.500 25.500 46L46 50C49 50.500 51 50 53.500 48L56 46C57.500 45 59 45 60.500 46.500L73 59C75.500 61.500 78 63 81 64.500L94 71C101.500 74.500 105.500 80 105.500 88V92H17.500C19.500 78 20 65 20 51Z" fill="{m}"/><path d="M20 51C20 47.500 22 45.500 25.500 46L46 50C44 56 32 59 20 56Z" fill="{d}"/>'
        lace = ln("M54 61L63.500 54", "{l}", 3.400) + ln("M61 67L70 60", "{l}", 3.400) + ln("M69 72L78 65", "{l}", 3.400)
        heel = '<path d="M19.500 66C30 67 36 76 37 92H17.500C18.600 83 19.300 74 19.500 66Z" fill="{d}"/>'
    toe = '<path d="M88 92C88 82 94 76 101 76.500 104 80 105.500 84 105.500 88V92Z" fill="{d}"/>'
    out(name, "boots", up + heel + toe + lace + ln("M18 91H105", "{l}", 3) + sole)
boot("boot", "mid"); boot("shoe", "low")
out("gaiter", "boots", '<path d="M24 14C24 11.500 25.500 10 28 10H58C60.500 10 62 11.500 62 14L64 50C65 58 69 62 76 64.500L94 71C101.500 74.500 105.500 80 105.500 88V92H18.500C22 66 24 40 24 14Z" fill="{m}"/><path d="M24 14C24 11.500 25.500 10 28 10H58C60.500 10 62 11.500 62 14L64 50C64.800 56 67.500 60 72 62.500L58 78C44 76 32 77 20.500 80 23 58 24 36 24 14Z" fill="{d}"/>' + ln("M44 11C45 34 48 56 57 76", "{l}", 3) + ln("M24 21H62", "{l}", 3) + '<path d="M88 92C88 82 94 76 101 76.500 104 80 105.500 84 105.500 88V92Z" fill="{d}"/>' + ln("M18 91H105", "{l}", 3) + '<path d="M17 92H104C105.500 92 106 93 106 94.500V99C106 102 104.500 103.500 101.500 103.500H96L93 100H88L85 103.500H78L75 100H70L67 103.500H50L47 100H42L39 103.500H24C19.500 103.500 17 101 17 97Z" fill="{i}"/>')
out("clog", "boots", '<path d="M16 78C16 72 19 69 25 69H38C46 69 50 66 55 60 62 52 72 50 82 54 96 60 104 72 104 84V90H16Z" fill="{m}"/><path d="M38 69C46 69 50 66 55 60 48 58 36 60 30 69Z" fill="{i}"/>' + "".join(f'<circle cx="{x}" cy="{y}" r="2.800" fill="{{d}}"/>' for x, y in ((70, 63), (80, 65), (76, 73), (88, 74))) + '<path d="M14 88H106V93C106 97 103.500 99.500 99.500 99.500H20.500C16.500 99.500 14 97 14 93Z" fill="{d}"/>')
# ── テント泊 ──
out("tent", "tent", '<path d="M10 98C16 58 34 26 60 22 86 26 104 58 110 98Z" fill="{m}"/><path d="M60 22C46 42 38 68 36 98H84C82 68 74 42 60 22Z" fill="{l}"/><path d="M60 40C52 56 48.500 76 48 98H72C71.500 76 68 56 60 40Z" fill="{i}"/>' + ln("M10 98H110", "{d}", 4) + ln("M60 22C40 34 24 62 18 98M60 22C80 34 96 62 102 98", "{d}", 2.600))
out("tent-l", "tent", '<path d="M8 98V62C8 46 20 34 36 32H84C100 34 112 46 112 62V98Z" fill="{m}"/><path d="M36 32C28 44 26 68 26 98H58C58 68 56 44 48 32Z" fill="{l}"/><path d="M34 98C34 74 36 58 42 50 48 58 50 74 50 98Z" fill="{i}"/><rect x="70" y="54" width="28" height="22" rx="4" fill="{l}"/>' + ln("M84 54V76M70 65H98", "{d}") + ln("M8 98H112", "{d}", 4) + ln("M64 32C64 56 64 78 64 98", "{d}", 2.600))
out("sleep", "down", '<path d="M40 38C40 20 48 11 60 11S80 20 80 38C86 44 87 52 86 60L79 98C78 105 74 109 67 109H53C46 109 42 105 41 98L34 60C33 52 34 44 40 38Z" fill="{m}"/><path d="M48 38C48 25 52 19 60 19S72 25 72 38C70 44 50 44 48 38Z" fill="{i}"/>' + "".join(ln(f"M{a} {y}C50 {y+5} 70 {y+5} {120-a} {y}") for a, y in ((36, 54), (37, 66), (39, 78), (41, 90))) + ln("M72 40C78 52 74 80 70 106", "{l}", 2.800))
out("mat", "pole", '<path d="M30 38H98C102 38 104 40 104 44V84C104 88 102 90 98 90H30Z" fill="{m}"/>' + "".join(ln(f"M{x} 40V88") for x in (52, 64, 76, 88)) + '<circle cx="30" cy="64" r="26" fill="{d}"/><circle cx="30" cy="64" r="18" fill="{l}"/><circle cx="30" cy="64" r="10" fill="{d}"/><circle cx="30" cy="64" r="4" fill="{l}"/>')
out("sheet", "tent", '<path d="M14 42L74 22 106 54 46 82Z" fill="{l}"/><path d="M14 56L74 36 106 68 46 96Z" fill="{m}"/>' + ln("M14 56L74 36 106 68 46 96Z", "{d}", 3) + "".join(f'<circle cx="{x}" cy="{y}" r="3" fill="{{i}}"/>' for x, y in ((21, 57), (74, 42), (99, 67), (47, 90))))
# ── ポール ──
def pole(n, fold=False):
    one = '<rect x="-5" y="4" width="10" height="26" rx="5" fill="{i}"/><path d="M-5 9C-12 14-10 26-4 25" fill="none" stroke="{d}" stroke-width="3"/>' + '<rect x="-3" y="28" width="6" height="34" rx="1.500" fill="{m}"/><rect x="-4" y="50" width="8" height="7" rx="1.500" fill="{d}"/><rect x="-2.200" y="60" width="4.400" height="36" rx="1" fill="{l}" stroke="{m}" stroke-width="1.600"/><ellipse cx="0" cy="97" rx="8" ry="2.800" fill="{d}"/><path d="M-2 99H2L0 110Z" fill="{i}"/>'
    if fold:
        s = '<rect x="30" y="10" width="12" height="32" rx="6" fill="{i}"/><path d="M31 16C20 22 22 38 32 36" fill="none" stroke="{d}" stroke-width="3.400"/><rect x="33" y="40" width="6" height="66" rx="2" fill="{m}"/><rect x="54" y="26" width="6" height="80" rx="2" fill="{m}"/><rect x="75" y="26" width="6" height="66" rx="2" fill="{m}"/>' + ln("M36 106C38 113 55 113 57 106M57 26C59 18 76 18 78 26", "{d}", 3) + '<ellipse cx="78" cy="92" rx="10" ry="3.200" fill="{d}"/><path d="M75.500 95H80.500L78 108Z" fill="{i}"/><rect x="28" y="60" width="58" height="8" rx="3" fill="{l}"/>'
    else: s = f'<g transform="translate(44 4) rotate(9)">{one}</g><g transform="translate(76 4) rotate(-9)">{one}</g>'
    out(n, "pole", s)
pole("poles"); pole("poles-fold", True)
print(len(os.listdir("img/icon")), "種類")
