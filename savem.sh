#!/bin/bash
# 「#番号」の行のあとにコード、をくり返した入力を1件ずつ save.py に渡す
python3 -W ignore -c '
import sys,re,subprocess
s=sys.stdin.read()
for m in re.finditer(r"^#(\d+)\n(.*?)(?=^#\d+\n|\Z)",s,re.S|re.M):
    p=subprocess.run(["python3","-W","ignore","save.py",m[1]],input=m[2],text=True,capture_output=True);print(m[1],(p.stdout+p.stderr).strip())
'
