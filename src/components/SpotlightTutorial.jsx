import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const TOUR_STEPS = [
  {
    id: 'search',
    selector: '[data-tour-target="search"]',
    titleKey: 'tourStepSearchTitle',
    bodyKey: 'tourStepSearchBody',
    enTitle: 'Unified Search & Kinship',
    enBody: 'Find any person instantly, view all relationships from their perspective, or solve the exact Indian kinship path between two relatives.',
    hiTitle: 'एकीकृत खोज और रिश्ते',
    hiBody: 'किसी भी सदस्य को तुरंत खोजें, उनके दृष्टिकोण से पूरा वृक्ष देखें, या किन्हीं दो रिश्तेदारों का सटीक भारतीय रिश्ता जानें।'
  },
  {
    id: 'edit',
    selector: '[data-tour-target="edit"]',
    titleKey: 'tourStepEditTitle',
    bodyKey: 'tourStepEditBody',
    enTitle: 'Edit Menu',
    enBody: 'Add family members, undo or redo changes, and export crisp PNG or print-ready PDF posters from one clean menu.',
    hiTitle: 'संपादन मेनू',
    hiBody: 'नए सदस्य जोड़ें, बदलाव पूर्ववत या पुनः करें, और एक ही मेनू से PNG या PDF पोस्टर निर्यात करें।'
  },
  {
    id: 'milestones',
    selector: '[data-tour-target="milestones"]',
    titleKey: 'tourStepMilestonesTitle',
    bodyKey: 'tourStepMilestonesBody',
    enTitle: 'Birthdays & Anniversaries',
    enBody: 'Track upcoming family birthdays, wedding anniversaries, and milestone celebrations at a glance.',
    hiTitle: 'जन्मदिन और वर्षगाँठ',
    hiBody: 'परिवार के आने वाले जन्मदिन, विवाह वर्षगाँठ और महत्वपूर्ण अवसर एक ही स्थान पर देखें।'
  },
  {
    id: 'share',
    selector: '[data-tour-target="share"]',
    titleKey: 'tourStepShareTitle',
    bodyKey: 'tourStepShareBody',
    enTitle: 'Share & Family Access Code',
    enBody: 'Share your private tree with relatives using a family access code, manage viewer or editor roles, and approve requests.',
    hiTitle: 'साझा करें और परिवार कोड',
    hiBody: 'पारिवारिक एक्सेस कोड से रिश्तेदारों को निजी रूप से आमंत्रित करें और अनुमतियाँ प्रबंधित करें।'
  },
  {
    id: 'trees',
    selector: '[data-tour-target="trees"]',
    titleKey: 'tourStepTreesTitle',
    bodyKey: 'tourStepTreesBody',
    enTitle: 'Manage Trees & JSON Backup',
    enBody: 'Switch between family trees, start a new private lineage, or save a portable JSON archive anytime.',
    hiTitle: 'वृक्ष प्रबंधन और JSON बैकअप',
    hiBody: 'कई पारिवारिक वृक्षों के बीच स्विच करें, नया निजी वृक्ष बनाएँ, या कभी भी पोर्टेबल JSON बैकअप सहेजें।'
  }
];

function isMotionReduced() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return true;
  return (
    document.documentElement.getAttribute('data-motion') === 'reduce' ||
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
  );
}

