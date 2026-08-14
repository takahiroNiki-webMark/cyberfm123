"use strict";
/* ============================================================
   10 Chemical Gradient（ケミカルグラデーション）
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 10,
  name: "Chemical Gradient",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  vec3 cyan   = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);
  vec3 white  = vec3(0.95, 0.98, 1.0);

  float flow = sin(uv.x * 2.0 + uv.y * 1.5 + p * 6.0 + uTime * 2.0) * 0.5 + 0.5;
  vec3 chemGrad = mix(cyan, purple, flow);

  float intensity = sin(clamp(p, 0.0, 1.0) * 3.14159265);
  
  vec3 base = mix(a.rgb, b.rgb, smoothstep(0.2, 0.8, p));

  float gradAlpha = smoothstep(0.0, 0.5, intensity);
  vec3 gradLayer = mix(chemGrad, white, smoothstep(0.7, 1.0, intensity) * 0.4);

  vec3 col = mix(base, gradLayer, gradAlpha * 0.75);

  float glow = smoothstep(0.4, 0.6, intensity);
  col = screenBlend(col, cyan * glow * 0.35);

  return col;
}
`
});