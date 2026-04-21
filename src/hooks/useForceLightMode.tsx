import { useLayoutEffect } from "react";

/**
 * Forces the document into light mode while the calling component is mounted.
 *
 * Runs synchronously before paint (useLayoutEffect) so it beats the
 * ThemeProvider's effect that would otherwise re-apply the saved dark theme,
 * and restores the original theme on unmount so the authenticated app keeps
 * the user's preference.
 */
export const useForceLightMode = () => {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const hadDark = root.classList.contains("dark");
    const prevColorScheme = root.style.colorScheme;

    const apply = () => {
      root.classList.remove("dark");
      root.style.colorScheme = "light";
    };
    apply();

    // ThemeProvider re-applies the saved mode in its own effect, which fires
    // after ours on first mount. Re-assert on the next frame to win that race.
    const raf = requestAnimationFrame(apply);

    // Also guard against any later mutation that re-adds `dark` while we're
    // on a public page (e.g. system preference change firing the listener).
    const observer = new MutationObserver(() => {
      if (root.classList.contains("dark")) apply();
    });
    observer.observe(root, { attributes: true, attributeFilter: ["class", "style"] });

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      if (hadDark) root.classList.add("dark");
      root.style.colorScheme = prevColorScheme;
    };
  }, []);
};
