# A8リンクの自動発行（Mac用）

A8.net の管理画面で、ヤマフィットの商品リンク（ヒマラヤ・アルペン・楽天）を1件ずつ発行し、出たコードをそのまま保存します。
サイトのファイルは読むだけで、書き換えません。記録は `~/yamafit-a8/` に入ります（リポジトリの外）。

## 最初の1回だけ

```
cd ~/Desktop/yamafit.github.io && git pull && cd tools/a8-issue && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install && cd ../..
```

Mac の Google Chrome を使います（いつもの Chrome とは別の窓・別のログイン状態で開きます）。

## 試す（3件だけ）

```
cd ~/Desktop/yamafit.github.io && node tools/a8-issue/a8-issue.mjs run --limit 3
```

1. Chrome の窓が開きます。A8.net にログインしてください（パスワードと確認コードは窓の中だけで入れます）。
2. ターミナルに出る案内のとおり、ヒマラヤの「商品リンク作成」（テキストのリンク）の画面を出して Enter。画面の場所は覚えるので、次からは要りません。
3. 3件作ると止まり、結果が出ます。`~/yamafit-a8/発行済み.csv` で中身を見られます。

## 残りを全部

```
cd ~/Desktop/yamafit.github.io && node tools/a8-issue/a8-issue.mjs run
```

- 1件ごとに約15〜20秒あけます。全部で半日ほどかかります。Mac はスリープさせないでください。
- 止めるときは Ctrl+C。もう一度同じコマンドで、続きから始まります。
- コピーと貼り付けは使わないので、作業中も Mac は普通に使えます。

## そのほか

| したいこと | コマンド（`node tools/a8-issue/a8-issue.mjs` のあと） |
|---|---|
| 残りの件数を見る | `list` |
| 紹介した商品だけ作る | `run --only-featured` |
| 1つの店だけ | `run --shop himaraya`（alpen / rakuten） |
| 女性用の検索リンクも作る | `run --include-womens` |
| 楽天のブランド検索も作る | `run --include-brands` |
| 作れなかった分をもう一度 | `run --retry-failed` |
| 結果を CSV に出す | `report` |
| うまく動かない画面を調べる | `probe --shop rakuten`（`~/yamafit-a8/probe-rakuten.json` を Claude に送る） |
| 前に保存したコードを取り込む | `import ファイル.jsonl` |

## 守っていること

- コードは A8 の画面が出したものを、画面の欄から1文字も変えずに読み取ります。組み立てたり書き換えたりしません。
- 保存する前に、1件ごとに「飛び先」「表示テキスト」「識別コード（掲載サイトが小文字の yamafit か）」を確かめます。合わなければ保存せず、`作れなかった.csv` に理由を残します。
- 掲載サイトは小文字の「yamafit」だけを選びます。RUN FIT と YAMAFIT は選びません。
- px.a8.net、rpx.a8.net、hb.afl.rakuten.co.jp には、ブラウザからも接続しません。
- 提携申請、設定の変更、サイトの公開、サイトのリンクの入れ替えはしません。
- 女性用（検索の言葉が「ウィ」で切れているもの）と、楽天のブランド検索は、指定したときだけ作ります。
- 楽天の飛び先は「?」から後ろを消して入れます。
