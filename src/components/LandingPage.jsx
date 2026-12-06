import React, { useCallback, useEffect, useRef, useState } from 'react';
import { animate, stagger } from 'motion';
import { IconPlay } from './Icons.jsx';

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
  const featurePanelRef = useRef(null);
  const [activeFeatureTab, setActiveFeatureTab] = useState(0);
  const [isTabAutoPaused, setIsTabAutoPaused] = useState(false);
  const featureTabPausedRef = useRef(false);
  const featureTabResumeTimerRef = useRef(null);
  const featuresCarousel = useMobileCarousel(4, 4);
  const tutorialsCarousel = useMobileCarousel(4, 4);

  const pauseFeatureTab = useCallback(() => {
    featureTabPausedRef.current = true;
    setIsTabAutoPaused(true);
    if (featureTabResumeTimerRef.current) clearTimeout(featureTabResumeTimerRef.current);
  }, []);

  const resumeFeatureTabDelayed = useCallback((delayMs = 4000) => {
    if (featureTabResumeTimerRef.current) clearTimeout(featureTabResumeTimerRef.current);
    featureTabResumeTimerRef.current = setTimeout(() => {
      featureTabPausedRef.current = false;
      setIsTabAutoPaused(false);
    }, delayMs);
  }, []);

  const handleFeatureTabSelect = useCallback(
    idx => {
      setActiveFeatureTab(idx);
      pauseFeatureTab();
      resumeFeatureTabDelayed(6000);
    },
    [pauseFeatureTab, resumeFeatureTabDelayed]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const timer = setInterval(() => {
      if (featureTabPausedRef.current || isMotionReduced()) return;
      setActiveFeatureTab(prev => (prev + 1) % 4);
    }, 4000);
    return () => {
      clearInterval(timer);
      if (featureTabResumeTimerRef.current) clearTimeout(featureTabResumeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || isMotionReduced()) return undefined;
    const panelEl = featurePanelRef.current;
    if (!panelEl) return undefined;
    const items = panelEl.querySelectorAll('.features-tab-item');
    if (!items.length) return undefined;
    const controls = animate(
      items,
      { opacity: [0, 1], y: [8, 0] },
      { duration: 0.28, delay: stagger(0.045) }
    );
    return () => controls?.stop?.();
  }, [activeFeatureTab]);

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

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof document === 'undefined') return;

    const isReduced =
      document.documentElement.getAttribute('data-motion') === 'reduce' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    let heroAnimControls = null;
    if (!isReduced) {
      const heroNodes = el.querySelectorAll('.hero .eyebrow, .hero .hero-title, .hero .hero-lede, .hero .hero-cta');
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
      image: '/images/features/feat-lineage.jpg',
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

  const featureTabs = lang === 'hi'
    ? [
        {
          id: 'canvas',
          label: 'कैनवास',
          items: [
            { title: 'पारिवारिक शाखाएँ', desc: 'मुख्य व ससुराल शाखाओं पर तुरंत ध्यान दें' },
            { title: 'पिंच और फुल स्क्रीन', desc: 'सहज ज़ूम नियंत्रण और पूरा स्क्रीन दृश्य' },
            { title: 'लैपटॉप और मोबाइल', desc: 'हर स्क्रीन के लिए संतुलित और स्पष्ट लेआउट' },
            { title: 'स्पष्ट वंशावली रेखाएँ', desc: 'बिना किसी उलझाव के पीढ़ियों का जुड़ाव' }
          ]
        },
        {
          id: 'kinship',
          label: 'रिश्ते व खोज',
          items: [
            { title: '40+ भारतीय रिश्ते', desc: 'चाचा, बुआ, मामा, मौसी सहित सटीक संबंध' },
            { title: 'रिश्ता मार्ग', desc: 'किन्हीं दो सदस्यों का सटीक जुड़ाव देखें' },
            { title: 'दृष्टिकोण बदलें', desc: 'किसी भी सदस्य की नजर से पूरा वृक्ष देखें' },
            { title: 'त्वरित नाम खोज', desc: 'मिलते-जुलते नामों पर तुरंत पहुँचें' }
          ]
        },
        {
          id: 'bilingual',
          label: 'द्विभाषी व यादें',
          items: [
            { title: 'अंग्रेज़ी और हिन्दी', desc: 'लिखते ही स्वतः देवनागरी हिन्दी तैयार' },
            { title: 'पोर्ट्रेट व HEIC', desc: 'स्वतः संपीड़न के साथ स्पष्ट सदस्य फ़ोटो' },
            { title: 'जन्मदिन व मील के पत्थर', desc: 'आने वाले जन्मदिन और आयु का सरल विवरण' },
            { title: 'नोट्स और स्मृतियाँ', desc: 'पैतृक स्थान, यादें और सम्मानजनक स्व. चिह्न' }
          ]
        },
        {
          id: 'share',
          label: 'निजी व बैकअप',
          items: [
            { title: 'निजी क्लाउड सिंक', desc: 'Google या ईमेल से सभी डिवाइस पर सुरक्षित सिंक' },
            { title: 'पारिवारिक कोड', desc: 'एक्सेस कोड व स्वीकृति से रिश्तेदारों को जोड़ें' },
            { title: 'PNG व PDF पोस्टर', desc: 'प्रिंट करने योग्य स्पष्ट वंश पोस्टर सहेजें' },
            { title: 'Undo और बैकअप', desc: 'बदलाव पूर्ववत करें और पोर्टेबल बैकअप रखें' }
          ]
        }
      ]
    : [
        {
          id: 'canvas',
          label: 'Canvas',
          items: [
            { title: 'Family Branches', desc: 'Focus main or in-law lineages in one tap' },
            { title: 'Pinch & Full Screen', desc: 'Fluid zoom, pan, and edge-to-edge canvas' },
            { title: 'Adaptive Layout', desc: 'Crafted for desktop, tablet, and mobile' },
            { title: 'Crisp Connectors', desc: 'Clean generation lines with zero overlap' }
          ]
        },
        {
          id: 'kinship',
          label: 'Kinship',
          items: [
            { title: '40+ Indian Terms', desc: 'Chacha, Bua, Mama, Mausi, Jethani, and more' },
            { title: 'Relation Path', desc: 'Trace the exact bridge between any two people' },
            { title: 'Any Perspective', desc: 'View every relationship from anyone’s point of view' },
            { title: 'Instant Search', desc: 'Find and step through matching relatives fast' }
          ]
        },
        {
          id: 'bilingual',
          label: 'Bilingual',
          items: [
            { title: 'English & Hindi', desc: 'Real-time Devanagari transliteration as you type' },
            { title: 'Portraits & HEIC', desc: 'Add crisp member photos with instant compression' },
            { title: 'Milestones', desc: 'Upcoming family birthdays and age reminders' },
            { title: 'Memories & Notes', desc: 'Hometowns, stories, and respectful late tags' }
          ]
        },
        {
          id: 'share',
          label: 'Privacy & Export',
          items: [
            { title: 'Private Cloud Sync', desc: 'Stay safely synced across devices with Google or email' },
            { title: 'Family Access Code', desc: 'Invite relatives by code or owner approval' },
            { title: 'Print Posters', desc: 'Export high-resolution PNG and PDF keepsakes' },
            { title: 'Undo & Backup', desc: 'Step backward anytime or keep a JSON archive' }
          ]
        }
      ];

  const activeTabObj = featureTabs[activeFeatureTab] || featureTabs[0];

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
          <p className="hero-lede">{translate('landLede')}</p>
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
              <button
                type="button"
                className="hero-inline-link land-cta-join"
                onClick={onJoinWithCode}
              >
                {tr('joinWithCodeBtn', lang === 'hi' ? 'कोड से जुड़ें' : 'Join with Code')}
              </button>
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

        <aside className="hero-specimen" aria-hidden="true">
          <div className="specimen-card">
            <div className="specimen-head">
              <span className="specimen-archive">
                {tr('heroSpecimenArchive', lang === 'hi' ? 'वंशावली नमूना' : 'Archival Lineage')}
              </span>
              <span className="specimen-title">
                {tr(
                  'heroSpecimenTitle',
                  lang === 'hi' ? 'वर्मा परिवार वंश · 5 पीढ़ियाँ' : 'Verma Family Chronicle · 5 Generations'
                )}
              </span>
            </div>

            <div className="specimen-diagram">
              <svg
                className="specimen-lines"
                viewBox="0 0 320 186"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                {/* Gen 1 couple bridge */}
                <line x1="120" y1="30" x2="200" y2="30" className="specimen-stroke-accent" />
                <line x1="160" y1="30" x2="160" y2="62" className="specimen-stroke-main" />
                <line x1="108" y1="62" x2="212" y2="62" className="specimen-stroke-main" />
                <line x1="108" y1="62" x2="108" y2="76" className="specimen-stroke-main" />
                <line x1="212" y1="62" x2="212" y2="76" className="specimen-stroke-muted" />

                {/* Gen 2 to Gen 3 */}
                <line x1="108" y1="106" x2="108" y2="128" className="specimen-stroke-main" />
                <line x1="72" y1="128" x2="144" y2="128" className="specimen-stroke-main" />
                <line x1="72" y1="128" x2="72" y2="142" className="specimen-stroke-main" />
                <line x1="144" y1="128" x2="144" y2="142" className="specimen-stroke-main" />
              </svg>

              <div className="specimen-row specimen-row-gen1">
                <div className="specimen-node is-root">
                  <span className="specimen-monogram">{lang === 'hi' ? 'रा' : 'R'}</span>
                  <span className="specimen-name">
                    {tr('heroSpecimenGen1A', lang === 'hi' ? 'राघव' : 'Raghav')}
                  </span>
                </div>
                <div className="specimen-node is-root">
                  <span className="specimen-monogram is-warm">{lang === 'hi' ? 'क' : 'K'}</span>
                  <span className="specimen-name">
                    {tr('heroSpecimenGen1B', lang === 'hi' ? 'कमला' : 'Kamla')}
                  </span>
                </div>
              </div>

              <div className="specimen-row specimen-row-gen2">
                <div className="specimen-node is-focus">
                  <span className="specimen-monogram">{lang === 'hi' ? 'वि' : 'V'}</span>
                  <span className="specimen-name">
                    {tr('heroSpecimenGen2A', lang === 'hi' ? 'विक्रम' : 'Vikram')}
                  </span>
                </div>
                <div className="specimen-node is-subtle">
                  <span className="specimen-monogram is-warm">{lang === 'hi' ? 'मी' : 'M'}</span>
                  <span className="specimen-name">
                    {tr('heroSpecimenGen2B', lang === 'hi' ? 'मीरा' : 'Meera')}
                  </span>
                </div>
              </div>

              <div className="specimen-row specimen-row-gen3">
                <div className="specimen-node">
                  <span className="specimen-monogram">{lang === 'hi' ? 'आ' : 'A'}</span>
                  <span className="specimen-name">
                    {tr('heroSpecimenGen3A', lang === 'hi' ? 'आरव' : 'Aarav')}
                  </span>
                </div>
                <div className="specimen-node">
                  <span className="specimen-monogram is-warm">{lang === 'hi' ? 'अ' : 'A'}</span>
                  <span className="specimen-name">
                    {tr('heroSpecimenGen3B', lang === 'hi' ? 'अनन्या' : 'Ananya')}
                  </span>
                </div>
              </div>
            </div>

            <div className="specimen-foot">
              <span>
                {tr(
                  'heroSpecimenCaption',
                  lang === 'hi'
                    ? 'दादा · पिताजी · पुत्र — 40+ सटीक भारतीय रिश्ते'
                    : 'Dada · Pitaji · Putra — 40+ Indian kinship ties'
                )}
              </span>
            </div>
          </div>
        </aside>
      </section>

      {/* Embedded Product Demo Walkthrough Video */}
      <section
        id="product-demo-video"
        className="demo-video-section reveal-on-scroll"
        aria-labelledby="demo-video-heading"
      >
        <div className="demo-video-head">
          <p className="eyebrow">
            {lang === 'hi' ? 'त्वरित वीडियो परिचय' : 'Guided Walkthrough'}
          </p>
          <h2 id="demo-video-heading" className="section-title">
            {lang === 'hi'
              ? 'एक मिनट में वंशवृक्ष का उपयोग सीखें'
              : 'See VanshVriksha in action'}
          </h2>
          <p className="demo-video-sub">
            {lang === 'hi'
              ? 'डेमो वृक्ष देखें, सदस्य जोड़ें, भारतीय रिश्ते खोजें, जन्मदिन व वर्षगाँठ देखें और परिवार के साथ सुरक्षित साझा करें।'
              : 'Explore the 5-generation canvas, add relatives with auto-Hindi, solve Indian kinship, track birthdays & anniversaries, and share privately.'}
          </p>
        </div>

        <div className="demo-video-frame">
          <video
            className="demo-video-player"
            controls
            preload="metadata"
            playsInline
            poster="/media/vanshvriksha-tutorial-poster.png"
            aria-label={
              lang === 'hi'
                ? 'नए उपयोगकर्ताओं के लिए वंशवृक्ष ट्यूटोरियल वीडियो'
                : 'VanshVriksha new-user tutorial walkthrough video'
            }
          >
            <source src="/media/vanshvriksha-tutorial.webm" type="video/webm" />
            {lang === 'hi'
              ? 'आपका ब्राउज़र इस वीडियो को चलाने में असमर्थ है।'
              : 'Your browser does not support HTML5 video playback.'}
          </video>
        </div>

        <div className="demo-video-highlights" aria-label={lang === 'hi' ? 'वीडियो में शामिल विषय' : 'Walkthrough highlights'}>
          {(lang === 'hi'
            ? ['5-पीढ़ी कैनवास', 'सदस्य जोड़ें', 'रिश्ता खोजक', 'जन्मदिन व वर्षगाँठ', 'परिवार कोड साझाकरण', 'English · हिन्दी']
            : ['5-Gen Canvas', 'Add Relatives', 'Kinship Solver', 'Birthdays & Anniversaries', 'Family Access Code', 'English · हिन्दी']
          ).map((label, idx) => (
            <React.Fragment key={label}>
              {idx > 0 && <span className="demo-highlight-sep" aria-hidden="true">·</span>}
              <span className="demo-highlight-item">{label}</span>
            </React.Fragment>
          ))}
        </div>
      </section>

      <section className="features">
        <div className="features-header">
          <h2 className="section-title">{translate('featuresTitle')}</h2>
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
        <div
          className="features-tabs-box"
          data-paused={isTabAutoPaused ? 'true' : 'false'}
          onMouseEnter={pauseFeatureTab}
          onMouseLeave={() => resumeFeatureTabDelayed(3500)}
          onTouchStart={pauseFeatureTab}
          onTouchEnd={() => resumeFeatureTabDelayed(5000)}
          onFocus={pauseFeatureTab}
          onBlur={() => resumeFeatureTabDelayed(3500)}
        >
          <div
            className="features-tablist"
            role="tablist"
            aria-label={lang === 'hi' ? 'मुख्य सुविधाएँ' : 'Platform features'}
          >
            {featureTabs.map((tab, idx) => {
              const isSelected = activeFeatureTab === idx;
              return (
                <button
                  key={tab.id}
                  id={`feature-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`feature-panel-${tab.id}`}
                  className={`features-tab-btn${isSelected ? ' is-active' : ''}`}
                  onClick={() => handleFeatureTabSelect(idx)}
                >
                  <span className="ftb-index">{String(idx + 1).padStart(2, '0')}</span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          <div
            ref={featurePanelRef}
            id={`feature-panel-${activeTabObj.id}`}
            role="tabpanel"
            aria-labelledby={`feature-tab-${activeTabObj.id}`}
            className="features-tabpanel"
          >
            <div className="features-tab-grid">
              {activeTabObj.items.map(item => (
                <div className="features-tab-item" key={item.title}>
                  <div className="fti-head">
                    <h3>{item.title}</h3>
                  </div>
                  <p className="fti-desc">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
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
