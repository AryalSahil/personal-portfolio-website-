import { useEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Staggered entrance timeline for hero content on mount.
 * Targets children marked with `data-hero-reveal` inside `containerRef`.
 * Respects `prefers-reduced-motion` and cleans up via `gsap.context()`.
 */
export function useHeroTimeline(containerRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = containerRef.current;
    if (!root || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray<HTMLElement>('[data-hero-reveal]');
      if (items.length === 0) return;

      gsap.fromTo(
        items,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.72,
          ease: 'power3.out',
          stagger: 0.08,
          clearProps: 'transform,opacity',
        },
      );

      const media = root.querySelector('[data-hero-media]');
      if (media) {
        gsap.fromTo(
          media,
          { opacity: 0, scale: 0.96, y: 16 },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            duration: 0.85,
            ease: 'power3.out',
            delay: 0.14,
            clearProps: 'transform,opacity',
          },
        );
      }
    }, root);

    return () => ctx.revert();
  }, [containerRef]);
}

/**
 * Scroll-triggered subtle reveal for sections and cards inside `containerRef`.
 * Elements marked with `data-reveal` or `data-reveal-card` animate smoothly into view.
 */
export function useScrollReveals(containerRef: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useEffect(() => {
    const root = containerRef.current;
    if (!root || prefersReducedMotion()) return;

    let rafId: number | null = null;
    const isNearViewport = (el: HTMLElement): boolean => {
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight || 800;
      return rect.top <= vh * 0.96;
    };

    const ctx = gsap.context(() => {
      const sections = gsap.utils.toArray<HTMLElement>('[data-reveal]');
      sections.forEach((el) => {
        if (isNearViewport(el)) {
          gsap.fromTo(
            el,
            { opacity: 0.01, y: 18 },
            {
              opacity: 1,
              y: 0,
              duration: 0.55,
              ease: 'power2.out',
              clearProps: 'transform,opacity',
            },
          );
          return;
        }
        gsap.fromTo(
          el,
          { opacity: 0, y: 22 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            immediateRender: false,
            scrollTrigger: {
              trigger: el,
              start: 'top 92%',
              once: true,
            },
          },
        );
      });

      const grids = gsap.utils.toArray<HTMLElement>('[data-reveal-stagger]');
      grids.forEach((grid) => {
        const cards = grid.querySelectorAll<HTMLElement>('[data-reveal-item]');
        if (cards.length === 0) return;
        if (isNearViewport(grid)) {
          gsap.fromTo(
            cards,
            { opacity: 0.01, y: 14 },
            {
              opacity: 1,
              y: 0,
              duration: 0.5,
              ease: 'power2.out',
              stagger: 0.05,
              clearProps: 'transform,opacity',
            },
          );
          return;
        }
        gsap.fromTo(
          cards,
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.55,
            ease: 'power2.out',
            stagger: 0.06,
            clearProps: 'transform,opacity',
            immediateRender: false,
            scrollTrigger: {
              trigger: grid,
              start: 'top 92%',
              once: true,
            },
          },
        );
      });
    }, root);

    rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      ctx.revert();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [containerRef, ...deps]);
}

