"use client";

import React, { useEffect, useRef } from "react";
import { ScrollEngine } from "../../lib/scroll/ScrollEngine";

interface LenisScrollWrapperProps {
  children: React.ReactNode;
}

export function LenisScrollWrapper({ children }: LenisScrollWrapperProps) {
  const scrollEngineRef = useRef<ScrollEngine | null>(null);

  useEffect(() => {
    // 1. Initialize Lenis scroll engine
    const engine = new ScrollEngine();
    scrollEngineRef.current = engine;

    // 2. Add data attributes to force browser hardware acceleration
    if (typeof document !== "undefined") {
      document.documentElement.classList.add("lenis-scroll-active");
    }

    return () => {
      if (scrollEngineRef.current) {
        scrollEngineRef.current.destroy();
      }
      if (typeof document !== "undefined") {
        document.documentElement.classList.remove("lenis-scroll-active");
      }
    };
  }, []);

  return <div className="w-full relative min-h-[100dvh] flex flex-col">{children}</div>;
}
