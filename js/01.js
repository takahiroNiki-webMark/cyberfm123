"use strict";
/* ============================================================
   01 Scanline（スキャンライン）
   指定ネオンカラー（#00b3db / #a203d8）の走査光が画面を通過し、
   流体エナジーの余韻を残しながら新しい写真へ切り替わる。
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 1,
  name: "Scanline",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  // 1. カラー定義 (#00b3db, #a203d8)
  vec3 cyan = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  // 画面の横方向(uv.x)と時間軸に合わせてシアン〜パープルをブレンド
  vec3 neonGrad = mix(cyan, purple, uv.x + sin(uTime * 2.0) * 0.1);

  // 2. 走査線の位置計算（わずかに波打つエネルギー感を追加）
  float lineNoise = (noise(vec2(uv.x * 10.0, uTime * 5.0)) - 0.5) * 0.008;
  float lineY = 1.15 - p * 1.30 + lineNoise;
  float d = uv.y - lineY;

  // 3. 切替境界（ラインの下側が新しい写真b、上側が元写真a）
  vec3 base = (d > 0.0) ? a.rgb : b.rgb;

  // 4. 走査光（コア＆ハロー）の強度計算
  float bandCore = 1.0 - smoothstep(0.0, 0.008, abs(d));
  float bandHalo = 1.0 - smoothstep(0.0, 0.08, abs(d));

  vec3 col = base;

  // 周囲のハロー光（ネオンカラーの広がり）
  col = screenBlend(col, neonGrad * bandHalo * 0.7);

  // 中心の高輝度コア（白く発光する軸）
  vec3 coreCol = mix(vec3(0.9, 0.98, 1.0), neonGrad, 0.3);
  col = screenBlend(col, coreCol * bandCore * 0.95);

  // 5. ライン通過後の流体トレイル（パープル〜シアンの残照）
  float trail = (1.0 - smoothstep(0.0, 0.25, max(0.0, d))) * 0.25;
  col = screenBlend(col, purple * trail);

  return col;
}
`
});