export default function VocabularyPage() {
  return (
    <div>
      <h1 className="text-3xl font-bold mb-2">Vocabulary 📝</h1>
      <p className="text-[var(--color-text-muted)] mb-8">
        Learn new Japanese words and phrases.
      </p>
      <div className="p-8 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)] text-center">
        <p className="text-[var(--color-text-muted)]">Vocabulary content coming soon.</p>
        <p className="text-sm text-[var(--color-text-muted)] mt-2">Connect to Supabase to load vocabulary data.</p>
      </div>
    </div>
  );
}
