import Link from 'next/link';

export default function LoginPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-center mb-2">Welcome Back</h1>
      <p className="text-[var(--color-text-muted)] text-center mb-8">
        Sign in to continue your Japanese journey
      </p>

      <form className="space-y-4">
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

        <button
          type="submit"
          className="w-full py-3 bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] text-white rounded-xl font-semibold transition-colors"
        >
          Sign In
        </button>
      </form>

      <div className="mt-6 text-center text-sm">
        <Link
          href="/forgot-password"
          className="text-[var(--color-primary-light)] hover:underline"
        >
          Forgot password?
        </Link>
      </div>
      <div className="mt-4 text-center text-sm text-[var(--color-text-muted)]">
        Don&apos;t have an account?{' '}
        <Link
          href="/signup"
          className="text-[var(--color-primary-light)] hover:underline"
        >
          Sign up
        </Link>
      </div>
    </div>
  );
}