function isTargetVisible(el) {
  if (!el || typeof window === 'undefined') return false;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const style = window.getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function SpotlightTutorial({
  isOpen = false,
  phase = 'prompt',
  onStartTour,
  onClose,
  lang = 'en',
  t
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [visibleSteps, setVisibleSteps] = useState(TOUR_STEPS);
  const [targetRect, setTargetRect] = useState(null);
  const tooltipRef = useRef(null);

  const tr = useCallback(
    (key, enFallback, hiFallback) => {
      if (typeof t === 'function') {
        const res = t(key);
        if (res && res !== key) return res;
      }
      return lang === 'hi' ? hiFallback : enFallback;
    },
    [t, lang]
  );

  // Discover mounted & visible steps when entering tour phase
  const resolveVisibleSteps = useCallback(() => {
    if (typeof document === 'undefined') return TOUR_STEPS;
    const found = TOUR_STEPS.filter(step => {
      const el = document.querySelector(step.selector);
      return isTargetVisible(el);
    });
    return found;
  }, []);

  useEffect(() => {
    if (!isOpen || phase !== 'tour') return;
    const found = resolveVisibleSteps();
    setVisibleSteps(found);
    setStepIndex(0);
  }, [isOpen, phase, resolveVisibleSteps]);

  const currentStep = visibleSteps[stepIndex] || null;

  // Measure target element & keep cutout synced on scroll/resize
  const updateTargetRect = useCallback(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!isOpen || phase !== 'tour' || !currentStep) {
      setTargetRect(null);
      return;
    }
    const el = document.querySelector(currentStep.selector);
    if (!isTargetVisible(el)) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setTargetRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
      bottom: r.bottom,
      right: r.right
    });
  }, [isOpen, phase, currentStep]);

  useEffect(() => {
    if (!isOpen || phase !== 'tour' || typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined;
    }

    if (currentStep) {
      const el = document.querySelector(currentStep.selector);
      if (el && typeof el.scrollIntoView === 'function') {
        const r = el.getBoundingClientRect();
        const outOfView =
          r.top < 16 ||
          r.bottom > window.innerHeight - 16 ||
          r.left < 16 ||
          r.right > window.innerWidth - 16;
        if (outOfView) {
          el.scrollIntoView({
            behavior: isMotionReduced() ? 'auto' : 'smooth',
            block: 'nearest',
            inline: 'nearest'
          });
        }
      }
    }

    updateTargetRect();

    let rafId = null;
    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updateTargetRect();
      });
    };

    window.addEventListener('resize', scheduleUpdate);
    window.addEventListener('scroll', scheduleUpdate, true);
    const settleTimer = setTimeout(updateTargetRect, 180);

    return () => {
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('scroll', scheduleUpdate, true);
      clearTimeout(settleTimer);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [isOpen, phase, currentStep, updateTargetRect]);

  const handleNext = useCallback(() => {
    if (stepIndex + 1 >= visibleSteps.length) {
      onClose?.();
    } else {
      setStepIndex(prev => prev + 1);
    }
  }, [stepIndex, visibleSteps.length, onClose]);

  const handlePrev = useCallback(() => {
    setStepIndex(prev => Math.max(0, prev - 1));
  }, []);

  // Keyboard navigation (Escape to close, Left/Right arrows in tour phase)
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return undefined;

    const handleKeyDown = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      } else if (phase === 'tour' && e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (phase === 'tour' && e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, phase, onClose, handleNext, handlePrev]);

  const { cutoutStyle, tooltipStyle, placement } = useMemo(() => {
    const pad = 8;
    const gap = 14;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const tipW = Math.min(344, vw - 24);
    const tipH = tooltipRef.current?.offsetHeight || 204;

    if (!targetRect) {
      return {
        cutoutStyle: null,
        placement: 'center',
        tooltipStyle: {
          width: `${tipW}px`,
          top: `${Math.max(16, Math.round((vh - tipH) / 2))}px`,
          left: `${Math.max(12, Math.round((vw - tipW) / 2))}px`
        }
      };
    }

    const boxTop = Math.max(4, targetRect.top - pad);
    const boxLeft = Math.max(4, targetRect.left - pad);
    const boxW = Math.min(vw - boxLeft - 4, targetRect.width + pad * 2);
    const boxH = Math.min(vh - boxTop - 4, targetRect.height + pad * 2);

    const cut = {
      top: `${boxTop}px`,
      left: `${boxLeft}px`,
      width: `${boxW}px`,
      height: `${boxH}px`
    };

    const centerX = boxLeft + boxW / 2;
    const centerY = boxTop + boxH / 2;

    let pos = 'bottom';
    let top = boxTop + boxH + gap;
    let left = clamp(centerX - tipW / 2, 12, vw - tipW - 12);

    if (boxTop + boxH + gap + tipH <= vh - 12) {
      pos = 'bottom';
      top = boxTop + boxH + gap;
      left = clamp(centerX - tipW / 2, 12, vw - tipW - 12);
    } else if (boxTop - gap - tipH >= 12) {
      pos = 'top';
      top = boxTop - gap - tipH;
      left = clamp(centerX - tipW / 2, 12, vw - tipW - 12);
    } else if (boxLeft + boxW + gap + tipW <= vw - 12) {
      pos = 'right';
      left = boxLeft + boxW + gap;
      top = clamp(centerY - tipH / 2, 12, vh - tipH - 12);
    } else if (boxLeft - gap - tipW >= 12) {
      pos = 'left';
      left = boxLeft - gap - tipW;
      top = clamp(centerY - tipH / 2, 12, vh - tipH - 12);
    } else {
      pos = 'bottom';
      top = clamp(vh - tipH - 16, 12, vh - tipH - 12);
      left = clamp(centerX - tipW / 2, 12, vw - tipW - 12);
    }

    return {
      cutoutStyle: cut,
      placement: pos,
      tooltipStyle: {
        width: `${tipW}px`,
        top: `${Math.round(top)}px`,
        left: `${Math.round(left)}px`
      }
    };
  }, [targetRect]);

  if (!isOpen) return null;

  if (phase === 'prompt') {
    return (
      <div
        className="spotlight-root spotlight-phase-prompt"
        role="presentation"
      >
        <div
          className="spotlight-backdrop"
          onClick={() => onClose?.()}
          aria-hidden="true"
        />
        <div
          className="spotlight-prompt-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="spotlight-prompt-title"
          aria-describedby="spotlight-prompt-desc"
        >
          <span className="spotlight-kicker">
            {tr('tourKicker', 'Quick Guided Tour', 'त्वरित मार्गदर्शित टूर')}
          </span>
          <h2 id="spotlight-prompt-title" className="spotlight-prompt-title">
            {tr(
              'tourPromptTitle',
              'Welcome to your family tree — take a 30-second guided tour?',
              'आपके पारिवारिक वृक्ष में स्वागत है — क्या 30 सेकंड का मार्गदर्शित टूर लें?'
            )}
          </h2>
          <p id="spotlight-prompt-desc" className="spotlight-prompt-desc">
            {tr(
              'tourPromptDesc',
              'Learn how to search relatives, edit members, track birthdays & anniversaries, and share privately with family.',
              'जानें कि रिश्तेदारों को कैसे खोजें, सदस्य जोड़ें, जन्मदिन व वर्षगाँठ देखें और परिवार के साथ सुरक्षित साझा करें।'
            )}
          </p>
          <div className="spotlight-prompt-actions">
            <button
              type="button"
              className="spotlight-btn spotlight-btn-primary"
              onClick={() => onStartTour?.()}
            >
              {tr('tourStartBtn', 'Start Tour', 'टूर शुरू करें')}
            </button>
            <button
              type="button"
              className="spotlight-btn spotlight-btn-skip"
              onClick={() => onClose?.()}
            >
              {tr('tourSkipBtn', 'Skip Tutorial', 'ट्यूटोरियल छोड़ें')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Tour phase
  const total = visibleSteps.length;
  const isLastStep = stepIndex + 1 >= total;

  return (
    <div
      className="spotlight-root spotlight-phase-tour"
      role="presentation"
      data-placement={placement}
    >
      {/* Click-blocker layer; clicking outside does not accidentally trigger page buttons */}
      <div className="spotlight-click-shield" aria-hidden="true" />

      {cutoutStyle ? (
        <div
          className="spotlight-cutout"
          style={cutoutStyle}
          aria-hidden="true"
        />
      ) : (
        <div className="spotlight-backdrop" aria-hidden="true" />
      )}

      <div
        ref={tooltipRef}
        className="spotlight-tooltip"
        style={tooltipStyle}
        role="dialog"
        aria-modal="true"
        aria-labelledby="spotlight-step-title"
        aria-describedby="spotlight-step-desc"
      >
        <div className="spotlight-tooltip-head">
          <span className="spotlight-step-pill">
            {total > 0 ? `${stepIndex + 1} / ${total}` : '1 / 1'}
          </span>
          <button
            type="button"
            className="spotlight-skip-link"
            onClick={() => onClose?.()}
          >
            {tr('tourSkipInline', 'Skip tutorial', 'ट्यूटोरियल छोड़ें')}
          </button>
        </div>

        <h3 id="spotlight-step-title" className="spotlight-step-title">
          {currentStep
            ? tr(currentStep.titleKey, currentStep.enTitle, currentStep.hiTitle)
            : tr('tourFallbackTitle', 'Explore your family tree', 'अपना पारिवारिक वृक्ष देखें')}
        </h3>
        <p id="spotlight-step-desc" className="spotlight-step-desc">
          {currentStep
            ? tr(currentStep.bodyKey, currentStep.enBody, currentStep.hiBody)
            : tr(
                'tourFallbackBody',
                'Use the toolbar above to search relatives, add members, track milestones, and share privately.',
                'ऊपर दिए टूलबार से रिश्तेदारों को खोजें, सदस्य जोड़ें, जन्मदिन देखें और निजी रूप से साझा करें।'
              )}
        </p>

        <div className="spotlight-tooltip-foot">
          <button
            type="button"
            className="spotlight-btn spotlight-btn-ghost"
            onClick={handlePrev}
            disabled={stepIndex === 0}
          >
            {tr('tourBackBtn', 'Back', 'पिछला')}
          </button>
          <button
            type="button"
            className="spotlight-btn spotlight-btn-primary"
            onClick={handleNext}
          >
            {isLastStep
              ? tr('tourDoneBtn', 'Done', 'पूर्ण')
              : tr('tourNextBtn', 'Next', 'अगला')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default SpotlightTutorial;
