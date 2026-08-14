"use strict";
/* ============================================================
   06 Prism Diamond（超軽量プリズムダイヤモンド）
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 6,
  name: "Prism Diamond",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  vec3 cyan   = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  vec2 st = (uv - 0.5);
  st.x *= aspect;
  float d = abs(st.x) + abs(st.y);

  float radius = p * 1.2;
  float mask = smoothstep(radius, radius - 0.02, d);
  vec3 col = mix(a.rgb, b.rgb, mask);

  float edge = smoothstep(0.04, 0.0, abs(d - radius)) * sin(p * 3.1415);
  vec3 frameColor = mix(cyan, purple, sin(atan(st.y, st.x) + uTime * 3.0) * 0.5 + 0.5);

  col = screenBlend(col, frameColor * edge * 1.8);
  return col;
}
`
});