import clsx from 'clsx';

const variantStyles = {
  error:
    'rounded border border-red-300 border-l-4 border-l-red-500 bg-red-50 p-3 text-sm text-red-700',
  info: 'rounded border-l-4 border-l-blue-500 bg-blue-50 px-3 py-2 text-sm text-blue-700',
} as const;

type AlertProps = {
  variant?: keyof typeof variantStyles;
  className?: string;
  children: React.ReactNode;
};

export function Alert({ variant = 'error', className, children }: AlertProps) {
  return (
    <div className={clsx(variantStyles[variant], className)}>{children}</div>
  );
}
