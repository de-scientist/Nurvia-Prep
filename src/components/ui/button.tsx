import * as React from "react";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:
    | "primary"
    | "secondary"
    | "amber"
    | "tertiary"
    | "outline"
    | "ghost"
    | "destructive"
    | "link";
  size?: "sm" | "md" | "lg" | "icon";
  isLoading?: boolean;
}

const baseStyles =
  "inline-flex items-center justify-center font-semibold rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none";

const variantStyles = {
  primary:
    "bg-[#0A6265] text-white hover:bg-[#084F52] shadow-xs active:translate-y-[0.5px] dark:bg-[#0A6265] dark:hover:bg-[#084F52]",
  secondary:
    "bg-[#D6E9E3]/70 text-[#193B42] border border-[#0A6265]/25 hover:bg-[#D6E9E3] shadow-xs dark:bg-teal-950/50 dark:text-teal-100 dark:border-teal-500/35 dark:hover:bg-teal-950/75",
  amber:
    "bg-[#C58B43]/15 text-[#193B42] border border-[#C58B43]/55 hover:bg-[#C58B43]/25 shadow-xs dark:bg-[#C58B43]/20 dark:text-[#F5EDE2] dark:border-[#C58B43]/65",
  tertiary:
    "bg-[#F5EDE2]/75 text-[#193B42] border border-[#C58B43]/30 hover:bg-[#F5EDE2] dark:bg-slate-800/60 dark:text-slate-100 dark:border-slate-700 dark:hover:bg-slate-800",
  outline:
    "bg-[#F1F6F4]/75 text-[#193B42] border border-[#CBD5E1] hover:bg-[#D6E9E3]/50 hover:border-[#0A6265]/40 dark:bg-slate-800/45 dark:text-slate-100 dark:border-slate-700 dark:hover:bg-slate-800",
  ghost:
    "text-foreground hover:bg-[#F1F6F4] hover:text-[#0A6265] dark:hover:bg-surface-muted dark:hover:text-teal-300",
  destructive:
    "bg-rose-50 text-rose-800 border border-rose-300 hover:bg-rose-100 shadow-xs focus-visible:ring-rose-700 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800 dark:hover:bg-rose-950/80",
  link: "text-[#0A6265] dark:text-teal-300 underline-offset-4 hover:underline p-0 h-auto font-medium",
};

const sizeStyles = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-10 px-4 text-sm gap-2",
  lg: "h-12 px-6 text-base gap-2.5",
  icon: "h-10 w-10 p-0",
};

/**
 * Returns the Button class list so non-button elements (e.g. Next.js links)
 * can share the design-system button styles without nesting interactive elements.
 */
function buttonVariants({
  variant = "primary",
  size = "md",
  className,
}: Pick<ButtonProps, "variant" | "size" | "className"> = {}) {
  return cn(baseStyles, variantStyles[variant], sizeStyles[size], className);
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      isLoading = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        aria-busy={isLoading ? "true" : undefined}
        className={buttonVariants({ variant, size, className })}
        {...props}
      >
        {isLoading && <Loader2 className="w-4 h-4 animate-spin shrink-0 motion-reduce:animate-none" />}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";

export { Button, buttonVariants };
