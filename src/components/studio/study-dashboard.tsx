"use client";
import Image from "next/image";
import {
  ArrowRight,
  RefreshCw,
  BookOpen,
  Flame,
  Sparkles,
  CalendarDays,
  CircleHelp,
} from "lucide-react";
import { ActionLink, PageHeading, Panel, Pill, SectionHeading } from "./ui";
import { useWorkspaceUser } from "./app-shell";
import { useReviewQueue } from "@/components/learning/use-review-queue";
import { describeError } from "@/lib/learning-client";
import { ModuleGrid } from "@/components/learning/module-grid";
export function StudyDashboard() {
  const user = useWorkspaceUser(),
    { state, refresh } = useReviewQueue(1);
  const due = state.kind === "ready" ? state.queue.dueCount : null;
  return (
    <>
      <PageHeading
        eyebrow="今日 · YOUR DAILY NOTEBOOK"
        title={`Welcome, ${user?.displayName.split(" ")[0] || "learner"}.`}
        description="A little Japanese every day. Choose a practice, or pick up your scheduled review."
        action={
          <Pill tone="green">
            <CalendarDays size={13} /> Daily study
          </Pill>
        }
      />
      <div className="mf-dashboard-grid">
        <section className="mf-hero">
          <div className="mf-hero-copy">
            <Pill tone="rose">START WITH EVERYDAY JAPANESE</Pill>
            <h2>Open a fresh page.</h2>
            <p>
              Build your foundations with a few useful words, clear examples and
              a small step at a time.
            </p>
            <ActionLink href="/learn">
              Explore learning <ArrowRight size={17} />
            </ActionLink>
          </div>
          <span className="mf-hero-jp jp" lang="ja">
            がんばろう!
          </span>
          <div className="mf-hero-art">
            <Image
              width={1024}
              height={1024}
              src="/brand/sakura_avatar.png"
              alt="Sakura mascot"
              priority
            />
          </div>
        </section>
        <Panel className="mf-review-summary">
          <Pill tone="green">復習 · Review</Pill>
          <div>
            <div className="summary-value">{due === null ? "—" : due}</div>
            <strong className="text-sm font-bold">Cards due</strong>
          </div>
          <p role="status">
            {state.kind === "loading"
              ? "Checking your schedule…"
              : state.kind === "error"
                ? describeError(state.error).title
                : due === 0
                  ? "You are caught up for now."
                  : "Ready when you are."}
          </p>
          {state.kind === "error" ? (
            <button className="mf-button secondary" onClick={refresh}>
              Retry <RefreshCw size={14} />
            </button>
          ) : (
            <ActionLink href="/review">
              Open reviews <ArrowRight size={16} />
            </ActionLink>
          )}
        </Panel>
      </div>
      <div className="mf-metrics">
        {[
          { label: "XP balance", icon: Sparkles },
          { label: "Streak", icon: Flame },
          { label: "Course level", icon: BookOpen },
        ].map(({ label, icon: Icon }) => (
          <div key={label} className="mf-metric">
            <div className="mf-metric-icon">
              <Icon size={19} />
            </div>
            <div>
              <span className="mf-metric-label">{label}</span>
              <strong>—</strong>
              <span className="text-[10px] text-[var(--muted)]">
                Sync pending
              </span>
            </div>
          </div>
        ))}
      </div>
      <section className="mt-8">
        <SectionHeading
          title="Practice a little"
          description="Original beginner exercises. Local practice is not account progress."
          action={
            <ActionLink href="/learn" variant="ghost">
              All modules <ArrowRight size={15} />
            </ActionLink>
          }
        />
        <ModuleGrid small />
      </section>
      <div className="mf-local-note mt-5">
        <CircleHelp size={19} />
        <div>
          <strong>Your progress stays yours.</strong> Account metrics become
          visible after the compatible learning backend is connected. No
          estimated streaks or demo XP are displayed.
        </div>
      </div>
    </>
  );
}
