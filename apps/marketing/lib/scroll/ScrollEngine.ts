import Lenis from "@studio-freight/lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export class ScrollEngine {
  private lenis?: Lenis;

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

    gsap.ticker.add((time) => {
      if (this.lenis) {
        this.lenis.raf(time * 1000);
      }
    });

    gsap.ticker.lagSmoothing(0);
  }

  public getLenis(): Lenis | undefined {
    return this.lenis;
  }

  public destroy(): void {
    if (this.lenis) {
      this.lenis.destroy();
    }
  }
}
