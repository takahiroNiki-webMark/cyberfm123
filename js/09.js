"use strict";
/* ============================================================
   09 Nebula（ネブラ・星雲）
   指定ネオンカラー（#00b3db / #a203d8）の星雲・エナジーネブラが
   画面全体を優しくつつみ込み、幻想的な流体の揺らぎとともに
   次の写真へ自然に切り替える。
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 9,
  name: "Nebula",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  // 1. カラー定義 (#00b3db, #a203d8)
  vec3 cyan = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  // ベース画像はスムーズなクロスフェード
  vec3 base = mix(a.rgb, b.rgb, smoothstep(0.20, 0.80, p));

  // 2. 多層流体ノイズによる星雲（ネブラ）の生成
  vec2 flowUv = vec2(uv.x * aspect, uv.y);
  
  float n1 = noise(flowUv * 2.5 + vec2(uTime * 0.2, seed * 12.0));
  float n2 = noise(flowUv * 5.0 - vec2(p * 1.5, uTime * 0.3));
  float smoke = n1 * 0.65 + n2 * 0.35;

  // 進行度強度（中盤で星雲が一番濃くなる）
  float intensity = sin(clamp(p, 0.0, 1.0) * 3.14159265);
  float smokeAlpha = smoothstep(0.25, 0.85, smoke) * intensity;

  // 3. 星雲のカラーグラデーション
  vec3 nebulaColor = mix(cyan, purple, n2 * 0.8 + sin(uTime + uv.x) * 0.2);

  vec3 col = base;

  // 4. 星雲のソフトなスクリーンプラグイン合成
  col = screenBlend(col, nebulaColor * smokeAlpha * 0.75);

  // 星雲の中心部分に宿るかすかなコア光
  float core = smoothstep(0.6, 0.9, smoke) * intensity;
  col = screenBlend(col, mix(vec3(0.9, 0.98, 1.0), cyan, 0.4) * core * 0.35);

  return col;
}
`
});