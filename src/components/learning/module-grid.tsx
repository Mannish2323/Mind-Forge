import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
const modules = [
  {
    href: "/learn/vocabulary",
    symbol: "言",
    tone: "rose",
    title: "Vocabulary",
    description: "Useful words, readings and everyday examples.",
    type: "Starter practice",
  },
  {
    href: "/learn/kanji",
    symbol: "漢",
    tone: "green",
    title: "Kanji",
    description: "Recognize basic characters and their readings.",
    type: "Starter practice",
  },
  {
    href: "/learn/grammar",
    symbol: "文",
    tone: "gold",
    title: "Grammar",
    description: "Understand particles and simple sentence patterns.",
    type: "Starter practice",
  },
  {
    href: "/learn/kana",
    symbol: "あ",
    tone: "rose",
    title: "Kana notebook",
    description: "Read hiragana and katakana; practice by hand.",
    type: "Starter practice",
  },
  {
    href: "/learn/jlpt",
    symbol: "試",
    tone: "green",
    title: "JLPT path",
    description: "Understand N5 to N1 and try N5 revision questions.",
    type: "Learning roadmap",
  },
  {
    href: "/review",
    symbol: "復",
    tone: "gold",
    title: "Smart review",
    description: "Return to the cards that are due on your account.",
    type: "Account review",
  },
] as const;
export function ModuleGrid({ small = false }: { small?: boolean }) {
  return (
    <div className="mf-module-grid">
      {modules.slice(0, small ? 3 : modules.length).map((m) => (
        <Link key={m.href} href={m.href} className="mf-module">
          <div className="mf-module-top">
            <span className={`mf-module-symbol jp ${m.tone}`} lang="ja">
              {m.symbol}
            </span>
            <ArrowUpRight size={17} color="var(--muted)" aria-hidden />
          </div>
          <h3>{m.title}</h3>
          <p>{m.description}</p>
          <div className="mf-module-foot">
            <span>{m.type}</span>
            <span aria-hidden>→</span>
          </div>
        </Link>
      ))}
    </div>
  );
}
