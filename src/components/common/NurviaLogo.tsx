"use client";

import * as React from "react";
import { QuizNurseLogo, QuizNurseLogoProps } from "@/components/brand/QuizNurseLogo";

/**
 * @deprecated Legacy compatibility wrapper retained only so historical import
 * paths do not break. Use `QuizNurseLogo` from `@/components/brand/QuizNurseLogo`.
 */
export interface NurviaLogoProps extends QuizNurseLogoProps {
  label?: string;
}

/**
 * @deprecated Use `QuizNurseLogo` from `@/components/brand/QuizNurseLogo`.
 */
export function NurviaLogo({
  label: _label = "QuizNurse",
  subtitle,
  ...props
}: NurviaLogoProps) {
  return <QuizNurseLogo subtitle={subtitle} {...props} />;
}
