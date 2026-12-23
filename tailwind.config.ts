import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./features/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          teal: "#245558", // Primary Deep Teal — derived from new-logo.jpg
          tealSecondary: "#478684", // Secondary Teal — derived from new-logo.jpg
          tealDark: "#12353B", // Dark Teal — derived from new-logo.jpg
          gold: "#C79C5E", // Metallic Gold — derived from new-logo.jpg
          goldHighlight: "#F4DCAE", // Gold Highlight — derived from new-logo.jpg
          offwhite: "#FBF9F4", // Warm Off-White — derived from new-logo.jpg
          slate: "#12353B", // Dark Teal Slate — headings and dark surfaces
          mist: "#F1F6F4", // Eucalyptus Mist — light backgrounds
          sand: "#FBF9F4", // Warm Off-White supporting backgrounds
          sage: "#D6E9E3", // Soft Sage — secondary surfaces
          amber: "#C79C5E", // Metallic Gold alias for backward compatibility
          navy: "#12353B", // Dark Teal alias for backward compatibility
          navyDeep: "#0B2125", // Deepest teal-slate emphasis
        },
        clinical: {
          teal: "#245558",
          tealHover: "#12353B",
          slate: "#12353B",
          mist: "#F1F6F4",
          sand: "#FBF9F4",
          sage: "#D6E9E3",
          amber: "#C79C5E",
        },
        background: "var(--background)",
        foreground: {
          DEFAULT: "var(--text-primary)",
          secondary: "var(--text-secondary)",
          muted: "var(--text-muted)",
        },
        primary: {
          DEFAULT: "var(--primary)", // Deep Sea Teal
          hover: "var(--primary-hover)",
          foreground: "var(--primary-foreground)",
        },
        secondary: {
          DEFAULT: "var(--secondary-surface)", // Slate Mist
          foreground: "var(--text-primary)",
        },
        accent: {
          DEFAULT: "var(--accent)", // Warm Ochre Gold — attention/review accents
          hover: "var(--accent-hover)",
        },
        card: {
          DEFAULT: "var(--surface)",
          foreground: "var(--text-primary)",
        },
        popover: {
          DEFAULT: "var(--surface)",
          foreground: "var(--text-primary)",
        },
        muted: {
          DEFAULT: "var(--surface-muted)",
          foreground: "var(--text-muted)",
        },
        success: {
          DEFAULT: "var(--success)", // Fresh Mint Green
          foreground: "#FFFFFF",
        },
        destructive: {
          DEFAULT: "var(--error)",
          foreground: "#FFFFFF",
        },
        info: {
          DEFAULT: "var(--info)", // Deep Sea Teal (informational guidance)
          foreground: "#FFFFFF",
        },
        /* Examination-specific semantic tokens */
        exam: {
          correct: "var(--correct-answer)",
          correctSoft: "var(--correct-answer-soft)",
          incorrect: "var(--incorrect-answer)",
          incorrectSoft: "var(--incorrect-answer-soft)",
          bookmarked: "var(--bookmarked-question)",
          bookmarkedSoft: "var(--bookmarked-question-soft)",
          answered: "var(--answered-question)",
          unanswered: "var(--unanswered-question)",
          saved: "var(--answer-saved)",
          saving: "var(--answer-saving)",
          saveFailed: "var(--answer-save-failed)",
        },
        ring: {
          DEFAULT: "var(--ring)",
        },
        input: {
          DEFAULT: "var(--input)",
        },
        surface: {
          DEFAULT: "var(--surface)",
          muted: "var(--surface-muted)",
          elevated: "var(--surface-elevated)",
        },
        border: {
          DEFAULT: "var(--border)",
          strong: "var(--border-strong)",
        },
        semantic: {
          success: "var(--success)",
          warning: "var(--warning)",
          error: "var(--error)",
          info: "var(--info)",
        },
      },
      fontFamily: {
        brand: ["var(--font-brand)", "Plus Jakarta Sans", "sans-serif"],
        ui: ["var(--font-ui)", "Inter", "sans-serif"],
        sans: ["var(--font-ui)", "Inter", "sans-serif"],
      },
      borderRadius: {
        sm: "var(--radius-sm)",
        md: "var(--radius-md)",
        lg: "var(--radius-lg)",
        xl: "var(--radius-xl)",
        "2xl": "var(--radius-2xl)",
      },
      boxShadow: {
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
      },
    },
  },
  plugins: [],
};

export default config;
