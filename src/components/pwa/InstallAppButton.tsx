"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePwaInstall } from "./PwaInstallProvider";
import { cn } from "@/lib/utils";

export function InstallAppButton({ className }: { className?: string }) {
  const { isInstalled, promptInstall } = usePwaInstall();

  if (isInstalled) {
    return null;
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      data-testid="homepage-install-app-btn"
      onClick={() => void promptInstall()}
      className={cn(
        "h-9 gap-1.5 rounded-full border-brand-teal/35 bg-surface/90 px-4 text-xs font-semibold text-brand-tealDark hover:bg-brand-teal/10 hover:border-brand-teal/60 dark:text-teal-200",
        className
      )}
    >
      <Download className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Install App</span>
    </Button>
  );
}
