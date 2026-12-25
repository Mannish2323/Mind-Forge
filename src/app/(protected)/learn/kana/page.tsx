import { ActionLink, PageHeading } from "@/components/studio/ui";
import { PracticeDeck } from "@/components/learning/practice-deck";
import { WritingPad } from "@/components/learning/writing-pad";
export default function Page() {
  return (
    <>
      <PageHeading
        eyebrow="かな · STARTER PRACTICE"
        title="Kana notebook"
        description="Recognize beginner kana sounds and practice writing with your finger or pen."
        action={
          <ActionLink href="/learn" variant="secondary">
            Study shelf
          </ActionLink>
        }
      />
      <PracticeDeck module="kana" />
      <WritingPad />
    </>
  );
}
