import { PageHeading } from "@/components/studio/ui";
import { ReviewBoard } from "@/components/learning/review-board";
export default function ReviewPage() {
  return (
    <>
      <PageHeading
        eyebrow="復習 · SPACED REPETITION"
        title="Review notebook"
        description="Recall the meaning, reveal the answer, then rate how well you remembered it. Review results are saved only after the server confirms."
      />
      <ReviewBoard />
    </>
  );
}
