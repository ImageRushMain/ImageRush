"use client";

import React from "react";
import { motion } from "framer-motion";
import { Pulse, Fire, Lightning } from "@phosphor-icons/react";

const METRICS = [
  { icon: Pulse, label: "GPU Load", val: "42.8%" },
  { icon: Lightning, label: "Latency", val: "1.2ms" },
  { icon: Fire, label: "Render count", val: "142k" },
  { icon: Pulse, label: "Frame Rate", val: "60 FPS" },
  { icon: Lightning, label: "WebGL Buffer", val: "12MB" },
  { icon: Fire, label: "Cache Rate", val: "99.8%" }
];

export function DataStreamShowcase() {
  // We duplicate the list to make the loop infinite and seamless
  const duplicatedMetrics = [...METRICS, ...METRICS, ...METRICS];

  return (
    <div className="w-full flex flex-col gap-3 bg-zinc-950/5 py-5 rounded-2xl border border-zinc-200/50 dark:bg-zinc-950/30 dark:border-zinc-800/30 overflow-hidden">
      <div className="px-5 flex justify-between items-center text-xs">
        <span className="text-zinc-500 font-mono text-[10px]">Telemetry Stream</span>
        <span className="text-[10px] text-zinc-400 font-mono">Live GPU bus</span>
      </div>

      <div className="relative w-full flex items-center overflow-hidden">
        {/* Soft fading masks on edges to hide the cutoff */}
        <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-bone dark:from-zinc-950 to-transparent z-10 pointer-events-none" />
        <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-bone dark:from-zinc-950 to-transparent z-10 pointer-events-none" />

        <motion.div
          animate={{ x: ["0%", "-33.33%"] }}
          transition={{
            repeat: Infinity,
            ease: "linear",
            duration: 12
          }}
          className="flex gap-3 whitespace-nowrap"
        >
          {duplicatedMetrics.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="inline-flex items-center gap-2 bg-white dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800/60 rounded-xl px-3 py-2 shadow-sm"
              >
                <Icon size={14} className="text-cyan-400" />
                <span className="text-xs text-neutral-secondary dark:text-zinc-400">{item.label}</span>
                <span className="text-xs font-mono font-bold text-neutral-primary dark:text-zinc-200">{item.val}</span>
              </div>
            );
          })}
        </motion.div>
      </div>
    </div>
  );
}
