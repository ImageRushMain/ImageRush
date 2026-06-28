"use client";

import React from "react";
import { Button, ButtonProps } from "@imagerush/ui";
import { useMarketing } from "../../context/MarketingContext";

export function OnboardingButton({ children, ...props }: ButtonProps) {
  const { openOnboarding } = useMarketing();
  return (
    <Button {...props} onClick={openOnboarding} aria-haspopup="dialog">
      {children}
    </Button>
  );
}
