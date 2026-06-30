import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import * as THREE from "three";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export class CameraTimelineManager {
  private camera: THREE.PerspectiveCamera;
  private timeline!: gsap.core.Timeline;

  constructor(camera: THREE.PerspectiveCamera, triggerElement: HTMLElement) {
    this.camera = camera;
    this.initTimeline(triggerElement);
  }

  private initTimeline(triggerElement: HTMLElement): void {
    // Initialize ScrollTrigger-linked GSAP timeline
    this.timeline = gsap.timeline({
      scrollTrigger: {
        trigger: triggerElement,
        start: "top top",
        end: "bottom bottom",
        scrub: 1.0, // Smooth interpolation lag
        invalidateOnRefresh: true,
      }
    });

    // Waypoint 0 (Intro, 0% progress): (0, 0, 12) -> Already initialized in SceneManager

    // Waypoint 1 (Intro -> Features, 25% progress): Move closer
    this.timeline.to(this.camera.position, {
      x: 0,
      y: 1.5,
      z: 8,
      duration: 1.0,
      ease: "power2.inOut",
    }, 0);

    // Waypoint 2 (Features -> Bento Layout, 50% progress): Pan left and rotate
    this.timeline.to(this.camera.position, {
      x: -3.5,
      y: -0.8,
      z: 5.5,
      duration: 1.0,
      ease: "power2.inOut",
    }, 1.0);

    this.timeline.to(this.camera.rotation, {
      x: THREE.MathUtils.degToRad(-5),
      y: THREE.MathUtils.degToRad(12),
      z: 0,
      duration: 1.0,
      ease: "power2.inOut",
    }, 1.0);

    // Waypoint 3 (Bento -> Glass Refraction macro, 75% progress): Pan right, zoom in, and rotate
    this.timeline.to(this.camera.position, {
      x: 2.0,
      y: 0.5,
      z: 4.2,
      duration: 1.0,
      ease: "power2.inOut",
    }, 2.0);

    this.timeline.to(this.camera.rotation, {
      x: THREE.MathUtils.degToRad(8),
      y: THREE.MathUtils.degToRad(-15),
      z: THREE.MathUtils.degToRad(4),
      duration: 1.0,
      ease: "power2.inOut",
    }, 2.0);

    // Waypoint 4 (Refraction -> Isometric Overview, 90% progress): High angle view
    this.timeline.to(this.camera.position, {
      x: 0,
      y: 5.0,
      z: 10.0,
      duration: 1.0,
      ease: "power3.inOut",
    }, 3.0);

    this.timeline.to(this.camera.rotation, {
      x: THREE.MathUtils.degToRad(-25),
      y: 0,
      z: 0,
      duration: 1.0,
      ease: "power3.inOut",
    }, 3.0);

    // Waypoint 5 (Overview -> Launch zoom, 100% progress): Zoom into cards to transition to editor workspace
    this.timeline.to(this.camera.position, {
      x: 0,
      y: 0.5,
      z: 6.0,
      duration: 1.0,
      ease: "power2.inOut",
    }, 4.0);

    this.timeline.to(this.camera.rotation, {
      x: 0,
      y: 0,
      z: 0,
      duration: 1.0,
      ease: "power2.inOut",
    }, 4.0);
  }

  public getTimeline(): gsap.core.Timeline {
    return this.timeline;
  }

  public destroy(): void {
    if (this.timeline) {
      this.timeline.kill();
      ScrollTrigger.getAll().forEach(t => t.kill());
    }
  }
}
