import { BookOpen, Info } from "lucide-react";
import { PageHeading, Pill, SectionHeading } from "@/components/studio/ui";
import { ModuleGrid } from "@/components/learning/module-grid";
export default function LearnPage() {
  return (
    <>
      <PageHeading
        eyebrow="学ぶ · LEARNING PATH"
        title="Your learning shelf"
        description="Practice useful Japanese, explore the characters and sentence patterns, and return to your account review queue."
        action={
          <Pill tone="rose">
            <BookOpen size={13} /> Study room
          </Pill>
        }
      />
      <SectionHeading
        title="Choose your next page"
        description="Starter lessons are clearly separated from synced account reviews."
      />
      <ModuleGrid />
      <div className="mf-local-note mt-5">
        <Info size={18} />
        <div>
          <strong>More curriculum is in development.</strong> Starter questions
          are original beginner practice, not the complete N5–N1 curriculum.
          Account progress requires the verified learning backend.
        </div>
      </div>
    </>
  );
}
