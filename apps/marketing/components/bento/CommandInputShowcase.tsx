"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Terminal } from "@phosphor-icons/react";

const PROMPTS = [
  "generate glossy iridescent texture",
  "compile holographic shader",
  "export 60fps glass physics",
  "initialize WebGL 2.0 context",
  "verify isolated RLS workspace"
];

export function CommandInputShowcase() {
  const [currentPromptIdx, setCurrentPromptIdx] = useState(0);
  const [typedText, setTypedText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    const fullText = PROMPTS[currentPromptIdx];
    
    if (isProcessing) {
      // Shimmer loading/processing state for 1.5 seconds
      timer = setTimeout(() => {
        setIsProcessing(false);
        setIsDeleting(true);
      }, 1500);
      return () => clearTimeout(timer);
    }

    if (isDeleting) {
      if (typedText.length === 0) {
        setIsDeleting(false);
        setCurrentPromptIdx((prev) => (prev + 1) % PROMPTS.length);
      } else {
        timer = setTimeout(() => {
          setTypedText((prev) => prev.slice(0, -1));
        }, 50);
      }
    } else {
      if (typedText === fullText) {
        // Wait 2 seconds, then trigger processing animation
        timer = setTimeout(() => {
          setIsProcessing(true);
        }, 2000);
      } else {
        timer = setTimeout(() => {
          setTypedText((prev) => fullText.slice(0, prev.length + 1));
        }, 80);
      }
    }

    return () => clearTimeout(timer);
  }, [typedText, isDeleting, currentPromptIdx, isProcessing]);

  return (
    <div className="w-full flex flex-col gap-3 font-mono bg-zinc-950/5 p-4 rounded-2xl border border-zinc-200/50 dark:bg-zinc-950/30 dark:border-zinc-800/30">
      <div className="flex justify-between items-center text-[10px] text-zinc-400">
        <div className="flex items-center gap-1.5">
          <Terminal size={12} className="text-cyan-400 animate-pulse" />
          <span>Interactive Shell</span>
        </div>
        <div className="flex gap-1">
          <span className="w-2 h-2 rounded-full bg-red-400/60" />
          <span className="w-2 h-2 rounded-full bg-yellow-400/60" />
          <span className="w-2 h-2 rounded-full bg-green-400/60" />
        </div>
      </div>

      <div className="relative min-h-[48px] bg-zinc-950 dark:bg-zinc-950 rounded-xl p-3 flex flex-col justify-center border border-zinc-800/40 overflow-hidden">
        {isProcessing && (
          <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/10 via-transparent to-cyan-500/10 w-full animate-[pulse_1s_infinite] pointer-events-none" />
        )}
        <div className="flex items-center text-xs text-zinc-100 gap-1 select-none">
          <span className="text-cyan-400 font-bold">$</span>
          <span>{typedText}</span>
          <span className="w-1.5 h-3.5 bg-cyan-400 animate-[ping_0.8s_infinite] ml-0.5" />
        </div>

        {isProcessing && (
          <motion.div 
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-[9px] text-cyan-400 mt-1.5 flex items-center gap-1.5 font-sans"
          >
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
            <span>Processing pipeline...</span>
          </motion.div>
        )}
      </div>
    </div>
  );
}
