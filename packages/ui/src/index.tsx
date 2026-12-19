import React from 'react';

export const DESIGN_TOKENS = {
  colors: {
    primaryNavy: '#14243A',
    primaryBlue: '#356AE6',
    secondaryBlue: '#EAF1FF',
    background: '#F7F9FC',
    surface: '#FFFFFF',
    textPrimary: '#172033',
    textSecondary: '#697586',
    border: '#E4E9F0',
    success: '#159B69',
    warning: '#E8A23A',
    danger: '#DC5555',
  },
} as const;

export function cn(...classes: Array<string | undefined | null | false>): string {
  return classes.filter(Boolean).join(' ');
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading, disabled, children, ...props }, ref) => {
    const base =
      'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#356AE6] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer';
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary: 'bg-[#356AE6] text-white hover:bg-[#2957C7]',
      secondary: 'bg-[#EAF1FF] text-[#356AE6] hover:bg-[#DCE7FE]',
      outline: 'border border-[#E4E9F0] bg-white text-[#172033] hover:bg-[#F7F9FC]',
      ghost: 'text-[#697586] hover:bg-[#F7F9FC] hover:text-[#172033]',
      danger: 'bg-[#DC5555] text-white hover:bg-[#C04444]',
    };
    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-8 px-3 text-xs',
      md: 'h-10 px-4 text-sm',
      lg: 'h-11 px-6 text-base',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      >
        {loading && (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        )}
        {children}
      </button>
    );
  },
);
Button.displayName = 'Button';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? props.name ?? generatedId;
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-sm font-medium text-[#172033]">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          className={cn(
            'h-10 w-full rounded-lg border bg-white px-3 text-sm text-[#172033] placeholder:text-[#697586] focus:outline-none focus:ring-2 focus:ring-[#356AE6]',
            error ? 'border-[#DC5555]' : 'border-[#E4E9F0]',
            className,
          )}
          {...props}
        />
        {error && <p className="text-xs text-[#DC5555]">{error}</p>}
        {!error && hint && <p className="text-xs text-[#697586]">{hint}</p>}
      </div>
    );
  },
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id ?? props.name ?? generatedId;
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={textareaId} className="text-sm font-medium text-[#172033]">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          aria-invalid={Boolean(error)}
          className={cn(
            'w-full rounded-lg border bg-white px-3 py-2 text-sm text-[#172033] placeholder:text-[#697586] focus:outline-none focus:ring-2 focus:ring-[#356AE6]',
            error ? 'border-[#DC5555]' : 'border-[#E4E9F0]',
            className,
          )}
          {...props}
        />
        {error && <p className="text-xs text-[#DC5555]">{error}</p>}
      </div>
    );
  },
);
Textarea.displayName = 'Textarea';

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('rounded-xl border border-[#E4E9F0] bg-white shadow-xs', className)}>
      {children}
    </div>
  );
}

export type BadgeVariant = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export function Badge({
  variant = 'neutral',
  className,
  children,
}: {
  variant?: BadgeVariant;
  className?: string;
  children: React.ReactNode;
}) {
  const styles: Record<BadgeVariant, string> = {
    neutral: 'bg-[#F7F9FC] text-[#697586] border-[#E4E9F0]',
    info: 'bg-[#EAF1FF] text-[#356AE6] border-[#C9DBFF]',
    success: 'bg-[#ECFDF5] text-[#159B69] border-[#BBEFD9]',
    warning: 'bg-[#FFF8EB] text-[#B97717] border-[#F7DFB5]',
    danger: 'bg-[#FEF2F2] text-[#DC5555] border-[#F7C6C6]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
        styles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-[#E4E9F0]', className)} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E4E9F0] bg-white px-6 py-12 text-center">
      {icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF1FF] text-[#356AE6]">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-[#172033]">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-[#697586]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, id, children, ...props }, ref) => {
    const generatedId = React.useId();
    const selectId = id ?? props.name ?? generatedId;
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={selectId} className="text-sm font-medium text-[#172033]">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          aria-invalid={Boolean(error)}
          className={cn(
            'h-10 w-full rounded-lg border bg-white px-3 text-sm text-[#172033] focus:outline-none focus:ring-2 focus:ring-[#356AE6]',
            error ? 'border-[#DC5555]' : 'border-[#E4E9F0]',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        {error && <p className="text-xs text-[#DC5555]">{error}</p>}
      </div>
    );
  },
);
Select.displayName = 'Select';

export function Modal({
  open,
  onClose,
  title,
  maxWidth = 'lg',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: 'md' | 'lg' | '2xl' | '3xl';
  children: React.ReactNode;
}) {
  if (!open) return null;
  const widthMap = {
    md: 'max-w-md',
    lg: 'max-w-lg',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${widthMap[maxWidth]} rounded-2xl border border-[#E4E9F0] bg-white p-6 shadow-2xl max-h-[92vh] overflow-y-auto`}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[#E4E9F0] pb-3">
          <h2 className="text-base font-semibold text-[#14243A]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-[#697586] hover:bg-[#F7F9FC] cursor-pointer"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
