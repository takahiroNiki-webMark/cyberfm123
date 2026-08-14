"use strict";
/* ============================================================
   04 Aurora（オーロラ流体）
   指定ネオンカラー（#00b3db / #a203d8）のカーテン状エナジーが
   画面をゆっくりと横切り、幻想的な光の揺らぎとともに
   次の写真へ自然に溶け込む。
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 4,
  name: "Aurora",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  // 1. カラー定義 (#00b3db, #a203d8)
  vec3 cyan = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  // ベース画像は滑らかなクロスフェード
  vec3 base = mix(a.rgb, b.rgb, smoothstep(0.20, 0.80, p));

  // 山型の進行度強度（中盤でピーク）
  float intensity = sin(clamp(p, 0.0, 1.0) * 3.14159265);

  // 2. オーロラ流体ノイズの計算
  vec2 st = vec2(uv.x * aspect, uv.y);
  
  // ドメインワーピング（空間のうねり）
  float warp = noise(st * 2.0 + vec2(uTime * 0.2, seed * 10.0));
  float flow1 = noise(vec2(st.x * 2.5 + warp + uTime * 0.3, st.y * 1.2));
  float flow2 = noise(vec2(st.x * 4.0 - uTime * 0.2, st.y * 3.0 + flow1));

  // オーロラの垂直波形（カーテン効果）
  float wave = sin(st.y * 6.0 + flow1 * 3.5 + p * 4.0);
  float auroraBand = smoothstep(-0.2, 0.4, wave) * smoothstep(0.8, 0.2, wave);
  auroraBand *= smoothstep(0.0, 0.2, st.y) * smoothstep(1.0, 0.7, st.y); // 上下のフェード

  // 3. オーロラのグラデーション（シアン 〜 パープル）
  vec3 auroraCol = mix(cyan, purple, flow2 * 0.8 + uv.y * 0.2);

  vec3 col = base;

  // 4. オーロラ光のスクリーンプラグイン合成
  vec3 glow = auroraCol * (auroraBand + flow1 * 0.3) * intensity * 0.75;
  col = screenBlend(col, glow);

  // 中心付近のオーロラ密度向上（わずかな発光軸）
  float core = smoothstep(0.3, 0.0, abs(flow1 - 0.5)) * intensity;
  col = screenBlend(col, cyan * core * 0.25);

  return col;
}
`
});