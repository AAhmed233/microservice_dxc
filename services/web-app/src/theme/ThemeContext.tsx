import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type ThemeMode = "light" | "dark";
export type ThemeAccent = "violet" | "emerald" | "sunset" | "ocean";

const MODE_KEY = "banking_theme_mode";
const ACCENT_KEY = "banking_theme_accent";

interface ThemeContextValue {
  mode: ThemeMode;
  accent: ThemeAccent;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: ThemeAccent) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function getInitialMode(): ThemeMode {
  const stored = localStorage.getItem(MODE_KEY);
  return stored === "dark" ? "dark" : "light";
}

function getInitialAccent(): ThemeAccent {
  const stored = localStorage.getItem(ACCENT_KEY);
  if (stored === "emerald" || stored === "sunset" || stored === "ocean") return stored;
  return "violet";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(getInitialMode);
  const [accent, setAccentState] = useState<ThemeAccent>(getInitialAccent);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", mode);
  }, [mode]);

  useEffect(() => {
    document.documentElement.setAttribute("data-accent", accent);
  }, [accent]);

  function setMode(next: ThemeMode) {
    localStorage.setItem(MODE_KEY, next);
    setModeState(next);
  }

  function setAccent(next: ThemeAccent) {
    localStorage.setItem(ACCENT_KEY, next);
    setAccentState(next);
  }

  return (
    <ThemeContext.Provider value={{ mode, accent, setMode, setAccent }}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
