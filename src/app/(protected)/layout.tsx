import Link from 'next/link';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: '📊' },
  { href: '/learn', label: 'Learn', icon: '📚' },
  { href: '/review', label: 'Review', icon: '🔄' },
  { href: '/profile', label: 'Profile', icon: '👤' },
  { href: '/pricing', label: 'Pro', icon: '⭐' },
];

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex">
      {/* Sidebar — Desktop */}
      <aside className="hidden md:flex flex-col w-64 bg-[var(--color-surface)] border-r border-[var(--color-surface-light)] p-6">
        <Link href="/dashboard" className="text-2xl font-bold mb-10">
          <span className="text-[var(--color-primary-light)]">Mind</span>
          <span className="text-[var(--color-secondary)]">Forge</span>
        </Link>

        <nav className="flex-1 space-y-2">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-light)] transition-colors"
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="pt-6 border-t border-[var(--color-surface-light)]">
          <div className="flex items-center gap-3 px-4">
            <div className="w-8 h-8 rounded-full bg-[var(--color-primary)] flex items-center justify-center text-sm font-bold">
              M
            </div>
            <div>
              <p className="text-sm font-medium">Learner</p>
              <p className="text-xs text-[var(--color-text-muted)]">N5 Level</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        {/* Mobile Top Bar */}
        <header className="md:hidden flex items-center justify-between p-4 bg-[var(--color-surface)] border-b border-[var(--color-surface-light)]">
          <Link href="/dashboard" className="text-xl font-bold">
            <span className="text-[var(--color-primary-light)]">Mind</span>
            <span className="text-[var(--color-secondary)]">Forge</span>
          </Link>
          <button className="text-2xl">☰</button>
        </header>

        <div className="p-6 md:p-10">
          {children}
        </div>

        {/* Mobile Bottom Nav */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-[var(--color-surface)] border-t border-[var(--color-surface-light)] flex justify-around py-3">
          {navItems.slice(0, 4).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex flex-col items-center text-[var(--color-text-muted)] text-xs"
            >
              <span className="text-lg">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      </main>
    </div>
  );
}
