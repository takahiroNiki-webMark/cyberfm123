"use strict";
/* ============================================================
   02 Particle Halo（パーティクル・ヘイロー）
   指定ネオンカラー（#00b3db / #a203d8）のエナジーフローが
   光輪（ヘイロー）を描いてうねり、微細な粒子の瞬きとともに
   滑らかに次の写真へと切り替わる。
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 2,
  name: "Particle Halo",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  // 1. カラー定義 (#00b3db, #a203d8)
  vec3 cyan = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  // ベース画像はクロスフェード（UV変形なし）
  vec3 base = mix(a.rgb, b.rgb, smoothstep(0.2, 0.8, p));

  // 山型の進行度強度（中盤 0.5 付近でピーク）
  float wave = sin(clamp(p, 0.0, 1.0) * 3.14159265);

  // 2. エナジーフロー（流体光輪）の生成
  vec2 st = (uv - 0.5) * vec2(aspect, 1.0);
  float distFromCenter = length(st);
  
  // 中心から広がるリング状のエナジー（ヘイロー）
  float ringRadius = 0.1 + p * 0.5;
  float ring = smoothstep(0.18, 0.0, abs(distFromCenter - ringRadius));

  // 流体ノイズによるエネルギーの回転とうねり
  float angle = atan(st.y, st.x);
  float flowNoise = noise(vec2(angle * 3.0 + uTime * 2.0, distFromCenter * 5.0 - uTime));
  float haloEnergy = ring * flowNoise * wave;

  // 3. 微細粒子（主張しすぎない綺麗なアクセント）
  vec2 grid = vec2(uv.x * aspect, uv.y) * 32.0;
  vec2 gi = floor(grid);
  vec2 gf = fract(grid);

  float h = hash21(gi + seed * 97.0);
  float sparkle = sin(uTime * 4.0 + h * 6.28) * 0.5 + 0.5;
  float pDist = length(gf - 0.5);
  float dotMask = smoothstep(0.12, 0.0, pDist);

  // 粒子はヘイローの周囲でたまにチラつく程度（step(0.88)で出現率低め）
  float particles = step(0.88, h) * dotMask * sparkle * wave * 0.7;

  // 4. カラー合成
  // 角度と流体ノイズに応じてシアンとパープルをミックス
  vec3 haloColor = mix(cyan, purple, sin(angle + uTime) * 0.5 + 0.5);
  
  vec3 col = base;

  // エナジーヘイローの柔らかな光（スクリーンブレンド）
  col = screenBlend(col, haloColor * haloEnergy * 0.85);

  // 微小な粒子の瞬き（高彩度ハイライト）
  col = screenBlend(col, mix(vec3(0.9, 0.98, 1.0), cyan, 0.4) * particles);

  return col;
}
`
});