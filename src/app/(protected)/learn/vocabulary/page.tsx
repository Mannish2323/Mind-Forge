import { ActionLink, PageHeading } from "@/components/studio/ui";
import { PracticeDeck } from "@/components/learning/practice-deck";
import { deckInfo } from "@/lib/starter-practice";
export default function Page() {
  const info = deckInfo.vocabulary;
  return (
    <>
      <PageHeading
        eyebrow="学ぶ · STARTER PRACTICE"
        title={info.title}
        description={info.intro}
        action={
          <ActionLink href="/learn" variant="secondary">
            Study shelf
          </ActionLink>
        }
      />
      <PracticeDeck module="vocabulary" />
    </>
  );
}
