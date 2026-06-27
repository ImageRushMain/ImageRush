"use client";

import React, { Suspense, useEffect, useState, useRef } from "react";
import dynamic from "next/dynamic";


// Lazy load the CPU-heavy 3D Canvas element using Next.js dynamic with ssr: false
const Heavy3DCanvas = dynamic(() =>
  import("./Heavy3DCanvas").then((module) => module.Heavy3DCanvas),
  { ssr: false }
);


export function LazySceneWrapper() {
  const [load3D, setLoad3D] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Only load the 3D scene on desktops (width >= 768px) to protect mobile GPUs
    if (window.innerWidth >= 768) {
      setLoad3D(true);
    }
  }, []);

  return (
    <div 
      ref={containerRef} 
      className="relative w-full min-h-[500px] md:min-h-[100dvh] bg-bone dark:bg-zinc-950 flex items-center justify-center overflow-hidden"
    >
      {load3D ? (
        <Suspense fallback={<StaticSkeletonLoader />}>
          <Heavy3DCanvas />
        </Suspense>
      ) : (
        <MobileFallbackGraphic />
      )}
    </div>
  );
}

function MobileFallbackGraphic() {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-bone dark:bg-zinc-950 p-6 text-center z-10">
      <div className="w-full max-w-sm flex flex-col items-center gap-6">
        {/* Aesthetic warm-monochrome vector cards mockup for mobile devices */}
        <div className="relative w-56 h-80 flex items-center justify-center">
          {/* Glass Card Mockup */}
          <div className="absolute w-44 h-64 -left-4 -top-4 rounded-3xl border border-black/10 bg-white/40 backdrop-blur-md shadow-lg transform -rotate-6 flex flex-col justify-between p-4 text-left">
            <span className="text-[10px] font-mono tracking-widest text-neutral-secondary">GLASS</span>
            <div className="w-8 h-8 rounded-full bg-cyan-400/20 border border-cyan-400/40" />
          </div>
          {/* Foil Card Mockup */}
          <div className="absolute w-44 h-64 left-4 top-4 rounded-3xl border border-zinc-800 bg-zinc-900 shadow-2xl transform rotate-6 flex flex-col justify-between p-4 text-left">
            <span className="text-[10px] font-mono tracking-widest text-zinc-500">FOIL</span>
            <div className="w-8 h-8 rounded-full bg-zinc-700" />
          </div>
        </div>
        
        <div className="flex flex-col items-center gap-1.5 mt-8">
          <h2 className="text-xl font-bold tracking-tight text-neutral-primary dark:text-zinc-100">ImageRush Studio</h2>
          <p className="text-xs text-neutral-secondary dark:text-zinc-400 max-w-[280px]">
            Touch controls and WebCodecs video canvas rendering optimized for mobile workspace views.
          </p>
        </div>
      </div>
    </div>
  );
}

function StaticSkeletonLoader() {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-bone dark:bg-zinc-950 p-8 z-10">
      <div className="w-full max-w-4xl flex flex-col gap-6 animate-pulse">
        {/* Mocking Bento Grid Skeleton elements */}
        <div className="h-[250px] bg-slate-200/50 dark:bg-zinc-800/30 rounded-[2.5rem] w-full" />
        <div className="flex gap-6 w-full">
          <div className="h-[180px] bg-slate-200/50 dark:bg-zinc-800/30 rounded-[2rem] w-2/3" />
          <div className="h-[180px] bg-slate-200/50 dark:bg-zinc-800/30 rounded-[2rem] w-1/3" />
        </div>
      </div>
      <div className="absolute bottom-12 flex flex-col items-center gap-2">
        <span className="text-xs uppercase tracking-[0.2em] text-neutral-secondary dark:text-zinc-400">Loading visual engine</span>
        <div className="w-48 h-[2px] bg-slate-200/80 dark:bg-zinc-800/40 rounded-full overflow-hidden">
          <div className="h-full bg-neutral-primary dark:bg-white w-1/2 rounded-full" />
        </div>
      </div>
    </div>
  );
}
