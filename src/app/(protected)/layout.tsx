import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/studio/app-shell";
// Never cache authenticated user-specific UI or build-time auth fallback pages.
export const dynamic = "force-dynamic";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (
    !url ||
    !key ||
    !url.startsWith("https://") ||
    url.includes("placeholder") ||
    url.includes("your_") ||
    url.includes("your-project") ||
    key.includes("placeholder") ||
    key.includes("your_")
  )
    redirect("/login");
  const client = await createClient(),
    {
      data: { user },
      error,
    } = await client.auth.getUser();
  if (error || !user) redirect("/login");
  const rawName = user.user_metadata?.display_name;
  const displayName =
    typeof rawName === "string" && rawName.trim()
      ? rawName.trim().slice(0, 80)
      : "Learner";
  return (
    <AppShell
      user={{
        id: user.id,
        displayName,
        email: user.email ?? null,
        emailVerified: Boolean(user.email_confirmed_at),
      }}
    >
      {children}
    </AppShell>
  );
}
