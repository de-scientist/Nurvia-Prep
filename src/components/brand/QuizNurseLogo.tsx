"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export const QUIZNURSE_BRAND_ASSETS = {
  masterLogo: "/logo/new-logo.jpg",
  logoFull: "/logo/quiznurse-primary.png",
  logoTransparent: "/logo/quiznurse-primary-transparent.png",
  logoLightBg: "/logo/quiznurse-light.png",
  logoDarkBg: "/logo/quiznurse-dark.png",
  logoHorizontal: "/logo/quiznurse-horizontal.png",
  logoStacked: "/logo/quiznurse-stacked.png",
  logoCompact: "/logo/quiznurse-compact.png",
  logoMonochromeDark: "/logo/quiznurse-monochrome-dark.png",
  logoMonochromeLight: "/logo/quiznurse-monochrome-light.png",
  symbolPng: "/logo/quiznurse-symbol.png",
  smallIconPng: "/logo/quiznurse-small.png",
  symbolSvg: "/logo/favicon.svg",
  appIconPng: "/logo/icon-192.png",
  faviconSvg: "/logo/favicon.svg",
  appleTouchIcon: "/logo/apple-touch-icon.png",
  ogImage: "/social/quiznurse-og-image.png",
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
      : QUIZNURSE_BRAND_ASSETS.symbolPng;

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
        variant === "icon" ? "rounded-xl shadow-xs" : "rounded-full",
        variant === "symbol" &&
          (inverted
            ? "bg-[#FBF9F4] p-1 ring-1 ring-[#C79C5E]/40 shadow-xs"
            : "dark:bg-[#FBF9F4] dark:p-1 dark:ring-1 dark:ring-[#C79C5E]/40 dark:shadow-xs"),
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
    sm: { symbol: 40, icon: 42, lockupH: 38, lockupW: 124, sub: "text-[10px]" },
    md: { symbol: 48, icon: 50, lockupH: 44, lockupW: 144, sub: "text-[11px]" },
    lg: { symbol: 60, icon: 64, lockupH: 58, lockupW: 189, sub: "text-xs" },
    xl: { symbol: 72, icon: 80, lockupH: 72, lockupW: 235, sub: "text-sm" },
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
      ? Math.round(lockupH * 0.85)
      : variant === "stacked"
      ? Math.round(lockupH * 1.45)
      : lockupH;
  const resolvedW =
    variant === "compact"
      ? Math.round(lockupW * 0.85)
      : variant === "stacked"
      ? resolvedH
      : lockupW;

  const lightSrc =
    variant === "compact"
      ? QUIZNURSE_BRAND_ASSETS.logoCompact
      : variant === "stacked"
      ? QUIZNURSE_BRAND_ASSETS.logoStacked
      : QUIZNURSE_BRAND_ASSETS.logoHorizontal;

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
          src={QUIZNURSE_BRAND_ASSETS.logoDarkBg}
          alt={alt}
          width={Math.round(resolvedW * 1.04)}
          height={Math.round(resolvedH * 1.13)}
          unoptimized
          draggable={false}
          style={{ height: `${resolvedH}px`, width: "auto" }}
          className="object-contain rounded-lg ring-1 ring-teal-300/35 shadow-xs transition-transform group-hover:scale-[1.02]"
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
            src={QUIZNURSE_BRAND_ASSETS.logoDarkBg}
            alt={alt}
            width={Math.round(resolvedW * 1.04)}
            height={Math.round(resolvedH * 1.13)}
            unoptimized
            draggable={false}
            style={{ height: `${resolvedH}px`, width: "auto" }}
            className="hidden dark:block object-contain rounded-lg dark:ring-1 dark:ring-teal-300/35 dark:shadow-xs transition-transform group-hover:scale-[1.02]"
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
