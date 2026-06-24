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

  public renderFrame(
    time: number,
    speed: number,
    flowDirection: number,
    glowColorHex: string,
    fluidColorHex: string,
    textureView?: GPUTextureView
  ): void {
    const hexToRgb = (hex: string): [number, number, number, number] => {
      const h = hex.startsWith("#") ? hex : "#" + hex;
      if (h.length === 7) {
        const r = parseInt(h.slice(1, 3), 16) / 255;
        const g = parseInt(h.slice(3, 5), 16) / 255;
        const b = parseInt(h.slice(5, 7), 16) / 255;
        return [r, g, b, 1.0];
      }
      return [1.0, 1.0, 1.0, 1.0];
    };

    const glowColor = hexToRgb(glowColorHex || "#4f46e5");
    const fluidColor = hexToRgb(fluidColorHex || "#06b6d4");

    const data = new Float32Array(12);
    data[0] = time;
    data[1] = speed;
    data[2] = flowDirection;
    data[3] = 0; // padding
    data.set(glowColor, 4);
    data.set(fluidColor, 8);

    // Write uniform buffer to the GPU
    this.device.queue.writeBuffer(
      this.uniformBuffer,
      0,
      data
    );

    const commandEncoder = this.device.createCommandEncoder();
    const currentTextureView = this.context.getCurrentTexture().createView();

    const renderPassDescriptor: GPURenderPassDescriptor = {
      colorAttachments: [
        {
          view: currentTextureView,
          clearValue: { r: 0.0, g: 0.0, b: 0.0, a: 0.0 },
          loadOp: "clear",
          storeOp: "store",
        },
      ],
    };

    const passEncoder = commandEncoder.beginRenderPass(renderPassDescriptor);
    passEncoder.setPipeline(this.renderPipeline);

    let activeBindGroup = this.bindGroup;
    if (textureView) {
      let cachedBindGroup = this.bindGroupCache.get(textureView);
      if (!cachedBindGroup) {
        cachedBindGroup = this.device.createBindGroup({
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
              resource: textureView,
            },
          ],
        });
        this.bindGroupCache.set(textureView, cachedBindGroup);
      }
      activeBindGroup = cachedBindGroup;
    }

    passEncoder.setBindGroup(0, activeBindGroup);
    passEncoder.draw(6);
    passEncoder.end();

    this.device.queue.submit([commandEncoder.finish()]);
  }
}
