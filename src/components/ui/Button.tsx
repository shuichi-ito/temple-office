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
  /** ボタンテキストの前に表示するアイコン（例: <Plus className="h-4 w-4" />） */
  icon?: React.ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={clsx(
        'inline-flex items-center gap-1.5 transition-colors duration-150 active:scale-[0.97]',
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
      {...props}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      {children}
    </button>
  );
}

type LinkButtonProps = {
  href: string;
  variant?: keyof typeof variantStyles;
  size?: keyof typeof sizeStyles;
  /** リンクテキストの前に表示するアイコン */
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
};

export function LinkButton({
  href,
  variant = 'primary',
  size = 'md',
  icon,
  className,
  children,
}: LinkButtonProps) {
  return (
    <Link
      href={href}
      className={clsx(
        'inline-flex items-center gap-1.5 transition-colors duration-150',
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      {children}
    </Link>
  );
}
