"use strict";
/* ============================================================
   07 Neon Directional Blur（ネオンストライプ光線）
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 7,
  name: "Neon Directional Blur",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  vec3 cyan   = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  vec3 base = mix(a.rgb, b.rgb, smoothstep(0.2, 0.8, p));
  float intensity = sin(clamp(p, 0.0, 1.0) * 3.14159265);

  float rowScale = 45.0;
  float rowId = floor(uv.y * rowScale);
  float rowRand = hash21(vec2(rowId, seed * 33.0));

  float speed = (rowRand > 0.5 ? 1.0 : -1.0) * (4.0 + rowRand * 6.0);
  float lineFlow = noise(vec2(uv.x * 4.0 - uTime * speed, rowId));

  float isActive = step(0.70, rowRand * lineFlow);

  float colorMix = sin(rowId * 0.5 + uTime * 3.0 + uv.x * 2.0) * 0.5 + 0.5;
  vec3 stripeColor = mix(cyan, purple, colorMix);

  vec3 col = base;

  float streak = isActive * intensity * 0.85;
  col = screenBlend(col, stripeColor * streak);

  float thinLineId = floor(uv.y * 120.0);
  float thinRand = hash21(vec2(thinLineId, uTime * 8.0));
  float thinActive = step(0.94, thinRand) * intensity;
  vec3 thinColor = mix(cyan, purple, step(0.5, thinRand));
  
  col = screenBlend(col, thinColor * thinActive * 0.6);

  return col;
}
`
});