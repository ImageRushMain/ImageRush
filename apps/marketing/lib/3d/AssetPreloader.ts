import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

export class AssetPreloader {
  private manager: THREE.LoadingManager;
  private textureLoader: THREE.TextureLoader;
  private gltfLoader: GLTFLoader;
  private rgbeLoader: RGBELoader;

  private progressCallback?: (progress: number) => void;
  private completeCallback?: () => void;
  private safetyTimeoutId?: NodeJS.Timeout;

  constructor() {
    this.manager = new THREE.LoadingManager();
    this.textureLoader = new THREE.TextureLoader(this.manager);
    this.gltfLoader = new GLTFLoader(this.manager);
    this.rgbeLoader = new RGBELoader(this.manager);

    this.setupManagerCallbacks();
    this.setupSafetyTimeout();
  }

  private setupSafetyTimeout(): void {
    // Safety fallback: if files are missing or loading hangs, complete anyway after 4 seconds
    this.safetyTimeoutId = setTimeout(() => {
      console.warn("Preloader safety timeout reached. Proceeding with fallback textures.");
      this.triggerComplete();
    }, 4000);
  }

  private triggerComplete(): void {
    if (this.safetyTimeoutId) {
      clearTimeout(this.safetyTimeoutId);
      this.safetyTimeoutId = undefined;
    }
    if (this.completeCallback) {
      const cb = this.completeCallback;
      this.completeCallback = undefined; // Ensure called only once
      cb();
    }
  }

  private setupManagerCallbacks(): void {
    this.manager.onProgress = (_url, itemsLoaded, itemsTotal) => {
      const progressPercent = (itemsLoaded / itemsTotal) * 100;
      if (this.progressCallback) {
        this.progressCallback(progressPercent);
      }
    };

    this.manager.onLoad = () => {
      this.triggerComplete();
    };

    this.manager.onError = (url) => {
      console.error(`Asset preloader encountered an error loading file path: ${url}`);
      // Force completion fallback so the page doesn't hang forever
      setTimeout(() => this.triggerComplete(), 500);
    };
  }

  public onProgress(cb: (progress: number) => void): this {
    this.progressCallback = cb;
    return this;
  }

  public onComplete(cb: () => void): this {
    this.completeCallback = cb;
    return this;
  }

  public loadTexture(url: string): THREE.Texture {
    // Return a dummy fallback canvas texture first, then load the real texture
    // to handle missing local assets gracefully.
    const canvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
    let fallbackTex: THREE.Texture;
    if (canvas) {
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, 16, 16);
      }
      fallbackTex = new THREE.CanvasTexture(canvas);
    } else {
      fallbackTex = new THREE.Texture();
    }

    try {
      return this.textureLoader.load(
        url,
        undefined,
        undefined,
        (_err) => {
          console.warn(`Failed to load texture ${url}. Using clean fallback.`);
        }
      );
    } catch (e) {
      return fallbackTex;
    }
  }

  public loadHDR(url: string, callback: (texture: THREE.DataTexture) => void): void {
    this.rgbeLoader.load(url, (texture) => {
      texture.mapping = THREE.EquirectangularReflectionMapping;
      callback(texture);
    }, undefined, (_err) => {
      console.error(`Failed to load HDR environment map: ${url}`);
    });
  }

  public loadGLTF(url: string, callback: (gltf: any) => void): void {
    this.gltfLoader.load(url, (gltf) => {
      callback(gltf);
    }, undefined, (_err) => {
      console.error(`Failed to load GLTF asset: ${url}`);
    });
  }

  public dispose(): void {
    if (this.safetyTimeoutId) {
      clearTimeout(this.safetyTimeoutId);
    }
  }
}
