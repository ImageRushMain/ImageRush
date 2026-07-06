export const CINEMATIC_GLOW_GLSL = `
varying vec2 vTextureCoord;
uniform sampler2D uSampler;
uniform vec4 filterArea;
uniform float uTime;
uniform float uSpeed;
uniform vec3 uGlowColor;
uniform float uGlowIntensity;
uniform float uEdgeFringing;

// Noise
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy) );
  vec2 x0 = v -   i + dot(i, C.xx);
  vec2 i1; i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 )) + i.x + vec3(0.0, i1.x, 1.0 ));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
  m = m*m; m = m*m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

void main(void) {
    vec4 baseColor = texture2D(uSampler, vTextureCoord);
    
    vec2 texelSize = 1.0 / filterArea.xy;
    
    // Multiple glow passes for wide neon outline
    float glow1 = 0.0;
    float glow2 = 0.0;
    float glow3 = 0.0;
    
    int samples = 8;
    float pi2 = 6.28318530718;
    
    // Inner bright glow
    for(int i=0; i<8; i++) {
        float angle = float(i) * pi2 / 8.0;
        vec2 offset = vec2(cos(angle), sin(angle)) * texelSize * 5.0;
        glow1 += texture2D(uSampler, vTextureCoord + offset).a;
    }
    glow1 /= 8.0;
    
    // Mid multicolor glow (displaced by noise)
    float n = snoise(vTextureCoord * 10.0 + uTime * uSpeed * 2.0);
    for(int i=0; i<8; i++) {
        float angle = float(i) * pi2 / 8.0 + n;
        vec2 offset = vec2(cos(angle), sin(angle)) * texelSize * 15.0;
        glow2 += texture2D(uSampler, vTextureCoord + offset).a;
    }
    glow2 /= 8.0;
    
    // Outer plasma glow
    for(int i=0; i<8; i++) {
        float angle = float(i) * pi2 / 8.0 - n;
        vec2 offset = vec2(cos(angle), sin(angle)) * texelSize * 30.0;
        glow3 += texture2D(uSampler, vTextureCoord + offset).a;
    }
    glow3 /= 8.0;
    
    // Combine glows with multicolor
    vec3 color1 = vec3(1.0, 1.0, 1.0); // White core
    vec3 color2 = uGlowColor; // Neon primary
    vec3 color3 = vec3(uGlowColor.b, uGlowColor.r, uGlowColor.g); // Shifted secondary neon
    
    float pulse = sin(uTime * uSpeed * 5.0) * 0.2 + 0.8;
    
    vec3 totalGlow = (glow1 * color1 * 2.0) + (glow2 * color2 * uGlowIntensity * pulse) + (glow3 * color3 * uGlowIntensity * 0.5 * (1.0 + uEdgeFringing * n));
    
    // Only apply glow where text is NOT
    float textMask = baseColor.a;
    vec3 finalRGB = mix(totalGlow, baseColor.rgb + totalGlow * 0.5, textMask);
    float finalA = max(textMask, max(glow1, max(glow2, glow3)) * 0.8);
    
    // Flashy sparkles
    float sparkle = max(0.0, snoise(vTextureCoord * 50.0 - uTime * 10.0));
    sparkle = pow(sparkle, 10.0) * glow3 * 5.0;
    finalRGB += vec3(sparkle);
    finalA = clamp(finalA + sparkle, 0.0, 1.0);
    
    gl_FragColor = vec4(finalRGB * finalA, finalA);
}
`;

