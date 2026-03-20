# Animated Sankey Flow - ドキュメント

NYT風のアニメーションSankeyダイアグラムを汎用的に使えるテンプレートです。
パーティクル（ドット）が左側のカテゴリから右側のカテゴリへ流れるアニメーションを描画します。

## クイックスタート

```html
<!DOCTYPE html>
<html>
<head>
  <link rel="stylesheet" href="css/sankey-flow.css">
</head>
<body>
  <div id="chart"></div>

  <script src="https://d3js.org/d3.v7.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/regl@2.1.0/dist/regl.min.js"></script>
  <script type="module">
    import { SankeyFlow } from './js/sankey-flow.js';

    const chart = new SankeyFlow('#chart');
    await chart.init('data/income-mobility.json');
    chart.play();
  </script>
</body>
</html>
```

## データ形式

JSONファイルまたはオブジェクトで以下の構造を渡します。

```json
{
  "sourceLabel": "出発カテゴリの説明",
  "targetLabel": "到着カテゴリの説明",

  "groups": [
    { "key": "group_a", "label": "グループA", "color": "#33ccff" },
    { "key": "group_b", "label": "グループB", "color": "#ffcc33" }
  ],

  "parentDistributions": {
    "group_a": [0.4, 0.3, 0.2, 0.1],
    "group_b": [0.1, 0.2, 0.3, 0.4]
  },

  "nodes": {
    "source": [
      { "id": "s1", "label": "カテゴリ1" },
      { "id": "s2", "label": "カテゴリ2" }
    ],
    "target": [
      { "id": "t1", "label": "到着先1" },
      { "id": "t2", "label": "到着先2" }
    ]
  },

  "flows": [
    { "source": "s1", "target": "t1", "group": "group_a", "value": 0.6 },
    { "source": "s1", "target": "t2", "group": "group_a", "value": 0.4 },
    { "source": "s2", "target": "t1", "group": "group_b", "value": 0.3 },
    { "source": "s2", "target": "t2", "group": "group_b", "value": 0.7 }
  ]
}
```

### 各フィールドの説明

| フィールド | 必須 | 説明 |
|---|---|---|
| `groups` | Yes | 色分けするグループの定義。`key`（識別子）、`label`（表示名）、`color`（16進カラー）|
| `nodes.source` | Yes | 左側（出発）のカテゴリ一覧。配列順が上から下の表示順になる |
| `nodes.target` | Yes | 右側（到着）のカテゴリ一覧。同上 |
| `flows` | Yes | 各（source, target, group）の組み合わせごとの値。遷移確率や人数 |
| `parentDistributions` | No | 全ソース表示時のグループ別ソースノード出現比率。省略時は均等分配 |
| `sourceLabel` / `targetLabel` | No | カテゴリ軸の説明テキスト（現在未使用、将来拡張用） |

### flows の value について

`value` は各フローの相対的な大きさを表します。遷移確率（0〜1）でも絶対人数でも構いません。
同じ source + group 内の value 比率に基づいてパーティクルが分配されます。

## オプション設定

`SankeyFlow` のコンストラクタに渡すオプションです。

```javascript
const chart = new SankeyFlow('#chart', {
  // --- サイズ ---
  width: 920,                    // チャート幅（px）
  height: 500,                   // チャート高さ（px）
  margin: {                      // 内側マージン
    top: 10,
    right: 160,                  // 右側はラベル・カウンター用に広めに
    bottom: 10,
    left: 100                    // 左側はソースラベル用
  },

  // --- パーティクル ---
  particleMode: 'proportional',  // 'proportional' | 'exact'
  particleCount: 10000,          // proportionalモード時のパーティクル総数
  particleScale: 1,              // exactモード時の倍率（value * particleScale = 粒子数）
  particleSize: 6,               // パーティクルの大きさ（px）
  animSpeed: 100,                // アニメーション速度（小さいほど速い）

  // --- レイアウト ---
  curvePoint: 0.37,              // カーブ開始位置（0〜1、左端からの比率）
  nodePadding: 0.3,              // ノード間の間隔（0〜1）

  // --- レンダリング ---
  renderer: 'auto',              // 'webgl' | 'canvas' | 'auto'

  // --- フィルタ ---
  sourceFilter: null,            // 表示するソースノードID配列 or null（全表示）
                                 // 例: ['q5'] → Richのみ表示

  // --- 挙動 ---
  autoPlay: false,               // true: init後に自動再生
  showReplayButton: true,        // 完了後にReplayボタン表示
  onComplete: null,              // 全パーティクル到着時のコールバック

  // --- モバイル ---
  isMobile: false,               // true: アニメ速度を遅くし、レイアウト調整
});
```

## API メソッド

