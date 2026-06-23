import { CanvasElement } from "../../store/EditorStore";
import { WebCodecsEncoder } from "./WebCodecsEncoder";
import { GifExportFallback } from "./GifExportFallback";

interface ExportConfig {
  fps: number;
  bitrate: number;
  durationSeconds: number;
}

export class GPUExportPipeline {
  private elements: CanvasElement[];
  private width: number;
  private height: number;

  constructor(elements: CanvasElement[], width: number, height: number) {
    this.elements = elements;
    this.width = Math.round(width) - (Math.round(width) % 2);
    this.height = Math.round(height) - (Math.round(height) % 2);
  }

  public async exportVideo(config: ExportConfig): Promise<Blob> {
    if (typeof VideoEncoder !== "undefined") {
      try {
        const encoder = new WebCodecsEncoder(this.width, this.height, config);
        return await encoder.compile(this.elements);
      } catch (err) {
        console.warn("WebCodecs system encoder failed, executing GIF fallback...", err);
        return await this.runGifFallback(config);
      }
    } else {
      console.warn("WebCodecs interface missing, executing GIF fallback...");
      return await this.runGifFallback(config);
    }
  }

  private async runGifFallback(config: ExportConfig): Promise<Blob> {
    const fallback = new GifExportFallback(this.width, this.height, config);
    return await fallback.compile(this.elements);
  }
}
