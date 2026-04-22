export type PaddleEnvironment = "live" | "sandbox";

const INVISIBLE_SECRET_CHARS = /[\u0000-\u001F\u007F-\u009F\u00A0\u200B-\u200D\u2060\uFEFF\s]+/g;

export function cleanPaddleSecret(raw: string | undefined | null): string {
  if (!raw) return "";

  let value = raw.replace(/^\uFEFF/, "").trim();
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1);
  }

  return value.replace(INVISIBLE_SECRET_CHARS, "");
}

export function getPaddleEnvironment(defaultEnv: PaddleEnvironment = "sandbox"): PaddleEnvironment {
  return cleanPaddleSecret(Deno.env.get("PADDLE_ENVIRONMENT")).toLowerCase() === "live"
    ? "live"
    : defaultEnv;
}

export function getPaddleApiBase(env: PaddleEnvironment): string {
  return env === "live" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";
}

export function maskSecret(value: string): string | null {
  if (!value) return null;
  if (value.length <= 10) return `${value.slice(0, 2)}…${value.slice(-2)}`;
  return `${value.slice(0, 8)}…${value.slice(-4)}`;
}

export function secretDiagnostics(raw: string | undefined | null) {
  const cleaned = cleanPaddleSecret(raw);
  const original = raw ?? "";

  return {
    present: cleaned.length > 0,
    cleaned_length: cleaned.length,
    changed_during_cleaning: original.length > 0 && cleaned !== original,
    masked: maskSecret(cleaned),
  };
}
