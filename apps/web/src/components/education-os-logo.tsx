"use client";

import * as React from "react";

export interface EducationOSLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<EducationOSLogoProps["size"]>, string> = {
  sm: "text-[21px]",
  md: "text-[25px]",
  lg: "text-[25px] sm:text-[30px]",
};

export function EducationOSLogo({ size = "md", className = "" }: EducationOSLogoProps) {
  return (
    <span
      aria-label="EducationOS"
      className={`edu-logo-wordmark inline-flex select-none items-baseline leading-none ${SIZE_CLASSES[size]} ${className}`}
    >
      <span className="edu-logo-base">Education</span>
      <span className="edu-logo-os">OS</span>
    </span>
  );
}
