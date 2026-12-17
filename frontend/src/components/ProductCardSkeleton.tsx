export function ProductCardSkeleton() {
  return (
    <div className="animate-pulse" aria-hidden="true">
      <div className="aspect-square bg-mist" />
      <div className="pt-3 space-y-2">
        <div className="h-4 w-3/4 bg-mist" />
        <div className="h-4 w-16 bg-mist" />
      </div>
    </div>
  );
}
