import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, error = false, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 sm:h-10 w-full rounded-md border bg-surface px-3.5 py-2 text-base sm:text-sm text-foreground placeholder:text-foreground-muted shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal focus-visible:border-transparent disabled:cursor-not-allowed disabled:opacity-50 dark:bg-surface dark:text-slate-100",
          error
            ? "border-semantic-error focus-visible:ring-semantic-error"
            : "border-border",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
