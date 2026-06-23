import { CanvasElement } from "../../store/EditorStore";
import gifshot from "gifshot";

import { HeadlessPixiExporter } from "./HeadlessPixiExporter";
import { useEditorStore } from "../../store/EditorStore";

interface FallbackConfig {
  fps: number;
  durationSeconds: number;
}

export class GifExportFallback {
  private width: number;
  private height: number;
  private config: FallbackConfig;

  constructor(width: number, height: number, config: FallbackConfig) {
    this.width = Math.round(width) - (Math.round(width) % 2);
    this.height = Math.round(height) - (Math.round(height) % 2);
    this.config = config;
  }

  public async compile(elements: CanvasElement[]): Promise<Blob> {
    const totalFrames = Math.min(this.config.fps * this.config.durationSeconds, 30);
    const frames: string[] = [];

    const headlessPixi = new HeadlessPixiExporter(this.width, this.height);
    try {
      await headlessPixi.preloadAssets(elements);
      headlessPixi.loadScene(elements);

      for (let frameIndex = 0; frameIndex < totalFrames; frameIndex++) {
        const timeSeconds = (frameIndex / Math.max(1, totalFrames - 1)) * this.config.durationSeconds;
        
        headlessPixi.setTime(timeSeconds, elements);
        const canvasView = headlessPixi.renderFrame();

        frames.push(canvasView.toDataURL("image/jpeg", 0.7));
        if (frameIndex % 10 === 0) {
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
      }

      return await new Promise<Blob>((resolve, reject) => {
        const gs = gifshot || (window as any).gifshot;
        if (!gs) {
          headlessPixi.destroy();
          reject(new Error("Gifshot library is missing."));
          return;
        }

        gs.createGIF(
          {
            images: frames,
            gifWidth: this.width,
            gifHeight: this.height,
            interval: this.config.durationSeconds / totalFrames,
            numWorkers: 4,
          },
          (obj: any) => {
            try {
              if (!obj.error) {
                const binary = atob(obj.image.split(",")[1]);
                const bytes = new Uint8Array(binary.length);
                for (let i = 0; i < binary.length; i++) {
                  bytes[i] = binary.charCodeAt(i);
                }
                resolve(new Blob([bytes], { type: "image/gif" }));
              } else {
                reject(new Error(obj.errorMsg));
              }
            } catch (err) {
              reject(err);
            } finally {
              headlessPixi.destroy();
            }
          }
        );
      });
    } catch (error) {
      headlessPixi.destroy();
      throw error;
    }
  }
}
