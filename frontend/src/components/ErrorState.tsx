type Props = { title?: string; message: string; onRetry?: () => void };

export function ErrorState({ title = "Something went wrong", message, onRetry }: Props) {
  return (
    <div className="border border-line bg-ivory-100 px-6 py-8 text-center" role="alert">
      <p className="font-serif text-2xl text-ink-900">{title}</p>
      <p className="mt-2 text-sm text-ink-700">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-5 text-sm text-emerald-800 underline underline-offset-4 hover:text-emerald-700"
        >
          Try again
        </button>
      )}
    </div>
  );
}
