import { useEffect, useState, useRef } from 'react';

interface LazyLoadOptions extends IntersectionObserverInit {
  freezeOnceVisible?: boolean;
}

export function useLazyLoad({
  threshold = 0,
  root = null,
  rootMargin = '50px',
  freezeOnceVisible = true,
}: LazyLoadOptions = {}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    if (freezeOnceVisible && isVisible) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const isElementVisible = entry.isIntersecting;
        if (isElementVisible) {
          setIsVisible(true);
          if (freezeOnceVisible) {
            observer.unobserve(element);
          }
        } else if (!freezeOnceVisible) {
          setIsVisible(false);
        }
      },
      { threshold, root, rootMargin }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, isVisible, threshold, root, rootMargin, freezeOnceVisible]);

  return { ref, isVisible };
}
