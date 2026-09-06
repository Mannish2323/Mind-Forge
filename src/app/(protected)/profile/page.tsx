export default function ProfilePage() {
  return (
    <div>
      <h1 className="text-3xl font-bold mb-2">Profile 👤</h1>
      <p className="text-[var(--color-text-muted)] mb-8">
        Manage your account and preferences.
      </p>

      <div className="max-w-2xl space-y-6">
        {/* Profile Card */}
        <div className="p-6 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)]">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 rounded-full bg-[var(--color-primary)] flex items-center justify-center text-2xl font-bold">
              M
            </div>
            <div>
              <h2 className="text-xl font-semibold">Learner</h2>
              <p className="text-sm text-[var(--color-text-muted)]">JLPT N5</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Display Name</label>
              <input
                type="text"
                placeholder="Your name"
                className="w-full px-4 py-3 rounded-xl bg-[var(--color-background)] border border-[var(--color-surface-light)] text-[var(--color-text)] focus:outline-none focus:border-[var(--color-primary)] transition-colors"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Daily Goal</label>
              <select className="w-full px-4 py-3 rounded-xl bg-[var(--color-background)] border border-[var(--color-surface-light)] text-[var(--color-text)] focus:outline-none focus:border-[var(--color-primary)] transition-colors">
                <option value="10">10 XP / day</option>
                <option value="20">20 XP / day</option>
                <option value="50">50 XP / day</option>
                <option value="100">100 XP / day</option>
              </select>
            </div>
            <button className="px-6 py-2 bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] text-white rounded-xl font-semibold transition-colors">
              Save Changes
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="p-6 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)]">
          <h3 className="font-semibold mb-4">Your Stats</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-[var(--color-text-muted)]">Total XP</p>
              <p className="text-xl font-bold text-[var(--color-xp)]">0</p>
            </div>
            <div>
              <p className="text-sm text-[var(--color-text-muted)]">Longest Streak</p>
              <p className="text-xl font-bold text-[var(--color-streak)]">0 days</p>
            </div>
            <div>
              <p className="text-sm text-[var(--color-text-muted)]">Words Learned</p>
              <p className="text-xl font-bold">0</p>
            </div>
            <div>
              <p className="text-sm text-[var(--color-text-muted)]">Kanji Mastered</p>
              <p className="text-xl font-bold">0</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
