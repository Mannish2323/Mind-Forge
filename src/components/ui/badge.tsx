import { HTMLAttributes } from 'react';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'error' | 'xp';
}

const variants = {
  default: 'bg-[var(--color-surface-light)] text-[var(--color-text)]',
  success: 'bg-[var(--color-success)]/20 text-[var(--color-success)]',
  warning: 'bg-[var(--color-warning)]/20 text-[var(--color-warning)]',
  error: 'bg-[var(--color-error)]/20 text-[var(--color-error)]',
  xp: 'bg-[var(--color-xp)]/20 text-[var(--color-xp)]',
};

export function Badge({ className = '', variant = 'default', ...props }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
