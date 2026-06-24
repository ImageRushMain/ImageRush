struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vertexIndex: u32) -> VertexOutput {
  var pos = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0)
  );
  var uvs = array<vec2<f32>, 6>(
    vec2<f32>(0.0, 1.0), vec2<f32>(1.0, 1.0), vec2<f32>(0.0, 0.0),
    vec2<f32>(0.0, 0.0), vec2<f32>(1.0, 1.0), vec2<f32>(1.0, 0.0)
  );

  var out: VertexOutput;
  out.position = vec4<f32>(pos[vertexIndex], 0.0, 1.0);
  out.uv = uvs[vertexIndex];
  return out;
}

struct ShaderUniforms {
  time: f32,
  speed: f32,
  flow_direction: f32,
  padding: f32,
  glow_color: vec4<f32>,
  fluid_color: vec4<f32>,
};

@group(0) @binding(0) var<uniform> uniforms: ShaderUniforms;
@group(0) @binding(1) var s_sampler: sampler;
@group(0) @binding(2) var t_texture: texture_2d<f32>;

@fragment
fn fs_main(in: VertexOutput) -> @location(0) vec4<f32> {
  let uv = in.uv;
  let texColor = textureSample(t_texture, s_sampler, uv);

  // Transparent regions are kept clean and transparent
  if (texColor.a < 0.01) {
    return vec4<f32>(0.0);
  }

  // Repeating animation loop progress (0.0 -> 1.0)
  let progress = fract(uniforms.time * uniforms.speed * 0.1);
  var dist: f32 = 0.0;
  var waveMod: f32 = 0.0;

  // Sine wave perturbations to make the wave frontier look fluid/liquid
  if (uniforms.flow_direction < 0.5) { // Bottom-to-Top (0.0)
    waveMod = sin(uv.x * 20.0 + uniforms.time * 5.0) * 0.03 + sin(uv.x * 5.0 - uniforms.time * 2.0) * 0.01;
    let frontier = (1.0 - progress) + waveMod;
    dist = uv.y - frontier;
  } else if (uniforms.flow_direction < 1.5) { // Top-to-Bottom (1.0)
    waveMod = sin(uv.x * 20.0 + uniforms.time * 5.0) * 0.03 + sin(uv.x * 5.0 - uniforms.time * 2.0) * 0.01;
    let frontier = progress + waveMod;
    dist = frontier - uv.y;
  } else if (uniforms.flow_direction < 2.5) { // Left-to-Right (2.0)
    waveMod = sin(uv.y * 20.0 + uniforms.time * 5.0) * 0.03 + sin(uv.y * 5.0 - uniforms.time * 2.0) * 0.01;
    let frontier = progress + waveMod;
    dist = frontier - uv.x;
  } else { // Right-to-Left (3.0)
    waveMod = sin(uv.y * 20.0 + uniforms.time * 5.0) * 0.03 + sin(uv.y * 5.0 - uniforms.time * 2.0) * 0.01;
    let frontier = (1.0 - progress) + waveMod;
    dist = uv.x - frontier;
  }

  // Transition:
  // - Clean/unaffected text before wave frontier
  // - Fluid ink color cover at the frontier transition
  // - Glowing colorized text behind wave frontier
  let colorBefore = texColor;
  let colorFrontier = uniforms.fluid_color;
  let colorAfter = vec4<f32>(texColor.rgb * uniforms.glow_color.rgb * 2.0, texColor.a * uniforms.glow_color.a);

  var finalColor = colorBefore;
  if (dist > 0.0) {
    finalColor = mix(colorFrontier, colorAfter, smoothstep(0.0, 0.1, dist));
  } else {
    finalColor = mix(colorBefore, colorFrontier, smoothstep(-0.05, 0.0, dist));
  }

  return finalColor;
}
