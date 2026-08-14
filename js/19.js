"use strict";
/* ============================================================
   09 Nebula（ネブラ・流体プラズマ星雲）
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 9,
  name: "Nebula",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  vec3 cyan   = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  vec3 base = mix(a.rgb, b.rgb, smoothstep(0.20, 0.80, p));

  vec2 flowUv = vec2(uv.x * aspect, uv.y);
  float n1 = noise(flowUv * 2.5 + vec2(uTime * 0.2, seed * 12.0));
  float n2 = noise(flowUv * 5.0 - vec2(p * 1.5, uTime * 0.3));
  float smoke = n1 * 0.65 + n2 * 0.35;

  float intensity = sin(clamp(p, 0.0, 1.0) * 3.14159265);
  float smokeAlpha = smoothstep(0.25, 0.85, smoke) * intensity;

  vec3 nebulaColor = mix(cyan, purple, n2 * 0.8 + sin(uTime + uv.x) * 0.2);

  vec3 col = base;
  col = screenBlend(col, nebulaColor * smokeAlpha * 0.75);

  float core = smoothstep(0.6, 0.9, smoke) * intensity;
  col = screenBlend(col, mix(vec3(0.9, 0.98, 1.0), cyan, 0.4) * core * 0.35);

  return col;
}
`
});