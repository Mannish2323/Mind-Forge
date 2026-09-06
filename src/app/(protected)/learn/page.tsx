import Link from 'next/link';

const modules = [
  {
    href: '/learn/vocabulary',
    title: 'Vocabulary',
    description: 'Learn words and phrases',
    icon: '📝',
    color: 'var(--color-primary)',
    progress: 0,
  },
  {
    href: '/learn/kanji',
    title: 'Kanji',
    description: 'Master Chinese characters',
    icon: '㊙️',
    color: 'var(--color-accent)',
    progress: 0,
  },
  {
    href: '/learn/grammar',
    title: 'Grammar',
    description: 'Understand sentence structures',
    icon: '📖',
    color: 'var(--color-secondary)',
    progress: 0,
  },
  {
    href: '/learn/jlpt',
    title: 'JLPT Prep',
    description: 'Practice for the exam',
    icon: '🎯',
    color: 'var(--color-warning)',
    progress: 0,
  },
];

export default function LearnPage() {
  return (
    <div>
      <h1 className="text-3xl font-bold mb-2">Learn 📚</h1>
      <p className="text-[var(--color-text-muted)] mb-8">
        Choose a module to start learning.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {modules.map((mod) => (
          <Link
            key={mod.href}
            href={mod.href}
            className="p-6 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)] hover:border-[var(--color-primary)] transition-all group"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-3xl mb-3">{mod.icon}</div>
                <h3 className="text-xl font-semibold mb-1 group-hover:text-[var(--color-primary-light)] transition-colors">
                  {mod.title}
                </h3>
                <p className="text-sm text-[var(--color-text-muted)]">
                  {mod.description}
                </p>
              </div>
              <span className="text-sm text-[var(--color-text-muted)]">
                {mod.progress}%
              </span>
            </div>
            {/* Progress Bar */}
            <div className="mt-4 h-2 rounded-full bg-[var(--color-surface-light)]">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${mod.progress}%`,
                  backgroundColor: mod.color,
                }}
              />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
