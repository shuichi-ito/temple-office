import clsx from 'clsx';

const variantStyles = {
  list: 'mt-4 overflow-hidden rounded-lg bg-white shadow-sm',
  detail: 'mt-4 rounded-lg bg-white p-6 shadow-sm',
  form: 'mt-4 max-w-lg rounded-lg bg-white p-6 shadow-sm',
} as const;

type CardProps = {
  variant?: keyof typeof variantStyles;
  className?: string;
  children: React.ReactNode;
};

export function Card({ variant = 'list', className, children }: CardProps) {
  return (
    <div className={clsx(variantStyles[variant], className)}>{children}</div>
  );
}
