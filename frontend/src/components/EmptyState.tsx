type Props = { title: string; message: string };

export function EmptyState({ title, message }: Props) {
  return (
    <div className="border-y border-line px-2 py-16 text-center">
      <p className="text-lg font-medium text-ink-900">{title}</p>
      <p className="mt-2 text-sm text-ink-500">{message}</p>
    </div>
  );
}
