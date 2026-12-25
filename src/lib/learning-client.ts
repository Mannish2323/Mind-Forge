import { z } from "zod";
const contentTypes = z.enum(["vocabulary", "kanji", "grammar", "sentence"]);
const cardSchema = z.object({
  progressId: z.string().uuid(),
  contentId: z.string().uuid(),
  contentType: contentTypes,
  jlptLevel: z.enum(["N5", "N4", "N3", "N2", "N1"]),
  card: z.object({
    front: z.string().min(1),
    meaning: z.string(),
    reading: z.string().nullable().optional(),
    onyomi: z.array(z.string()).nullable().optional(),
    kunyomi: z.array(z.string()).nullable().optional(),
    exampleSentence: z.string().nullable().optional(),
    explanation: z.string().nullable().optional(),
  }),
  progress: z.object({
    nextReview: z.string(),
    revision: z.number().int().positive(),
    repetitions: z.number().int().nonnegative(),
  }),
});
const queueSchema = z.object({
  items: z.array(cardSchema),
  dueCount: z.number().int().nonnegative(),
});
const submissionSchema = z.object({
  reviewId: z.string().uuid(),
  xpAwarded: z.number().int().nonnegative(),
  progress: z.object({ nextReview: z.string() }),
  replayed: z.boolean(),
});
const envelopeSchema = z.object({
  success: z.boolean(),
  data: z.unknown().optional(),
  error: z
    .object({
      code: z.string(),
      message: z.string().optional(),
      details: z.unknown().optional(),
    })
    .optional(),
  meta: z.object({
    apiVersion: z.literal("v1"),
    requestId: z.string(),
    nextCursor: z.string().nullable().optional(),
  }),
});
export type ReviewCard = z.infer<typeof cardSchema>;
export type ReviewQueue = z.infer<typeof queueSchema>;
export type ReviewResult = z.infer<typeof submissionSchema>;
export type Rating = "incorrect" | "hard" | "correct" | "easy";
export type PendingReview = {
  clientEventId: string;
  contentId: string;
  contentType: ReviewCard["contentType"];
  result: Rating;
  responseTimeMs: number;
};
export class LearningError extends Error {
  constructor(
    public code: string,
    public status: number,
    public details?: unknown,
  ) {
    super(code);
  }
}
export function asLearningError(e: unknown) {
  return e instanceof LearningError ? e : new LearningError("NETWORK_ERROR", 0);
}
async function v1Request(path: string, init: RequestInit = {}) {
  let response: Response;
  try {
    response = await fetch("/api/v1" + path, {
      ...init,
      cache: "no-store",
      credentials: "same-origin",
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new LearningError("NETWORK_ERROR", 0);
  }
  const parsed = envelopeSchema.safeParse(
    await response.json().catch(() => null),
  );
  if (!parsed.success)
    throw new LearningError("INVALID_RESPONSE", response.status);
  if (!response.ok || !parsed.data.success)
    throw new LearningError(
      parsed.data.error?.code ?? "SERVICE_UNAVAILABLE",
      response.status,
      parsed.data.error?.details,
    );
  return parsed.data.data;
}
export async function getReviewQueue(
  signal?: AbortSignal,
  limit = 20,
): Promise<ReviewQueue> {
  const parsed = queueSchema.safeParse(
    await v1Request("/review/due?limit=" + limit, { signal }),
  );
  if (
    !parsed.success ||
    parsed.data.items.length > parsed.data.dueCount ||
    (parsed.data.dueCount > 0 && parsed.data.items.length === 0)
  )
    throw new LearningError("INVALID_RESPONSE", 200);
  return parsed.data;
}
export async function submitReview(
  input: PendingReview,
): Promise<ReviewResult> {
  const parsed = submissionSchema.safeParse(
    await v1Request("/review/submissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
  if (!parsed.success) throw new LearningError("INVALID_RESPONSE", 200);
  return parsed.data;
}
export function describeError(error: LearningError): {
  title: string;
  message: string;
  action: "retry" | "login" | "none";
} {
  const status =
    error.details &&
    typeof error.details === "object" &&
    "status" in error.details
      ? error.details.status
      : null;
  switch (error.code) {
    case "AUTH_REQUIRED":
      return {
        title: "Sign in to review",
        message:
          "Your session isn’t available. Sign in again to see your saved study queue.",
        action: "login",
      };
    case "EMAIL_NOT_VERIFIED":
      return {
        title: "Verify your email",
        message:
          "Open the verification message for your account, then return here.",
        action: "retry",
      };
    case "POLICY_ACCEPTANCE_REQUIRED":
      return status === "configuration_pending"
        ? {
            title: "Review service not ready",
            message:
              "The required policy documents have not been published yet. Your study progress is not being changed.",
            action: "retry",
          }
        : {
            title: "Policy acceptance required",
            message:
              "Your account needs to accept the current terms and privacy policy before synchronized reviews. This approval flow is not yet enabled in this build.",
            action: "retry",
          };
    case "RATE_LIMITED":
      return {
        title: "Take a short pause",
        message:
          "The review service is receiving too many requests. Try again shortly.",
        action: "retry",
      };
    case "IDEMPOTENCY_CONFLICT":
      return {
        title: "Review event needs attention",
        message:
          "This attempt conflicts with an earlier saved event. Refresh before starting a new review.",
        action: "retry",
      };
    default:
      return {
        title: "Reviews unavailable",
        message:
          "We could not verify your queue. Your progress has not been replaced with sample data.",
        action: "retry",
      };
  }
}
