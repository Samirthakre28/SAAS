import React from 'react'

/**
 * ReferenceDecor — Selective Geometric Staircase, Soft Circular & Concentric Line Accents
 * Strictly uses sampled reference colors (#B59A7B, #DDC49F, #CAB8A0, #EDE5DA).
 */
export const StaircaseCornerDecor = ({ className = '' }) => (
  <svg
    viewBox="0 0 120 120"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <rect x="80" y="0" width="40" height="40" fill="#DDC49F" fillOpacity="0.45" />
    <rect x="40" y="40" width="40" height="40" fill="#B59A7B" fillOpacity="0.30" />
    <rect x="0" y="80" width="40" height="40" fill="#CAB8A0" fillOpacity="0.35" />
    <circle cx="96" cy="96" r="18" stroke="#B59A7B" strokeOpacity="0.4" strokeWidth="1" />
    <circle cx="96" cy="96" r="10" stroke="#DDC49F" strokeOpacity="0.5" strokeWidth="1" />
  </svg>
)

export const ConcentricLinesDecor = ({ className = '' }) => (
  <svg
    viewBox="0 0 180 180"
    fill="none"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <circle cx="90" cy="90" r="82" stroke="#CAB8A0" strokeOpacity="0.45" strokeWidth="1" />
    <circle cx="90" cy="90" r="64" stroke="#B59A7B" strokeOpacity="0.4" strokeWidth="1" />
    <circle cx="90" cy="90" r="46" stroke="#DDC49F" strokeOpacity="0.55" strokeWidth="1" />
    <circle cx="90" cy="90" r="28" fill="#FEECC3" fillOpacity="0.45" />
  </svg>
)

export default StaircaseCornerDecor
