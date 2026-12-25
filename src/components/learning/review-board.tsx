"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  BookOpen,
  Clock,
  ChevronRight,
} from "lucide-react";
import { ActionLink, Panel, Pill, StateCard } from "@/components/studio/ui";
import { useWorkspaceUser } from "@/components/studio/app-shell";
import {
  asLearningError,
  describeError,
  submitReview,
  type PendingReview,
  type Rating,
  type ReviewCard,
  type ReviewResult,
} from "@/lib/learning-client";
import { useReviewQueue } from "./use-review-queue";
const ratings: { value: Rating; title: string; hint: string }[] = [
  { value: "incorrect", title: "Again", hint: "Forgot it" },
  { value: "hard", title: "Hard", hint: "Needed help" },
  { value: "correct", title: "Good", hint: "Remembered" },
  { value: "easy", title: "Easy", hint: "Confident" },
];
function readPending(key: string, card: ReviewCard): PendingReview | null {
  try {
    const json = sessionStorage.getItem(key);
    if (!json) return null;
    const saved = JSON.parse(json) as {
      revision?: number;
      input?: Partial<PendingReview>;
    };
    if (saved.revision !== card.progress.revision) {
      sessionStorage.removeItem(key);
      return null;
    }
    const value = saved.input;
    if (!value) return null;
    if (
      value.contentId === card.contentId &&
      value.contentType === card.contentType &&
      typeof value.clientEventId === "string" &&
      /^[0-9a-f-]{36}$/.test(value.clientEventId) &&
      ratings.some((r) => r.value === value.result) &&
      typeof value.responseTimeMs === "number" &&
      Number.isInteger(value.responseTimeMs) &&
      value.responseTimeMs >= 0 &&
      value.responseTimeMs <= 600000
    )
      return value as PendingReview;
    return null;
  } catch {
    return null;
  }
}
function formatDate(date: string) {
  const time = new Date(date);
  return Number.isNaN(time.getTime())
    ? "Scheduled"
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(time);
}
function ReviewCardPanel({
  card,
  accountId,
  onSaved,
  onRefresh,
}: {
  card: ReviewCard;
  accountId: string;
  onSaved: (result: ReviewResult) => void;
  onRefresh: () => void;
}) {
  const key =
    "mindforge.pending-review.v1:" +
    accountId +
    ":" +
    card.contentId +
    ":" +
    card.contentType;
  const [revealed, setRevealed] = useState(false),
    [pending, setPending] = useState<PendingReview | null>(null),
    [saving, setSaving] = useState(false),
    [problem, setProblem] = useState<string | null>(null),
    [conflict, setConflict] = useState(false);
  const inFlight = useRef(false),
    started = useRef(0),
    payload = useRef<PendingReview | null>(null);
  useEffect(() => {
    let cancelled = false;
    started.current = Date.now();
    const saved = readPending(key, card);
    if (saved) {
      payload.current = saved;
      queueMicrotask(() => {
        if (!cancelled) {
          setPending(saved);
          setRevealed(true);
          setProblem(
            "An earlier review was not confirmed. Retry the same event to avoid extra XP.",
          );
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [key, card]);
  const send = useCallback(
    async (rating?: Rating) => {
      if (inFlight.current) return;
      let body = payload.current;
      if (!body) {
        if (!rating) return;
        body = {
          clientEventId: crypto.randomUUID(),
          contentId: card.contentId,
          contentType: card.contentType,
          result: rating,
          responseTimeMs: Math.min(
            600000,
            Math.max(0, Date.now() - started.current),
          ),
        };
        payload.current = body;
        try {
          sessionStorage.setItem(
            key,
            JSON.stringify({ revision: card.progress.revision, input: body }),
          );
        } catch {
          /* Retry is still stable in this tab. */
        }
      }
      inFlight.current = true;
      setPending(body);
      setSaving(true);
      setProblem(null);
      try {
        const result = await submitReview(body);
        try {
          sessionStorage.removeItem(key);
        } catch {}
        payload.current = null;
        onSaved(result);
      } catch (error) {
        const err = asLearningError(error),
          explanation = describeError(err);
        if (err.code === "IDEMPOTENCY_CONFLICT") {
          setConflict(true);
          setProblem(
            "Server reported a conflict for this event. Refresh the queue to verify what was saved; no XP is awarded locally.",
          );
        } else
          setProblem(explanation.message + " Retry uses the same review ID.");
      } finally {
        inFlight.current = false;
        setSaving(false);
      }
    },
    [card.contentId, card.contentType, card.progress.revision, key, onSaved],
  );
  const readings = [
    card.card.reading,
    ...(card.card.onyomi ?? []),
    ...(card.card.kunyomi ?? []),
  ].filter(Boolean);
  return (
    <Panel className="mf-flashcard">
      <div className="card-meta">
        <Pill tone="rose">
          {card.jlptLevel} · {card.contentType}
        </Pill>
        <span className="text-[var(--muted)] text-xs">
          {card.progress.repetitions} prior reviews
        </span>
      </div>
      <span className="eyebrow mt-5">
        {revealed ? "Answer" : "Try to recall"}
      </span>
      <div
        lang="ja"
        className={`jp jp-front ${card.card.front.length > 12 ? "card-long" : ""}`}
      >
        {card.card.front}
      </div>
      {!revealed ? (
        <>
          <p className="text-[var(--muted)] text-sm">
            Think of the meaning before revealing the answer.
          </p>
          <button
            className="mf-button primary mt-2"
            onClick={() => setRevealed(true)}
          >
            Reveal answer <ChevronRight size={16} />
          </button>
        </>
      ) : (
        <>
          <div className="mf-card-answer" aria-live="polite">
            {readings.length > 0 && (
              <p lang="ja" className="jp">
                {readings.join(" · ")}
              </p>
            )}
            <strong>{card.card.meaning}</strong>
            {card.card.exampleSentence && (
              <p lang="ja" className="jp">
                {card.card.exampleSentence}
              </p>
            )}
            {card.card.explanation && <p>{card.card.explanation}</p>}
          </div>
          {problem && (
            <div role="alert" className="mf-notice w-full">
              {problem}
            </div>
          )}
          {conflict ? (
            <button
              className="mf-button secondary"
              onClick={() => {
                try {
                  sessionStorage.removeItem(key);
                } catch {}
                onRefresh();
              }}
            >
              Refresh verified queue
            </button>
          ) : pending ? (
            <button
              className="mf-button primary"
              disabled={saving}
              onClick={() => void send()}
            >
              {saving ? "Saving review…" : "Retry saved attempt"}{" "}
              <RefreshCw size={16} />
            </button>
          ) : (
            <div
              className="mf-rating-grid mt-3"
              aria-label="How well did you remember?"
            >
              {ratings.map((r) => (
                <button key={r.value} onClick={() => void send(r.value)}>
                  {r.title}
                  <span>{r.hint}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
export function ReviewBoard() {
  const user = useWorkspaceUser(),
    { state, refresh } = useReviewQueue(),
    [lastSaved, setLastSaved] = useState<ReviewResult | null>(null);
  const onSaved = useCallback(
    (result: ReviewResult) => {
      setLastSaved(result);
      refresh();
    },
    [refresh],
  );
  if (state.kind === "loading")
    return (
      <StateCard
        role="status"
        icon={<RefreshCw size={25} className="animate-spin" />}
        title="Checking your notebook"
        description="Loading your actual review schedule."
      />
    );
  if (state.kind === "error") {
    const issue = describeError(state.error);
    return (
      <StateCard
        role="alert"
        icon={<AlertCircle size={25} />}
        title={issue.title}
        description={issue.message}
        action={
          issue.action === "login" ? (
            <ActionLink href="/login">Sign in</ActionLink>
          ) : (
            <button className="mf-button secondary" onClick={refresh}>
              Try again <RefreshCw size={15} />
            </button>
          )
        }
      />
    );
  }
  const { queue } = state;
  return (
    <div className="mf-stack">
      {lastSaved && (
        <div className="mf-notice success" role="status">
          <strong>
            {lastSaved.replayed ? "Review confirmed" : "Review saved"}.
          </strong>{" "}
          {lastSaved.replayed
            ? "This attempt was already recorded; no extra XP awarded."
            : `+${lastSaved.xpAwarded} XP.`}{" "}
          Next review: {formatDate(lastSaved.progress.nextReview)}.
        </div>
      )}
      {queue.dueCount === 0 ? (
        <StateCard
          icon={<CheckCircle2 size={27} />}
          title="All caught up!"
          description="Your authenticated review queue is up to date. Your next scheduled cards will appear when they are due."
          action={<ActionLink href="/learn">Explore learning</ActionLink>}
        />
      ) : (
        <div className="mf-review-grid">
          <ReviewCardPanel
            key={
              queue.items[0].progressId + ":" + queue.items[0].progress.revision
            }
            card={queue.items[0]}
            accountId={user?.id ?? "unknown"}
            onSaved={onSaved}
            onRefresh={refresh}
          />
          <Panel className="mf-stack">
            <Pill tone="green">Live review queue</Pill>
            <div>
              <span className="eyebrow">Due today</span>
              <h2 className="text-4xl font-bold mt-2">{queue.dueCount}</h2>
              <p className="text-[var(--muted)] text-sm mt-2">
                Cards currently due on your account.
              </p>
            </div>
            <div className="flex items-start gap-2 text-sm text-[var(--muted)]">
              <Clock size={17} className="shrink-0 mt-1" />
              The server schedules your next review after each saved attempt.
            </div>
            <ActionLink href="/learn" variant="secondary">
              <BookOpen size={16} /> More practice
            </ActionLink>
          </Panel>
        </div>
      )}
    </div>
  );
}
