"use strict";
/* ============================================================
   10 Chemical Gradient（ケミカルグラデーション）
   指定ネオンカラー（#00b3db / #a203d8）を主軸とした流体グラデーション膜が
   画面を滑らかに包み込み、高輝度なエナジーグローとともに
   美しい余韻を残して次の写真へ切り替える。
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 10,
  name: "Chemical Gradient",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  // 1. カラー定義 (#00b3db, #a203d8)
  vec3 cyan    = vec3(0.0, 0.702, 0.859);
  vec3 purple  = vec3(0.635, 0.012, 0.847);
  vec3 white   = vec3(0.95, 0.98, 1.0);

  // 2. 流体的に変化するグラデーションカラーの計算
  // 角度と進行度による滑らかなグラデーションの蠢き
  float flow = sin(uv.x * 2.0 + uv.y * 1.5 + p * 6.0 + uTime * 2.0) * 0.5 + 0.5;
  vec3 chemGrad = mix(cyan, purple, flow);

  // 3. 進行度(p)によるフェード・ピーク制御
  float intensity = sin(clamp(p, 0.0, 1.0) * 3.14159265);
  
  // 写真A/Bのなめらかなベースクロスフェード
  vec3 base = mix(a.rgb, b.rgb, smoothstep(0.2, 0.8, p));

  // 中盤(p=0.5付近)でネオンカラー膜が画面全体を包む
  float gradAlpha = smoothstep(0.0, 0.5, intensity);
  vec3 gradLayer = mix(chemGrad, white, smoothstep(0.7, 1.0, intensity) * 0.4);

  vec3 col = mix(base, gradLayer, gradAlpha * 0.75);

  // 4. ピーク時（中央付近）のハイライト・パルス発光
  float glow = smoothstep(0.4, 0.6, intensity);
  col = screenBlend(col, cyan * glow * 0.35);

  return col;
}
`
});