"use strict";
/* ============================================================
   04 Aurora（オーロラ）
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 4,
  name: "Aurora",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  vec3 cyan   = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  vec3 base = mix(a.rgb, b.rgb, smoothstep(0.20, 0.80, p));
  float intensity = sin(clamp(p, 0.0, 1.0) * 3.14159265);

  vec2 st = vec2(uv.x * aspect, uv.y);
  float warp = noise(st * 2.0 + vec2(uTime * 0.2, seed * 10.0));
  float flow1 = noise(vec2(st.x * 2.5 + warp + uTime * 0.3, st.y * 1.2));
  float flow2 = noise(vec2(st.x * 4.0 - uTime * 0.2, st.y * 3.0 + flow1));

  float wave = sin(st.y * 6.0 + flow1 * 3.5 + p * 4.0);
  float auroraBand = smoothstep(-0.2, 0.4, wave) * smoothstep(0.8, 0.2, wave);
  auroraBand *= smoothstep(0.0, 0.2, st.y) * smoothstep(1.0, 0.7, st.y);

  vec3 auroraCol = mix(cyan, purple, flow2 * 0.8 + uv.y * 0.2);

  vec3 col = base;
  vec3 glow = auroraCol * (auroraBand + flow1 * 0.3) * intensity * 0.75;
  col = screenBlend(col, glow);

  float core = smoothstep(0.3, 0.0, abs(flow1 - 0.5)) * intensity;
  col = screenBlend(col, cyan * core * 0.25);

  return col;
}
`
});