export const VORTEX_SEQUENCE_GLSL = `
varying vec2 vTextureCoord;
uniform sampler2D uSampler;
uniform vec4 filterArea;
uniform float uTime;
uniform float uSpeed;

uniform bool uTrailsEnabled;
uniform float uTrailsDuration;
uniform vec3 uTrailsColor;

uniform bool uShatterEnabled;
uniform float uShatterDuration;
uniform vec3 uShatterColor;

uniform bool uVortexEnabled;
uniform float uVortexDuration;
uniform vec3 uVortexColor;

uniform bool uRevealEnabled;
uniform float uRevealDuration;
uniform vec3 uRevealColor;

// --- Noise & Utils ---
float rand(vec2 co) {
    return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
}

// 2D Noise
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy) );
  vec2 x0 = v -   i + dot(i, C.xx);
  vec2 i1; i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 )) + i.x + vec3(0.0, i1.x, 1.0 ));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
  m = m*m; m = m*m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

// Draw stars/glitter
float stars(vec2 uv, float t) {
    float n = rand(uv * 2.0);
    float twinkle = sin(t * 5.0 + n * 10.0) * 0.5 + 0.5;
    float star = smoothstep(0.99, 1.0, n) * twinkle;
    return star;
}

// Draw plasma vertical beams
float plasmaBeams(vec2 uv, float t) {
    float n = snoise(vec2(uv.x * 10.0, uv.y * 2.0 - t * 5.0));
    float beams = smoothstep(0.4, 0.8, n);
    return beams;
}

void main(void) {
    float totalDuration = 0.0;
    if (uTrailsEnabled) totalDuration += uTrailsDuration;
    if (uShatterEnabled) totalDuration += uShatterDuration;
    if (uVortexEnabled) totalDuration += uVortexDuration;
    if (uRevealEnabled) totalDuration += uRevealDuration;
    
    float t = mod(uTime * uSpeed, max(totalDuration, 0.1));
    
    vec2 uv = vTextureCoord;
    vec4 origColor = texture2D(uSampler, uv);
    vec3 finalColor = origColor.rgb;
    float finalAlpha = origColor.a;
    
    float currentT = 0.0;
    vec2 center = vec2(0.5, 0.5);
    
    // Global particles (twinkling stars/glitter)
    float starLayer = stars(uv, uTime * uSpeed);
    
    if (uTrailsEnabled && t >= currentT && t < currentT + uTrailsDuration) {
        float localT = (t - currentT) / uTrailsDuration;
        
        // Vertical plasma beams background
        float beams = plasmaBeams(uv, uTime * uSpeed);
        vec3 beamColor = uTrailsColor * beams * 0.8;
        
        // Text fiery edge
        float noiseEdge = snoise(vec2(uv.x * 15.0, uv.y * 15.0 - uTime * 10.0));
        vec2 edgeUV = uv + vec2(0.0, noiseEdge * 0.02);
        vec4 edgeTex = texture2D(uSampler, edgeUV);
        
        vec3 textGlow = mix(origColor.rgb, uTrailsColor, 1.0 - origColor.a);
        float textAlpha = edgeTex.a;
        
        finalColor = beamColor + (textGlow * textAlpha) + vec3(starLayer);
        finalAlpha = max(max(beams * 0.5, textAlpha), starLayer);
    }
    currentT += uTrailsDuration;
    
    if (uShatterEnabled && t >= currentT && t < currentT + uShatterDuration) {
        float localT = (t - currentT) / uShatterDuration;
        
        // Block-based shatter so text breaks into chunks that scatter in all directions
        vec2 block = floor(uv * 40.0);
        float angle = rand(block) * 6.28318;
        float speed = (rand(block + vec2(1.0)) * 0.5 + 0.5) * localT * 0.3;
        vec2 scatterDir = vec2(cos(angle), sin(angle));
        
        // Slicing effect horizontally
        float sliceY = 0.5 + sin(uv.x * 10.0) * 0.05;
        float isSliced = step(sliceY, uv.y);
        float sliceDir = (isSliced - 0.5) * 2.0;
        
        // Explosion burst light in the center
        float distToCenter = length(uv - center);
        float burstLight = smoothstep(0.4, 0.0, distToCenter) * smoothstep(0.0, 0.2, localT) * smoothstep(0.8, 0.3, localT);
        
        // Shatter UV calculation (subtract offset so pixels move IN the offset direction)
        vec2 offset = scatterDir * speed + vec2(sliceDir * localT * 0.15, localT * 0.05);
        vec2 shatterUV = uv - offset;
        
        vec4 sColor = texture2D(uSampler, shatterUV);
        
        // Fire-like dissolve
        float dissolveNoise = snoise(shatterUV * 40.0 - uTime * 10.0);
        float dissolve = smoothstep(localT * 1.5 - 0.2, localT * 1.5 + 0.2, dissolveNoise * 0.5 + 0.5);
        
        vec3 shatteredText = mix(uShatterColor, sColor.rgb, dissolve);
        float shatteredAlpha = sColor.a * dissolve;
        
        finalColor = shatteredText + vec3(burstLight * 2.0) + vec3(starLayer);
        finalAlpha = max(shatteredAlpha, burstLight) + starLayer;
    }
    currentT += uShatterDuration;
    
    if (uVortexEnabled && t >= currentT && t < currentT + uVortexDuration) {
        float localT = (t - currentT) / uVortexDuration;
        
        // Swirling spherical energy vortex
        vec2 dir = uv - center;
        float dist = length(dir);
        float angle = atan(dir.y, dir.x);
        
        // Vortex swirl pulling inward
        float swirl = sin(angle * 8.0 - dist * 30.0 + uTime * 20.0);
        float vortexShape = smoothstep(0.5, 0.1, dist) * smoothstep(0.0, 0.2, dist);
        
        // Intense energy core
        float core = smoothstep(0.2, 0.0, dist) * (sin(uTime * 30.0) * 0.2 + 0.8);
        
        vec3 vortexColor = mix(uVortexColor * 0.5, vec3(1.0, 0.9, 0.8), core + vortexShape * swirl * 0.5);
        
        // Particles pulled into the vortex
        float pulledStars = stars(uv * (1.0 + localT * 2.0), uTime) * smoothstep(0.6, 0.1, dist);
        
        finalColor = vortexColor * (vortexShape + core) + vec3(pulledStars);
        finalAlpha = min(1.0, vortexShape + core + pulledStars);
    }
    currentT += uVortexDuration;
    
    if (uRevealEnabled && t >= currentT && t < currentT + uRevealDuration) {
        float localT = (t - currentT) / uRevealDuration;
        
        // Vortex bursts open (Shockwave)
        vec2 dir = uv - center;
        float dist = length(dir);
        float shockwave = smoothstep(localT * 1.5 - 0.1, localT * 1.5, dist) * smoothstep(localT * 1.5 + 0.1, localT * 1.5, dist);
        
        // Swirling plasma radiating outwards
        float angle = atan(dir.y, dir.x);
        float rays = sin(angle * 12.0 + dist * 10.0 - uTime * 15.0) * 0.5 + 0.5;
        vec3 rayColor = uRevealColor * rays * smoothstep(1.0, 0.2, dist) * (1.0 - localT);
        
        // Text fades in with a massive glow
        vec4 textColor = texture2D(uSampler, uv);
        float textReveal = smoothstep(0.1, 0.6, localT);
        vec3 textGlow = uRevealColor * smoothstep(0.0, 0.8, localT) * (1.0 - localT) * 2.0 * textColor.a;
        
        finalColor = vec3(shockwave * 2.0) + rayColor + textGlow + textColor.rgb * textReveal + vec3(starLayer);
        finalAlpha = max(max(shockwave, rays * (1.0 - localT)), textColor.a * textReveal) + starLayer;
    }
    currentT += uRevealDuration;
    
    if (totalDuration == 0.0) {
        finalColor = origColor.rgb;
        finalAlpha = origColor.a;
    }

    // Prevent alpha overflow
    finalAlpha = clamp(finalAlpha, 0.0, 1.0);
    gl_FragColor = vec4(finalColor * finalAlpha, finalAlpha);
}
`;

export const CINEMATIC_GLOW_DEFAULT_UNIFORMS = {
    uTime: 0.0,
    uSpeed: 1.0,
    uGlowColor: [1.0, 0.0, 0.0], // Red default
    uGlowIntensity: 1.5,
    uEdgeFringing: 0.2
};

export const VORTEX_SEQUENCE_DEFAULT_UNIFORMS = {
    uTime: 0.0,
    uSpeed: 1.0,
    uTrailsEnabled: true,
    uTrailsDuration: 1.0,
    uTrailsColor: [1.0, 0.0, 0.0],
    uShatterEnabled: true,
    uShatterDuration: 1.0,
    uShatterColor: [1.0, 0.2, 0.2],
    uVortexEnabled: true,
    uVortexDuration: 0.5,
    uVortexColor: [1.0, 0.0, 0.0],
    uRevealEnabled: true,
    uRevealDuration: 0.5,
    uRevealColor: [1.0, 0.0, 0.0]
};
