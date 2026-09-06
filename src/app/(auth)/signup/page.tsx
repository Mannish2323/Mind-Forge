import Link from 'next/link';

export default function SignupPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-center mb-2">Create Account</h1>
      <p className="text-[var(--color-text-muted)] text-center mb-8">
        Start your Japanese learning adventure
      </p>

      <form className="space-y-4">
        <div>
          <label htmlFor="username" className="block text-sm font-medium mb-1">
            Username
          </label>
          <input
            id="username"
            type="text"
            placeholder="mindforge_learner"
            className="w-full px-4 py-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-surface-light)] text-[var(--color-text)] placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-primary)] transition-colors"
          />
        </div>
        <div>
          <label htmlFor="email" className="block text-sm font-medium mb-1">
            Email
          </label>
          <input
            id="email"
            type="email"
            placeholder="you@example.com"
            className="w-full px-4 py-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-surface-light)] text-[var(--color-text)] placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-primary)] transition-colors"
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm font-medium mb-1">
            Password
          </label>
          <input
            id="password"
            type="password"
            placeholder="••••••••"
            className="w-full px-4 py-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-surface-light)] text-[var(--color-text)] placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-primary)] transition-colors"
          />
        </div>
        <div>
          <label htmlFor="jlpt" className="block text-sm font-medium mb-1">
            Current JLPT Level
          </label>
          <select
            id="jlpt"
            className="w-full px-4 py-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-surface-light)] text-[var(--color-text)] focus:outline-none focus:border-[var(--color-primary)] transition-colors"
          >
            <option value="N5">N5 — Beginner</option>
            <option value="N4">N4 — Elementary</option>
            <option value="N3">N3 — Intermediate</option>
            <option value="N2">N2 — Advanced</option>
            <option value="N1">N1 — Expert</option>
          </select>
        </div>

        <button
          type="submit"
          className="w-full py-3 bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] text-white rounded-xl font-semibold transition-colors"
        >
          Create Account
        </button>
      </form>

      <div className="mt-6 text-center text-sm text-[var(--color-text-muted)]">
        Already have an account?{' '}
        <Link
          href="/login"
          className="text-[var(--color-primary-light)] hover:underline"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}
