export function ProductCardSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="aspect-[4/5] animate-pulse border border-hairline bg-parchment" />
      <div className="space-y-2 px-1 pb-5 pt-4">
        <div className="h-4 w-3/4 animate-pulse bg-parchment" />
        <div className="h-3.5 w-20 animate-pulse bg-parchment" />
        <div className="h-3 w-28 animate-pulse bg-parchment" />
      </div>
    </div>
  );
}
