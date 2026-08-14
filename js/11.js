"use strict";
/* ============================================================
   01 Cyber Glitch Line（軽量サイバーグリッチ）
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 1,
  name: "Cyber Glitch Line",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  vec3 cyan   = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  float wipe = step(uv.y, p);
  float edge = smoothstep(0.08, 0.0, abs(uv.y - p));
  float shift = (hash21(vec2(floor(uv.y * 30.0), seed)) - 0.5) * 0.05 * edge;

  vec4 aa = texture2D(texA, coverUv(uv + vec2(shift, 0.0), aspect, uAspectA));
  vec4 bb = texture2D(texB, coverUv(uv - vec2(shift, 0.0), aspect, uAspectB));
  vec3 col = mix(aa.rgb, bb.rgb, wipe);

  vec3 laserColor = mix(cyan, purple, step(0.5, hash21(vec2(uv.x, uTime))));
  col = screenBlend(col, laserColor * edge * 1.5);

  return col;
}
`
});