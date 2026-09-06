export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-background)]">
      <div className="w-full max-w-md px-6">
        {/* Mascot animation slot */}
        <div className="flex justify-center mb-8">
          <div className="w-32 h-32 rounded-full bg-[var(--color-surface)] flex items-center justify-center text-5xl">
            🧠
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
