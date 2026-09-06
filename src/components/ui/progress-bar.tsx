interface ProgressBarProps {
  value: number; // 0-100
  color?: string;
  className?: string;
  showLabel?: boolean;
}

export function ProgressBar({
  value,
  color = 'var(--color-primary)',
  className = '',
  showLabel = false,
}: ProgressBarProps) {
  const clampedValue = Math.min(100, Math.max(0, value));

  return (
    <div className={`relative ${className}`}>
      <div className="h-2 rounded-full bg-[var(--color-surface-light)]">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${clampedValue}%`, backgroundColor: color }}
        />
      </div>
      {showLabel && (
        <span className="absolute right-0 -top-5 text-xs text-[var(--color-text-muted)]">
          {clampedValue}%
        </span>
      )}
    </div>
  );
}
