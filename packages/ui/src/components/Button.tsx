import * as React from "react";
import { clsx } from "clsx";
import { type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "neon" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => {
    return (
      <button
        className={cn(
          "inline-flex items-center justify-center rounded-md font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
          {
            "bg-brand-600 text-white hover:bg-brand-700 shadow-neon": variant === "primary",
            "bg-dark-800 text-dark-100 hover:bg-dark-700 border border-dark-700": variant === "secondary",
            "bg-transparent text-neon-cyan border border-neon-cyan hover:bg-neon-cyan hover:text-dark-950 shadow-neon-cyan": variant === "neon",
            "bg-red-600 text-white hover:bg-red-700": variant === "danger",
            "bg-transparent hover:bg-dark-800 text-dark-400 hover:text-dark-100": variant === "ghost",
          },
          {
            "h-9 px-3 text-xs": size === "sm",
            "h-10 px-4 text-sm": size === "md",
            "h-11 px-8 text-base": size === "lg",
          },
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
