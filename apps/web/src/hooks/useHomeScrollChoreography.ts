import { type RefObject } from 'react';
import {
  ensureGsapRegistered,
  gsap,
  ScrollTrigger,
  shouldSkipMotion,
  SplitText,
  useIsomorphicLayoutEffect,
} from '../lib/motion';
import { useLenisSmoothScroll } from './useLenisSmoothScroll';

/**
 * Orchestrates Lenis smooth scrolling and Noomo-inspired GSAP ScrollTrigger
 * choreography across all Home page sections (`[data-anim-*]` targets).
 * Automatically bypassed during SSR, in jsdom tests, and when
 * `prefers-reduced-motion: reduce` is enabled.
 */
export function useHomeScrollChoreography(
  rootRef: RefObject<HTMLElement | null>,
  depsKey: string,
): void {
  useLenisSmoothScroll({ scopeRef: rootRef });

  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || shouldSkipMotion() || !ensureGsapRegistered()) {
      return undefined;
    }

    const mm = gsap.matchMedia();

    const ctx = gsap.context(() => {
      const createMaskedLineReveal = (
        target: Element | null,
        options: {
          duration?: number;
          stagger?: number;
          ease?: string;
          delay?: number;
          autoSplit?: boolean;
          scrollTrigger?: ScrollTrigger.Vars;
          timeline?: gsap.core.Timeline;
          position?: gsap.Position;
        },
      ) => {
        if (!target) {
          return undefined;
        }
        const rect = target.getBoundingClientRect();
        if (options.scrollTrigger && rect.bottom < 0) {
          return undefined;
        }

        let hasCompleted = false;
        let activeTween: gsap.core.Tween | undefined;

        return SplitText.create(target, {
          type: 'lines',
          mask: 'lines',
          linesClass: 'anim-line',
          autoSplit: options.autoSplit ?? false,
          onSplit(self) {
            if (hasCompleted || self.lines.length === 0) {
              return;
            }
            if (activeTween) {
              activeTween.scrollTrigger?.kill();
              activeTween.kill();
            }

            const tweenVars: gsap.TweenVars = {
              yPercent: 110,
              duration: options.duration ?? 0.95,
              stagger: options.stagger ?? 0.08,
              ease: options.ease ?? 'power4.out',
              delay: options.delay ?? 0,
              clearProps: 'transform',
              onComplete: () => {
                hasCompleted = true;
                self.revert();
              },
            };

            if (options.scrollTrigger) {
              tweenVars.scrollTrigger = options.scrollTrigger;
            }

            if (options.timeline) {
              options.timeline.from(self.lines, tweenVars, options.position);
            } else {
              activeTween = gsap.from(self.lines, tweenVars);
            }
          },
        });
      };

      const heroSection = root.querySelector('[data-anim-section="hero"]');
      const spaceSection = root.querySelector('[data-anim-section="space"]');
      const craftSection = root.querySelector('[data-anim-section="craft"]');
      const bandSection = root.querySelector('[data-anim-section="band"]');
      const voicesSection = root.querySelector('[data-anim-section="voices"]');
      const visitSection = root.querySelector('[data-anim-section="visit"]');

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // -------------------------------------------------------------------
        // Section 1: Hero & Service Status Band (Immediate Above-the-Fold)
        // -------------------------------------------------------------------
        if (heroSection) {
          const heroEyebrow = heroSection.querySelector(
            '[data-anim-hero-eyebrow]',
          );
          const heroTitle = heroSection.querySelector('[data-anim-hero-title]');
          const heroTagline = heroSection.querySelector(
            '[data-anim-hero-tagline]',
          );
          const heroBody = heroSection.querySelector('[data-anim-hero-body]');
          const heroCtas = heroSection.querySelector('[data-anim-hero-ctas]');
          const heroRule = heroSection.querySelector('[data-anim-hero-rule]');
          const heroMetaCols = Array.from(
            heroSection.querySelectorAll('[data-anim-hero-meta-col]'),
          );
          const heroFrameClip = heroSection.querySelector(
            '[data-anim-hero-frame-clip]',
          );
          const heroImgReveal = heroSection.querySelector(
            '[data-anim-hero-img-reveal]',
          );
          const heroCaption = heroSection.querySelector(
            '[data-anim-hero-caption]',
          );

          const tlHeroEntrance = gsap.timeline();

          if (heroEyebrow) {
            tlHeroEntrance.from(
              heroEyebrow,
              {
                y: 22,
                opacity: 0,
                duration: 0.7,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
              },
              0,
            );
          }

          createMaskedLineReveal(heroTitle, {
            duration: 0.95,
            stagger: 0.08,
            ease: 'power4.out',
            timeline: tlHeroEntrance,
            position: 0.06,
          });

          createMaskedLineReveal(heroTagline, {
            duration: 0.95,
            stagger: 0.08,
            ease: 'power4.out',
            timeline: tlHeroEntrance,
            position: 0.16,
          });

          const heroFadeGroup = [heroBody, heroCtas].filter(
            (el): el is Element => el !== null,
          );
          if (heroFadeGroup.length > 0) {
            tlHeroEntrance.from(
              heroFadeGroup,
              {
                y: 22,
                opacity: 0,
                duration: 0.75,
                stagger: 0.07,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
              },
              0.24,
            );
          }

          if (heroFrameClip) {
            tlHeroEntrance.fromTo(
              heroFrameClip,
              { clipPath: 'inset(10% 0% 10% 0%)' },
              {
                clipPath: 'inset(0% 0% 0% 0%)',
                duration: 1.15,
                ease: 'power3.inOut',
                clearProps: 'clipPath',
              },
              0.08,
            );
          }

          if (heroImgReveal) {
            tlHeroEntrance.from(
              heroImgReveal,
              {
                scale: 1.14,
                duration: 1.15,
                ease: 'power3.inOut',
                clearProps: 'transform',
              },
              0.08,
            );
          }

          if (heroCaption) {
            tlHeroEntrance.from(
              heroCaption,
              {
                y: 12,
                opacity: 0,
                duration: 0.65,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
              },
              0.42,
            );
          }

          if (heroRule) {
            tlHeroEntrance.from(
              heroRule,
              {
                scaleX: 0,
                transformOrigin: 'left center',
                duration: 0.75,
                ease: 'power3.inOut',
                clearProps: 'transform',
              },
              0.3,
            );
          }

          if (heroMetaCols.length > 0) {
            tlHeroEntrance.from(
              heroMetaCols,
              {
                y: 16,
                opacity: 0,
                duration: 0.65,
                stagger: 0.08,
                ease: 'power3.out',
                clearProps: 'transform,opacity',
              },
              0.35,
            );
          }

          // Hero Multi-Plane Scroll Parallax
          const heroGlow = heroSection.querySelector('[data-anim-hero-glow]');
          const heroCopyTop = heroSection.querySelector(
            '[data-anim-hero-copy-top]',
          );
          const heroFrameParallax = heroSection.querySelector(
            '[data-anim-hero-frame-parallax]',
          );
          const heroImgParallax = heroSection.querySelector(
            '[data-anim-hero-img-parallax]',
          );
          const heroMeta = heroSection.querySelector('[data-anim-hero-meta]');

          const heroScrollTrigger: ScrollTrigger.Vars = {
            trigger: heroSection,
            start: 'top top',
            end: 'bottom top',
            scrub: 1,
          };

          if (heroGlow) {
            gsap.fromTo(
              heroGlow,
              { xPercent: 0, yPercent: 0 },
              {
                xPercent: 8,
                yPercent: 18,
                ease: 'none',
                scrollTrigger: heroScrollTrigger,
              },
            );
          }

          if (heroCopyTop) {
            gsap.fromTo(
              heroCopyTop,
              { yPercent: 0 },
              {
                yPercent: -14,
                ease: 'none',
                scrollTrigger: heroScrollTrigger,
              },
            );
          }

          if (heroFrameParallax) {
            gsap.fromTo(
              heroFrameParallax,
              { yPercent: 0 },
              {
                yPercent: 8,
                ease: 'none',
                scrollTrigger: heroScrollTrigger,
              },
            );
          }

          if (heroImgParallax) {
            gsap.fromTo(
              heroImgParallax,
              { yPercent: 0, scale: 1.04 },
              {
                yPercent: -6,
                scale: 1.16,
                ease: 'none',
                scrollTrigger: heroScrollTrigger,
              },
            );
          }

          if (heroMeta) {
            gsap.fromTo(
              heroMeta,
              { yPercent: 0 },
              {
                yPercent: -6,
                ease: 'none',
                scrollTrigger: heroScrollTrigger,
              },
            );
          }
        }

        // -------------------------------------------------------------------
        // Section 2: 01 · The Space — Sunlit Interior Editorial Showcase
        // -------------------------------------------------------------------
        if (spaceSection) {
          const watermark = spaceSection.querySelector(
            '[data-anim-space-watermark]',
          );
          const spaceEyebrow = spaceSection.querySelector(
            '[data-anim-space-eyebrow]',
          );
          const spaceTitle = spaceSection.querySelector(
            '[data-anim-space-title]',
          );
          const spaceCta = spaceSection.querySelector('[data-anim-space-cta]');
          const inkContainer = spaceSection.querySelector(
            '[data-anim-ink-container]',
          );
          const inkWords = Array.from(
            spaceSection.querySelectorAll('[data-anim-ink-word]'),
          );
          const spacePhotoWrap = spaceSection.querySelector(
            '[data-anim-space-photo-wrap]',
          );
          const spacePhotoClip = spaceSection.querySelector(
            '[data-anim-space-photo-clip]',
          );
          const spacePhotoImg = spaceSection.querySelector(
            '[data-anim-space-photo-img]',
          );
          const spaceBrassFrame = spaceSection.querySelector(
            '[data-anim-space-brass-frame]',
          );

          if (watermark) {
            gsap.fromTo(
              watermark,
              { xPercent: -6 },
              {
                xPercent: 6,
                ease: 'none',
                scrollTrigger: {
                  trigger: spaceSection,
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: 1.2,
                },
              },
            );
          }

          const spaceSlideItems = [spaceEyebrow, spaceCta].filter(
            (el): el is Element => el !== null,
          );
          if (
            spaceSlideItems.length > 0 &&
            spaceSection.getBoundingClientRect().bottom >= 0
          ) {
            gsap.from(spaceSlideItems, {
              y: 26,
              opacity: 0,
              duration: 0.78,
              stagger: 0.12,
              ease: 'power3.out',
              immediateRender: false,
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: spaceSection,
                start: 'top 80%',
                once: true,
              },
            });
          }

          createMaskedLineReveal(spaceTitle, {
            duration: 0.9,
            stagger: 0.08,
            ease: 'power4.out',
            autoSplit: true,
            scrollTrigger: {
              trigger: spaceSection,
              start: 'top 80%',
              once: true,
            },
          });

          if (inkContainer && inkWords.length > 0) {
            gsap.fromTo(
              inkWords,
              { opacity: 0.28 },
              {
                opacity: 1,
                stagger: 0.02,
                ease: 'none',
                scrollTrigger: {
                  trigger: inkContainer,
                  start: 'top 78%',
                  end: 'center 42%',
                  scrub: 0.8,
                },
              },
            );
          }

          if (spacePhotoWrap) {
            if (
              spacePhotoClip &&
              spacePhotoWrap.getBoundingClientRect().bottom >= 0
            ) {
              gsap.fromTo(
                spacePhotoClip,
                { clipPath: 'inset(12% 0% 0% 0%)' },
                {
                  clipPath: 'inset(0% 0% 0% 0%)',
                  duration: 1.0,
                  ease: 'power3.out',
                  clearProps: 'clipPath',
                  scrollTrigger: {
                    trigger: spacePhotoWrap,
                    start: 'top 82%',
                    once: true,
                  },
                },
              );
            }

            if (spacePhotoImg) {
              gsap.fromTo(
                spacePhotoImg,
                { yPercent: -6, scale: 1.18 },
                {
                  yPercent: 6,
                  scale: 1.14,
                  ease: 'none',
                  scrollTrigger: {
                    trigger: spacePhotoWrap,
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: 1,
                  },
                },
              );
            }

            if (spaceBrassFrame) {
              gsap.fromTo(
                spaceBrassFrame,
                { y: 24 },
                {
                  y: -24,
                  ease: 'none',
                  scrollTrigger: {
                    trigger: spacePhotoWrap,
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: 1,
                  },
                },
              );
            }
          }
        }

        // -------------------------------------------------------------------
        // Section 3: 02 · Coffee & Kitchen — Base Reveals
        // -------------------------------------------------------------------
        if (craftSection) {
          const craftLeft = craftSection.querySelector(
            '[data-anim-craft-left]',
          );
          const craftImg = craftSection.querySelector('[data-anim-craft-img]');
          const ledger = craftSection.querySelector('[data-anim-ledger]');
          const ledgerLines = Array.from(
            craftSection.querySelectorAll('[data-anim-ledger-line]'),
          );
          const ledgerRowsContent = Array.from(
            craftSection.querySelectorAll('[data-anim-ledger-row-content]'),
          );
          const craftCtas = craftSection.querySelector('[data-anim-craft-ctas]');

          if (craftImg && craftSection.getBoundingClientRect().bottom >= 0) {
            gsap.from(craftImg, {
              scale: 1.12,
              duration: 1.05,
              ease: 'power3.out',
              clearProps: 'transform',
              scrollTrigger: {
                trigger: craftLeft ?? craftSection,
                start: 'top 82%',
                once: true,
              },
            });
          }

          if (ledger && ledger.getBoundingClientRect().bottom >= 0) {
            if (ledgerLines.length > 0) {
              gsap.from(ledgerLines, {
                scaleX: 0,
                transformOrigin: 'left center',
                duration: 0.85,
                stagger: 0.12,
                ease: 'power3.inOut',
                clearProps: 'transform',
                scrollTrigger: {
                  trigger: ledger,
                  start: 'top 84%',
                  once: true,
                },
              });
            }

            if (ledgerRowsContent.length > 0) {
              gsap.from(ledgerRowsContent, {
                y: 18,
                opacity: 0,
                duration: 0.68,
                stagger: 0.1,
                ease: 'power3.out',
                immediateRender: false,
                clearProps: 'transform,opacity',
                scrollTrigger: {
                  trigger: ledger,
                  start: 'top 84%',
                  once: true,
                },
              });
            }
          }

          if (craftCtas && craftCtas.getBoundingClientRect().bottom >= 0) {
            gsap.from(craftCtas, {
              y: 20,
              opacity: 0,
              duration: 0.7,
              ease: 'power3.out',
              immediateRender: false,
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: craftCtas,
                start: 'top 88%',
                once: true,
              },
            });
          }
        }

        // -------------------------------------------------------------------
        // Section 4: Full-Width Kinetic Editorial Band
        // -------------------------------------------------------------------
        if (bandSection) {
          const bandRules = Array.from(
            bandSection.querySelectorAll('[data-anim-band-rule]'),
          );
          const bandHeading = bandSection.querySelector(
            '[data-anim-band-heading]',
          );
          const bandCtas = Array.from(
            bandSection.querySelectorAll('[data-anim-band-cta]'),
          );

          if (
            bandRules.length > 0 &&
            bandSection.getBoundingClientRect().bottom >= 0
          ) {
            gsap.from(bandRules, {
              scaleX: 0,
              transformOrigin: 'center center',
              duration: 0.9,
              stagger: 0.08,
              ease: 'power3.inOut',
              clearProps: 'transform',
              scrollTrigger: {
                trigger: bandSection,
                start: 'top 86%',
                once: true,
              },
            });
          }

          if (bandHeading) {
            gsap.fromTo(
              bandHeading,
              { x: -20 },
              {
                x: 20,
                ease: 'none',
                scrollTrigger: {
                  trigger: bandSection,
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: 1,
                },
              },
            );
          }

          if (
            bandCtas.length > 0 &&
            bandSection.getBoundingClientRect().bottom >= 0
          ) {
            gsap.from(bandCtas, {
              y: 20,
              opacity: 0,
              duration: 0.72,
              stagger: 0.1,
              ease: 'power3.out',
              immediateRender: false,
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: bandSection,
                start: 'top 86%',
                once: true,
              },
            });
          }
        }

        // -------------------------------------------------------------------
        // Section 6: Visit Us & Architectural Site Pin 3D Card
        // -------------------------------------------------------------------
        if (visitSection) {
          const visitLeft = visitSection.querySelector(
            '[data-anim-visit-left]',
          );
          const visitTitle = visitSection.querySelector(
            '[data-anim-visit-title]',
          );
          const visitList = visitSection.querySelector(
            '[data-anim-visit-list]',
          );
          const visitLines = Array.from(
            visitSection.querySelectorAll('[data-anim-visit-line]'),
          );
          const visitRows = Array.from(
            visitSection.querySelectorAll('[data-anim-visit-row]'),
          );
          const visitBoxes = Array.from(
            visitSection.querySelectorAll('[data-anim-visit-box]'),
          );
          const visitCtas = visitSection.querySelector('[data-anim-visit-ctas]');
          const pinPerspective = visitSection.querySelector(
            '[data-anim-pin-perspective]',
          );
          const pinCard = visitSection.querySelector('[data-anim-pin-card]');
          const pinGrid = visitSection.querySelector('[data-anim-pin-grid]');
          const coordBar = visitSection.querySelector('[data-anim-coord-bar]');
          const pinRing = visitSection.querySelector('[data-anim-pin-ring]');

          createMaskedLineReveal(visitTitle, {
            duration: 0.9,
            stagger: 0.08,
            ease: 'power4.out',
            autoSplit: true,
            scrollTrigger: {
              trigger: visitLeft ?? visitSection,
              start: 'top 84%',
              once: true,
            },
          });

          if (visitList && visitList.getBoundingClientRect().bottom >= 0) {
            if (visitLines.length > 0) {
              gsap.from(visitLines, {
                scaleX: 0,
                transformOrigin: 'left center',
                duration: 0.8,
                stagger: 0.1,
                ease: 'power3.inOut',
                clearProps: 'transform',
                scrollTrigger: {
                  trigger: visitList,
                  start: 'top 85%',
                  once: true,
                },
              });
            }
            if (visitRows.length > 0) {
              gsap.from(visitRows, {
                y: 16,
                opacity: 0,
                duration: 0.65,
                stagger: 0.1,
                ease: 'power3.out',
                immediateRender: false,
                clearProps: 'transform,opacity',
                scrollTrigger: {
                  trigger: visitList,
                  start: 'top 85%',
                  once: true,
                },
              });
            }
          }

          const visitBottomGroup = [
            ...visitBoxes,
            ...(visitCtas ? [visitCtas] : []),
          ];
          if (
            visitBottomGroup.length > 0 &&
            visitSection.getBoundingClientRect().bottom >= 0
          ) {
            gsap.from(visitBottomGroup, {
              y: 20,
              opacity: 0,
              duration: 0.72,
              stagger: 0.1,
              ease: 'power3.out',
              immediateRender: false,
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: visitBoxes[0] ?? visitSection,
                start: 'top 88%',
                once: true,
              },
            });
          }

          if (pinPerspective && pinCard) {
            gsap.fromTo(
              pinCard,
              {
                rotateY: -7,
                rotateX: 5,
                scale: 0.93,
                y: 40,
                transformPerspective: 1200,
              },
              {
                rotateY: 0,
                rotateX: 0,
                scale: 1,
                y: 0,
                ease: 'none',
                scrollTrigger: {
                  trigger: pinPerspective,
                  start: 'top 85%',
                  end: 'center 48%',
                  scrub: 1,
                },
              },
            );

            if (pinGrid) {
              gsap.fromTo(
                pinGrid,
                { y: -20 },
                {
                  y: 20,
                  ease: 'none',
                  scrollTrigger: {
                    trigger: pinCard,
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: 1,
                  },
                },
              );
            }

            if (coordBar && pinCard.getBoundingClientRect().bottom >= 0) {
              gsap.from(coordBar, {
                scaleY: 0,
                transformOrigin: 'top center',
                duration: 0.75,
                ease: 'power3.out',
                clearProps: 'transform',
                scrollTrigger: {
                  trigger: pinCard,
                  start: 'top 78%',
                  once: true,
                },
              });
            }

            if (pinRing) {
              gsap.to(pinRing, {
                scale: 1.08,
                opacity: 0.45,
                repeat: -1,
                yoyo: true,
                duration: 2.4,
                ease: 'sine.inOut',
              });
            }
          }
        }
      });

      // ---------------------------------------------------------------------
      // Tablet & Desktop Counter-Parallax for 02 · Coffee & Kitchen
      // ---------------------------------------------------------------------
      mm.add(
        '(min-width: 768px) and (prefers-reduced-motion: no-preference)',
        () => {
          if (!craftSection) {
            return undefined;
          }
          const craftLeft = craftSection.querySelector(
            '[data-anim-craft-left]',
          );
          const craftRight = craftSection.querySelector(
            '[data-anim-craft-right]',
          );

          if (craftLeft) {
            gsap.fromTo(
              craftLeft,
              { y: 36 },
              {
                y: -36,
                ease: 'none',
                scrollTrigger: {
                  trigger: craftSection,
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: 1,
                },
              },
            );
          }

          if (craftRight) {
            gsap.fromTo(
              craftRight,
              { y: -16 },
              {
                y: 16,
                ease: 'none',
                scrollTrigger: {
                  trigger: craftSection,
                  start: 'top bottom',
                  end: 'bottom top',
                  scrub: 1,
                },
              },
            );
          }

          return undefined;
        },
      );

      // ---------------------------------------------------------------------
      // Section 5 Desktop: Pinned Split-Screen & Horizontal Scrubbed Track
      // ---------------------------------------------------------------------
      mm.add(
        '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
        () => {
          if (!voicesSection) {
            return undefined;
          }
          const viewport = voicesSection.querySelector(
            '[data-anim-voices-viewport]',
          );
          const track = voicesSection.querySelector('[data-anim-voices-track]');
          const cards = Array.from(
            voicesSection.querySelectorAll<HTMLElement>('[data-voice-card]'),
          );
          const progressFill = voicesSection.querySelector(
            '[data-anim-voices-progress]',
          );
          const counterEl = voicesSection.querySelector(
            '[data-anim-voices-counter]',
          );

          if (!viewport || !track || cards.length === 0) {
            return undefined;
          }

          voicesSection.setAttribute('data-testimonials-pinned', 'true');
          if (progressFill) {
            gsap.set(progressFill, {
              scaleX: 0.25,
              transformOrigin: 'left center',
            });
          }

          const getTravel = () =>
            Math.max(0, track.scrollWidth - viewport.clientWidth);

          const updateCardFocus = (progress: number) => {
            if (progressFill) {
              gsap.set(progressFill, { scaleX: 0.25 + progress * 0.75 });
            }
            if (counterEl) {
              const activeIdx = Math.min(
                cards.length - 1,
                Math.floor(progress * cards.length * 0.999),
              );
              counterEl.textContent = String(activeIdx + 1).padStart(2, '0');
            }

            const viewportRect = viewport.getBoundingClientRect();
            const focalCenter = viewportRect.left + viewportRect.width * 0.42;

            for (const card of cards) {
              const cardRect = card.getBoundingClientRect();
              const cardCenter = cardRect.left + cardRect.width * 0.5;
              const dist = Math.abs(cardCenter - focalCenter);
              const focusRatio = Math.max(
                0,
                1 - dist / Math.max(1, viewportRect.width * 0.58),
              );
              gsap.set(card, {
                opacity: 0.72 + focusRatio * 0.28,
                y: (1 - focusRatio) * 8,
              });
            }
          };

          const tlTrack = gsap.timeline({
            scrollTrigger: {
              trigger: voicesSection,
              pin: true,
              anticipatePin: 1,
              scrub: 1,
              start: 'top top',
              end: () => `+=${String(Math.round(window.innerHeight * 1.8))}`,
              invalidateOnRefresh: true,
              onRefresh: (self) => {
                updateCardFocus(self.progress);
              },
              onUpdate: (self) => {
                updateCardFocus(self.progress);
              },
            },
          });

          tlTrack.to(track, {
            x: () => -getTravel(),
            ease: 'none',
          });

          return () => {
            voicesSection.removeAttribute('data-testimonials-pinned');
          };
        },
      );

      // ---------------------------------------------------------------------
      // Section 5 Mobile & Tablet: Staggered Grid Reveal + Hairline Draw
      // ---------------------------------------------------------------------
      mm.add(
        '(max-width: 1023px) and (prefers-reduced-motion: no-preference)',
        () => {
          if (
            !voicesSection ||
            voicesSection.getBoundingClientRect().bottom < 0
          ) {
            return undefined;
          }
          const cards = Array.from(
            voicesSection.querySelectorAll<HTMLElement>('[data-voice-card]'),
          );
          const voicesRules = Array.from(
            voicesSection.querySelectorAll('[data-anim-voices-rule]'),
          );

          if (voicesRules.length > 0) {
            gsap.from(voicesRules, {
              scaleX: 0,
              transformOrigin: 'left center',
              duration: 0.85,
              stagger: 0.1,
              ease: 'power3.inOut',
              clearProps: 'transform',
              scrollTrigger: {
                trigger: voicesSection,
                start: 'top 84%',
                once: true,
              },
            });
          }

          const belowFoldCards = cards.filter(
            (card) => card.getBoundingClientRect().top >= window.innerHeight * 0.9,
          );

          if (belowFoldCards.length > 0) {
            gsap.set(belowFoldCards, { y: 28, opacity: 0 });
            ScrollTrigger.batch(belowFoldCards, {
              start: 'top 90%',
              once: true,
              onEnter: (batch) => {
                gsap.to(batch, {
                  y: 0,
                  opacity: 1,
                  duration: 0.72,
                  stagger: 0.12,
                  ease: 'power3.out',
                  clearProps: 'transform,opacity',
                  overwrite: 'auto',
                });
              },
            });
          }

          return undefined;
        },
      );

      // ---------------------------------------------------------------------
      // Tactile Desktop Pointer Interactions (pointer: fine only)
      // ---------------------------------------------------------------------
      mm.add(
        '(pointer: fine) and (prefers-reduced-motion: no-preference)',
        () => {
          const cleanups: Array<() => void> = [];

          // Interactive Service Ledger Row Hover Micro-Interactions
          const ledgerRows = Array.from(
            root.querySelectorAll<HTMLElement>('[data-anim-ledger-row]'),
          );
          for (const row of ledgerRows) {
            const label = row.querySelector('[data-anim-ledger-label]');
            const value = row.querySelector('[data-anim-ledger-value]');

            const onEnter = () => {
              gsap.to(row, {
                backgroundColor: 'rgba(182, 154, 112, 0.08)',
                duration: 0.28,
                ease: 'power2.out',
                overwrite: 'auto',
              });
              if (label) {
                gsap.to(label, {
                  x: 8,
                  duration: 0.28,
                  ease: 'power2.out',
                  overwrite: 'auto',
                });
              }
              if (value) {
                gsap.to(value, {
                  color: '#672f35',
                  duration: 0.28,
                  ease: 'power2.out',
                  overwrite: 'auto',
                });
              }
            };

            const onLeave = () => {
              gsap.to(row, {
                backgroundColor: 'rgba(182, 154, 112, 0)',
                duration: 0.28,
                ease: 'power2.out',
                overwrite: 'auto',
                clearProps: 'backgroundColor',
              });
              if (label) {
                gsap.to(label, {
                  x: 0,
                  duration: 0.28,
                  ease: 'power2.out',
                  overwrite: 'auto',
                });
              }
              if (value) {
                gsap.to(value, {
                  clearProps: 'color',
                  duration: 0.28,
                  ease: 'power2.out',
                  overwrite: 'auto',
                });
              }
            };

            row.addEventListener('pointerenter', onEnter);
            row.addEventListener('pointerleave', onLeave);
            cleanups.push(() => {
              row.removeEventListener('pointerenter', onEnter);
              row.removeEventListener('pointerleave', onLeave);
            });
          }

          // Custom Frosted Editorial Cursor Pill on Photography
          const pill = root.querySelector<HTMLElement>('[data-anim-cursor-pill]');
          const pillLabel = root.querySelector<HTMLElement>(
            '[data-anim-cursor-pill-label]',
          );
          const photoTargets = Array.from(
            root.querySelectorAll<HTMLElement>('[data-anim-photo-hover]'),
          );

          if (pill && photoTargets.length > 0) {
            gsap.set(pill, {
              xPercent: -50,
              yPercent: -50,
              scale: 0,
              opacity: 0,
              x: -120,
              y: -120,
            });

            const xTo = gsap.quickTo(pill, 'x', {
              duration: 0.22,
              ease: 'power3.out',
            });
            const yTo = gsap.quickTo(pill, 'y', {
              duration: 0.22,
              ease: 'power3.out',
            });

            const hidePill = () => {
              gsap.to(pill, {
                scale: 0,
                opacity: 0,
                duration: 0.18,
                ease: 'power2.out',
                overwrite: 'auto',
              });
            };

            for (const target of photoTargets) {
              const onEnter = (event: PointerEvent) => {
                if (event.pointerType && event.pointerType !== 'mouse') {
                  return;
                }
                if (pillLabel) {
                  pillLabel.textContent =
                    target.dataset.cursorLabel || 'Explore';
                }
                xTo(event.clientX);
                yTo(event.clientY);
                gsap.to(pill, {
                  scale: 1,
                  opacity: 1,
                  duration: 0.22,
                  ease: 'power3.out',
                  overwrite: 'auto',
                });
              };

              const onMove = (event: PointerEvent) => {
                if (event.pointerType && event.pointerType !== 'mouse') {
                  return;
                }
                xTo(event.clientX);
                yTo(event.clientY);
              };

              const onLeave = () => {
                hidePill();
              };

              target.addEventListener('pointerenter', onEnter);
              target.addEventListener('pointermove', onMove);
              target.addEventListener('pointerleave', onLeave);
              cleanups.push(() => {
                target.removeEventListener('pointerenter', onEnter);
                target.removeEventListener('pointermove', onMove);
                target.removeEventListener('pointerleave', onLeave);
              });
            }

            window.addEventListener('blur', hidePill);
            cleanups.push(() => {
              window.removeEventListener('blur', hidePill);
            });
          }

          return () => {
            for (const fn of cleanups) {
              fn();
            }
          };
        },
      );
    }, root);

    return () => {
      mm.revert();
      ctx.revert();
    };
  }, [depsKey, rootRef]);
}
