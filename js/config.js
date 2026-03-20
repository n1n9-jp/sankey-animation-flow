/**
 * config.js - 設定を一箇所で管理する設定ファイル
 *
 * データファイルや表示形式などの設定をここで変更できます。
 */

// ── データ設定 ──────────────────────────────────
export const DATA_FILE = 'data/department-transfer.json';

// ── 表示形式 ─────────────────────────────────────
// 'count'      : 実数のみ表示（例: 1,234）
// 'percent'    : 割合のみ表示（例: 45%）
// 'both'       : 実数と割合の両方を表示（例: 1,234 / 45%）
export const COUNTER_DISPLAY = 'both';

// ── パーティクル設定 ──────────────────────────────
export const PARTICLE_DEFAULTS = {
  particleMode: 'exact',       // 'exact' または 'proportional'
  particleScale: 1,            // exact モードでの倍率（1 = 1粒子 = 1データ単位）
  particleCount: 10000,        // proportional モードでの粒子総数
  particleSize: 8,             // 粒子の大きさ（px）
};

// ── レイアウト設定 ────────────────────────────────
export const LAYOUT_DEFAULTS = {
  width: 1050,
  height: 500,
  margin: { top: 20, right: 280, bottom: 10, left: 100 },
  nodePadding: 0.3,            // ノード間の余白比率（0–1）
  curvePoint: 0.37,            // ベジェ曲線の開始位置（0–1）
};

// ── アニメーション設定 ────────────────────────────
export const ANIM_DEFAULTS = {
  animSpeed: 100,              // 低いほど速い（msの除数）
  animTimeScale: 20000,        // アニメーション時間スケール
};

// ── ストリーク（到着エフェクト）設定 ──────────────
export const STREAK = {
  barWidth: 15,                // ストリークバーの幅（px）
  duration: 200,               // フェードまでの持続時間（ms）
  fadeFactor: 0.3,             // フェードの速さ
  spreadMultiplier: 0.3,       // 粒子の広がり係数
};

// ── カウンター表示レイアウト ──────────────────────
export const COUNTER_LAYOUT = {
  colWidth: 70,                // カウンター列の幅（px）
  offsetFromBand: 15,          // バンド右端からの間隔（px）
  headerFontSize: '9px',
  headerFontWeight: '700',
};

// ── ラベルレイアウト ──────────────────────────────
export const LABEL_LAYOUT = {
  sourceLabelOffset: 8,        // ソースラベルのオフセット（px）
  targetLabelOffset: 20,       // ターゲットラベルのオフセット（px）
};

// ── レンダラー設定 ────────────────────────────────
export const RENDERER = {
  type: 'auto',                // 'webgl', 'canvas', 'auto'
  maxColorGroups: 8,           // WebGL で同時に扱える色グループ数
};

// ── モバイル設定 ──────────────────────────────────
export const MOBILE = {
  breakpoint: 600,             // モバイル判定の画面幅（px）
  marginLeft: 60,
  marginRight: 120,
  animSpeed: 150,              // モバイル時のアニメ速度
};

// ── UI 設定 ──────────────────────────────────────
export const UI = {
  autoPlay: false,
  showReplayButton: true,
};
