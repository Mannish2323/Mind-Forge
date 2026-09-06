export default function ReviewPage() {
  return (
    <div>
      <h1 className="text-3xl font-bold mb-2">Review 🔄</h1>
      <p className="text-[var(--color-text-muted)] mb-8">
        Review your flashcards using spaced repetition.
      </p>
      <div className="p-8 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)] text-center">
        <div className="text-5xl mb-4">🎉</div>
        <h2 className="text-xl font-semibold mb-2">All caught up!</h2>
        <p className="text-[var(--color-text-muted)]">
          No cards due for review. Start learning to create review cards.
        </p>
        <a
          href="/learn"
          className="inline-block mt-4 px-6 py-2 bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] text-white rounded-xl font-semibold transition-colors"
        >
          Start Learning
        </a>
      </div>
    </div>
  );
}
