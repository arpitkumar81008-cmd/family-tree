import React, { useCallback, useEffect, useRef, useState } from 'react';
import { animate, stagger } from 'motion';
import { IconPlay } from './Icons.jsx';
import HelpTooltip from './HelpTooltip.jsx';

function isMobileCarouselActive() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const vp = document.documentElement.getAttribute('data-viewport');
  if (vp === 'mobile') return true;
  if (vp === 'laptop') return false;
  return window.innerWidth <= 768;
}

function isMotionReduced() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return true;
  return (
    document.documentElement.getAttribute('data-motion') === 'reduce' ||
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
  );
}

function useMobileCarousel(slideCount, dotCount = 4) {
  const safeSlideCount = Math.max(1, Number(slideCount) || 1);
  const safeDotCount = Math.max(1, Number(dotCount) || 1);
  const trackRef = useRef(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const activeSlideRef = useRef(0);
  const pausedRef = useRef(false);
  const resumeTimerRef = useRef(null);

  useEffect(() => {
    activeSlideRef.current = activeSlide;
  }, [activeSlide]);

  const activeDot =
    safeSlideCount <= 1 || safeDotCount <= 1
      ? 0
      : Math.min(
          safeDotCount - 1,
          Math.round((activeSlide / (safeSlideCount - 1)) * (safeDotCount - 1))
        );

  const scrollToSlide = useCallback(
    index => {
      const track = trackRef.current;
      if (!track) return;
      const clamped = Math.max(0, Math.min(safeSlideCount - 1, index));
      const slides = track.children;
      const target = slides[clamped];
      if (!target) return;
      const left = target.offsetLeft - track.offsetLeft;
      if (typeof track.scrollTo === 'function') {
        track.scrollTo({ left, behavior: isMotionReduced() ? 'auto' : 'smooth' });
      } else {
        track.scrollLeft = left;
      }
      activeSlideRef.current = clamped;
      setActiveSlide(clamped);
    },
    [safeSlideCount]
  );

  const handleDotClick = useCallback(
    dotIndex => {
      pausedRef.current = true;
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
      const targetSlide =
        safeSlideCount <= safeDotCount || safeDotCount <= 1
          ? dotIndex
          : Math.round((dotIndex / (safeDotCount - 1)) * (safeSlideCount - 1));
      scrollToSlide(targetSlide);
      resumeTimerRef.current = setTimeout(() => {
        pausedRef.current = false;
      }, 5000);
    },
    [safeDotCount, scrollToSlide, safeSlideCount]
  );

  const handleScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track || !track.children.length) return;
    const scrollLeft = track.scrollLeft;
    let closestIdx = 0;
    let minDist = Infinity;
    for (let i = 0; i < track.children.length; i++) {
      const child = track.children[i];
      if (child.offsetParent === null) continue;
      const dist = Math.abs(child.offsetLeft - track.offsetLeft - scrollLeft);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = i;
      }
    }
    activeSlideRef.current = closestIdx;
    setActiveSlide(closestIdx);
  }, []);

  const pause = useCallback(() => {
    pausedRef.current = true;
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
  }, []);

  const resumeDelayed = useCallback(() => {
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => {
      pausedRef.current = false;
    }, 4000);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const timer = setInterval(() => {
      if (pausedRef.current || !isMobileCarouselActive() || isMotionReduced()) return;
      const next = (activeSlideRef.current + 1) % safeSlideCount;
      activeSlideRef.current = next;
      setActiveSlide(next);
      const track = trackRef.current;
      if (track && track.children[next]) {
        const left = track.children[next].offsetLeft - track.offsetLeft;
        if (typeof track.scrollTo === 'function') {
          track.scrollTo({ left, behavior: 'smooth' });
        } else {
          track.scrollLeft = left;
        }
      }
    }, 3800);

    return () => {
      clearInterval(timer);
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    };
  }, [safeSlideCount]);

  return {
    trackRef,
    activeDot,
    handleDotClick,
    handleScroll,
    pause,
    resumeDelayed
  };
}

