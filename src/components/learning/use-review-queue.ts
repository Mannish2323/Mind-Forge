"use client";
import { useCallback, useEffect, useState } from "react";
import {
  getReviewQueue,
  asLearningError,
  type ReviewQueue,
  type LearningError,
} from "@/lib/learning-client";
type QueueState =
  | { kind: "loading" }
  | { kind: "ready"; queue: ReviewQueue }
  | { kind: "error"; error: LearningError };
export function useReviewQueue(limit = 20) {
  const [state, setState] = useState<QueueState>({ kind: "loading" }),
    [revision, setRevision] = useState(0);
  const refresh = useCallback(() => {
    setState({ kind: "loading" });
    setRevision((n) => n + 1);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void getReviewQueue(controller.signal, limit)
      .then((queue) => {
        if (!controller.signal.aborted) setState({ kind: "ready", queue });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ kind: "error", error: asLearningError(error) });
      });
    return () => controller.abort();
  }, [limit, revision]);
  return { state, refresh };
}
