"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AssetPreloader } from "../../lib/3d/AssetPreloader";

interface PreloaderUIProps {
  onLoadComplete: () => void;
}

export function PreloaderUI({ onLoadComplete }: PreloaderUIProps) {
  const [progress, setProgress] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [statusText, setStatusText] = useState("Initializing GL context");

  useEffect(() => {
    const preloader = new AssetPreloader();

    preloader
      .onProgress((p) => {
        setProgress(p);
        if (p < 30) {
          setStatusText("Loading normal textures");
        } else if (p < 70) {
          setStatusText("Compiling custom GLSL shaders");
        } else {
          setStatusText("Prefiltering reflections");
        }
      })
      .onComplete(() => {
        setProgress(100);
        setTimeout(() => {
          setIsActive(false);
          onLoadComplete();
        }, 600); // Gentle fade-out buffer
      });

    // Register texture loading (none currently, using procedurals or loading dynamically)
    
    return () => {
      preloader.dispose();
    };
  }, [onLoadComplete]);

  return (
    <AnimatePresence>
      {isActive && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: "easeInOut" }}
          className="fixed inset-0 w-full h-full bg-bone dark:bg-zinc-950 flex flex-col items-center justify-center z-50 p-6"
        >
          <div className="flex flex-col items-center gap-6 max-w-sm w-full">
            <h2 className="text-sm font-semibold tracking-[0.25em] uppercase text-neutral-primary dark:text-zinc-100">
              ImageRush Studio
            </h2>
            
            {/* Dynamic Progress Bar */}
            <div className="w-full h-[3px] bg-slate-200/50 dark:bg-zinc-800/40 rounded-full overflow-hidden relative">
              <motion.div
                className="h-full bg-neutral-primary dark:bg-white rounded-full"
                style={{ width: `${progress}%` }}
                layout
                transition={{ type: "spring", stiffness: 80, damping: 15 }}
              />
            </div>
            
            <span className="text-[10px] font-mono uppercase tracking-[0.1em] text-neutral-secondary dark:text-zinc-400 animate-pulse">
              {statusText} ({Math.round(progress)}%)
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
