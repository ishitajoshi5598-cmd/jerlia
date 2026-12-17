type Props = { title: string; message: string };

export function EmptyState({ title, message }: Props) {
  return (
    <div className="border border-line bg-ivory-100 px-6 py-10 text-center">
      <p className="font-serif text-2xl text-ink-900">{title}</p>
      <p className="mt-2 text-sm text-ink-700">{message}</p>
    </div>
  );
}
