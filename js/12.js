"use strict";
/* ============================================================
   02 Particle Halo（パーティクルハロー）
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 2,
  name: "Particle Halo",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  vec3 cyan   = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  vec3 base = mix(a.rgb, b.rgb, smoothstep(0.2, 0.8, p));
  float wave = sin(clamp(p, 0.0, 1.0) * 3.14159265);

  vec2 st = (uv - 0.5) * vec2(aspect, 1.0);
  float distFromCenter = length(st);
  
  float ringRadius = 0.1 + p * 0.5;
  float ring = smoothstep(0.18, 0.0, abs(distFromCenter - ringRadius));

  float angle = atan(st.y, st.x);
  float flowNoise = noise(vec2(angle * 3.0 + uTime * 2.0, distFromCenter * 5.0 - uTime));
  float haloEnergy = ring * flowNoise * wave;

  vec2 grid = vec2(uv.x * aspect, uv.y) * 32.0;
  vec2 gi = floor(grid);
  vec2 gf = fract(grid);

  float h = hash21(gi + seed * 97.0);
  float sparkle = sin(uTime * 4.0 + h * 6.28) * 0.5 + 0.5;
  float pDist = length(gf - 0.5);
  float dotMask = smoothstep(0.12, 0.0, pDist);

  float particles = step(0.88, h) * dotMask * sparkle * wave * 0.7;

  vec3 haloColor = mix(cyan, purple, sin(angle + uTime) * 0.5 + 0.5);
  vec3 col = base;

  col = screenBlend(col, haloColor * haloEnergy * 0.85);
  col = screenBlend(col, mix(vec3(0.9, 0.98, 1.0), cyan, 0.4) * particles);

  return col;
}
`
});