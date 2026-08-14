"use strict";
/* ============================================================
   07 Neon Directional Blur（ネオンストライプ）
   元画像の色による引き伸ばしを排除し、指定ネオン２色（#00b3db / #a203d8）
   のみで構成された流体ストライプ光線が疾走する完全サイバー仕様。
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 7,
  name: "Neon Directional Blur",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  // 1. 完全２色定義 (#00b3db, #a203d8)
  vec3 cyan   = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  // 2. 元画像はブラーによる色汚れを起こさず、綺麗なベースクロスフェード
  vec3 base = mix(a.rgb, b.rgb, smoothstep(0.2, 0.8, p));

  // 進行度強度（中盤でネオンストライプが最も激しくなる）
  float intensity = sin(clamp(p, 0.0, 1.0) * 3.14159265);

  // 3. 純粋なネオン２色の水平ストライプ計算
  float rowScale = 45.0; // ストライプの密度
  float rowId = floor(uv.y * rowScale);
  float rowRand = hash21(vec2(rowId, seed * 33.0));

  // 横方向に超高速で流れるノイズライン
  float speed = (rowRand > 0.5 ? 1.0 : -1.0) * (4.0 + rowRand * 6.0);
  float lineFlow = noise(vec2(uv.x * 4.0 - uTime * speed, rowId));

  // ストライプのマスク（ラインの太さとアクティブ判定）
  float isActive = step(0.70, rowRand * lineFlow);

  // 4. 完全２色（シアン×パープル）の流体グラデーション
  float colorMix = sin(rowId * 0.5 + uTime * 3.0 + uv.x * 2.0) * 0.5 + 0.5;
  vec3 stripeColor = mix(cyan, purple, colorMix);

  vec3 col = base;

  // ネオンストライプを加算合成（元画像の色に影響されず純粋にネオン発光）
  float streak = isActive * intensity * 0.85;
  col = screenBlend(col, stripeColor * streak);

  // 鋭い極細レーザーラインの光線（２色のアクセント）
  float thinLineId = floor(uv.y * 120.0);
  float thinRand = hash21(vec2(thinLineId, uTime * 8.0));
  float thinActive = step(0.94, thinRand) * intensity;
  vec3 thinColor = mix(cyan, purple, step(0.5, thinRand));
  
  col = screenBlend(col, thinColor * thinActive * 0.6);

  return col;
}
`
});