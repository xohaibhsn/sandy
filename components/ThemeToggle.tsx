"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import {
  COLOR_SCHEME_COOKIE,
  type ColorSchemePreference,
  type DarkModeSetting,
} from "@/lib/theme";

type DarkModeCtxValue = {
  darkMode: DarkModeSetting;
  initialScheme: ColorSchemePreference | null;
};

const DarkModeCtx = createContext<DarkModeCtxValue>({
  darkMode: "off",
  initialScheme: null,
});

/** Layout wraps the tree so Navbar can mount ThemeToggle without prop-drilling. */
export function DarkModeProvider({
  darkMode,
  initialScheme = null,
  children,
}: {
  darkMode: DarkModeSetting;
  initialScheme?: ColorSchemePreference | null;
  children: ReactNode;
}) {
  return (
    <DarkModeCtx.Provider value={{ darkMode, initialScheme }}>{children}</DarkModeCtx.Provider>
  );
}

function writeCookie(scheme: ColorSchemePreference) {
  const maxAge = 60 * 60 * 24 * 365;
  document.cookie =
    `${COLOR_SCHEME_COOKIE}=${scheme}; Path=/; SameSite=Lax; Secure; Max-Age=${maxAge}`;
}

function readHtmlTheme(): ColorSchemePreference | null {
  const v = document.documentElement.getAttribute("data-theme");
  if (v === "light" || v === "dark") return v;
  return null;
}

function readDeviceScheme(): ColorSchemePreference {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

function effectiveScheme(fallback: ColorSchemePreference): ColorSchemePreference {
  if (typeof document === "undefined") return fallback;
  return readHtmlTheme() ?? readDeviceScheme();
}

function SunIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M21 14.5A8.5 8.5 0 1 1 9.5 3 7 7 0 0 0 21 14.5z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Header sun/moon toggle — renders only when darkMode === "auto".
 * Cookie mode: updates data-theme + sandy_color_scheme (no reload).
 * Initial scheme comes from the server (layout cookie read) — no effect setState.
 */
export default function ThemeToggle() {
  const { darkMode, initialScheme } = useContext(DarkModeCtx);
  const [scheme, setScheme] = useState<ColorSchemePreference>(initialScheme ?? "light");

  const toggle = useCallback(() => {
    if (darkMode !== "auto") return;
    const cur = effectiveScheme(scheme);
    const next: ColorSchemePreference = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    writeCookie(next);
    setScheme(next);
  }, [darkMode, scheme]);

  if (darkMode !== "auto") return null;

  const pressed = scheme === "dark";
  const label = pressed ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      className="sandy-theme-toggle"
      aria-label={label}
      aria-pressed={pressed}
      onClick={toggle}
      style={{
        width: 44,
        height: 44,
        minWidth: 44,
        minHeight: 44,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        border: "1px solid var(--line-warm)",
        borderRadius: 8,
        background: "var(--bg)",
        color: "var(--ink)",
        cursor: "pointer",
        padding: 0,
        flexShrink: 0,
      }}
    >
      <span className="sr-only">{label}</span>
      {pressed ? <SunIcon /> : <MoonIcon />}
      <style>{`
        .sandy-theme-toggle:focus-visible {
          outline: 2px solid var(--brand-ink, var(--brand));
          outline-offset: 2px;
        }
        @media (prefers-reduced-motion: reduce) {
          .sandy-theme-toggle { transition: none !important; }
        }
        .sandy-theme-toggle .sr-only {
          position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
          overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0;
        }
      `}</style>
    </button>
  );
}
