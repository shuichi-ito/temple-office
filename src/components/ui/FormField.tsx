import clsx from 'clsx';

export const inputStyles =
  'w-full rounded border px-3 py-2 transition-colors duration-150 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none';

type FormFieldProps = {
  label: string;
  required?: boolean;
  error?: string;
  className?: string;
  children: React.ReactNode;
};

export function FormField({
  label,
  required,
  error,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={clsx(className)}>
      <label className="mb-1 block text-sm font-medium">
        {label}
        {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {error && <p className="mt-1 text-sm text-red-500">{error}</p>}
    </div>
  );
}
