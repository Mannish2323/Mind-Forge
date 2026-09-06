export default function DashboardPage() {
  return (
    <div>
      <h1 className="text-3xl font-bold mb-2">Welcome back! 👋</h1>
      <p className="text-[var(--color-text-muted)] mb-8">
        Let&apos;s continue your Japanese journey.
      </p>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)]">
          <p className="text-sm text-[var(--color-text-muted)]">XP Today</p>
          <p className="text-2xl font-bold text-[var(--color-xp)]">0</p>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)]">
          <p className="text-sm text-[var(--color-text-muted)]">Streak</p>
          <p className="text-2xl font-bold text-[var(--color-streak)]">0 🔥</p>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)]">
          <p className="text-sm text-[var(--color-text-muted)]">Cards Due</p>
          <p className="text-2xl font-bold">0</p>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)]">
          <p className="text-sm text-[var(--color-text-muted)]">Level</p>
          <p className="text-2xl font-bold text-[var(--color-primary-light)]">N5</p>
        </div>
      </div>

      {/* Quick Actions */}
      <h2 className="text-xl font-semibold mb-4">Quick Start</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <a
          href="/review"
          className="p-6 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)] hover:border-[var(--color-primary)] transition-colors"
        >
          <div className="text-2xl mb-2">🔄</div>
          <h3 className="font-semibold">Review</h3>
          <p className="text-sm text-[var(--color-text-muted)]">0 cards due today</p>
        </a>
        <a
          href="/learn/vocabulary"
          className="p-6 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)] hover:border-[var(--color-secondary)] transition-colors"
        >
          <div className="text-2xl mb-2">📝</div>
          <h3 className="font-semibold">New Vocabulary</h3>
          <p className="text-sm text-[var(--color-text-muted)]">Learn new words</p>
        </a>
        <a
          href="/learn/kanji"
          className="p-6 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)] hover:border-[var(--color-accent)] transition-colors"
        >
          <div className="text-2xl mb-2">㊙️</div>
          <h3 className="font-semibold">Kanji Practice</h3>
          <p className="text-sm text-[var(--color-text-muted)]">Master characters</p>
        </a>
      </div>
    </div>
  );
}
