export function ProductCardSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="aspect-square animate-pulse bg-mist" />
      <div className="space-y-2 pb-5 pt-3">
        <div className="h-4 w-3/4 animate-pulse bg-mist" />
        <div className="h-3.5 w-20 animate-pulse bg-mist" />
        <div className="h-3 w-16 animate-pulse bg-champagne/40" />
      </div>
    </div>
  );
}
