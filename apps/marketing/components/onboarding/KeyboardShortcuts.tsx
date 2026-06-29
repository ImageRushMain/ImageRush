"use client";

import React from "react";
import { Card } from "@imagerush/ui";

interface ShortcutRule {
  keys: string[];
  description: string;
}

export function KeyboardShortcuts() {
  const shortcutList: ShortcutRule[] = [
    { keys: ["V"], description: "Pointer tool / Select element layer" },
    { keys: ["T"], description: "Text tool / Create custom input block" },
    { keys: ["R"], description: "Rectangle tool / Draw background panel" },
    { keys: ["⌘", "Z"], description: "Undo last layout action" },
    { keys: ["⌥", "Drag"], description: "Duplicate selected vector layer" }
  ];

  return (
    <Card hoverGlow className="p-8 w-full max-w-lg bg-[#111113] border border-[#1d1d20] rounded-[2rem]">
      <div className="flex flex-col gap-6">
        <div>
          <h3 className="text-xl font-semibold text-[#f5f5f5] tracking-tight">Studio Keyboard Shortcuts</h3>
          <p className="text-sm text-[#a1a1aa] mt-1">Accelerate editing speed using standard keyboard map inputs.</p>
        </div>
        
        <ul className="flex flex-col gap-3">
          {shortcutList.map((item, idx) => (
            <li key={idx} className="flex justify-between items-center py-2 border-b border-[#1d1d20] last:border-0">
              <span className="text-sm text-[#f5f5f5] font-medium">{item.description}</span>
              <div className="flex gap-1.5">
                {item.keys.map((key, kIdx) => (
                  <kbd 
                    key={kIdx} 
                    aria-label={key === "⌘" ? "Command" : key === "⌥" ? "Option" : key}
                    className="px-2.5 py-1 text-xs font-mono bg-[#09090b] text-[#f5f5f5] rounded-md border border-[#1d1d20] shadow-sm animate-pulse-glow"
                  >
                    {key}
                  </kbd>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
