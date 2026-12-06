# アニメ・漫画 聖地巡礼マップ（Seichi Atlas）

日本全国（北海道〜沖縄）および海外の名作アニメ・漫画・劇場版の聖地（ロケ地・舞台モデル）をインタラクティブ地図で探索できるWebサイトです。

- **公開URL（GitHub Pages）**: https://anime-seichi-map.hisator-notebook.com/

## 主な機能

- **インタラクティブ聖地マップ（Leaflet + MarkerCluster）**
  - 日本全国6エリア＋海外の名作聖地 **152スポット（97作品）** をジャンル別カスタムピンで地図表示
  - 4種類の地図スタイル切替（OpenStreetMap標準・国土地理院 淡色地図・OSMダーク調・国土地理院 航空写真）
  - 作品を選択すると、その作品の収録スポットを番号付きピン＆破線ラインで結ぶ **「作品別巡礼ルート表示」**
- **リアルタイム検索・多軸絞り込み・現在地検索**
  - 作品名（かな・英語表記含む）、聖地スポット名、都道府県・市区町村、最寄り駅、名シーンキーワードで即座に検索
  - メディア区分（アニメ／漫画／劇場版）・エリア・ジャンル・巡礼ステータス・人気順／北から南順／現在地から近い順
- **巡礼手帳・エリア制覇トラッカー（ブラウザ保存 + JSON書き出し／読み込み）**
  - 各スポットを「巡礼済み」「行きたい」にチェック＆個人メモを保存
  - エリア別の制覇プログレスバー表示、JSONバックアップ対応
- **来客数カウンター（3層耐障害リアルタイム集計）**
  - Abacus（Primary）→ CountAPI（Fallback）→ localStorageキャッシュ（Offline）構成で、累計来客数・本日の来客数（JST）・あなたの訪問回数を表示
- **HisatorNotebook（hisator-notebook.com）スポンサー広告バナー搭載**
  - サイドバー下部・中段メインPRバナー・フッター上部の3箇所に `rel="sponsored noopener noreferrer"` 付きで掲載

## 構成ファイル

```
anime-seichi-map/
├── index.html
├── favicon.svg
├── robots.txt
├── .nojekyll
├── assets/
│   └── hisator-logo.png
├── css/
│   └── styles.css
└── js/
    ├── data-spots.js
    ├── visitor-counter.js
    └── app.js
```
