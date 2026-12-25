"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Mail } from "lucide-react";
import { createClient, isBrowserAuthConfigured } from "@/lib/supabase/client";

type Mode = "login" | "signup" | "forgot" | "reset";
const labels = {
  login: {
    title: "Welcome back.",
    description: "Sign in to open your Japanese notebook.",
    button: "Sign in",
  },
  signup: {
    title: "Your first page.",
    description:
      "Create your account to start a new Japanese learning journey.",
    button: "Create account",
  },
  forgot: {
    title: "Reset your password.",
    description: "Enter the email associated with your account.",
    button: "Send reset link",
  },
  reset: {
    title: "Choose a new password.",
    description: "Open this page from your account recovery link.",
    button: "Update password",
  },
};
class AuthUIError extends Error {}
export function AuthForm({
  mode,
  callbackError = false,
}: {
  mode: Mode;
  callbackError?: boolean;
}) {
  const router = useRouter();
  const info = labels[mode],
    configured = isBrowserAuthConfigured(),
    [pending, setPending] = useState(false),
    [show, setShow] = useState(false),
    [message, setMessage] = useState<{
      type: "error" | "success";
      text: string;
    } | null>(
      callbackError
        ? {
            type: "error",
            text: "Your sign-in link or session could not be verified. Try signing in again.",
          }
        : null,
    );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setMessage(null);
    if (!configured) {
      setMessage({
        type: "error",
        text: "Account service is not configured yet.",
      });
      return;
    }
    const form = new FormData(e.currentTarget),
      email = String(form.get("email") ?? "").trim(),
      password = String(form.get("password") ?? "");
    setPending(true);
    try {
      const client = createClient();
      if (mode === "login") {
        const { data, error } = await client.auth.signInWithPassword({
          email,
          password,
        });
        if (error || !data.session)
          throw new AuthUIError(
            "Sign-in failed. Check your credentials and email verification.",
          );
        router.replace("/dashboard");
        router.refresh();
      } else if (mode === "signup") {
        const displayName = String(form.get("displayName") ?? "").trim();
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: displayName },
            emailRedirectTo:
              window.location.origin + "/api/auth/callback?next=/dashboard",
          },
        });
        if (error)
          throw new AuthUIError(
            "Account setup could not be completed. Check your information or try signing in.",
          );
        if (data.session) {
          router.replace("/dashboard");
          router.refresh();
          return;
        }
        setMessage({
          type: "success",
          text: "If registration is available for this address, check your inbox for the confirmation link.",
        });
      } else if (mode === "forgot") {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo:
            window.location.origin + "/api/auth/callback?next=/reset-password",
        });
        if (error)
          throw new AuthUIError("Could not request a reset. Try again later.");
        setMessage({
          type: "success",
          text: "If an account exists for this address, a recovery link will be sent. Check your inbox.",
        });
      } else {
        const {
          data: { user },
          error: authError,
        } = await client.auth.getUser();
        if (authError || !user)
          throw new AuthUIError(
            "Recovery session is missing or expired. Request a new link.",
          );
        if (password !== String(form.get("confirmPassword") ?? ""))
          throw new AuthUIError("Passwords do not match.");
        const { error } = await client.auth.updateUser({ password });
        if (error)
          throw new AuthUIError(
            "Could not update password. Use a fresh recovery link or try again.",
          );
        setMessage({
          type: "success",
          text: "Password updated. You can return to your notebook.",
        });
      }
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error instanceof AuthUIError
            ? error.message
            : "Something went wrong. Try again.",
      });
    } finally {
      setPending(false);
    }
  }
  const passwordShown = mode !== "forgot";
  return (
    <>
      <div>
        <span className="eyebrow">
          {mode === "login"
            ? "おかえり · Welcome back"
            : mode === "signup"
              ? "はじめまして · Nice to meet you"
              : "ACCOUNT ACCESS"}
        </span>
        <h1>{info.title}</h1>
        <p>{info.description}</p>
      </div>
      {!configured && (
        <div className="mf-notice neutral" role="status">
          Account service is not configured in this build. Sign-in and email
          actions are unavailable.
        </div>
      )}
      {message && (
        <div
          className={`mf-notice ${message.type === "success" ? "success" : ""}`}
          role={message.type === "error" ? "alert" : "status"}
        >
          {message.text}
        </div>
      )}
      <form className="mf-auth-form" onSubmit={submit} aria-busy={pending}>
        {mode === "signup" && (
          <label className="mf-field">
            Display name
            <input
              name="displayName"
              required
              maxLength={80}
              autoComplete="name"
              placeholder="Your name"
              disabled={!configured || pending}
            />
          </label>
        )}
        {mode !== "reset" && (
          <label className="mf-field">
            Email address
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              disabled={!configured || pending}
            />
          </label>
        )}
        {passwordShown && (
          <div className="mf-field">
            <label htmlFor="password">Password</label>
            <div style={{ display: "flex", position: "relative" }}>
              <input
                id="password"
                name="password"
                type={show ? "text" : "password"}
                required
                minLength={mode === "login" ? 1 : 8}
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                placeholder="Enter password"
                style={{ paddingRight: 48 }}
                disabled={!configured || pending}
              />
              <button
                type="button"
                className="mf-button ghost"
                aria-label={show ? "Hide password" : "Show password"}
                aria-pressed={show}
                onClick={() => setShow(!show)}
                style={{
                  position: "absolute",
                  right: 4,
                  top: 3,
                  minHeight: 40,
                  padding: 9,
                }}
              >
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {mode !== "login" && <small>Use at least 8 characters.</small>}
          </div>
        )}
        {mode === "reset" && (
          <label className="mf-field">
            Confirm password
            <input
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              disabled={!configured || pending}
            />
          </label>
        )}
        {mode === "login" && (
          <Link
            href="/forgot-password"
            className="mf-text-link text-right text-xs"
          >
            Forgot password?
          </Link>
        )}
        <button
          type="submit"
          disabled={!configured || pending}
          className="mf-button primary w-full"
        >
          {pending ? "Please wait…" : info.button}
          {mode === "forgot" ? <Mail size={16} /> : <ArrowRight size={16} />}
        </button>
      </form>
      <div className="auth-alt">
        {mode === "login" ? (
          <>
            New to MindForge?{" "}
            <Link href="/signup" className="mf-text-link">
              Create an account
            </Link>
          </>
        ) : mode === "signup" ? (
          <>
            Already a learner?{" "}
            <Link href="/login" className="mf-text-link">
              Sign in
            </Link>
          </>
        ) : (
          <Link
            href={mode === "reset" ? "/dashboard" : "/login"}
            className="mf-text-link"
          >
            ← {mode === "reset" ? "Back to notebook" : "Back to sign in"}
          </Link>
        )}
      </div>
    </>
  );
}
