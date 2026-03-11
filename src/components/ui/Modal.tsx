import clsx from 'clsx';

const maxWidthStyles = {
  sm: 'max-w-sm',
  md: 'max-w-md',
} as const;

type ModalProps = {
  open: boolean;
  onClose?: () => void;
  maxWidth?: keyof typeof maxWidthStyles;
  children: React.ReactNode;
};

export function Modal({
  open,
  onClose,
  maxWidth = 'sm',
  children,
}: ModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        className={clsx(
          'mx-4 w-full rounded-lg bg-white p-6 shadow-lg',
          maxWidthStyles[maxWidth],
        )}
      >
        {children}
      </div>
    </div>
  );
}
