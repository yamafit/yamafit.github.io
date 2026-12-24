# A8で発行したリンクの保存場所（サイトには出ない）

- issued.jsonl: A8の画面で発行したコード 409件（2026-12-25）。1文字も変えない。
- 内訳: ヒマラヤ382、アルペン26、楽天1。掲載サイトはすべて小文字の yamafit。
- main の tools/a8-issue で取り込める: `node tools/a8-issue/a8-issue.mjs import issued.jsonl`（409件とも確認済み）
- queue.json と nxt.py、save.py、savem.sh は、Claudeのチャットで続けるときの道具。
- main には混ぜない。サイトのリンクの入れ替えは、許可が出てから。
