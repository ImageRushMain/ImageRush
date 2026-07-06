import * as React from "react";
import { clsx } from "clsx";
import { type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverGlow?: boolean;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, hoverGlow = false, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "rounded-lg border border-dark-800 bg-dark-900 text-dark-50 shadow-sm transition-all duration-300",
          {
            "hover:border-brand-500 hover:shadow-neon": hoverGlow,
          },
          className
        )}
        {...props}
      />
    );
  }
);
Card.displayName = "Card";
