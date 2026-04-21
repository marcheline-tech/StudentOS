// Shared locale-aware date/time formatters.
// Pass the active i18next language code (e.g. "en", "es", "fr", "de").
// Falls back gracefully to the browser locale when undefined.

const LOCALE_MAP: Record<string, string> = {
  en: "en-GB",
  es: "es-ES",
  fr: "fr-FR",
  de: "de-DE",
};

export const resolveLocale = (lang?: string): string | undefined => {
  if (!lang) return undefined;
  const base = lang.toLowerCase().split("-")[0];
  return LOCALE_MAP[base] ?? lang;
};

export const formatTime = (iso: string, lang?: string): string =>
  new Date(iso).toLocaleTimeString(resolveLocale(lang), {
    hour: "numeric",
    minute: "2-digit",
  });

export const formatShortDate = (iso: string, lang?: string): string =>
  new Date(iso).toLocaleDateString(resolveLocale(lang), {
    month: "short",
    day: "numeric",
  });

export const formatWeekdayShort = (iso: string, lang?: string): string =>
  new Date(iso).toLocaleDateString(resolveLocale(lang), {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
