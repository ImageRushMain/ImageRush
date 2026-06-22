import { CINEMATIC_GLOW_GLSL, VORTEX_SEQUENCE_GLSL, CINEMATIC_GLOW_DEFAULT_UNIFORMS, VORTEX_SEQUENCE_DEFAULT_UNIFORMS } from "@imagerush/ui";
import * as PIXI from "pixi.js";

export class CustomShaderBackgroundFilter extends PIXI.Filter {
  constructor() {
    super(
      undefined,
      `
      varying vec2 vTextureCoord;
      uniform float uTime;
      uniform float uSpeed;

      void main(void) {
          float t = uTime * uSpeed * 0.5;
          vec2 uv = vTextureCoord;
          
          float r = sin(uv.x * 3.0 + t) * 0.5 + 0.5;
          float g = sin(uv.y * 3.0 - t) * 0.5 + 0.5;
          float b = sin((uv.x + uv.y) * 2.0 + t * 1.5) * 0.5 + 0.5;
          
          gl_FragColor = vec4(r * 0.2, g * 0.2, b * 0.3, 1.0);
      }
      `,
      {
        uTime: 0,
        uSpeed: 1.0,
      }
    );
  }
}

export class CinematicGlowFilter extends PIXI.Filter {
  constructor() {
    super(undefined, CINEMATIC_GLOW_GLSL, { ...CINEMATIC_GLOW_DEFAULT_UNIFORMS });
    this.padding = 600;
  }
}

export class VortexSequenceFilter extends PIXI.Filter {
  constructor() {
    super(undefined, VORTEX_SEQUENCE_GLSL, { ...VORTEX_SEQUENCE_DEFAULT_UNIFORMS });
    this.padding = 600;
  }
}
