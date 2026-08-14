"use strict";
/* ============================================================
   03 Light Bloom（ライトブルーム）
   指定ネオンカラー（#00b3db / #a203d8）のエナジープラズマが
   起点から溢れ出し、流体光の溢れ（ブルーム）とともに
   画面全体を滑らかに切り替える。
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 3,
  name: "Light Bloom",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  // 1. カラー定義 (#00b3db, #a203d8)
  vec3 cyan = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  // ベース画像はスムーズなクロスフェード
  vec3 base = mix(a.rgb, b.rgb, smoothstep(0.25, 0.75, p));

  // 2. ブルームの起点（顔を避けた4隅寄り）
  vec2 origin = offCenterPoint(seed);
  vec2 duv = (uv - origin);
  duv.x *= aspect;
  float dist = length(duv);

  // 山型の強度カーブ（中盤でピーク）
  float intensity = sin(clamp(p, 0.0, 1.0) * 3.14159265);

  // 3. 流体エナジープラズマの波紋計算
  float flow = noise(vec2(dist * 6.0 - uTime * 2.0, atan(duv.y, duv.x) * 3.0));
  float wave = smoothstep(1.2, 0.0, dist - (p * 0.8)); // 外側へ広がる波形

  // 光のフォールオフ（広がり）
  float falloff = (1.0 - smoothstep(0.0, 0.85, dist)) * wave;

  // 4. プラズマカラー合成（シアン〜パープルとうねりのブレンド）
  vec3 plasmaCol = mix(cyan, purple, flow * 0.7 + sin(uTime + dist) * 0.3);

  vec3 col = base;

  // プラズマブルームの拡散光（スクリーンブレンドで白飛び防止）
  col = screenBlend(col, plasmaCol * falloff * intensity * 0.95);

  // 中心コアの高輝度発光（ホワイト〜シアンのハイライト）
  float core = (1.0 - smoothstep(0.0, 0.15, dist)) * intensity;
  col = screenBlend(col, mix(vec3(0.9, 0.98, 1.0), cyan, 0.3) * core * 0.6);

  // 元画像のハイライト部分をソフトに発光させる
  float lum = dot(base, vec3(0.299, 0.587, 0.114));
  col = screenBlend(col, cyan * lum * intensity * 0.2);

  return col;
}
`
});