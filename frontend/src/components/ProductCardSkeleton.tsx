export function ProductCardSkeleton() {
  return (
    <div className="animate-pulse" aria-hidden="true">
      <div className="aspect-[4/5] bg-ivory-200 border border-line" />
      <div className="pt-4 space-y-3">
        <div className="h-3 w-28 bg-ivory-200" />
        <div className="h-7 w-3/4 bg-ivory-200" />
        <div className="h-4 w-16 bg-ivory-200" />
      </div>
    </div>
  );
}