```javascript
const chart = new SankeyFlow('#container', options);

// --- 初期化（必須）---
await chart.init(data);          // JSONオブジェクトまたはURLを渡す

// --- アニメーション制御 ---
chart.play();                    // 再生（一時停止から再開も可）
chart.pause();                   // 一時停止
chart.reset();                   // 最初に戻す（カウンターもリセット）

// --- フィルタ ---
chart.filter(['q5']);            // 特定ソースのみ表示（レイアウト再構築）
chart.filter(['q1', 'q3']);     // 複数指定も可
chart.showAll();                 // 全ソース表示に戻す

// --- クリーンアップ ---
chart.destroy();                 // DOM・WebGLコンテキストを完全に破棄
```

全メソッド（init除く）は `this` を返すのでチェーン可能です:

```javascript
chart.reset().play();
chart.filter(['q1']).play();
```

## 使用例

### 例1: 特定のソースだけ表示

```javascript
const chart = new SankeyFlow('#chart', {
  sourceFilter: ['q5'],     // 「Rich」からのフローのみ
  autoPlay: true,
});
await chart.init('data/income-mobility.json');
```

### 例2: カスタムデータ（学歴→職業）

```javascript
const data = {
  groups: [
    { key: "male", label: "男性", color: "#4a90d9" },
    { key: "female", label: "女性", color: "#e85d75" }
  ],
  nodes: {
    source: [
      { id: "grad", label: "大学院卒" },
      { id: "univ", label: "大学卒" },
      { id: "high", label: "高卒" }
    ],
    target: [
      { id: "mgmt", label: "管理職" },
      { id: "tech", label: "技術職" },
      { id: "serv", label: "サービス業" },
      { id: "other", label: "その他" }
    ]
  },
  flows: [
    { source: "grad", target: "mgmt", group: "male", value: 120 },
    { source: "grad", target: "tech", group: "male", value: 200 },
    { source: "grad", target: "serv", group: "male", value: 30 },
    { source: "grad", target: "other", group: "male", value: 50 },
    // ... 他のフローも同様に定義
  ]
};

const chart = new SankeyFlow('#chart', { particleCount: 5000 });
await chart.init(data);
chart.play();
```

### 例3: パーティクルモードの切り替え

2つのモードがあります:

- **`proportional`**（デフォルト）: 固定数のパーティクルをデータの確率分布に応じて振り分ける。パーティクル1個がデータの1件を表すわけではない
- **`exact`**: 各フローの `value * particleScale` 個のパーティクルを確定的に生成する。データの実数を正確に反映する

```javascript
// proportional（デフォルト）
// 10000個のパーティクルを、フローのvalue比率に基づいて確率的に振り分け
const chart = new SankeyFlow('#chart', {
  particleMode: 'proportional',
  particleCount: 10000,
});

// exact
// 各フローのvalueに応じた正確な数のパーティクルを生成
// 例: value=0.393 のフローには 0.393 * 10000 = 3930個のパーティクル
const chart = new SankeyFlow('#chart', {
  particleMode: 'exact',
  particleScale: 10000,        // value（遷移確率）× この倍率 = パーティクル数
});

// valueが実数（人数等）の場合はparticleScaleで調整
// 例: value=500（人）のフローには 500 * 1 = 500個
const chart = new SankeyFlow('#chart', {
  particleMode: 'exact',
  particleScale: 1,            // value をそのままパーティクル数として使う
});
```

### 例4: 完了時にコールバック

```javascript
const chart = new SankeyFlow('#chart', {
  onComplete: () => {
    document.getElementById('message').textContent = 'アニメーション完了';
  }
});
```

### 例4: Canvas 2D フォールバック強制

```javascript
const chart = new SankeyFlow('#chart', {
  renderer: 'canvas',           // WebGLを使わずCanvas 2Dで描画
  particleCount: 3000,          // Canvas時はパーティクル数を減らすと軽い
});
```

## ファイル構成

```
sankey-animation-flow/
├── index.html               デモページ
├── css/
│   └── sankey-flow.css       スタイル
├── js/
│   ├── sankey-flow.js        メインAPIクラス
│   ├── layout.js             2カラムSankeyレイアウト計算
│   ├── particle-system.js    パーティクル生成・状態管理
│   ├── renderer-webgl.js     WebGL (regl) レンダラー
│   ├── renderer-canvas.js    Canvas 2D フォールバック
│   └── labels.js             ラベル・カウンター描画
└── data/
    └── income-mobility.json  サンプルデータ（所得遷移）
```

## 外部依存

- [D3.js v7](https://d3js.org/) — レイアウト計算、スケール、データ操作
- [regl](https://github.com/regl-project/regl) — WebGLパーティクル描画

CDNから読み込みます。ビルドツール不要です。
