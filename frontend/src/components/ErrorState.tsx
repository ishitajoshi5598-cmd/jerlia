type Props = { title?: string; message: string; onRetry?: () => void };

export function ErrorState({ title = "Something went wrong", message, onRetry }: Props) {
  return (
    <div className="border-y border-line px-2 py-12 text-center" role="alert">
      <p className="text-lg font-medium text-ink-900">{title}</p>
      <p className="mt-2 text-sm text-ink-500">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn-secondary mt-6">
          Try again
        </button>
      )}
    </div>
  );
}
