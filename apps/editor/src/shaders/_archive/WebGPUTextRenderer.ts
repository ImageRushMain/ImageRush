export class WebGPUTextRenderer {
  private device!: GPUDevice;
  private context!: GPUCanvasContext;
  private renderPipeline!: GPURenderPipeline;
  private canvas: HTMLCanvasElement;
  private uniformBuffer!: GPUBuffer;
  private sampler!: GPUSampler;
  private placeholderTexture!: GPUTexture;
  private bindGroup!: GPUBindGroup;
  private bindGroupLayout!: GPUBindGroupLayout;
  private bindGroupCache = new WeakMap<GPUTextureView, GPUBindGroup>();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
  }

  public async initializeWebGPU(shaderCode: string): Promise<void> {
    const adapter = await navigator.gpu?.requestAdapter();
    if (!adapter) {
      throw new Error("WebGPU is not supported on this browser.");
    }

    this.device = await adapter.requestDevice();
    this.context = this.canvas.getContext("webgpu") as GPUCanvasContext;

    const format = navigator.gpu.getPreferredCanvasFormat();
    this.context.configure({
      device: this.device,
      format: format,
      alphaMode: "premultiplied",
    });

    this.uniformBuffer = this.device.createBuffer({
      size: 48, // 12 floats (time, speed, padding x2, glow_color, fluid_color)
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    this.sampler = this.device.createSampler({
      magFilter: "linear",
      minFilter: "linear",
    });

    this.placeholderTexture = this.device.createTexture({
      size: [1, 1, 1],
      format: "rgba8unorm",
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });

    const whitePixel = new Uint8Array([255, 255, 255, 255]);
    this.device.queue.writeTexture(
      { texture: this.placeholderTexture },
      whitePixel,
      { bytesPerRow: 4, rowsPerImage: 1 },
      { width: 1, height: 1, depthOrArrayLayers: 1 }
    );

    const shaderModule = this.device.createShaderModule({
      code: shaderCode,
    });

    this.renderPipeline = this.device.createRenderPipeline({
      layout: "auto",
      vertex: {
        module: shaderModule,
        entryPoint: "vs_main",
      },
      fragment: {
        module: shaderModule,
        entryPoint: "fs_main",
        targets: [{ format }],
      },
      primitive: {
        topology: "triangle-list",
      },
    });

    this.bindGroupLayout = this.renderPipeline.getBindGroupLayout(0);
    this.bindGroup = this.device.createBindGroup({
      layout: this.bindGroupLayout,
      entries: [
        {
          binding: 0,
          resource: {
            buffer: this.uniformBuffer,
          },
        },
        {
          binding: 1,
          resource: this.sampler,
        },
        {
          binding: 2,
          resource: this.placeholderTexture.createView(),
        },
      ],
    });
  }
