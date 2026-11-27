import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

// Every color resolves to a semantic CSS variable (RGB channels) defined in
// src/index.css for light and dark themes. See docs/DESIGN_SYSTEM.md.
const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  // Tone classes are composed at runtime (`badge-${tone}`), so keep them.
  safelist: ["badge-neutral", "badge-accent", "badge-success", "badge-warning", "badge-danger", "badge-info"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)"],
        serif: ["var(--font-serif)"],
        mono: ["var(--font-mono)"],
      },
      colors: {
        canvas: token("canvas"),
        surface: {
          DEFAULT: token("surface"),
          muted: token("surface-muted"),
          hover: token("surface-hover"),
        },
        line: {
          DEFAULT: token("border"),
          control: token("border-control"),
        },
        ink: {
          DEFAULT: token("text"),
          secondary: token("text-secondary"),
          muted: token("text-muted"),
        },
        accent: {
          DEFAULT: token("accent"),
          foreground: token("accent-foreground"),
          soft: token("accent-soft"),
        },
        focus: token("focus"),
        success: { DEFAULT: token("success"), soft: token("success-soft") },
        warning: { DEFAULT: token("warning"), soft: token("warning-soft") },
        danger: { DEFAULT: token("danger"), soft: token("danger-soft") },
        info: { DEFAULT: token("info"), soft: token("info-soft") },
        highlight: token("highlight"),
        edge: token("graph-edge"),
        // Compatibility names used by the shadcn button primitive.
        border: token("border"),
        input: token("border-control"),
        ring: token("focus"),
        background: token("canvas"),
        foreground: token("text"),
        primary: { DEFAULT: token("accent"), foreground: token("accent-foreground") },
        destructive: { DEFAULT: token("danger"), foreground: token("accent-foreground") },
      },
      borderRadius: {
        sm: "6px",
        DEFAULT: "8px",
        md: "8px",
        lg: "12px",
        xl: "14px",
      },
      boxShadow: {
        overlay: "0 8px 24px rgb(0 0 0 / var(--shadow-strength))",
        lift: "0 1px 2px rgb(0 0 0 / calc(var(--shadow-strength) * .6))",
      },
      fontSize: {
        meta: ["12px", { lineHeight: "1.5" }],
        toolbar: ["13px", { lineHeight: "1.4" }],
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      maxWidth: {
        measure: "68ch",
      },
    },
  },
  plugins: [typography],
} satisfies Config;
