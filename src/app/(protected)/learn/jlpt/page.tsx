export default function JLPTPage() {
  return (
    <div>
      <h1 className="text-3xl font-bold mb-2">JLPT Prep 🎯</h1>
      <p className="text-[var(--color-text-muted)] mb-8">
        Prepare for the Japanese Language Proficiency Test.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(['N5', 'N4', 'N3', 'N2', 'N1'] as const).map((level) => (
          <div
            key={level}
            className="p-6 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)]"
          >
            <h3 className="text-xl font-bold mb-1">{level}</h3>
            <p className="text-sm text-[var(--color-text-muted)]">
              Coming soon
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
