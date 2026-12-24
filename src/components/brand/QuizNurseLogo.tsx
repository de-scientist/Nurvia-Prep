"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export const QUIZNURSE_BRAND_ASSETS = {
  masterLogo: "/logo/new-logo.jpg",
  logoFull: "/brand/quiznurse/quiznurse-logo-horizontal.svg",
  logoTransparent: "/brand/quiznurse/quiznurse-logo-horizontal.svg",
  logoLightBg: "/brand/quiznurse/quiznurse-logo-light.svg",
  logoDarkBg: "/brand/quiznurse/quiznurse-logo-dark.svg",
  logoHorizontal: "/brand/quiznurse/quiznurse-logo-horizontal.svg",
  logoStacked: "/brand/quiznurse/quiznurse-logo-stacked.svg",
  logoCompact: "/brand/quiznurse/quiznurse-logo-horizontal.svg",
  logoWordmark: "/brand/quiznurse/quiznurse-wordmark.svg",
  logoWhite: "/brand/quiznurse/quiznurse-logo-white.svg",
  logoMonochrome: "/brand/quiznurse/quiznurse-logo-monochrome.svg",
  logoMonochromeDark: "/brand/quiznurse/quiznurse-logo-monochrome-dark.svg",
  logoMonochromeLight: "/brand/quiznurse/quiznurse-logo-white.svg",
  symbolPng: "/brand/quiznurse/quiznurse-logo-symbol.png",
  smallIconPng: "/brand/quiznurse/favicon-48x48.png",
  symbolSvg: "/brand/quiznurse/quiznurse-logo-symbol.svg",
  appIconPng: "/brand/quiznurse/icon-192.png",
  faviconSvg: "/brand/quiznurse/favicon.svg",
  appleTouchIcon: "/brand/quiznurse/apple-touch-icon.png",
  ogImage: "/brand/quiznurse/quiznurse-og-image.png",
} as const;

export interface QuizNurseLogoProps {
  variant?: "full" | "compact" | "symbol" | "stacked" | "icon" | "wordmark";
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
  size = 44,
  className = "",
  inverted = false,
  variant = "symbol",
  decorative = true,
  alt = "QuizNurse",
  priority = false,
}: QuizNurseSymbolProps) {
  const src =
    variant === "icon"
      ? QUIZNURSE_BRAND_ASSETS.appIconPng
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
        variant === "icon" ? "rounded-xl shadow-xs" : "",
        variant === "symbol" && inverted ? "brightness-110" : "",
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
    sm: { symbol: 36, icon: 40, lockupH: 34, lockupW: 150, sub: "text-[10px]" },
    md: { symbol: 44, icon: 48, lockupH: 40, lockupW: 176, sub: "text-[11px]" },
    lg: { symbol: 56, icon: 60, lockupH: 52, lockupW: 228, sub: "text-xs" },
    xl: { symbol: 68, icon: 76, lockupH: 64, lockupW: 280, sub: "text-sm" },
  };

  const { symbol: symbolSize, icon: iconSize, lockupH, lockupW, sub: subSize } = sizeMap[size];

  if (variant === "symbol" || variant === "icon") {
    const resolvedSize = variant === "icon" ? iconSize : symbolSize;
    const standalone = (
      <span className={cn("inline-flex items-center select-none", className)}>
        <QuizNurseSymbol
          size={resolvedSize}
          inverted={inverted}
          variant={variant}
          decorative={false}
          alt={alt}
        />
      </span>
    );

    if (withLink) {
      return (
        <Link
          href={href}
          className="group inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#245558] dark:focus-visible:ring-teal-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0F172A] rounded-lg"
        >
          {standalone}
        </Link>
      );
    }
    return standalone;
  }

  const resolvedH =
    variant === "compact"
      ? Math.round(lockupH * 0.88)
      : variant === "stacked"
      ? Math.round(lockupH * 1.55)
      : lockupH;
  const resolvedW =
    variant === "compact"
      ? Math.round(lockupW * 0.88)
      : variant === "stacked"
      ? Math.round(resolvedH * (220 / 152))
      : lockupW;

  const lightSrc =
    variant === "wordmark"
      ? QUIZNURSE_BRAND_ASSETS.logoWordmark
      : variant === "stacked"
      ? QUIZNURSE_BRAND_ASSETS.logoStacked
      : QUIZNURSE_BRAND_ASSETS.logoHorizontal;

  const darkSrc =
    variant === "wordmark"
      ? QUIZNURSE_BRAND_ASSETS.logoWhite
      : QUIZNURSE_BRAND_ASSETS.logoDarkBg;

  const content = (
    <div
      className={cn(
        "inline-flex flex-col select-none",
        variant === "stacked" ? "items-center text-center" : "items-start",
        className
      )}
    >
      {inverted ? (
        <Image
          src={darkSrc}
          alt={alt}
          width={resolvedW}
          height={resolvedH}
          unoptimized
          draggable={false}
          style={{ height: `${resolvedH}px`, width: "auto" }}
          className="object-contain transition-transform group-hover:scale-[1.02]"
        />
      ) : (
        <>
          <Image
            src={lightSrc}
            alt={alt}
            width={resolvedW}
            height={resolvedH}
            unoptimized
            draggable={false}
            style={{ height: `${resolvedH}px`, width: "auto" }}
            className="object-contain dark:hidden transition-transform group-hover:scale-[1.02]"
          />
          <Image
            src={darkSrc}
            alt={alt}
            width={resolvedW}
            height={resolvedH}
            unoptimized
            draggable={false}
            style={{ height: `${resolvedH}px`, width: "auto" }}
            className="hidden dark:block object-contain transition-transform group-hover:scale-[1.02]"
          />
        </>
      )}

      {Boolean(subtitle) && (variant === "full" || variant === "stacked") && (
        <span
          className={cn(
            "hidden min-[400px]:inline-block font-semibold tracking-wider uppercase mt-1 transition-colors whitespace-nowrap",
            subSize,
            inverted ? "text-slate-200" : "text-slate-500 dark:text-slate-400"
          )}
        >
          {subtitle}
        </span>
      )}
    </div>
  );

  if (withLink) {
    return (
      <Link
        href={href}
        className="group inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265] dark:focus-visible:ring-teal-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0F172A] rounded-lg"
      >
        {content}
      </Link>
    );
  }

  return content;
}
