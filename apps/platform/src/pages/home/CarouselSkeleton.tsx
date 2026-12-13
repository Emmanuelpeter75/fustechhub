type CarouselSkeletonProps = {
  cardClassName: string;
};

// Placeholder cards shown while a horizontal list is loading.
export function CarouselSkeleton({ cardClassName }: CarouselSkeletonProps) {
  return (
    <div className="-mx-4 flex gap-3.5 overflow-hidden px-4 pb-2">
      <span className="sr-only">Loading</span>
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          aria-hidden="true"
          className={`shrink-0 animate-pulse rounded-2xl bg-light-surface-container ${cardClassName}`}
        />
      ))}
    </div>
  );
}