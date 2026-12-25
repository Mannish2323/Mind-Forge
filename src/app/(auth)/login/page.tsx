import { AuthForm } from "@/components/studio/auth-form";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { error } = await searchParams;
  return (
    <AuthForm
      mode="login"
      callbackError={
        error === "auth_callback_failed" || error === "auth_unavailable"
      }
    />
  );
}
