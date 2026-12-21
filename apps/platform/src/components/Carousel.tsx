// apps/platform/src/components/Carousel.tsx (NEW)
// Horizontal row of cards. On phones it swipes as before. On desktop it shows < and > buttons, and the scrollbar is hidden.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '@fustechhub/ui';

interface CarouselProps {
  children: ReactNode;
  gap?: string;
}

const arrowClass =
  'absolute top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-primary shadow-lg transition-opacity duration-state-change hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric-blue disabled:pointer-events-none disabled:opacity-0 md:flex';

export function Carousel({ children, gap = 'gap-3.5' }: CarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft < maxScroll - 4);
  }, []);

  // Re-check the edges when the cards change (for example, after the data loads) and when the window resizes.
  useEffect(() => {
    updateEdges();
    const el = trackRef.current;
    el?.addEventListener('scroll', updateEdges, { passive: true });
    window.addEventListener('resize', updateEdges);
    return () => {
      el?.removeEventListener('scroll', updateEdges);
      window.removeEventListener('resize', updateEdges);
    };
  }, [updateEdges, children]);

  function scrollByPage(direction: 1 | -1) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: 'smooth' });
  }

  const showArrows = canScrollLeft || canScrollRight;

  return (
    <div className="group relative">
      <div
        ref={trackRef}
        className={`-mx-4 flex snap-x snap-mandatory overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${gap}`}
      >
        {children}
      </div>

      {showArrows ? (
        <>
          <button
            type="button"
            onClick={() => scrollByPage(-1)}
            disabled={!canScrollLeft}
            aria-label="Scroll left"
            className={`${arrowClass} left-1`}
          >
            <Icon name="chevron_left" />
          </button>
          <button
            type="button"
            onClick={() => scrollByPage(1)}
            disabled={!canScrollRight}
            aria-label="Scroll right"
            className={`${arrowClass} right-1`}
          >
            <Icon name="chevron_right" />
          </button>
        </>
      ) : null}
    </div>
  );
}