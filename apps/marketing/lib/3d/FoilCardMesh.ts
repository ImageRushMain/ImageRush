import * as THREE from "three";

export class FoilCardMesh {
  private mesh: THREE.Mesh;
  private geometry: THREE.BoxGeometry;
  private material: THREE.MeshStandardMaterial;

  constructor() {
    // Dimensions: 3.5 units wide, 5.0 units tall, 0.08 units thick
    this.geometry = new THREE.BoxGeometry(3.5, 5.0, 0.08, 1, 1, 1);

    // Base PBR setup with high metalness and normal mapping details
    this.material = new THREE.MeshStandardMaterial({
      color: 0x222222,
      metalness: 0.95,
      roughness: 0.12,
      side: THREE.DoubleSide,
    });

    // Inject custom iridescence logic into the default compilation pipeline
    this.material.onBeforeCompile = (shader) => {
      shader.uniforms.time = { value: 0 };
      
      // Pass time updates to user data for access in loop
      this.material.userData.shader = shader;

      // Add uniforms and helpers to fragment shader
      shader.fragmentShader = `
        uniform float time;
        
        vec3 getRainbow(float factor) {
          float r = sin(factor * 6.28 + 0.0) * 0.5 + 0.5;
          float g = sin(factor * 6.28 + 2.0) * 0.5 + 0.5;
          float b = sin(factor * 6.28 + 4.0) * 0.5 + 0.5;
          return vec3(r, g, b);
        }
        
        ${shader.fragmentShader}
      `.replace(
        "#include <opaque_fragment>",
        `
        // Calculate view direction in view-space (vViewPosition points from camera to fragment)
        vec3 viewDir = normalize(vViewPosition);
        // Calculate fresnel using standard view-space normal (vNormal)
        float fresnel = pow(1.0 - max(dot(viewDir, normalize(vNormal)), 0.0), 3.0);
        vec3 foilIridescence = getRainbow(fresnel + time * 0.05);
        
        // Blend standard PBR output with iridescent reflections
        outgoingLight += foilIridescence * fresnel * 0.7;
        #include <opaque_fragment>
        `
      );
    };

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }

  public getMesh(): THREE.Mesh {
    return this.mesh;
  }

  public updateTime(elapsedTime: number): void {
    const shader = this.material.userData.shader;
    if (shader) {
      shader.uniforms.time.value = elapsedTime;
    }
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
