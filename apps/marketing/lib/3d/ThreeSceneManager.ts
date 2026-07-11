import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { FXAAShader } from "three/examples/jsm/shaders/FXAAShader.js";
import { destroyThreeScene } from "./SceneGarbageCollector";

// Safe cross-platform timer class that matches THREE.Timer interface
class CustomTimer {
  private previousTime: number = 0;
  private startTime: number = 0;
  private elapsed: number = 0;
  private delta: number = 0;

  constructor() {
    this.startTime = typeof performance !== "undefined" ? performance.now() : Date.now();
    this.previousTime = this.startTime;
  }

  update(): void {
    const currentTime = typeof performance !== "undefined" ? performance.now() : Date.now();
    this.delta = (currentTime - this.previousTime) / 1000;
    this.elapsed = (currentTime - this.startTime) / 1000;
    this.previousTime = currentTime;
  }

  getDelta(): number {
    return this.delta;
  }

  getElapsed(): number {
    return this.elapsed;
  }
}

export interface SceneManagerConfig {
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  enablePostProcessing?: boolean;
}

export class ThreeSceneManager {
  private canvas: HTMLCanvasElement;
  private container: HTMLElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private composer?: EffectComposer;
  
  // Post-processing passes
  private renderPass!: RenderPass;
  private bloomPass!: UnrealBloomPass;
  private bokehPass!: BokehPass;
  private fxaaPass!: ShaderPass;

  // Lights
  private ambientLight!: THREE.AmbientLight;
  private directionalLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private fillLight!: THREE.PointLight;

  // Animation & Frame loop
  private timer: CustomTimer;
  private isDestroyed: boolean = false;
  private isPaused: boolean = false;
  private updateCallbacks: Set<(delta: number, elapsed: number) => void> = new Set();

  constructor(config: SceneManagerConfig) {
    this.canvas = config.canvas;
    this.container = config.container;
    this.timer = new CustomTimer();

    this.initRenderer();
    this.initScene();
    this.initCamera();
    this.initLighting();

    if (config.enablePostProcessing !== false) {
      this.initPostProcessing();
    }

    this.bindEvents();
    this.startLoop();
  }

