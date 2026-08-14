"use strict";
/* ============================================================
   08 Cross Laser Wipe（超軽量クロスレーザー）
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 8,
  name: "Cross Laser Wipe",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  vec3 cyan   = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  float diag = (uv.x + uv.y) * 0.5;
  float mask = smoothstep(p - 0.01, p, diag);
  vec3 col = mix(b.rgb, a.rgb, mask);

  float line = smoothstep(0.03, 0.0, abs(diag - p));
  vec3 laserCol = mix(cyan, purple, sin(uv.x * 10.0 + uTime * 5.0) * 0.5 + 0.5);

  col = screenBlend(col, laserCol * line * 1.5 * sin(p * 3.1415));
  return col;
}
`
});