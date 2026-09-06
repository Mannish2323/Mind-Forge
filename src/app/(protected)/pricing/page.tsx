export default function PricingPage() {
  return (
    <div>
      <h1 className="text-3xl font-bold mb-2 text-center">Upgrade to Pro ⭐</h1>
      <p className="text-[var(--color-text-muted)] text-center mb-8">
        Unlock unlimited AI tutor access and advanced features.
      </p>

      <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Free Plan */}
        <div className="p-6 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-surface-light)]">
          <h3 className="text-xl font-bold mb-1">Free</h3>
          <p className="text-3xl font-bold mb-4">
            ₹0<span className="text-sm text-[var(--color-text-muted)] font-normal">/month</span>
          </p>
          <ul className="space-y-2 mb-6">
            <li className="text-sm flex items-center gap-2">
              <span className="text-[var(--color-success)]">✓</span> Basic vocabulary & kanji
            </li>
            <li className="text-sm flex items-center gap-2">
              <span className="text-[var(--color-success)]">✓</span> Spaced repetition
            </li>
            <li className="text-sm flex items-center gap-2">
              <span className="text-[var(--color-success)]">✓</span> 5 AI tutor questions/day
            </li>
            <li className="text-sm flex items-center gap-2">
              <span className="text-[var(--color-success)]">✓</span> 50 reviews/day
            </li>
          </ul>
          <button className="w-full py-2 border border-[var(--color-surface-light)] rounded-xl text-[var(--color-text-muted)] cursor-default">
            Current Plan
          </button>
        </div>

        {/* Pro Plan */}
        <div className="p-6 rounded-2xl bg-[var(--color-surface)] border-2 border-[var(--color-primary)] relative">
          <span className="absolute -top-3 right-4 px-3 py-1 bg-[var(--color-primary)] text-white text-xs font-bold rounded-full">
            POPULAR
          </span>
          <h3 className="text-xl font-bold mb-1">Pro</h3>
          <p className="text-3xl font-bold mb-4">
            ₹499<span className="text-sm text-[var(--color-text-muted)] font-normal">/month</span>
          </p>
          <ul className="space-y-2 mb-6">
            <li className="text-sm flex items-center gap-2">
              <span className="text-[var(--color-success)]">✓</span> Everything in Free
            </li>
            <li className="text-sm flex items-center gap-2">
              <span className="text-[var(--color-success)]">✓</span> 100 AI tutor questions/day
            </li>
            <li className="text-sm flex items-center gap-2">
              <span className="text-[var(--color-success)]">✓</span> Unlimited reviews
            </li>
            <li className="text-sm flex items-center gap-2">
              <span className="text-[var(--color-success)]">✓</span> JLPT mock tests
            </li>
            <li className="text-sm flex items-center gap-2">
              <span className="text-[var(--color-success)]">✓</span> Speaking practice
            </li>
            <li className="text-sm flex items-center gap-2">
              <span className="text-[var(--color-success)]">✓</span> Priority support
            </li>
          </ul>
          <button className="w-full py-2 bg-[var(--color-primary)] hover:bg-[var(--color-primary-dark)] text-white rounded-xl font-semibold transition-colors">
            Upgrade Now
          </button>
        </div>
      </div>
    </div>
  );
}
