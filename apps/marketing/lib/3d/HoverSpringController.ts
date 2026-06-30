import * as THREE from "three";

export class HoverSpringController {
  private targetRotation = new THREE.Vector2(0, 0);
  private currentRotation = new THREE.Vector2(0, 0);
  private velocity = new THREE.Vector2(0, 0);

  // Spring coefficients from Calibration table
  private stiffness: number = 120; // Tension strength (Glass: 120, Foil: 100)
  private damping: number = 14;    // Resistance factor (Glass: 14, Foil: 16)
  private mass: number = 1.0;      // Weight element

  private targetMesh: THREE.Mesh;

  constructor(mesh: THREE.Mesh, config?: { stiffness?: number; damping?: number }) {
    this.targetMesh = mesh;
    if (config?.stiffness) this.stiffness = config.stiffness;
    if (config?.damping) this.damping = config.damping;
    this.bindMouseEvents();
  }

  private bindMouseEvents(): void {
    if (typeof window !== "undefined") {
      window.addEventListener("pointermove", this.onPointerMove);
      window.addEventListener("pointerleave", this.onPointerLeave);
    }
  }

  private onPointerMove = (event: PointerEvent): void => {
    if (typeof window === "undefined") return;
    // Normalize coordinates: center is (0,0), bounds are [-1, 1]
    const x = (event.clientX / window.innerWidth) * 2 - 1;
    const y = -(event.clientY / window.innerHeight) * 2 + 1;

    // Set target rotation (limited to 18 degrees maximum rotation)
    const maxRotationAngle = THREE.MathUtils.degToRad(18);
    this.targetRotation.set(y * maxRotationAngle, x * maxRotationAngle);
  };

  private onPointerLeave = (): void => {
    // Reset target position when mouse leaves the page viewport
    this.targetRotation.set(0, 0);
  };

  public update(deltaTime: number): void {
    if (deltaTime <= 0) return;

    // Clamp deltaTime (dt) to keep spring integration stable under sudden lag spikes
    const dt = Math.min(deltaTime, 0.03);

    // Calculate hook force for X axis
    const forceX = -this.stiffness * (this.currentRotation.x - this.targetRotation.x);
    const dampingForceX = -this.damping * this.velocity.x;
    const accelerationX = (forceX + dampingForceX) / this.mass;
    this.velocity.x += accelerationX * dt;
    this.currentRotation.x += this.velocity.x * dt;

    // Calculate hook force for Y axis
    const forceY = -this.stiffness * (this.currentRotation.y - this.targetRotation.y);
    const dampingForceY = -this.damping * this.velocity.y;
    const accelerationY = (forceY + dampingForceY) / this.mass;
    this.velocity.y += accelerationY * dt;
    this.currentRotation.y += this.velocity.y * dt;

    // Apply rotation values directly to mesh Euler channels
    this.targetMesh.rotation.x = this.currentRotation.x;
    this.targetMesh.rotation.y = this.currentRotation.y;
  }

  public dispose(): void {
    if (typeof window !== "undefined") {
      window.removeEventListener("pointermove", this.onPointerMove);
      window.removeEventListener("pointerleave", this.onPointerLeave);
    }
  }
}
