import { useEffect } from "react";

/**
 * Forces the document into light mode while the calling component is mounted.
 * Used on public marketing/legal pages so the landing experience always
 * renders in the polished light theme, regardless of the visitor's saved
 * preference. Once they unmount (e.g. navigate into the authenticated app),
 * their original theme choice is restored.
 */
export const useForceLightMode = () => {
  useEffect(() => {
    const root = document.documentElement;
    const hadDark = root.classList.contains("dark");
    const prevColorScheme = root.style.colorScheme;
    root.classList.remove("dark");
    root.style.colorScheme = "light";
    return () => {
      if (hadDark) root.classList.add("dark");
      root.style.colorScheme = prevColorScheme;
    };
  }, []);
};
