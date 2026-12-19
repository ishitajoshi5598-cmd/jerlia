export function ProductCardSkeleton() {
  return (
    <div className="bg-paper" aria-hidden="true">
      <div className="aspect-[4/5] animate-pulse bg-pearl" />
      <div className="space-y-2 px-3 pb-5 pt-3.5 sm:px-4">
        <div className="h-4 w-3/4 animate-pulse bg-mist" />
        <div className="h-3.5 w-20 animate-pulse bg-mist" />
        <div className="h-3 w-28 animate-pulse bg-mist" />
      </div>
    </div>
  );
}
