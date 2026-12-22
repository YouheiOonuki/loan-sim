# 住宅ローン 返済シミュレーター

公開 URL: **https://yorozu-craft.com/loan-sim/**

変動金利の上昇と繰上返済を組み合わせて、毎月の返済額・総返済額・利息を試算。5年ルール・125%ルールにも対応。
yorozu-craft のツールの1つです（共通ルールは [youheioonuki.github.io の README](https://github.com/YouheiOonuki/youheioonuki.github.io) を参照）。

## 機能

- 借入額・返済期間・金利を入れると、毎月の返済額・利息・金利が 1% 上がった時の増える額を出す。借入額は、物件価格・頭金・諸費用から出すこともできる（「くわしく」の中）
- 元利均等／元金均等、返済期間、返済開始の年月
- 金利の変更を「◯年目◯か月目から◯%」の行で何回でも足せる。上昇シナリオのボタン（毎年 +0.1%、5 年後に +1%、10 年後に +1%）
- 変動金利の 5 年ルール・125% ルールの ON/OFF（元利均等のみ）。未払利息が出たら警告し、最終回に精算
- 繰上返済（期間短縮／返済額軽減）を何回でも足せる。1 回あたりの手数料
- 結果：毎月の返済額と推移、総返済額、利息の総額、完済年月。繰上返済なしとの比較
- 住宅ローン控除：入居の年（2017〜2030 年）と住宅の種類を選ぶと、繰上返済で減る控除の額を、減る利息と同じ表に出す。完済までが 10 年を切る時は、受けられなくなる年を出す
- 借り換え・固定への変更：今の残高・残りの年数・金利（借入条件から出した値で始まり、直せる）と、替えた後の金利・費用から、毎月と総返済額（費用込み）の差、費用を取り戻すまでの月数
- 残高の推移グラフ（SVG・ライブラリなし）、年ごとの返済表、毎月の返済表の CSV
- グラフの線の上に繰上返済の行ごとの印。左右に引く（← → で 1 か月、Shift で 12 か月）と、その行の時期が変わり、結果がその場で変わる。動かせる範囲は返済の始めの月から、その行が無いときの完済の月まで
- 条件を名前を付けて保存（最大 10 件、localStorage の `loan-sim_scenarios`）し、並べて比較
- 条件を `#s=` の共有リンクにする（サーバーには送信されない）
- 入力中の条件はブラウザに自動保存（`loan-sim_draft`）。人が触っていない例の値（画面に「例」の印）は保存しない（保存に無い欄は、次に開いた時も例）

## 計算の仕様・根拠

- 月単位、月利 = 年利 ÷ 12。元利均等 `P·r(1+r)^n / ((1+r)^n − 1)`（金利 0% は `P/n`）、元金均等は元金 `P/n` 一定
- 金利変更：ルール OFF は変更月に残高と残り回数で再計算。5 年ルールは返済開始から 60 か月ごと（61・121…か月目）にだけ再計算。125% ルールは再計算後の返済額を前回の 1.25 倍までに抑え、利息が返済額を超えた分は未払利息として積み、最終回に元金とあわせて精算
- 繰上返済はその月の返済のあとに元金へ充当。期間短縮は返済額据え置きで残り回数を再計算（最後の回は端数）、返済額軽減は残り回数据え置きで返済額を再計算。残高を超える金額はエラー
- 内部は小数、表示は円未満四捨五入（金融機関の端数処理とは異なる旨を画面と解説に記載）
- 制度の値は住宅ローン控除の率・年数・控除限度額だけで、`constants.js` の `KOJO`（`TABLE`・出典・`CHECKED`）が持つ。ルールの一般的な説明の出典と確認日は `constants.js` の `SOURCES`・`CHECKED`（使い方ページの「根拠と確認日」に表示）
- 企画書（受け入れテストを含む）は yorozu-plans（非公開）の `docs/01_住宅ローン.md`。受け入れテストは `tests/calc.test.js`

## 保守

| 時期 | 確認すること | 直す場所 |
|------|------------|---------|
| 年 1 回（画面に注意が出る前。`STALE_MONTHS` = 12 か月） | 出典のページがあるか、5 年ルール・125% ルール・未払利息の一般的な説明が変わっていないか | `constants.js` の `SOURCES`・`CHECKED` |
| 月 1 回（`jgbcm_all.csv` は前の月の末までを持つ） | 金利の今と昔の写しを作り直す: `node tools/kinri-data.js` → `node --test tests/*.test.js` が通ったら commit（CSV は保存しない）。物価だけは `node tools/kinri-data.js cpi`（金利の側は取りに行かない） | `kinri/data/*.json`（道具が書く） |
| 年 1 回（税制改正の後、タックスアンサー No.1211-1〜1211-4 が新しい法令の時点になったら） | 入居の年 × 住宅の区分ごとの控除期間・率・控除限度額、10 年の決まり（No.1225） | `constants.js` の `KOJO.TABLE`・`KOJO.CHECKED` と `tests/kojo.test.js` の表 |

値や計算を直したら、`guide.html` の「更新履歴」に日付と内容を 1 行足す。

## ファイル

| ファイル | 役割 |
|---------|------|
| `index.html` | シミュレーター本体 |
| `guide.html` | 使い方・期間短縮と返済額軽減・5 年ルールと 125% ルール・未払利息・計算方法・根拠と確認日・よくある質問・ご利用上の注意・更新履歴 |
| `calc.js` | 計算ロジック（画面から切り離した純粋関数）。**生成物**: 正本は youheioonuki.github.io の `tools/common/calc/loan.js`（yorozu-plans D484。seido-keisan のライフプランと同じ計算）。直すときは正本を直して `node tools/sync-common.mjs --calc <このリポジトリ>` で配る（`--check` が違いを落とす） |
| `refi.js` | 借り換え・固定への変更の比較（純粋関数。返済は `calc.js` の `simulate` を呼ぶ）。テストは `tests/refi.test.js` |
| `kojo.js` | 繰上返済で減る住宅ローン控除（純粋関数。値は `constants.js` の `KOJO.TABLE`）。テストは `tests/kojo.test.js` |
| `constants.js` | 出典と確認日、住宅ローン控除の値 |
| `chart-geom.js` | グラフの目盛りと、繰上返済の印の位置・動かせる範囲（純粋関数。範囲は `calc.js` の `simulate` を呼んで取る） |
| `rate-line.js` | 当初の金利と毎月の返済額の線と、金利の印の位置・動かせる範囲（純粋関数。線の点は `calc.js` の `simulate` を当初の金利だけ変えて呼ぶ。範囲は欄 `#rate0` の min・max） |
| `main.js` | 画面の制御・保存・共有リンク・グラフ・繰上返済の印・金利の線と印・比較 |
| `skin-v3.css` / `screen-v3.js` | `index.html` の皮（v3）と、答えの数字の大きさ・つまみ・頭の探す窓。正本は youheioonuki.github.io の `tools/common/v3/`（ここで直さない） |
| `screen-parts.js` | 画面の骨組み（yorozu-plans の SCREEN.md 1.1）の共通部品: 「くわしく入れる」の summary の更新と上端の固定バー（seido-keisan の `lib/screen-parts.js` と同じ中身） |
| `style.css` | 見た目（和紙風の配色、ダークモード対応） |
| `404.html` | ツール配下の存在しない URL で出るページ（サイト共通のもの） |
| `favicon.svg` / `apple-touch-icon.png` / `og-image.png` | アイコン / ホーム画面用アイコン / SNS 共有用画像（1200×630） |
| `sitemap.xml` | サイトマップ（robots.txt はドメイン直下で管理） |
| `tests/calc.test.js` | 計算のテスト（`node --test tests/*.test.js`。`.github/workflows/test.yml` で push・PR のたびに自動実行） |
| `tests/chart-geom.test.js` | 繰上返済の印の位置 ＝ 行の時期、月の境、範囲の端、行が 0、同じ月の 2 つ |
| `tests/rate-line.test.js` | 金利の線の高さ ＝ 結果の毎月の返済額、印の位置 ＝ 欄の値、きざみと欄の step、保つ間の目盛り、エラーの手前で止まる |
| `kinri/index.html` / `kinri/app.js` | 金利の今と昔（K245）の画面: 国債金利（10 年・2 年・30 年を押して替える）と物価の前年比を 1 枚の図に重ね、年を 1 つ入れるとその年の値・いま・差を出す。データは `kinri/data/*.json` だけを読む（外の口に送らない）。年を入れた時に出す物は `tests/kinri-app.test.js` |
| `kinri/guide.html` | 金利の今と昔の使い方・値の取り方・根拠と確認日・よくある質問・ご利用上の注意・更新履歴。出典・規約・確認日は `kinri/data/*.json` の `credit`・`source.license`・`source.terms`・`fetched` から描く |
| `kinri/series.js` | 金利の今と昔（K245）の計算: 系列を月にそろえる・年の印・図に渡す点・財務省の国債金利の CSV を読む（純粋関数。`tests/kinri.test.js`） |
| `kinri/data/jgb.json` / `kinri/data/cpi.json` | 国債金利（10 年・2 年・30 年の月末の値。年限ごとに最初に値の在る月から。配る年限の並びは `tools/kinri-data.js` の `TENORS`）と消費者物価指数（全国・総合の月の値と前年同月比、1970 年 1 月から）の写し。出典・規約の名前・取った日・「加工して作成」を中に持つ。**生成物**（作り直し方は「保守」。`tests/kinri-data.test.js`） |
| `tools/kinri-data.js` | 上の写しを作る道具（`jgbcm_all.csv` と e-Stat の物価の長期時系列の CSV を 1 回ずつ取る） |
| `tests/backup.test.js` | 保存内容のファイルへの書き出し・読み込み（`calc.js` の `buildBackup` / `parseBackup`）のテスト |

金利の今と昔の写しの出典（規約の名前は、出どころが名乗る名前のまま）:

- 国債金利: 財務省「国債金利情報」（https://www.mof.go.jp/jgbs/reference/interest_rate/index.htm）を加工して作成。公共データ利用規約（第1.0版）（PDL1.0）
- 物価: 政府統計の総合窓口（e-Stat）総務省統計局「2020年基準消費者物価指数 長期時系列 品目別価格指数 全国 月次 中分類指数（1970年1月～最新月）」（https://www.e-stat.go.jp/）を加工して作成（前年同月比は指数から計算）。政府統計の総合窓口（e-Stat）利用規約（https://www.e-stat.go.jp/terms-of-use）
- 取った日は `kinri/data/*.json` の `fetched`

## ライセンス

MIT License（`LICENSE`）。
