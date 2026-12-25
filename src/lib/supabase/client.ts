import { createBrowserClient } from "@supabase/ssr";

export function isBrowserAuthConfigured() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      key &&
      url.startsWith("https://") &&
      !url.includes("placeholder") &&
      !url.includes("your-project") &&
      !url.includes("your_") &&
      !key.includes("placeholder") &&
      !key.includes("your_"),
  );
}
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!isBrowserAuthConfigured() || !url || !key)
    throw new Error("Authentication is not configured");
  return createBrowserClient(url, key);
}
