"use strict";
/* ============================================================
   06 Crystal Glass（ヘキサゴン・クリスタル）
   四角から「六角形（ハニカム）」に刷新！
   横ストライプを構造的に完全排除し、指定ネオン２色
   （#00b3db / #a203d8）の六角形タイルが美しく煌めく演出。
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 6,
  name: "Crystal Glass",
  glsl: `
// 六角形グリッドを計算する補助関数
vec4 hexCoords(vec2 uv) {
  vec2 r = vec2(1.0, 1.7320508); // 1, sqrt(3)
  vec2 h = r * 0.5;
  vec2 a = mod(uv, r) - h;
  vec2 b = mod(uv - h, r) - h;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  vec2 id = floor((uv - gv) / r);
  return vec4(gv.x, gv.y, id.x, id.y);
}

vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  // 1. カラー定義 (#00b3db, #a203d8)
  vec3 cyan   = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  // 2. 六角形タイルのスケール計算
  float scale = 14.0;
  vec2 hexUv = vec2(uv.x * aspect, uv.y) * scale;
  vec4 hex = hexCoords(hexUv);
  vec2 tileUv = hex.xy; // 六角形内部座標
  vec2 tileId = hex.zw; // 六角形ID

  // 3. IDに基づく完全2次元ランダム（横筋を一切生まない）
  float fn = hash21(tileId + seed * 57.0);
  vec2 dir = vec2(cos(fn * 6.2831), sin(fn * 6.2831));

  // 人物保護と屈折オフセット
  vec2 centered = (uv - 0.5);
  centered.x *= aspect;
  float protect = mix(0.35, 1.0, smoothstep(0.0, 0.5, length(centered)));
  float safeScale = mix(1.0, 0.3, personSafe);
  
  float wobble = sin(p * 3.14159265 * 1.4 + fn * 6.28);
  vec2 offset = dir * 0.007 * protect * safeScale * wobble;

  // 4. 画像サンプリング
  vec4 aa = texture2D(texA, coverUv(uv + offset, aspect, uAspectA));
  vec4 bb = texture2D(texB, coverUv(uv + offset, aspect, uAspectB));
  vec3 base = mix(aa.rgb, bb.rgb, smoothstep(0.15, 0.85, p));

  // 5. 六角形のエッジ（輪郭）描画
  float hexDist = max(abs(tileUv.x) * 0.866025 + abs(tileUv.y) * 0.5, abs(tileUv.y));
  float edge = smoothstep(0.40, 0.48, hexDist);

  // ネオンカラーグラデーション
  float colorShift = sin(fn * 6.28 + uTime * 2.0) * 0.5 + 0.5;
  vec3 prismCol = mix(cyan, purple, colorShift);

  // 登場・退場の完全フェードガード（横ラインを発生させない）
  float fade = sin(clamp(p, 0.0, 1.0) * 3.14159265);
  float sparkle = edge * fade * (0.6 + 0.4 * sin(uTime * 4.0 + fn * 12.0));

  vec3 col = base;
  // 六角形エッジのネオン発光
  col = screenBlend(col, prismCol * sparkle * 0.85);

  // 六角形中心の輝き（奥行き感）
  float centerGlow = smoothstep(0.25, 0.0, hexDist) * fade * 0.3;
  col = screenBlend(col, mix(vec3(0.95, 0.98, 1.0), cyan, 0.4) * centerGlow);

  return col;
}
`
});