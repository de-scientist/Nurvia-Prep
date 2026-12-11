"use client";

import React, { useState } from "react";
import {
  INITIAL_CALCULATOR_STATE,
  handleCalculatorInput,
  type CalculatorState,
} from "@/lib/standard-calculator";
import { cn } from "@/lib/utils";

const CALC_KEYS: ReadonlyArray<ReadonlyArray<{ label: string; ariaLabel: string; keyVal: string }>> = [
  [
    { label: "CE", ariaLabel: "Clear entry", keyVal: "CE" },
    { label: "C", ariaLabel: "Clear all", keyVal: "C" },
    { label: "⌫", ariaLabel: "Backspace", keyVal: "⌫" },
    { label: "÷", ariaLabel: "Divide", keyVal: "÷" },
  ],
  [
    { label: "7", ariaLabel: "7", keyVal: "7" },
    { label: "8", ariaLabel: "8", keyVal: "8" },
    { label: "9", ariaLabel: "9", keyVal: "9" },
    { label: "×", ariaLabel: "Multiply", keyVal: "×" },
  ],
  [
    { label: "4", ariaLabel: "4", keyVal: "4" },
    { label: "5", ariaLabel: "5", keyVal: "5" },
    { label: "6", ariaLabel: "6", keyVal: "6" },
    { label: "-", ariaLabel: "Subtract", keyVal: "-" },
  ],
  [
    { label: "1", ariaLabel: "1", keyVal: "1" },
    { label: "2", ariaLabel: "2", keyVal: "2" },
    { label: "3", ariaLabel: "3", keyVal: "3" },
    { label: "+", ariaLabel: "Add", keyVal: "+" },
  ],
  [
    { label: "±", ariaLabel: "Toggle positive or negative sign", keyVal: "±" },
    { label: "0", ariaLabel: "0", keyVal: "0" },
    { label: ".", ariaLabel: "Decimal point", keyVal: "." },
    { label: "=", ariaLabel: "Equals", keyVal: "=" },
  ],
];

export function CustomMiniCalculator() {
  const [calc, setCalc] = useState<CalculatorState>(INITIAL_CALCULATOR_STATE);

  const press = (keyVal: string) => {
    setCalc((prev) => handleCalculatorInput(prev, keyVal));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const supported = new Set([
      "0", "1", "2", "3", "4", "5", "6", "7", "8", "9",
      ".", "+", "-", "*", "/", "%", "=", "Enter", "Backspace", "Delete", "Escape",
    ]);
    if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.stopPropagation();
      return;
    }
    if (!supported.has(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    press(e.key);
  };

  return (
    <div
      data-quiznurse-calculator="true"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      role="region"
      aria-label="QuizNurse Standard Calculator"
      className="space-y-2.5 outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265]/40 rounded-xl"
    >
      <div className="rounded-xl border border-[#0A6265]/25 bg-[#F1F6F4] dark:bg-[#10262B] px-3 py-2.5 text-right shadow-inner">
        <div
          data-testid="calculator-expression"
          className="min-h-[16px] text-[11px] font-mono text-[#193B42]/70 dark:text-[#D6E9E3]/70 truncate"
        >
          {calc.error ? calc.error : calc.expression || "\u00A0"}
        </div>
        <div
          data-testid="calculator-display"
          aria-live="polite"
          className={cn(
            "font-mono text-2xl font-bold tracking-tight overflow-x-auto no-scrollbar whitespace-nowrap",
            calc.error ? "text-rose-700 dark:text-rose-300" : "text-[#193B42] dark:text-[#F1F6F4]"
          )}
        >
          {calc.display}
        </div>
      </div>

      {calc.history.length > 0 && (
        <div className="rounded-lg border border-[#0A6265]/15 bg-[#F5EDE2]/60 dark:bg-[#193B42]/40 px-2.5 py-1.5 max-h-16 overflow-y-auto">
          {calc.history.map((item, idx) => (
            <div key={idx} className="text-[10px] font-mono text-[#193B42]/75 dark:text-[#D6E9E3]/75 text-right truncate">
              {item}
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          aria-label="Percentage"
          onClick={() => press("%")}
          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#C58B43]/20 hover:bg-[#C58B43]/35 text-[#193B42] dark:text-[#F5EDE2] border border-[#C58B43]/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265]"
        >
          %
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {CALC_KEYS.flat().map((btn) => {
          const isEquals = btn.keyVal === "=";
          const isOp = ["÷", "×", "-", "+"].includes(btn.keyVal);
          const isClear = btn.keyVal === "C" || btn.keyVal === "CE";
          return (
            <button
              key={btn.keyVal}
              type="button"
              aria-label={btn.ariaLabel}
              onClick={() => press(btn.keyVal)}
              className={cn(
                "min-h-[40px] sm:min-h-[38px] text-sm font-bold rounded-lg transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A6265]",
                isEquals
                  ? "bg-[#0A6265] hover:bg-[#193B42] text-white shadow-xs"
                  : isOp
                    ? "bg-[#C58B43] hover:bg-[#B07834] text-[#193B42] shadow-2xs"
                    : isClear
                      ? "bg-[#193B42] hover:bg-[#10262B] text-white"
                      : "bg-[#F1F6F4] hover:bg-[#D6E9E3] text-[#193B42] border border-[#0A6265]/15 dark:bg-[#193B42]/70 dark:hover:bg-[#193B42] dark:text-[#F1F6F4] dark:border-[#0A6265]/30"
              )}
            >
              {btn.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
