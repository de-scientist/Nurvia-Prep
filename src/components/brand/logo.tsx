"use client";

import * as React from "react";
import { QuizNurseLogo, QuizNurseLogoProps } from "./QuizNurseLogo";

export type LogoProps = QuizNurseLogoProps;

export function Logo(props: LogoProps) {
  return <QuizNurseLogo {...props} />;
}

export {
  QUIZNURSE_BRAND_ASSETS,
  QuizNurseLogo,
  QuizNurseSymbol,
  type QuizNurseLogoProps,
  type QuizNurseSymbolProps,
} from "./QuizNurseLogo";
