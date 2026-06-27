"use client";

import React, { useEffect, useRef } from "react";
import { ThreeSceneCanvas } from "./ThreeSceneCanvas";
import { CanvasFocusManager } from "../../lib/accessibility/CanvasFocusManager";

export function Heavy3DCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const canvas = containerRef.current.querySelector("canvas");
    if (!canvas) return;

    // Connect accessibility canvas escape managers
    const focusManager = new CanvasFocusManager(canvas, containerRef.current);

    return () => {
      focusManager.dispose();
    };
  }, []);

  return (
    <div ref={containerRef} className="absolute inset-0 w-full h-full">
      <ThreeSceneCanvas />
    </div>
  );
}
