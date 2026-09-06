import { InputHTMLAttributes, forwardRef } from 'react';

const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className = '', ...props }, ref) => (
    <input
      ref={ref}
      className={`w-full px-4 py-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-surface-light)] text-[var(--color-text)] placeholder-[var(--color-text-muted)] focus:outline-none focus:border-[var(--color-primary)] transition-colors ${className}`}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export { Input };
