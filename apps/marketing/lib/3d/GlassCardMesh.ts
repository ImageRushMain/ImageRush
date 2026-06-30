import * as THREE from "three";

export class GlassCardMesh {
  private mesh: THREE.Mesh;
  private geometry: THREE.BoxGeometry;
  private material: THREE.MeshPhysicalMaterial;

  constructor() {
    // 1. Create geometry with slight thickness representing a physical card
    // Dimensions: 3.5 units wide, 5.0 units tall, 0.12 units thick
    this.geometry = new THREE.BoxGeometry(3.5, 5.0, 0.12, 1, 1, 1);

    // 2. Configure high-precision physical glass properties
    this.material = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.04,        // Highly polished surface
      metalness: 0.05,        // Dielectric surface reflection
      transparent: true,
      opacity: 0.35,          // Base opacity layer
      
      // Transmission parameters (key for glass effects)
      transmission: 0.95,     // Light passes through
      thickness: 0.8,         // Thickness for light refraction calculations
      ior: 1.52,              // Index of refraction (Glass default)
      
      // Secondary clearcoat layers (extra shiny protective layer)
      clearcoat: 1.0,
      clearcoatRoughness: 0.01,

      // Reflection responses
      envMapIntensity: 2.0,
      side: THREE.DoubleSide,
      
      // Shadow parameters
      shadowSide: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }

  public getMesh(): THREE.Mesh {
    return this.mesh;
  }

  public updateTexture(envMap: THREE.Texture): void {
    // The glass must sample the environment map to show reflections
    this.material.envMap = envMap;
    this.material.needsUpdate = true;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
