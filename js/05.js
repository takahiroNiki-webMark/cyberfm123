"use strict";
/* ============================================================
   05 Portal（ポータル）
   指定ネオンカラー（#00b3db / #a203d8）のエナジーリングが
   横ストライプを一切挟まず、綺麗な円形グラデーションとして
   空間を渦巻きながら開き、次の写真へ切り替える。
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 5,
  name: "Portal",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  // 1. カラー定義 (#00b3db, #a203d8)
  vec3 cyan = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  // 2. 起点と距離計算（人物中心を回避するオフセンター）
  vec2 origin = offCenterPoint(seed);
  vec2 duv = uv - origin;
  duv.x *= aspect;
  float dist = length(duv);

  // 半径とリング幅
  float radius = p * 1.45;
  float ringWidth = 0.08;

  // 3. 切り替えマスク（ポータルの内側 = b, 外側 = a）
  float mask = 1.0 - smoothstep(radius - 0.02, radius, dist);
  vec3 col = mix(a.rgb, b.rgb, mask);

  // 4. ポータルリングのエナジーフロー（完全な円周・放射ノイズ）
  float angle = atan(duv.y, duv.x);
  
  // 横縞を生む直交座標ノイズを排除し、完全な回転円周ノイズに変更
  vec2 circleUv = vec2(cos(angle), sin(angle)) * 2.5;
  float vortex = noise(circleUv + vec2(uTime * 1.5, -uTime * 2.0));
  
  // ポータル外輪の発光強度（ポータルが開く初期の横漏れを防ぐ）
  float ring = smoothstep(0.0, ringWidth, ringWidth - abs(dist - radius));
  ring *= smoothstep(0.0, 0.05, radius); // 描き始めのチラつき防止
  ring *= (0.7 + 0.3 * vortex);          // 流体的な波打ち

  // リングのカラーグラデーション（シアン〜パープル）
  vec3 ringColor = mix(cyan, purple, sin(angle + uTime * 2.0) * 0.5 + 0.5);

  // 5. 光の合成
  // エナジーリングのグロー発光
  col = screenBlend(col, ringColor * ring * 1.5);

  // ポータル内部のほんのりとしたエネルギー余韻（奥行き感）
  float innerGlow = smoothstep(radius, 0.0, dist) * mask * sin(p * 3.1415) * 0.25;
  col = screenBlend(col, mix(cyan, purple, vortex) * innerGlow);

  // 外縁部の僅かなシャドウ（ポータルが開く立体感）
  float depthShade = mix(1.0, 0.88, smoothstep(radius, radius * 0.5, dist) * mask);
  col *= depthShade;

  return col;
}
`
});