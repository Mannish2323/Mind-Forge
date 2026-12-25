import Image from "next/image";
import { ArrowRight, BookOpen, RefreshCw, Languages } from "lucide-react";
import { Brand, ActionLink, Pill } from "@/components/studio/ui";
const features = [
  {
    title: "Build real foundations",
    description:
      "Study words, kanji and grammar with simple, useful example sentences.",
    icon: BookOpen,
  },
  {
    title: "Review what matters",
    description:
      "A spaced-repetition workflow brings your due cards back when they are ready.",
    icon: RefreshCw,
  },
  {
    title: "Start with everyday Japanese",
    description:
      "A guided path from kana and N5 practice, with advanced levels planned.",
    icon: Languages,
  },
];
export default function LandingPage() {
  return (
    <main className="mf-landing">
      <header className="mf-landing-header">
        <Brand />
        <ActionLink href="/login" variant="secondary">
          Sign in <ArrowRight size={15} />
        </ActionLink>
      </header>
      <section className="mf-landing-hero">
        <div>
          <Pill tone="rose">日本語 · YOUR JAPANESE NOTEBOOK</Pill>
          <h1>
            Japanese, <span>one page</span> at a time.
          </h1>
          <p>
            Make Japanese part of your everyday life. Learn useful words,
            understand the patterns, and build a habit you can actually keep.
          </p>
          <div className="mf-landing-actions">
            <ActionLink href="/signup">
              Start learning <ArrowRight size={17} />
            </ActionLink>
            <ActionLink href="/login" variant="secondary">
              I have an account
            </ActionLink>
          </div>
        </div>
        <div
          className="mf-landing-art"
          aria-label="Illustration of a Japanese study notebook"
        >
          <div className="mf-notebook">
            <span className="eyebrow">Daily Japanese · No. 01</span>
            <span className="jp" lang="ja">
              こんにちは
            </span>
            <span className="lesson-translation">Hello!</span>
            <small>konnichiwa · A polite daytime greeting.</small>
            <div className="notebook-divider" />
            <Pill tone="green">A small step forward</Pill>
          </div>
          <Image
            src="/brand/sakura_avatar.png"
            alt="MindForge Sakura mascot"
            width={1024}
            height={1024}
            className="mf-landing-hero-mascot"
            priority
          />
        </div>
      </section>
      <section className="mf-landing-features" aria-label="Learning features">
        {features.map(({ title, description, icon: Icon }) => (
          <article className="mf-feature" key={title}>
            <div className="mf-metric-icon">
              <Icon size={21} />
            </div>
            <h3>{title}</h3>
            <p>{description}</p>
          </article>
        ))}
      </section>
      <footer className="mf-landing-footer">
        <span>© 2026 MindForge · Yample Labs</span>
        <span>Made for thoughtful, consistent learning.</span>
      </footer>
    </main>
  );
}
