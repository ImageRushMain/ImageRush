"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldCheck, WarningOctagon } from "@phosphor-icons/react";

export function LiveStatusShowcase() {
  const [badgeState, setBadgeState] = useState<"hidden" | "showing" | "hiding">("hidden");
  const [tenantName, setTenantName] = useState("Alpha Corp");

  useEffect(() => {
    // Loop the notification lifecycle
    // Hidden -> 2s -> Showing -> 3s -> Hiding -> 1s -> Hidden
    const runCycle = async () => {
      await new Promise((r) => setTimeout(r, 2000));
      setBadgeState("showing");
      setTenantName(Math.random() > 0.5 ? "Beta Tech" : "Acme Digital");
      
      await new Promise((r) => setTimeout(r, 3000));
      setBadgeState("hiding");
      
      await new Promise((r) => setTimeout(r, 1000));
      setBadgeState("hidden");
    };

    let active = true;
    const loop = async () => {
      while (active) {
        await runCycle();
      }
    };
    loop();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="w-full relative flex flex-col gap-4 bg-zinc-950/5 p-5 rounded-2xl border border-zinc-200/50 dark:bg-zinc-950/30 dark:border-zinc-800/30 overflow-hidden min-h-[140px] justify-center">
      <div className="flex justify-between items-center text-xs">
        <span className="text-zinc-500 font-mono text-[10px]">Row-Level Security</span>
        <div className="flex items-center gap-1.5 font-sans font-medium text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-[pulse_1.5s_infinite]" />
          <span className="text-[10px]">Isolator Online</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/5 flex items-center justify-center text-emerald-500 border border-emerald-500/20">
          <ShieldCheck size={22} />
        </div>
        <div className="flex flex-col">
          <span className="text-xs font-semibold text-neutral-primary dark:text-zinc-200">Current Session Context</span>
          <span className="text-[10px] font-mono text-zinc-400">tenant_id = "{tenantName.toLowerCase().replace(" ", "_")}"</span>
        </div>
      </div>

      <AnimatePresence>
        {badgeState === "showing" && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.8 }}
            animate={{ 
              opacity: 1, 
              y: 0, 
              scale: 1,
              transition: { type: "spring", stiffness: 180, damping: 12 } // Overshoot spring
            }}
            exit={{ opacity: 0, y: -20, scale: 0.9, transition: { duration: 0.2 } }}
            className="absolute bottom-2 left-2 right-2 bg-zinc-900 border border-zinc-800/80 text-white rounded-xl py-2 px-3 flex items-center gap-2.5 shadow-lg"
          >
            <div className="w-5 h-5 rounded-full bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <WarningOctagon size={12} />
            </div>
            <div className="flex-1 text-[9px] text-left">
              <p className="font-semibold text-zinc-100">Cross-tenant query blocked</p>
              <p className="text-zinc-400 font-mono">Denied SELECT to workspace_metadata</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
