import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      fontFamily: {
        sans: ["Geist", "system-ui", "sans-serif"],
        display: ["Outfit", "Geist", "system-ui", "sans-serif"],
      },
      colors: {
        // Charte 2027 : les familles chaudes et vertes de Tailwind sont ramenées à la palette MedSquare
        amber: { 50: "#FDF6EE", 100: "#FBE7D3", 200: "#F5D3B0", 300: "#EDB984", 400: "#E19A57", 500: "#C97A35", 600: "#A85F22", 700: "#7A3E0A", 800: "#5F3008", 900: "#452306", 950: "#2C1604" },
        orange: { 50: "#FDF6EE", 100: "#FBE7D3", 200: "#F5D3B0", 300: "#EDB984", 400: "#E19A57", 500: "#C97A35", 600: "#A85F22", 700: "#7A3E0A", 800: "#5F3008", 900: "#452306", 950: "#2C1604" },
        yellow: { 50: "#FDF6EE", 100: "#FBE7D3", 200: "#F5D3B0", 300: "#EDB984", 400: "#E19A57", 500: "#C97A35", 600: "#A85F22", 700: "#7A3E0A", 800: "#5F3008", 900: "#452306", 950: "#2C1604" },
        emerald: { 50: "#EEF6F1", 100: "#DCE8E0", 200: "#BFE6CF", 300: "#9FD9B9", 400: "#7FD6A8", 500: "#3F9C72", 600: "#1F7A55", 700: "#0F5E41", 800: "#084734", 900: "#052E21", 950: "#031C14" },
        green: { 50: "#EEF6F1", 100: "#DCE8E0", 200: "#BFE6CF", 300: "#9FD9B9", 400: "#7FD6A8", 500: "#3F9C72", 600: "#1F7A55", 700: "#0F5E41", 800: "#084734", 900: "#052E21", 950: "#031C14" },
        violet: { 50: "#EEF6F1", 100: "#DCE8E0", 200: "#BFE6CF", 300: "#9FD9B9", 400: "#7FD6A8", 500: "#3F9C72", 600: "#1F7A55", 700: "#0F5E41", 800: "#084734", 900: "#052E21", 950: "#031C14" },
        purple: { 50: "#EEF6F1", 100: "#DCE8E0", 200: "#BFE6CF", 300: "#9FD9B9", 400: "#7FD6A8", 500: "#3F9C72", 600: "#1F7A55", 700: "#0F5E41", 800: "#084734", 900: "#052E21", 950: "#031C14" },
        indigo: { 50: "#EEF6F1", 100: "#DCE8E0", 200: "#BFE6CF", 300: "#9FD9B9", 400: "#7FD6A8", 500: "#3F9C72", 600: "#1F7A55", 700: "#0F5E41", 800: "#084734", 900: "#052E21", 950: "#031C14" },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        warning: {
          DEFAULT: "hsl(var(--warning))",
          foreground: "hsl(var(--warning-foreground))",
        },
        success: {
          DEFAULT: "hsl(var(--success))",
          foreground: "hsl(var(--success-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        warm: "hsl(var(--warm))",
        sage: "hsl(var(--sage))",
        "sage-dark": "hsl(var(--sage-dark))",
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "fade-in-up": {
          from: { opacity: "0", transform: "translateY(30px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in-up": "fade-in-up 0.6s ease-out forwards",
      },
    },
  },
  plugins: [
    require("tailwindcss-animate"),
    // Formes de zone des widgets Balooh (voir src/lib/zone.ts)
    ({ addVariant }: { addVariant: (n: string, s: string) => void }) => {
      addVariant("tall", '[data-shape="tall"] &');
      addVariant("sq", '[data-shape="sq"] &');
      addVariant("ban", '[data-shape="ban"] &');
    },
  ],
} satisfies Config;
