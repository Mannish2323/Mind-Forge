"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CircleUserRound,
  LogOut,
  ShieldCheck,
  Settings,
  Mail,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PageHeading, Panel, Pill, SectionHeading } from "./ui";
import { useWorkspaceUser } from "./app-shell";
export function ProfilePanel() {
  const router = useRouter(),
    user = useWorkspaceUser(),
    [pending, setPending] = useState(false),
    [failure, setFailure] = useState("");
  async function signOut() {
    if (pending) return;
    setPending(true);
    setFailure("");
    try {
      const { error } = await createClient().auth.signOut({ scope: "local" });
      if (error) throw Error();
      try {
        for (let i = sessionStorage.length - 1; i >= 0; i--) {
          const key = sessionStorage.key(i);
          if (key?.startsWith("mindforge.pending-review.v1:"))
            sessionStorage.removeItem(key);
        }
      } catch {}
      router.replace("/login");
      router.refresh();
    } catch {
      setFailure("Could not sign out. Try again.");
      setPending(false);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow="自分 · ACCOUNT"
        title="Your profile"
        description="Account information and honest learning settings."
      />
      <div className="mf-two-col">
        <Panel className="mf-stack">
          <div className="flex items-center gap-4">
            <div
              className="mf-metric-icon"
              style={{ width: 60, height: 60, borderRadius: 19 }}
            >
              <CircleUserRound size={32} />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-bold break-words">
                {user?.displayName || "Learner"}
              </h2>
              <Pill tone={user?.emailVerified ? "green" : "neutral"}>
                {user?.emailVerified
                  ? "Email verified"
                  : "Email verification pending"}
              </Pill>
            </div>
          </div>
          <div className="flex gap-2 items-center text-sm text-[var(--muted)]">
            <Mail size={17} className="shrink-0" />
            <span className="break-all">
              {user?.email || "Email not available"}
            </span>
          </div>
          <button
            className="mf-button secondary justify-start"
            onClick={() => void signOut()}
            disabled={pending || !user}
          >
            <LogOut size={17} />
            {pending ? "Signing out…" : "Sign out of this device"}
          </button>
          {failure && (
            <div className="mf-notice" role="alert">
              {failure}
            </div>
          )}
        </Panel>
        <Panel className="mf-stack">
          <div className="mf-metric-icon">
            <Settings size={22} />
          </div>
          <h2 className="text-xl font-bold">Learning preferences</h2>
          <p className="text-sm text-[var(--muted)]">
            Daily goals, level and language preferences will be editable when
            the versioned profile service is connected.
          </p>
          <Pill tone="neutral">Settings sync pending</Pill>
        </Panel>
      </div>
      <section className="mt-7">
        <SectionHeading title="Privacy & account safety" />
        <Panel className="flex gap-3">
          <ShieldCheck className="text-[var(--forest)] shrink-0" size={24} />
          <div>
            <h3 className="font-bold">Your study data</h3>
            <p className="text-sm text-[var(--muted)] mt-1">
              Practice-sheet answers stay on screen. Synced reviews are recorded
              only through the authenticated API. No invented account statistics
              are shown.
            </p>
          </div>
        </Panel>
      </section>
    </>
  );
}
