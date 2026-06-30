import * as THREE from "three";

export function destroyThreeScene(scene: THREE.Scene): void {
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;

    // 1. Dispose Geometries
    if (object.geometry) {
      object.geometry.dispose();
    }

    // 2. Dispose Materials
    if (object.material) {
      if (Array.isArray(object.material)) {
        object.material.forEach((mat) => disposeMaterialLayers(mat));
      } else {
        disposeMaterialLayers(object.material);
      }
    }
  });

  scene.clear();
}

function disposeMaterialLayers(material: THREE.Material): void {
  // Dispose all potential texture layers mapped to physical materials
  const textureSlots = [
    "map",
    "lightMap",
    "aoMap",
    "emissiveMap",
    "bumpMap",
    "normalMap",
    "displacementMap",
    "roughnessMap",
    "metalnessMap",
    "alphaMap",
    "envMap",
    "clearcoatMap",
    "clearcoatRoughnessMap",
    "clearcoatNormalMap",
    "transmissionMap",
    "thicknessMap"
  ];

  textureSlots.forEach((slot) => {
    const texture = (material as any)[slot];
    if (texture && texture instanceof THREE.Texture) {
      texture.dispose();
    }
  });

  material.dispose();
}
