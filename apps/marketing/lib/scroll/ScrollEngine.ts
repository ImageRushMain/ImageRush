import Lenis from "@studio-freight/lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export class ScrollEngine {
  private lenis?: Lenis;
  private tickHandler?: (time: number) => void;

  constructor() {
    if (typeof window !== "undefined") {
      this.initLenis();
      this.syncGSAP();
    }
  }

  private initLenis(): void {
    this.lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), // Apple-like easing curve
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      wheelMultiplier: 1.0,
      touchMultiplier: 1.5,
      infinite: false,
    });
  }

  private syncGSAP(): void {
    if (!this.lenis) return;
    // Hook Lenis updates into the GSAP scroll system
    this.lenis.on("scroll", ScrollTrigger.update);

    this.tickHandler = (time: number) => {
      if (this.lenis) {
        this.lenis.raf(time * 1000);
      }
    };
    gsap.ticker.add(this.tickHandler);

    gsap.ticker.lagSmoothing(0);
  }

  public getLenis(): Lenis | undefined {
    return this.lenis;
  }

  public destroy(): void {
    if (this.tickHandler) {
      gsap.ticker.remove(this.tickHandler);
    }
    if (this.lenis) {
      this.lenis.destroy();
    }
  }
}
