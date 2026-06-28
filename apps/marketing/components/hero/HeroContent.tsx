"use client";

import React from "react";
import { motion } from "framer-motion";
import { Sparkle, ArrowRight } from "@phosphor-icons/react";
import { Button } from "@imagerush/ui";
import { useMarketing } from "../../context/MarketingContext";

export function HeroContent() {
  const { assetsLoaded, openOnboarding } = useMarketing();

  return (
    <div className="max-w-4xl mx-auto text-center flex flex-col items-center gap-6 mt-12 z-10">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={assetsLoaded ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-crisp bg-white/40 dark:bg-zinc-900/30 backdrop-blur-md"
      >
        <Sparkle size={14} className="text-cyan-500 dark:text-cyan-400" aria-hidden="true" />
        <span className="text-[10px] font-mono tracking-widest text-neutral-secondary dark:text-zinc-400 uppercase">
          Introducing ImageRush 1.0
        </span>
      </motion.div>

      <motion.h1
        initial={{ opacity: 0, y: 35 }}
        animate={assetsLoaded ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.8, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        className="text-5xl md:text-8xl font-black tracking-tight text-neutral-primary dark:text-zinc-100 font-display leading-[0.95]"
      >
        Design in <br />
        <span className="text-transparent bg-clip-text bg-gradient-to-r from-neutral-primary via-neutral-secondary to-zinc-500 dark:from-zinc-100 dark:via-zinc-400 dark:to-zinc-600">
          Physical Depth.
        </span>
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: 20 }}
        animate={assetsLoaded ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.8, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="text-base md:text-xl text-neutral-secondary dark:text-zinc-400 max-w-xl"
      >
        Build high-conversion promotional assets, social media banners, and graphic templates with a real-time 3D physics rendering engine.
      </motion.p>

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={assetsLoaded ? { opacity: 1, scale: 1 } : {}}
        transition={{ duration: 0.6, delay: 0.4, type: "spring" }}
        className="flex items-center gap-4 mt-4"
      >
        <Button
          variant="primary"
          size="lg"
          onClick={openOnboarding}
          className="gap-3 rounded-full hover:shadow-neon transition-all"
        >
          <span>Enter Studio</span>
          <ArrowRight size={16} aria-hidden="true" />
        </Button>
        <a 
          href="#features"
          className="inline-flex items-center justify-center text-sm font-semibold h-12 px-6 rounded-full border border-[#1d1d20] hover:border-zinc-700 hover:bg-zinc-900/50 text-zinc-300 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
        >
          Explore Features
        </a>
      </motion.div>
    </div>
  );
}
