/**
 * Lightweight desktop-only cursor follower pill revealed exclusively when
 * hovering editorial photography (`[data-anim-photo-hover]`). Positioned and
 * scaled smoothly by `gsap.quickTo` inside `useHomeScrollChoreography`.
 */
export function PhotoCursorPill() {
  return (
    <div
      data-anim-cursor-pill
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-50 hidden scale-0 rounded-full border border-olive-nocturne/20 bg-[rgba(241,235,221,0.92)] px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-olive-nocturne opacity-0 shadow-sm backdrop-blur-[8px] md:inline-flex md:items-center md:justify-center"
    >
      <span data-anim-cursor-pill-label>Explore</span>
    </div>
  );
}
