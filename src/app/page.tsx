import Link from 'next/link';

export default function LandingPage() {
  return (
    <main className="min-h-screen flex flex-col">
      {/* Hero Section */}
      <section className="flex-1 flex items-center justify-center px-6">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-5xl md:text-7xl font-bold mb-6">
            <span className="text-[var(--color-primary-light)]">Mind</span>
            <span className="text-[var(--color-secondary)]">Forge</span>
          </h1>
          <p className="text-xl md:text-2xl text-[var(--color-text-muted)] mb-8 max-w-2xl mx-auto">
            Master Japanese with AI-powered learning, spaced repetition, and
            gamified progress tracking.
          </p>
          <div className="flex gap-4 justify-center">
            <Link
              href="/signup"
              className="px-8 py-3 bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] text-white rounded-xl font-semibold transition-colors"
            >
              Get Started Free
            </Link>
            <Link
              href="/login"
              className="px-8 py-3 border border-[var(--color-surface-light)] hover:border-[var(--color-primary)] text-[var(--color-text)] rounded-xl font-semibold transition-colors"
            >
              Sign In
            </Link>
          </div>

          {/* Feature Highlights */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-20">
            <div className="p-6 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)]">
              <div className="text-3xl mb-3">🧠</div>
              <h3 className="text-lg font-semibold mb-2">AI Tutor</h3>
              <p className="text-[var(--color-text-muted)] text-sm">
                Get personalized explanations adapted to your JLPT level.
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)]">
              <div className="text-3xl mb-3">🔄</div>
              <h3 className="text-lg font-semibold mb-2">Smart Review</h3>
              <p className="text-[var(--color-text-muted)] text-sm">
                Spaced repetition ensures you remember what you learn.
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)]">
              <div className="text-3xl mb-3">🏆</div>
              <h3 className="text-lg font-semibold mb-2">Gamified Learning</h3>
              <p className="text-[var(--color-text-muted)] text-sm">
                Earn XP, maintain streaks, and unlock achievements.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-6 text-center text-[var(--color-text-muted)] text-sm">
        <p>© 2026 MindForge. Built for Japanese learners.</p>
      </footer>
    </main>
  );
}
