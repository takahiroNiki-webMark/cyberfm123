"use strict";
/* ============================================================
   08 Time Ripple（タイムリップル - 完全ノイズ除去版）
   Y軸・直交座標依存の計算を一切排除し、完全に均一な
   放射状波紋のみを出力する超クリア仕様。
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 8,
  name: "Time Ripple",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  vec3 cyan   = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  // 起点座標（画面中央オフセット）
  vec2 origin = offCenterPoint(seed);
  vec2 duv = uv - origin;
  
  // アスペクト補正（完全に円形を保つ）
  vec2 aspectDuv = vec2(duv.x * aspect, duv.y);
  float dist = length(aspectDuv);

  // 100% 放射方向の単位ベクトル
  vec2 radialDir = (dist > 0.001) ? (aspectDuv / dist) : vec2(0.0, 0.0);

  // 波紋の振幅制御
  float safeScale = mix(1.0, 0.35, personSafe);
  float rippleAmp = 0.006 * safeScale * (1.0 - p);
  
  // 同心円の純粋なサイン波（ノイズ関数を介さないため横筋が絶対に発生しない）
  float wave = sin(dist * 48.0 - p * 24.0);
  float ripple = wave * rippleAmp;

  // 完全に中心から外側へのみ引っ張る屈折オフセット
  vec2 offset = vec2(radialDir.x / aspect, radialDir.y) * ripple;

  // 画像サンプリング
  vec4 aa = texture2D(texA, coverUv(uv + offset, aspect, uAspectA));
  vec4 bb = texture2D(texB, coverUv(uv + offset, aspect, uAspectB));
  vec3 base = mix(aa.rgb, bb.rgb, smoothstep(0.15, 0.85, p));

  // 波紋リングの発光（同心円）
  float ringPos = fract(dist * 7.0 - p * 5.0);
  float ring = smoothstep(0.0, 0.06, 0.06 - abs(ringPos - 0.5));
  
  float angle = atan(aspectDuv.y, aspectDuv.x);
  vec3 rippleColor = mix(cyan, purple, sin(dist * 6.0 - uTime * 2.0 + angle) * 0.5 + 0.5);

  vec3 col = base;

  // 登場時・退出時の完全フェードガード
  float fade = sin(clamp(p, 0.0, 1.0) * 3.14159265);
  col = screenBlend(col, rippleColor * ring * fade * 0.6);

  return col;
}
`
});