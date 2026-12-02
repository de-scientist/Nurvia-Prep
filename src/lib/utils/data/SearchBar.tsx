"use client";

import { ChangeEvent } from "react";
import { Search, X } from "lucide-react";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

export default function SearchBar({
  value,
  onChange,
  placeholder = "Search…",
  disabled = false,
}: SearchBarProps) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
  };

  const clearInput = () => {
    onChange("");
  };

  return (
    <div className="relative w-full max-w-md">
      <span className="absolute inset-y-0 left-2.5 flex items-center pointer-events-none text-foreground-muted">
        <Search className="w-3.5 h-3.5" aria-hidden="true" />
      </span>

      <input
        type="text"
        value={value}
        onChange={handleChange}
        disabled={disabled}
        placeholder={placeholder}
        className="h-9 w-full pl-8 pr-8 text-xs sm:text-sm rounded-lg border border-border outline-none transition bg-surface text-foreground placeholder:text-foreground-muted shadow-2xs focus:border-brand-teal focus:ring-2 focus:ring-brand-teal/20 disabled:opacity-50 disabled:cursor-not-allowed"
      />

      {value && !disabled && (
        <button
          type="button"
          onClick={clearInput}
          aria-label="Clear search"
          className="absolute inset-y-0 right-1.5 flex items-center justify-center h-6 w-6 my-auto rounded-md text-foreground-muted hover:bg-surface-muted hover:text-foreground transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
