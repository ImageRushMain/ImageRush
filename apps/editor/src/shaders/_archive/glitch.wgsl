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

fn pseudo_noise(uv: vec2<f32>) -> f32 {
  return fract(sin(dot(uv.xy, vec2<f32>(12.9898, 78.233))) * 43758.5453123);
}

@fragment
fn fs_main(in: VertexOutput) -> @location(0) vec4<f32> {
  var uv = in.uv;
  let intensity: f32 = 0.5;
  let scanline = sin(uv.y * 30.0 + uniforms.time * uniforms.speed * 10.0);
  let noise = pseudo_noise(vec2<f32>(floor(uv.y * 10.0), uniforms.time));

  if (noise < 0.2 * intensity) {
    uv.x = uv.x + (0.05 * sin(uniforms.time * uniforms.speed * 50.0) * intensity);
  }

  let offsetRed = vec2<f32>(0.01 * intensity, 0.0);
  let offsetBlue = vec2<f32>(-0.01 * intensity, 0.0);

  let r = textureSample(t_texture, s_sampler, uv + offsetRed).r;
  let g = textureSample(t_texture, s_sampler, uv).g;
  let b = textureSample(t_texture, s_sampler, uv + offsetBlue).b;
  let a = textureSample(t_texture, s_sampler, uv).a;

  return vec4<f32>(r, g, b, a);
}
