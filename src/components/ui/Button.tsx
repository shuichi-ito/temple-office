import clsx from 'clsx';
import Link from 'next/link';

const variantStyles = {
  primary:
    'rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50',
  secondary: 'rounded border bg-white hover:bg-gray-100',
  danger:
    'rounded border border-red-300 bg-white text-red-600 hover:bg-red-50',
  orange:
    'rounded border border-orange-300 bg-white text-orange-600 hover:bg-orange-50',
  green:
    'rounded border border-green-300 bg-white text-green-600 hover:bg-green-50',
} as const;

const sizeStyles = {
  sm: 'px-3 py-1 text-xs',
  md: 'px-4 py-2 text-sm',
} as const;

type ButtonProps = {
  variant?: keyof typeof variantStyles;
  size?: keyof typeof sizeStyles;
} & React.ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      className={clsx(variantStyles[variant], sizeStyles[size], className)}
      {...props}
    />
  );
}

type LinkButtonProps = {
  href: string;
  variant?: keyof typeof variantStyles;
  size?: keyof typeof sizeStyles;
  className?: string;
  children: React.ReactNode;
};

export function LinkButton({
  href,
  variant = 'primary',
  size = 'md',
  className,
  children,
}: LinkButtonProps) {
  return (
    <Link
      href={href}
      className={clsx(
        'inline-block',
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
    >
      {children}
    </Link>
  );
}
