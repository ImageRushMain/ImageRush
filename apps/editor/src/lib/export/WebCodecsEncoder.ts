import { CanvasElement } from "../../store/EditorStore";
import { Mp4MuxerWriter } from "./Mp4MuxerWriter";
import { HeadlessPixiExporter } from "./HeadlessPixiExporter";
import { useEditorStore } from "../../store/EditorStore";

interface EncoderConfig {
  fps: number;
  bitrate: number;
  durationSeconds: number;
}

export class WebCodecsEncoder {
  private width: number;
  private height: number;
  private config: EncoderConfig;
  private muxerWriter: Mp4MuxerWriter;

  constructor(width: number, height: number, config: EncoderConfig) {
    const evenWidth = Math.round(width) - (Math.round(width) % 2);
    const evenHeight = Math.round(height) - (Math.round(height) % 2);
    this.width = evenWidth;
    this.height = evenHeight;
    this.config = config;
    this.muxerWriter = new Mp4MuxerWriter(evenWidth, evenHeight, config.fps);
  }

  public async compile(elements: CanvasElement[]): Promise<Blob> {
    const headlessPixi = new HeadlessPixiExporter(this.width, this.height);
    const totalFrames = this.config.fps * this.config.durationSeconds;

    if (totalFrames === 0) {
      headlessPixi.destroy();
      return new Blob([], { type: "video/mp4" });
    }

    let encodedFrames = 0;
    let resolveExport: (blob: Blob) => void;
    let rejectExport: (reason: any) => void;
    const exportPromise = new Promise<Blob>((res, rej) => {
      resolveExport = res;
      rejectExport = rej;
    });

    const encoder = new VideoEncoder({
      output: (chunk, metadata) => {
        try {
          this.muxerWriter.writeVideoChunk(chunk, metadata);
          encodedFrames++;
          if (encodedFrames === totalFrames) {
            encoder.close();
            const finalBlob = this.muxerWriter.finalize();
            resolveExport(finalBlob);
          }
        } catch (e) {
          rejectExport(e);
        }
      },
      error: (e) => {
        console.error("WebCodecs internal compression failure:", e);
        rejectExport(e);
      },
    });

    try {
      await headlessPixi.preloadAssets(elements);
      headlessPixi.loadScene(elements);

      encoder.configure({
        codec: "avc1.64003f",
        width: this.width,
        height: this.height,
        bitrate: this.config.bitrate,
        framerate: this.config.fps,
        latencyMode: "quality",
      });

      for (let frameIndex = 0; frameIndex < totalFrames; frameIndex++) {
        const timeSeconds = frameIndex / this.config.fps;
        
        headlessPixi.setTime(timeSeconds, elements);
        const canvasView = headlessPixi.renderFrame();
        const timestampUs = Math.round(timeSeconds * 1000000);
        const frame = new VideoFrame(canvasView, { timestamp: timestampUs });
        encoder.encode(frame, { keyFrame: frameIndex % 30 === 0 });
        frame.close();

        while (encoder.encodeQueueSize >= 5) {
          await new Promise((resolve) => setTimeout(resolve, 10));
        }

        if (frameIndex % 10 === 0) {
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
      }

      await encoder.flush();
      return await exportPromise;
    } catch (error) {
      try {
        encoder.close();
      } catch (e) {
        // ignore
      }
      throw error;
    } finally {
      headlessPixi.destroy();
    }
  }
}
