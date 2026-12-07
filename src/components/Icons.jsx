import React from 'react';

const baseProps = (size = 16, className = '') => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
  className: `ui-icon${className ? ` ${className}` : ''}`,
  style: { display: 'inline-block', verticalAlign: '-0.18em', flexShrink: 0 }
});

export function IconSettings({ size = 16, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

export function IconMoreVertical({ size = 18, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="5" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="19" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconLaptop({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M2 20h20" />
    </svg>
  );
}

export function IconSmartphone({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="6" y="2" width="12" height="20" rx="2.5" />
      <path d="M12 18h.01" />
    </svg>
  );
}

export function IconFullscreen({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M8 3H5a2 2 0 0 0-2 2v3" />
      <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
      <path d="M3 16v3a2 2 0 0 0 2 2h3" />
      <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

export function IconClose({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M18 6L6 18" />
      <path d="M6 6l12 12" />
    </svg>
  );
}

export function IconUndo({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M9 14L4 9l5-5" />
      <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
    </svg>
  );
}

export function IconRedo({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M15 14l5-5-5-5" />
      <path d="M4 20v-7a4 4 0 0 1 4-4h12" />
    </svg>
  );
}

export function IconReset({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

export function IconSparkle({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

export function IconStar({ size = 14, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path
        d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.5z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

export function IconRelation({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="6" cy="6" r="3" />
      <circle cx="18" cy="18" r="3" />
      <path d="M8.5 8.5L15.5 15.5" />
      <circle cx="18" cy="6" r="2.2" />
      <path d="M15.8 6H9" />
    </svg>
  );
}

export function IconCalendar({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="3" y="4" width="18" height="17" rx="2.5" />
      <path d="M16 2v4" />
      <path d="M8 2v4" />
      <path d="M3 10h18" />
    </svg>
  );
}

export function IconPlay({ size = 16, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconSearch({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.8-3.8" />
    </svg>
  );
}

export function IconEdit({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
    </svg>
  );
}

export function IconSwap({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M7 16V4" />
      <path d="M3 8l4-4 4 4" />
      <path d="M17 8v12" />
      <path d="M13 16l4 4 4-4" />
    </svg>
  );
}

export function IconChevronDown({ size = 14, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

export function IconPlus({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

export function IconShare({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="18" cy="5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="19" r="2.5" />
      <path d="M8.3 13.2l7.4 4.6" />
      <path d="M15.7 6.2l-7.4 4.6" />
    </svg>
  );
}

export function IconTrees({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 3l-5 7h3l-4 6h12l-4-6h3l-5-7z" />
      <path d="M12 16v5" />
    </svg>
  );
}

export function IconDownload({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 3v12" />
      <path d="M7 10l5 5 5-5" />
      <path d="M4 19h16" />
    </svg>
  );
}

export function IconPrint({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M6 9V3h12v6" />
      <rect x="4" y="9" width="16" height="8" rx="2" />
      <path d="M7 14h10v7H7z" />
    </svg>
  );
}

export function IconHelp({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.8-2.5 2.2-2.5 3.6" />
      <path d="M12 17.2h.01" />
    </svg>
  );
}

export function IconYoutubeFullscreen({ size = 18, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M5 9V5h4" />
      <path d="M15 5h4v4" />
      <path d="M19 15v4h-4" />
      <path d="M9 19H5v-4" />
    </svg>
  );
}

export function IconYoutubeFullscreenExit({ size = 18, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M5 9h4V5" />
      <path d="M15 5v4h4" />
      <path d="M19 15h-4v4" />
      <path d="M9 19v-4H5" />
    </svg>
  );
}

export function IconHome({ size = 17, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M3 10.5L12 3l9 7.5" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M9.5 20v-5.5h5V20" />
    </svg>
  );
}

export function IconTree({ size = 17, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="5.5" r="2.2" />
      <circle cx="6.5" cy="16.5" r="2.2" />
      <circle cx="17.5" cy="16.5" r="2.2" />
      <path d="M12 7.7V11" />
      <path d="M6.5 14.3V11h11v3.3" />
    </svg>
  );
}

// Convenient naming aliases
export const SearchIcon = IconSearch;
export const EditIcon = IconEdit;
export const SwapIcon = IconSwap;
export const SparklesIcon = IconSparkle;
export const ChevronDownIcon = IconChevronDown;
export const CloseIcon = IconClose;
