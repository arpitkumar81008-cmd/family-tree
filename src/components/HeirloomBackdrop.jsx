import React from 'react';

/**
 * Ultra-subtle, GPU-composited archival heirloom backdrop rendered behind
 * page content (z-index: -1) without altering document flow or main stacking.
 */
export function HeirloomBackdrop() {
  return (
    <div className="heirloom-backdrop" aria-hidden="true">
      <div className="heirloom-glow heirloom-glow--warm" />
      <div className="heirloom-glow heirloom-glow--rose" />
      <div className="heirloom-glow heirloom-glow--sage" />
      <div className="heirloom-glow heirloom-glow--lavender" />
      <div className="heirloom-grain" />
      <div className="heirloom-motif">
        <svg viewBox="0 0 420 420" fill="none" xmlns="http://www.w3.org/2000/svg">
          {/* Concentric lineage rings */}
          <circle cx="290" cy="130" r="96" stroke="currentColor" strokeWidth="0.9" />
          <circle
            cx="290"
            cy="130"
            r="148"
            stroke="currentColor"
            strokeWidth="0.85"
            strokeDasharray="4 6"
          />
          <circle cx="290" cy="130" r="204" stroke="currentColor" strokeWidth="0.8" />
          {/* Delicate botanical / lineage branch hairlines */}
          <path
            d="M290 226 C290 184 268 156 232 132 M290 198 C290 166 318 142 350 120 M290 264 C290 222 254 196 208 182"
            stroke="currentColor"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
          <path
            d="M232 132 C222 118 222 104 230 94 C239 104 240 118 232 132 Z"
            stroke="currentColor"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />
          <path
            d="M350 120 C362 112 368 98 364 86 C352 92 346 106 350 120 Z"
            stroke="currentColor"
            strokeWidth="0.85"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}

export default HeirloomBackdrop;
