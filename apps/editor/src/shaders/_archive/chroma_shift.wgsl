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
  let centerVec = in.uv - vec2<f32>(0.5, 0.5);
  let dist = length(centerVec);
  
  // Use speed and time to animate the aberration
  let aberrationAmount = uniforms.time * (1.0 + sin(uniforms.time * uniforms.speed) * 0.2);
  let shift = centerVec * dist * aberrationAmount;

  // Render and apply fluid color tinting
  let r = textureSample(t_texture, s_sampler, in.uv - shift).r * uniforms.fluid_color.r;
  let g = textureSample(t_texture, s_sampler, in.uv).g * uniforms.fluid_color.g;
  let b = textureSample(t_texture, s_sampler, in.uv + shift).b * uniforms.fluid_color.b;
  let a = textureSample(t_texture, s_sampler, in.uv).a * uniforms.fluid_color.a;

  return vec4<f32>(r, g, b, a);
}
