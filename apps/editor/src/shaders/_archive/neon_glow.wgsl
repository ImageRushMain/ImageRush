struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vertexIndex: u32) -> VertexOutput {
  var pos = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>(1.0, -1.0),
    vec2<f32>(-1.0, 1.0),
    vec2<f32>(-1.0, 1.0),
    vec2<f32>(1.0, -1.0),
    vec2<f32>(1.0, 1.0)
  );

  var uvs = array<vec2<f32>, 6>(
    vec2<f32>(0.0, 1.0),
    vec2<f32>(1.0, 1.0),
    vec2<f32>(0.0, 0.0),
    vec2<f32>(0.0, 0.0),
    vec2<f32>(1.0, 1.0),
    vec2<f32>(1.0, 0.0)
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
  // Animate glow radius over time with speed pulse
  let pulse = 1.0 + 0.3 * sin(uniforms.time * uniforms.speed);
  let glow_radius = uniforms.time * pulse;
  let glow_color = uniforms.glow_color;

  let texelSize = 1.0 / vec2<f32>(1920.0, 1080.0);
  var totalAlpha: f32 = 0.0;
  let sampleRange = 8;

  for (var x = -sampleRange; x <= sampleRange; x = x + 1) {
    for (var y = -sampleRange; y <= sampleRange; y = y + 1) {
      let offset = vec2<f32>(f32(x), f32(y)) * texelSize * glow_radius;
      let sampleAlpha = textureSample(t_texture, s_sampler, in.uv + offset).a;
      let weight = exp(-f32(x * x + y * y) / (2.0 * 16.0));
      totalAlpha = totalAlpha + sampleAlpha * weight;
    }
  }

  // Base texture color sample
  let baseColor = textureSample(t_texture, s_sampler, in.uv);
  
  // Blend glow_color and fluid_color over time
  let blended_glow = mix(glow_color, uniforms.fluid_color, 0.5 + 0.5 * sin(uniforms.time * uniforms.speed));
  let finalGlow = (totalAlpha / 32.0) * blended_glow;

  return mix(finalGlow, baseColor, baseColor.a);
}
