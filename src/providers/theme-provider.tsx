import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";

const storageKey = "richtime-theme";
const systemColorScheme = "(prefers-color-scheme: dark)";
const themePreferences = ["light", "dark", "system"] as const;

type ThemePreference = (typeof themePreferences)[number];
type ThemeContextValue = {
  preference: ThemePreference;
  setPreference: (value: string) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function parsePreference(value: string | undefined) {
  return themePreferences.find((preference) => preference === value);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState(
    () =>
      parsePreference(document.documentElement.dataset.themePreference) ??
      "system",
  );

  useLayoutEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia(systemColorScheme);

    function applyTheme() {
      const isDark =
        preference === "dark" || (preference === "system" && media.matches);
      root.classList.toggle("dark", isDark);
      root.dataset.themePreference = preference;
      root.style.colorScheme = isDark ? "dark" : "light";
    }

    applyTheme();
    if (preference === "system") {
      media.addEventListener("change", applyTheme);
      return () => media.removeEventListener("change", applyTheme);
    }
  }, [preference]);

  function updatePreference(value: string) {
    const nextPreference = parsePreference(value);
    if (!nextPreference) return;

    setPreference(nextPreference);
    try {
      localStorage.setItem(storageKey, nextPreference);
    } catch {
      // The current page still uses the selected theme.
    }
  }

  return (
    <ThemeContext.Provider
      value={{ preference, setPreference: updatePreference }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme requires ThemeProvider");
  return context;
}
