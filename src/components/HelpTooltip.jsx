import React, { useState, useEffect, useRef } from 'react';

export function HelpTooltip({
  text,
  label = 'More info',
  side = 'top',
  align = 'center',
  className = ''
}) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!text) return null;

  return (
    <span
      ref={wrapRef}
      className={`vv-tooltip-wrap vv-tooltip--${side} vv-tooltip--align-${align}${isOpen ? ' is-open' : ''}${className ? ` ${className}` : ''}`}
    >
      <button
        type="button"
        className="vv-tooltip-trigger"
        aria-label={label}
        aria-expanded={isOpen}
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(prev => !prev);
        }}
      >
        ?
      </button>
      <span role="tooltip" className="vv-tooltip-bubble">
        {text}
      </span>
    </span>
  );
}

export default HelpTooltip;
