"use strict";
/* ============================================================
   05 Portal（ポータル - 完全円形仕様）
   ============================================================ */
window.TRANSITIONS = window.TRANSITIONS || [];
window.TRANSITIONS.push({
  id: 5,
  name: "Portal",
  glsl: `
vec3 effect(vec2 uv, vec4 a, vec4 b, float p, float aspect, float seed, float personSafe){
  vec3 cyan   = vec3(0.0, 0.702, 0.859);
  vec3 purple = vec3(0.635, 0.012, 0.847);

  vec2 origin = offCenterPoint(seed);
  vec2 duv = uv - origin;
  duv.x *= aspect;
  float dist = length(duv);

  float radius = p * 1.45;
  float ringWidth = 0.08;

  float mask = 1.0 - smoothstep(radius - 0.02, radius, dist);
  vec3 col = mix(a.rgb, b.rgb, mask);

  float angle = atan(duv.y, duv.x);
  vec2 circleUv = vec2(cos(angle), sin(angle)) * 2.5;
  float vortex = noise(circleUv + vec2(uTime * 1.5, -uTime * 2.0));
  
  float ring = smoothstep(0.0, ringWidth, ringWidth - abs(dist - radius));
  ring *= smoothstep(0.0, 0.05, radius);
  ring *= (0.7 + 0.3 * vortex);

  vec3 ringColor = mix(cyan, purple, sin(angle + uTime * 2.0) * 0.5 + 0.5);

  col = screenBlend(col, ringColor * ring * 1.5);

  float innerGlow = smoothstep(radius, 0.0, dist) * mask * sin(p * 3.1415) * 0.25;
  col = screenBlend(col, mix(cyan, purple, vortex) * innerGlow);

  float depthShade = mix(1.0, 0.88, smoothstep(radius, radius * 0.5, dist) * mask);
  col *= depthShade;

  return col;
}
`
});