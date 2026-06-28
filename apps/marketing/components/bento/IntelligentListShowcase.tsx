"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Cpu, Shuffle } from "@phosphor-icons/react";

interface RenderLayer {
  id: string;
  name: string;
  load: string;
  status: "idle" | "rendering" | "cached";
}

const INITIAL_LAYERS: RenderLayer[] = [
  { id: "layer-1", name: "Glass refraction pass", load: "42ms", status: "cached" },
  { id: "layer-2", name: "Foil specular maps", load: "18ms", status: "cached" },
  { id: "layer-3", name: "Compositor swap buffers", load: "8ms", status: "cached" },
  { id: "layer-4", name: "Supabase authentication", load: "12ms", status: "cached" }
];

export function IntelligentListShowcase() {
  const [layers, setLayers] = useState<RenderLayer[]>(INITIAL_LAYERS);

  useEffect(() => {
    const interval = setInterval(() => {
      // Simulate real-time priority sorting based on load times
      setLayers((prev) => {
        const copy = [...prev];
        // Shuffle positions
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
      });
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  const springConfig = { type: "spring", stiffness: 120, damping: 15 };

  return (
    <div className="w-full flex flex-col gap-3 bg-zinc-950/5 p-5 rounded-2xl border border-zinc-200/50 dark:bg-zinc-950/30 dark:border-zinc-800/30 min-h-[220px]">
      <div className="flex justify-between items-center text-xs">
        <span className="text-zinc-500 font-mono text-[10px]">Auto-Sorting Pipeline</span>
        <div className="flex items-center gap-1.5 text-cyan-500 text-[10px] font-mono">
          <Shuffle size={12} className="animate-spin" />
          <span>Priority Sorting</span>
        </div>
      </div>

      <div className="flex flex-col gap-2 relative">
        <AnimatePresence>
          {layers.map((layer) => (
            <motion.div
              key={layer.id}
              layout
              transition={springConfig}
              className="flex justify-between items-center bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800/60 rounded-xl p-3 shadow-[0_2px_8px_rgba(0,0,0,0.02)]"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-neutral-primary dark:text-zinc-400">
                  <Cpu size={14} />
                </div>
                <span className="text-xs font-medium text-neutral-primary dark:text-zinc-200">{layer.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded">
                  {layer.load}
                </span>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