export function LandingPage({
  t,
  lang = 'en',
  hasPrivateTree = false,
  memberCount,
  generationCount,
  branchCount,
  onExplore,
  onCreate,
  onNavigateMyTree,
  onJoinWithCode
}) {
  const translate = typeof t === 'function' ? t : (key => key);
  const tr = (key, fallback) => {
    if (typeof t !== 'function') return fallback;
    const res = t(key);
    return !res || res === key ? fallback : res;
  };

  const rootRef = useRef(null);
  const demoVideoRef = useRef(null);
  const [needsAudioTap, setNeedsAudioTap] = useState(false);

  const featuresCarousel = useMobileCarousel(4, 4);
  const tutorialsCarousel = useMobileCarousel(4, 4);

  const handleScrollToTutorials = useCallback(e => {
    if (e) e.preventDefault();
    if (typeof document === 'undefined') return;
    const target =
      document.getElementById('product-demo-video') ||
      document.getElementById('quick-start-tutorials');
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: isMotionReduced() ? 'auto' : 'smooth', block: 'start' });
    }
  }, []);

  const handleEnableVideoAudio = useCallback(() => {
    const video = demoVideoRef.current;
    if (!video) return;
    video.muted = false;
    try {
      video.volume = 1;
    } catch {
      // Ignore read-only volume in some mobile browsers
    }
    const playPromise = video.play?.();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }
    setNeedsAudioTap(false);
  }, []);

  const handleVideoVolumeChange = useCallback(() => {
    const video = demoVideoRef.current;
    if (video && !video.muted) {
      setNeedsAudioTap(false);
    }
  }, []);

  // Scroll-activated viewport playback with unmuted-first attempt and graceful muted fallback
  useEffect(() => {
    const video = demoVideoRef.current;
    if (!video || typeof IntersectionObserver === 'undefined') return undefined;

    const io = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            if (video.paused) {
              video.muted = false;
              const playPromise = video.play?.();
              if (playPromise && typeof playPromise.then === 'function') {
                playPromise
                  .then(() => {
                    setNeedsAudioTap(false);
                  })
                  .catch(() => {
                    video.muted = true;
                    setNeedsAudioTap(true);
                    const mutedPlay = video.play?.();
                    if (mutedPlay && typeof mutedPlay.catch === 'function') {
                      mutedPlay.catch(() => {});
                    }
                  });
              }
            }
          } else if (!video.paused) {
            video.pause();
          }
        });
      },
      { threshold: 0.55 }
    );

    io.observe(video);
    return () => {
      io.disconnect();
    };
  }, []);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof document === 'undefined') return;

    const isReduced =
      document.documentElement.getAttribute('data-motion') === 'reduce' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    let heroAnimControls = null;
    if (!isReduced) {
      const heroNodes = el.querySelectorAll('.hero .eyebrow, .hero .hero-title, .hero .hero-cta');
      if (heroNodes.length) {
        heroAnimControls = animate(
          heroNodes,
          { opacity: [0, 1], transform: ['translateY(12px)', 'translateY(0px)'] },
          { delay: stagger(0.06), duration: 0.42, easing: [0.22, 1, 0.36, 1] }
        );
      }
    }

    let io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      const targets = el.querySelectorAll('.reveal-on-scroll');
      io = new IntersectionObserver(
        entries => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
            }
          });
        },
        { threshold: 0.35, rootMargin: '0px 0px -10% 0px' }
      );
      targets.forEach(node => io.observe(node));
    }

    return () => {
      heroAnimControls?.stop?.();
      io?.disconnect?.();
    };
  }, []);

  const features = [
    {
      num: '01',
      image: '/images/features/feat-lineage.jpg?v=2',
      alt: lang === 'hi' ? 'स्पष्ट पारिवारिक वंश वृक्ष चित्रण' : 'Family tree lineage diagram illustration',
      tag: lang === 'hi' ? 'वंश वृक्ष' : 'Family Tree',
      title: translate('feat1Title'),
      body: translate('feat1Body')
    },
    {
      num: '02',
      image: '/images/features/feat-kinship.jpg',
      alt: lang === 'hi' ? 'भारतीय रिश्ते और पारिवारिक जुड़ाव चित्रण' : 'Indian kinship bond medallions illustration',
      tag: lang === 'hi' ? 'रिश्ता खोजक' : 'Relations',
      title: translate('feat2Title'),
      body: translate('feat2Body')
    },
    {
      num: '03',
      image: '/images/features/feat-bilingual.jpg',
      alt: lang === 'hi' ? 'अंग्रेज़ी और देवनागरी द्विभाषी लेखन चित्रण' : 'Bilingual English and Devanagari calligraphy illustration',
      tag: lang === 'hi' ? 'द्विभाषी' : 'EN · HI',
      title: translate('feat3Title'),
      body: translate('feat3Body')
    },
    {
      num: '04',
      image: '/images/features/feat-vault.jpg',
      alt: lang === 'hi' ? 'निजी और सुरक्षित पारिवारिक तिजोरी चित्रण' : 'Private heirloom family archive vault illustration',
      tag: lang === 'hi' ? 'निजी साझाकरण' : 'Private Share',
      title: translate('feat4Title'),
      body: translate('feat4Body')
    }
  ];

  const tutorials = [
    ['tut1Step', 'tut1Title', 'tut1Body'],
    ['tut2Step', 'tut2Title', 'tut2Body'],
    ['tut3Step', 'tut3Title', 'tut3Body'],
    ['tut4Step', 'tut4Title', 'tut4Body']
  ];

  return (
    <div className="landing" ref={rootRef}>
      <section className="hero reveal-parent" tabIndex={0}>
        <div className="hero-copy">
          <p className="eyebrow">{translate('landEyebrow')}</p>
          <h1 className="hero-title">{translate('landTitle')}</h1>
          <div className="hero-cta">
            {hasPrivateTree ? (
              <>
                <button
                  type="button"
                  className="btn btn-lg land-cta-primary"
                  onClick={onNavigateMyTree || onCreate}
                >
                  {tr('navMyTree', lang === 'hi' ? 'मेरा निजी वृक्ष' : 'My Private Tree')} →
                </button>
                <button
                  type="button"
                  className="btn ghost btn-lg land-cta-create"
                  onClick={onCreate}
                >
                  {tr('manageTreesBtn', lang === 'hi' ? 'वृक्ष प्रबंधन' : 'Manage Trees')}
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn btn-lg land-cta-primary" onClick={onExplore}>
                  {translate('landCtaExplore')}
                </button>
                <button type="button" className="btn ghost btn-lg land-cta-create" onClick={onCreate}>
                  {tr('navCreatePrivateCta', lang === 'hi' ? 'अपना वृक्ष बनाएँ' : 'Build your own tree')}
                </button>
              </>
            )}
          </div>
          <div className="hero-sub-links">
            {onJoinWithCode && (
              <span className="hero-inline-with-help">
                <button
                  type="button"
                  className="hero-inline-link land-cta-join"
                  onClick={onJoinWithCode}
                >
                  {tr('joinWithCodeBtn', lang === 'hi' ? 'कोड से जुड़ें' : 'Join with Code')}
                </button>
                <HelpTooltip
                  label={
                    lang === 'hi'
                      ? 'परिवार एक्सेस कोड के बारे में अधिक जानें'
                      : 'About Family Access Codes'
                  }
                  text={
                    lang === 'hi'
                      ? 'किसी रिश्तेदार द्वारा साझा किया गया परिवार एक्सेस कोड दर्ज कर उनके निजी वंश वृक्ष को सुरक्षित रूप से खोलें या जुड़ें।'
                      : 'Enter a Family Access Code shared by a relative to unlock and join their private family tree.'
                  }
                  side="bottom"
                  align="left"
                />
              </span>
            )}
            <a
              href="#product-demo-video"
              className="hero-inline-link land-cta-tutorial"
              onClick={handleScrollToTutorials}
            >
              <IconPlay size={13} />{' '}
              {lang === 'hi' ? '60 सेकंड का वीडियो गाइड देखें' : 'Watch 60s walkthrough'}
            </a>
          </div>
        </div>

        <aside className="hero-specimen">
          <figure className="hero-showcase-frame">
            <img
              src="/images/hero-lineage-showcase.png"
              alt={
                lang === 'hi'
                  ? 'पीढ़ियों से जुड़े पारिवारिक वृक्ष, रिश्ते और महत्वपूर्ण तिथियों का चित्रण'
                  : 'Connected multi-generation Indian family lineage showcase with English and Hindi kinship ties'
              }
              className="hero-showcase-img"
              loading="eager"
              decoding="async"
            />
          </figure>
        </aside>
      </section>

      {/* Embedded Product Demo Walkthrough Video */}
      <section
        id="product-demo-video"
        className="demo-video-section reveal-on-scroll"
        aria-labelledby="demo-video-heading"
      >
        <div className="demo-video-head">
          <h2 id="demo-video-heading" className="section-title">
            {lang === 'hi'
              ? 'एक मिनट में वंशवृक्ष का उपयोग सीखें'
              : 'See VanshVriksha in action'}
          </h2>
        </div>

        <div className="demo-video-frame">
          <video
            ref={demoVideoRef}
            className="demo-video-player"
            controls
            preload="metadata"
            playsInline
            poster="/media/vanshvriksha-tutorial-poster.png"
            onVolumeChange={handleVideoVolumeChange}
            aria-label={
              lang === 'hi'
                ? 'नए उपयोगकर्ताओं के लिए वंशवृक्ष ट्यूटोरियल वीडियो'
                : 'VanshVriksha new-user tutorial walkthrough video'
            }
          >
            <source src="/media/vanshvriksha-tutorial-narrated.mp4" type="video/mp4" />
            <source src="/media/vanshvriksha-tutorial-narrated.webm" type="video/webm" />
            <source src="/media/vanshvriksha-tutorial.webm" type="video/webm" />
            {lang === 'hi'
              ? 'आपका ब्राउज़र इस वीडियो को चलाने में असमर्थ है।'
              : 'Your browser does not support HTML5 video playback.'}
          </video>
          {needsAudioTap && (
            <button
              type="button"
              className="demo-video-unmute-btn"
              onClick={handleEnableVideoAudio}
              aria-label={lang === 'hi' ? 'ऑडियो विवरण सुनें' : 'Tap for audio narration'}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
              <span>{lang === 'hi' ? 'ऑडियो विवरण सुनें' : 'Tap for audio narration'}</span>
            </button>
          )}
        </div>
      </section>

      <section className="features">
        <div className="features-header">
          <div className="features-title-row">
            <h2 className="section-title">{translate('featuresTitle')}</h2>
            <HelpTooltip
              label={
                lang === 'hi'
                  ? 'द्विभाषी और भारतीय रिश्ते सुविधाओं के बारे में जानें'
                  : 'About bilingual and Indian kinship features'
              }
              text={
                lang === 'hi'
                  ? 'अंग्रेज़ी में नाम लिखते ही स्वतः देवनागरी हिन्दी तैयार होती है और 40+ सटीक भारतीय रिश्ते (चाचा, बुआ, मामा, मौसी आदि) तुरंत पहचाने जाते हैं।'
                  : 'Includes instant automatic Hindi transliteration as you type and solves 40+ authentic Indian kinship ties like Chacha, Bua, Mama, and Mausi.'
              }
              side="top"
              align="left"
            />
          </div>
        </div>
        <div
          className="feature-grid mobile-carousel-track"
          ref={featuresCarousel.trackRef}
          onScroll={featuresCarousel.handleScroll}
          onTouchStart={featuresCarousel.pause}
          onTouchEnd={featuresCarousel.resumeDelayed}
          onPointerDown={featuresCarousel.pause}
          onPointerUp={featuresCarousel.resumeDelayed}
          onMouseEnter={featuresCarousel.pause}
          onMouseLeave={featuresCarousel.resumeDelayed}
          onFocus={featuresCarousel.pause}
          onBlur={featuresCarousel.resumeDelayed}
        >
          {features.map(({ num, image, alt, tag, title, body }) => (
            <article
              className="feature-card feature-art-card mobile-carousel-slide reveal-parent reveal-on-scroll"
              key={num}
              tabIndex={0}
            >
              <div className="fac-media">
                <img src={image} alt={alt} loading="lazy" decoding="async" />
              </div>
              <div className="fac-body">
                <span className="fac-kicker">{tag}</span>
                <h3>{title}</h3>
                <p className="fac-desc">{body}</p>
              </div>
            </article>
          ))}
        </div>
        <div className="carousel-dots" role="tablist" aria-label={translate('featuresTitle')}>
          {[0, 1, 2, 3].map(dotIdx => (
            <button
              key={dotIdx}
              type="button"
              role="tab"
              aria-selected={featuresCarousel.activeDot === dotIdx}
              aria-label={`Slide ${dotIdx + 1}`}
              className={`carousel-dot${featuresCarousel.activeDot === dotIdx ? ' is-active' : ''}`}
              onClick={() => featuresCarousel.handleDotClick(dotIdx)}
            />
          ))}
        </div>
      </section>

      <section className="tutorials-section" id="quick-start-tutorials">
        <h2 className="section-title">{translate('tutorialsTitle')}</h2>
        <div
          className="feature-grid tutorials-grid mobile-carousel-track"
          ref={tutorialsCarousel.trackRef}
          onScroll={tutorialsCarousel.handleScroll}
          onTouchStart={tutorialsCarousel.pause}
          onTouchEnd={tutorialsCarousel.resumeDelayed}
          onPointerDown={tutorialsCarousel.pause}
          onPointerUp={tutorialsCarousel.resumeDelayed}
          onMouseEnter={tutorialsCarousel.pause}
          onMouseLeave={tutorialsCarousel.resumeDelayed}
          onFocus={tutorialsCarousel.pause}
          onBlur={tutorialsCarousel.resumeDelayed}
        >
          {tutorials.map(([stepKey, titleKey, bodyKey]) => (
            <article
              className="feature-card tutorial-step-card mobile-carousel-slide reveal-parent reveal-on-scroll"
              key={stepKey}
              tabIndex={0}
            >
              <span className="feature-num" aria-hidden="true">{translate(stepKey)}</span>
              <h3>{translate(titleKey)}</h3>
              <p className="fac-desc">{translate(bodyKey)}</p>
            </article>
          ))}
        </div>
        <div className="carousel-dots" role="tablist" aria-label={translate('tutorialsTitle')}>
          {[0, 1, 2, 3].map(dotIdx => (
            <button
              key={dotIdx}
              type="button"
              role="tab"
              aria-selected={tutorialsCarousel.activeDot === dotIdx}
              aria-label={`Tutorial ${dotIdx + 1}`}
              className={`carousel-dot${tutorialsCarousel.activeDot === dotIdx ? ' is-active' : ''}`}
              onClick={() => tutorialsCarousel.handleDotClick(dotIdx)}
            />
          ))}
        </div>
      </section>

      <footer className="site-footer">
        <span>{translate('foot')}</span>
        <span className="footer-links">
          <a
            href="https://www.linkedin.com/in/arpit-kumar-gupta-0320a4335/"
            target="_blank"
            rel="noopener noreferrer"
          >
            LinkedIn ↗
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="https://github.com/arpitkumar81008-cmd"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub (@arpitkumar81008-cmd) ↗
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="https://github.com/arpitkumar81008-cmd/family-tree"
            target="_blank"
            rel="noopener noreferrer"
          >
            Source Repository ↗
          </a>
        </span>
      </footer>
    </div>
  );
}

export default LandingPage;
