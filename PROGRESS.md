# PROGRESS

## いま何をやっているか
- **2026-12-22 定期実行を MacBook から Mac mini へ移行中（ブランチ feature/mini-biweekly）**：結果の知らせを macOS 通知からメールに変更（`mail.js`、送れない分は `outbox/` に残る）。
  保存先は今までどおり Dropbox の みつかる君 フォルダ（ホームからの相対にした）。Eマエカワとの比較は mini の `../e-maekawa_search/output` の最新 CSV を読む
- **2026-10-15 2週おき自動取得＋Dropbox保存を実装**
  - launchd `com.mitsucal.searchkun.biweekly`（~/Library/LaunchAgents/、テンプレは repo の launchd/）が毎週月曜 8:30 に `biweekly_crawl.js` を起動（Eマエカワは 8:00）
  - 実行週の判定はスクリプト側：2026-10-19 から偶数週目に実行。裏の週でも最後の完走（archive）から14日超なら取り直す
  - .env 自動ログインでクローラーを直接呼ぶ（サーバー不要・画面は開かない）。90分タイムアウト→中断→5分待って最大3回。結果は macOS 通知、ログは biweekly.log
  - 全車種の本番取得が終わるたび（手動②スタートも）`dropbox_export.js` が `Dropbox/…/架装品/みつかる君/{年}/スクレイピング/{YYYYMMDD}/` を作って 全件CSV・メーカー別CSV・価格履歴Excel・Eマエカワ比較CSV を保存
  - 確認済み：2車種テストで書き出し一式OK／週判定を日付別に確認／launchd 経由の起動（裏の週でスキップ）OK
  - 手動: `FORCE=1 node biweekly_crawl.js`／テスト: `MITSUCAL_EXPORT_BASE=<一時フォルダ> TEST_MAXCARS=2 node biweekly_crawl.js`

- **2026-07-31 サイトのASP.NET化に対応完了**：ログイン欄ID変更（txtLoginId等・新旧両対応）／車種コードはhidden input `hidMakerCarCd` から取得／車種選択はpostbackボタンclick方式。ブラウザ起動はタイムアウト30秒＋3回リトライ、クロール後は毎回closeBrowser（長期起動サーバーでlaunchが「browser has been closed」で死ぬ再発防止）。3車種テストで44行取得を確認済み。本番クロール（②スタート）はこれから
- **Eマエカワ価格比較をダッシュボードに正式実装完了**（2026-07-17）：マット・バイザー・ナビの3ジャンル
  - 実装先は**みつかる君のみ**（Eマエカワ側は週次自動実行で安定運用中のため触らない方針）
  - `compare.js`：比較モジュール（Node版に一本化、Python版 compare_emaekawa.py は削除済み）
    - 両プロジェクトの output/ から最新の全車種商品CSVを自動で拾う（Eマエカワは `../e-maekawa_search/output`）
    - **車種名紐づけ（mode:'car'＝マット/バイザー）**：NFKC・括弧サフィックス除去・ィ→イ・ハイフン/スペース除去＋エイリアス辞書（AURA→オーラ等9件）
    - **品番紐づけ（mode:'hinban'＝ナビ）**：みつかる君は品番列、Eマエカワは商品名の先頭トークンを品番として抽出。同一品番を最優先、無ければ相当品番表 EQUIV_HINBAN（世代違い D213↔D212M/WM・D413↔D412・D613↔D612）で「≒(相当品番)」マッチ
    - CLI：`node compare.js [mat|visor|navi|all]`（all=3ジャンルをジャンル列付きで1本のCSVに縦積み）
  - `server.js`：`GET /api/compare?genre=mat|visor|navi`（JSON）と `GET /api/compare/csv?genre=…|all`（CSV DL＋output/保存）
  - UIに「📦 全ジャンルまとめCSV」ボタンあり（マット＋バイザー＋ナビ＝384行・列は共通化: 車種・品番_みつかる君 等）
  - `public/index.html`：「⚖️ Eマエカワ価格比較」カード（ジャンル3タブ＋価格差あり/同額/み単独/E単独タブ＋CSV DL。表示時と クロール完走時に自動読込）
  - 動作確認済み：マット＝121紐づけ・差あり107／バイザー＝120・差あり116／ナビ＝相当品番4行（完全同一品番は現状ゼロ）・み単独22（DA機とナビレディセットK-系はEマエカワに無し）。UIスクショ確認済み
  - アクア：みつかる君 市販マット¥4,800 ＝ Eマエカワ シンプルマット¥4,800 で同額
