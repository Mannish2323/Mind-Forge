import {
  PageHeading,
  Panel,
  Pill,
  SectionHeading,
} from "@/components/studio/ui";
import { PracticeDeck } from "@/components/learning/practice-deck";
const levels = [
  ["N5", "Basic Japanese", "Familiar everyday phrases"],
  ["N4", "Basic Japanese", "Simple passages and everyday conversation"],
  ["N3", "Intermediate", "Everyday Japanese in varied situations"],
  ["N2", "Upper intermediate", "Broader written and spoken content"],
  ["N1", "Advanced", "Complex reading and listening"],
] as const;
export default function Page() {
  return (
    <>
      <PageHeading
        eyebrow="日本語能力試験 · JLPT"
        title="A path from N5 to N1"
        description="Build up from basic language knowledge, reading and listening. Speaking and writing practice are separate skills."
      />
      <div className="mf-stack mb-7">
        {levels.map(([level, title, description]) => (
          <Panel key={level} className="flex items-center gap-4">
            <span className="mf-module-symbol green">{level}</span>
            <div className="flex-1">
              <h3 className="font-bold text-base">{title}</h3>
              <p className="text-xs text-[var(--muted)] mt-1">{description}</p>
            </div>
            <Pill tone={level === "N5" ? "green" : "neutral"}>
              {level === "N5" ? "Starter questions" : "Planned"}
            </Pill>
          </Panel>
        ))}
      </div>
      <SectionHeading
        title="N5 practice questions"
        description="Local, original questions; not an official score or mock exam."
      />
      <PracticeDeck module="jlpt" />
      <p className="text-xs text-[var(--muted)] mt-4">
        Level guidance:{" "}
        <a
          className="mf-text-link"
          href="https://www.jlpt.jp/e/about/levelsummary.html"
          target="_blank"
          rel="noreferrer"
        >
          Official JLPT level summaries
        </a>
        .
      </p>
    </>
  );
}