  private initRenderer(): void {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false, // Turned off since FXAA pass is added manually
      alpha: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });

    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    // Limit pixel ratio to 2 for performance on high-DPI screens
    this.renderer.setPixelRatio(Math.min(typeof window !== "undefined" ? window.devicePixelRatio : 1, 2));
    
    // Tone mapping and Color Space standard configurations
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Shadow Map configuration
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  private initScene(): void {
    this.scene = new THREE.Scene();
    // Subtle fog to blend distant geometries into the background color
    this.scene.fog = new THREE.FogExp2(0xfbfbfa, 0.015);
  }

  private initCamera(): void {
    this.camera = new THREE.PerspectiveCamera(
      45,
      this.container.clientWidth / this.container.clientHeight,
      0.1,
      100
    );
    this.camera.position.set(0, 0, 12);
  }

  private initLighting(): void {
    // 1. Ambient lighting for base details
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.2);
    this.scene.add(this.ambientLight);

    // 2. Primary directional key light casting shadows
    this.directionalLight = new THREE.DirectionalLight(0xffffff, 1.2);
    this.directionalLight.position.set(8, 12, 8);
    this.directionalLight.castShadow = true;
    
    // Configure precise shadow maps
    this.directionalLight.shadow.mapSize.width = 2048;
    this.directionalLight.shadow.mapSize.height = 2048;
    this.directionalLight.shadow.camera.near = 0.5;
    this.directionalLight.shadow.camera.far = 40;
    
    // Shadow box limits (optimized for landing page scope)
    const frustumSize = 15;
    this.directionalLight.shadow.camera.left = -frustumSize;
    this.directionalLight.shadow.camera.right = frustumSize;
    this.directionalLight.shadow.camera.top = frustumSize;
    this.directionalLight.shadow.camera.bottom = -frustumSize;
    this.directionalLight.shadow.bias = -0.0002;
    this.directionalLight.shadow.normalBias = 0.02;

    this.scene.add(this.directionalLight);

    // 3. Rim light positioned behind objects for edge highlights
    this.rimLight = new THREE.DirectionalLight(0x00f0ff, 0.8);
    this.rimLight.position.set(-8, 5, -8);
    this.scene.add(this.rimLight);

    // 4. Fill point light to soften shadows on the opposite side
    this.fillLight = new THREE.PointLight(0xfff5ea, 0.4, 30, 2);
    this.fillLight.position.set(-6, -4, 4);
    this.scene.add(this.fillLight);
  }

  private initPostProcessing(): void {
    this.composer = new EffectComposer(this.renderer);
    
    // RenderPass renders the raw scene details first
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    // Depth of Field pass for physical camera lens blur
    this.bokehPass = new BokehPass(this.scene, this.camera, {
      focus: 12.0,
      aperture: 0.015,
      maxblur: 0.008,
    });
    this.composer.addPass(this.bokehPass);

    // Bloom/Glow pass to accentuate emissive lighting and neon highlights
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.container.clientWidth, this.container.clientHeight),
      0.6,  // strength
      0.3,  // radius
      0.9   // threshold (only bright highlights glow)
    );
    this.composer.addPass(this.bloomPass);

    // FXAA Anti-aliasing pass (essential since standard WebGL antialias is disabled)
    this.fxaaPass = new ShaderPass(FXAAShader);
    this.updateFXAAResolution();
    this.composer.addPass(this.fxaaPass);
  }

  private updateFXAAResolution(): void {
    if (!this.fxaaPass) return;
    const pixelRatio = this.renderer.getPixelRatio();
    this.fxaaPass.material.uniforms["resolution"].value.set(
      1 / (this.container.clientWidth * pixelRatio),
      1 / (this.container.clientHeight * pixelRatio)
    );
  }

  private bindEvents(): void {
    if (typeof window !== "undefined") {
      window.addEventListener("resize", this.handleResize);
    }
  }

  private handleResize = (): void => {
    if (this.isDestroyed) return;

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(typeof window !== "undefined" ? window.devicePixelRatio : 1, 2));

    if (this.composer) {
      this.composer.setSize(width, height);
      this.updateFXAAResolution();
      this.bloomPass.setSize(width, height);
    }
  };

  private startLoop(): void {
    const loop = (): void => {
      if (this.isDestroyed) return;
      if (this.isPaused) {
        if (typeof window !== "undefined") {
          requestAnimationFrame(loop);
        }
        return;
      }

      this.timer.update();
      const delta = this.timer.getDelta();
      const elapsed = this.timer.getElapsed();

      // Trigger user update callbacks
      this.updateCallbacks.forEach((cb) => cb(delta, elapsed));

      if (this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (typeof window !== "undefined") {
        requestAnimationFrame(loop);
      }
    };

    if (typeof window !== "undefined") {
      requestAnimationFrame(loop);
    }
  }

  // API Methods for externals
  public addUpdateCallback(cb: (delta: number, elapsed: number) => void): void {
    this.updateCallbacks.add(cb);
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
  }

  public removeUpdateCallback(cb: (delta: number, elapsed: number) => void): void {
    this.updateCallbacks.delete(cb);
  }

  public getScene(): THREE.Scene {
    return this.scene;
  }

  public getCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  public setBokehFocus(distance: number): void {
    if (this.bokehPass) {
      (this.bokehPass.uniforms as any)["focus"].value = distance;
    }
  }

  public setBloomStrength(strength: number): void {
    if (this.bloomPass) {
      this.bloomPass.strength = strength;
    }
  }

  public dispose(): void {
    this.isDestroyed = true;
    if (typeof window !== "undefined") {
      window.removeEventListener("resize", this.handleResize);
    }
    this.updateCallbacks.clear();

    // Clean up WebGL configurations
    destroyThreeScene(this.scene);
    
    // Dispose lights
    this.ambientLight.dispose();
    this.directionalLight.dispose();
    this.rimLight.dispose();
    this.fillLight.dispose();

    // Dispose post passes
    if (this.composer) {
      this.composer.dispose();
      if (this.renderPass && (this.renderPass as any).dispose) (this.renderPass as any).dispose();
      if (this.bloomPass && (this.bloomPass as any).dispose) (this.bloomPass as any).dispose();
      if (this.bokehPass && (this.bokehPass as any).dispose) (this.bokehPass as any).dispose();
      if (this.fxaaPass && (this.fxaaPass as any).dispose) (this.fxaaPass as any).dispose();
    }

    this.renderer.dispose();
  }
}