- スクレイパー本体は運用フェーズ（ジャンル列＋価格履歴Excel対応済み、2026-07-16 本番クロール完走：163車種・8148行）

## 次にやること
- **mini 移行の残り**：mini の Dropbox で みつかる君 フォルダを同期 → MacBook の週次を止める → archive/ と .env を mini へ写す（.env に MAIL_USER・MAIL_APP_PASSWORD を足す）→
  `MITSUCAL_EXPORT_BASE=<一時フォルダ> TEST_MAXCARS=2 node biweekly_crawl.js` → launchd 登録。次の実行週は 2026-12-28
- 2026-10-19（月）の初回自動取得の結果を biweekly.log と Dropbox の 20261019 フォルダで確認
- 運用フェーズ：差分と価格履歴Excelを確認、比較カードでEマエカワとの価格差をチェック
- （任意）比較ジャンル追加は compare.js の GENRES に1行足すだけ（ドラレコ等はカテゴリ名の対応要確認）

## ハマっている点・未解決事項（解決済みの教訓）
- 【比較】Eマエカワには「ハイエース」「ハイエースバン」「ハイエースワゴン」が別車種で存在 → 安易なエイリアスで飛ばすと誤マッチ（バン¥4,300 vs ワゴン用¥23,300みたいな比較になる）
- 【比較】Eマエカワの金額は税表記なし（サイト表示のまま）。みつかる君は税抜。同額一致が多いのでEマエカワも税抜と推定やが未確認
- 【比較】ナビは両者で扱い世代が違う（みつかる君=MDR-D213/MDV-D413/D613系の新型番、Eマエカワ=D212/D412/D612系の旧型番）→ 完全同一品番はゼロ。新製品が出たら EQUIV_HINBAN の相当品番表をメンテすること
- 【比較】ナビは両者とも同じ品番でも車種ごとに価格が違う（取付キット込みと思われる）→ 価格×車種リストで表示
- 【UI】テーブルの td はデフォルト vertical-align:middle → 行が表示枠(340px)より高いと中身が画面外に見えて「空」に見える罠 → vertical-align:top 指定済み
- 【比較】リポジトリ配置前提：mitsucal_scraper と e-maekawa_search は同じ親フォルダ（Mac: ~/git/、Win: E:\git\）に並んでいること
- page.evaluate に文字列関数はNG（undefinedが返る）→ 実関数で書く
- メーカーページDOMには全メーカーの車種が入っとる → 車種valueのメーカーコードprefixでフィルタ
- .carBox li は非表示要素あり → waitForSelector は state:'attached'
- 商品ページ遷移は固定5秒待ちやなく waitForURL(15秒) → 散発失敗が32件→2件に激減
- ジャンルは /products/products/{メーカー}/{車種}/{ジャンルID} へのGETで取れる（フォーム再送信不要）
- ポート3939はMovie Downloader使用中 → 3940。再起動は `kill $(lsof -ti :3940)`
- 【自動】テスト実行（TEST_MAXCARS）でも output/ に2車種CSVが残る → 比較カードが「最新」として拾うので、テスト後は消すこと
- 【自動】Eマエカワ側の週次はログイン切れで失敗が続いている（2026-09〜10）→ 比較CSVのEマエカワ側データは古いままの可能性あり
