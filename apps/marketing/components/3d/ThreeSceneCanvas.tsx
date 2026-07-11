"use client";

import { useRef, useEffect } from "react";
import { ThreeSceneManager } from "../../lib/3d/ThreeSceneManager";
import { GlassCardMesh } from "../../lib/3d/GlassCardMesh";
import { FoilCardMesh } from "../../lib/3d/FoilCardMesh";
import { HoverSpringController } from "../../lib/3d/HoverSpringController";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export function ThreeSceneCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;

    const canvasElement = canvasRef.current;

    // 1. Initialize core ThreeSceneManager
    const sceneManager = new ThreeSceneManager({
      canvas: canvasElement,
      container: containerRef.current,
      enablePostProcessing: true,
    });

    const visibilityObserver = new IntersectionObserver(([entry]) => {
      sceneManager.setPaused(!entry.isIntersecting);
    }, {
      rootMargin: "100px",
      threshold: 0
    });
    visibilityObserver.observe(containerRef.current);

    const scene = sceneManager.getScene();
    const camera = sceneManager.getCamera();

    // 2. WebGL Context Safety Listeners
    const handleContextLost = (event: Event) => {
      event.preventDefault();
      console.warn("ThreeSceneCanvas: WebGL context lost. Pausing graphics subsystem.");
      sceneManager.setPaused(true);
    };

    const handleContextRestored = () => {
      console.log("ThreeSceneCanvas: WebGL context restored. Re-syncing graphics renderer.");
      sceneManager.setPaused(false);
    };

    canvasElement.addEventListener("webglcontextlost", handleContextLost);
    canvasElement.addEventListener("webglcontextrestored", handleContextRestored);

    // 3. Instantiate and add our Glass Card Mesh
    const glassCard = new GlassCardMesh();
    const glassMesh = glassCard.getMesh();
    glassMesh.position.set(-1.8, 0, 0);
    scene.add(glassMesh);

    // 4. Instantiate and add our Foil Card Mesh
    const foilCard = new FoilCardMesh();
    const foilMesh = foilCard.getMesh();
    foilMesh.position.set(1.8, 0, -1.0);
    scene.add(foilMesh);

    // 5. Create independent spring controllers for interactive mouse tilt responses
    // Using Calibration Table constants
    const glassSpring = new HoverSpringController(glassMesh, { stiffness: 120, damping: 14 });
    const foilSpring = new HoverSpringController(foilMesh, { stiffness: 100, damping: 16 });

    // 6. Register physics updates inside the requestAnimationFrame loop
    const onTick = (delta: number, elapsed: number) => {
      // Clamp delta to prevent numerical explosion during sudden frame drops / tab switches
      const clampedDelta = Math.min(delta, 0.03);
      glassSpring.update(clampedDelta);
      foilSpring.update(clampedDelta);
      foilCard.updateTime(elapsed);

      // Add a gentle floating animation to the cards
      glassMesh.position.y = Math.sin(elapsed * 1.2) * 0.12;
      foilMesh.position.y = Math.cos(elapsed * 1.0) * 0.15;
    };

    sceneManager.addUpdateCallback(onTick);

    // 7. Camera Scroll Animation Timeline (GSAP ScrollTrigger)
    const cameraTimeline = gsap.timeline({
      scrollTrigger: {
        trigger: typeof document !== "undefined" ? document.documentElement : undefined,
        start: "top top",
        end: "bottom bottom",
        scrub: 1.5, // Smooth scrubbing linking scroll height to camera
      },
    });

    // Move camera closer and pan as user scrolls through page sections
    cameraTimeline.to(camera.position, {
      z: 7.5,
      x: 1.2,
      y: -0.8,
      ease: "power1.inOut",
    });

    // Cleanup resources upon React unmounting
    return () => {
      visibilityObserver.disconnect();

      // Remove update loops
      sceneManager.removeUpdateCallback(onTick);

      // Clean up GSAP timelines
      if (cameraTimeline.scrollTrigger) {
        cameraTimeline.scrollTrigger.kill();
      }
      cameraTimeline.kill();

      // Fix double dispose: remove meshes from scene before disposing them
      scene.remove(glassMesh);
      scene.remove(foilMesh);

      // Clean up event listeners
      canvasElement.removeEventListener("webglcontextlost", handleContextLost);
      canvasElement.removeEventListener("webglcontextrestored", handleContextRestored);

      // Dispose assets and context
      glassCard.dispose();
      foilCard.dispose();
      glassSpring.dispose();
      foilSpring.dispose();
      sceneManager.dispose();
    };
  }, []);

  return (
    <div ref={containerRef} className="absolute inset-0 w-full h-full pointer-events-none z-0">
      <canvas ref={canvasRef} className="w-full h-full pointer-events-auto block" />
    </div>
  );
}
