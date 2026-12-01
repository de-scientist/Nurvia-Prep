"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export const QUIZNURSE_BRAND_ASSETS = {
  monogramSvg: "/brand/quiznurse-qn-monogram.svg",
  monogramPng: "/brand/quiznurse-qn-monogram.png",
  symbolSvg: "/brand/quiznurse-symbol.svg",
  appIconSvg: "/brand/quiznurse-app-icon.svg",
  logoLightSvg: "/brand/quiznurse-logo-light.svg",
  logoDarkSvg: "/brand/quiznurse-logo-dark.svg",
  logoStackedSvg: "/brand/quiznurse-logo-stacked.svg",
  faviconSvg: "/brand/favicon.svg",
} as const;

export interface QuizNurseLogoProps {
  variant?: "full" | "compact" | "symbol" | "stacked" | "icon";
  size?: "sm" | "md" | "lg" | "xl";
  withLink?: boolean;
  href?: string;
  className?: string;
  inverted?: boolean;
  subtitle?: string;
  alt?: string;
}

export interface QuizNurseSymbolProps {
  size?: number;
  className?: string;
  inverted?: boolean;
  variant?: "symbol" | "icon";
  decorative?: boolean;
  alt?: string;
  priority?: boolean;
}

export function QuizNurseSymbol({
  size = 36,
  className = "",
  inverted = false,
  variant = "symbol",
  decorative = true,
  alt = "QuizNurse",
  priority = false,
}: QuizNurseSymbolProps) {
  const src =
    variant === "icon"
      ? QUIZNURSE_BRAND_ASSETS.appIconSvg
      : QUIZNURSE_BRAND_ASSETS.symbolSvg;

  return (
    <Image
      src={src}
      alt={decorative ? "" : alt}
      aria-hidden={decorative ? true : undefined}
      width={size}
      height={size}
      unoptimized
      priority={priority}
      draggable={false}
      className={cn(
        "shrink-0 aspect-square object-contain transition-transform group-hover:scale-105",
        variant === "icon" ? "rounded-lg shadow-xs" : "rounded-[4px]",
        inverted
          ? "ring-1 ring-white/20"
          : "ring-1 ring-black/5 dark:ring-white/15",
        className
      )}
    />
  );
}

export function QuizNurseLogo({
  variant = "full",
  size = "md",
  withLink = true,
  href = "/",
  className,
  inverted = false,
  subtitle,
  alt = "QuizNurse",
}: QuizNurseLogoProps) {
  const sizeMap = {
    sm: { symbol: 24, icon: 28, text: "text-base sm:text-lg", sub: "text-[8px]" },
    md: { symbol: 32, icon: 36, text: "text-lg sm:text-xl md:text-2xl", sub: "text-[9px]" },
    lg: { symbol: 40, icon: 48, text: "text-2xl sm:text-3xl", sub: "text-xs" },
    xl: { symbol: 52, icon: 64, text: "text-3xl sm:text-4xl", sub: "text-sm" },
  };

  const { symbol: symbolSize, icon: iconSize, text: textSize, sub: subSize } = sizeMap[size];

  if (variant === "stacked") {
    const stackedSymbolSize = Math.round(symbolSize * 1.3);
    const stackedContent = (
      <div className={cn("inline-flex flex-col items-center text-center select-none", className)}>
        <QuizNurseSymbol size={stackedSymbolSize} inverted={inverted} decorative={true} />
        <div className="mt-2 flex flex-col items-center leading-none">
          <span className={cn("font-brand font-extrabold tracking-tight", textSize)}>
            <span className={inverted ? "text-white" : "text-[#193B42] dark:text-white"}>Quiz</span>
            <span className={inverted ? "text-teal-300" : "text-[#0A6265] dark:text-teal-400"}>Nurse</span>
          </span>
          {Boolean(subtitle) && (
            <span
              className={cn(
                "font-semibold tracking-wider uppercase mt-1",
                subSize,
                inverted ? "text-slate-300" : "text-slate-500 dark:text-slate-400"
              )}
            >
              {subtitle}
            </span>
          )}
        </div>
      </div>
    );

    if (withLink) {
      return (
        <Link
          href={href}
          className="group inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] rounded-lg"
        >
          {stackedContent}
        </Link>
      );
    }
    return stackedContent;
  }

  const isStandalone = variant === "symbol" || variant === "icon";
  const resolvedSize = variant === "icon" ? iconSize : symbolSize;

  const content = (
    <div className={cn("inline-flex items-center gap-2 sm:gap-2.5 select-none", className)}>
      <QuizNurseSymbol
        size={resolvedSize}
        inverted={inverted}
        variant={variant === "icon" ? "icon" : "symbol"}
        decorative={!isStandalone}
        alt={alt}
      />

      {!isStandalone && (
        <div className="flex flex-col justify-center leading-none">
          <span className={cn("font-brand font-extrabold tracking-tight transition-colors", textSize)}>
            <span className={inverted ? "text-white" : "text-[#193B42] dark:text-white"}>Quiz</span>
            <span className={inverted ? "text-teal-300" : "text-[#0A6265] dark:text-teal-400"}>Nurse</span>
          </span>
          {Boolean(subtitle) && variant === "full" && (
            <span
              className={cn(
                "hidden min-[400px]:inline-block font-semibold tracking-wider uppercase mt-1 transition-colors whitespace-nowrap",
                subSize,
                inverted ? "text-slate-300" : "text-slate-500 dark:text-slate-400"
              )}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (withLink) {
    return (
      <Link
        href={href}
        className="group inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] rounded-lg"
      >
        {content}
      </Link>
    );
  }

  return content;
}
