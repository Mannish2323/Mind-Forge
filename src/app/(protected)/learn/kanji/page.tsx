export default function KanjiPage() {
  return (
    <div>
      <h1 className="text-3xl font-bold mb-2">Kanji ㊙️</h1>
      <p className="text-[var(--color-text-muted)] mb-8">
        Master Japanese characters with stroke-by-stroke learning.
      </p>
      <div className="p-8 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)] text-center">
        <p className="text-[var(--color-text-muted)]">Kanji content coming soon.</p>
        <p className="text-sm text-[var(--color-text-muted)] mt-2">Connect to Supabase to load kanji data.</p>
      </div>
    </div>
  );
}
