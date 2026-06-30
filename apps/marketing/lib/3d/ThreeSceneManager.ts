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
