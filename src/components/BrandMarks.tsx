import React, { useId } from 'react';

interface BrandMarkProps {
  className?: string;
}

/**
 * 01. The V-Garage: geometric hexagonal monolith formed from vertical parking-bay
 * ribs around a central V-axis with directional entry chevrons.
 */
export function VGarageMark({ className = 'h-10 w-10' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Outer left & right architectural bay ribs forming the hexagonal silhouette */}
      <polygon points="8,19 13,16 13,48 8,45" fill="currentColor" />
      <polygon points="16,14 21,11 21,53 16,50" fill="currentColor" />
      <polygon points="24,10 29,7 29,29 24,23" fill="currentColor" />
      <polygon points="35,7 40,10 40,23 35,29" fill="currentColor" />
      <polygon points="43,11 48,14 48,50 43,53" fill="currentColor" />
      <polygon points="51,16 56,19 56,45 51,48" fill="currentColor" />

      {/* Lower chevron V arms connecting the inner ribs */}
      <polygon points="24,54.5 24,49.5 32,54.5 40,49.5 40,54.5 32,59.5" fill="currentColor" />
      <polygon points="24,45.5 24,40.5 32,45.5 40,40.5 40,45.5 32,50.5" fill="currentColor" />
      <polygon points="24,36.5 24,31.5 32,36.5 40,31.5 40,36.5 32,41.5" fill="currentColor" />
      <polygon points="24,27.5 24,22.5 32,27.5 40,22.5 40,27.5 32,32.5" fill="currentColor" />
    </svg>
  );
}

/**
 * 02. The Roadmark: bold three-way road intersection representing connected
 * routes and parking access points, with true masked lane cutouts.
 */
export function RoadmarkIcon({ className = 'h-10 w-10' }: BrandMarkProps) {
  const uid = useId();
  const maskId = `vp-roadmark-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect width="64" height="64" fill="white" />
          {/* Center vertical lane dashes */}
          <line
            x1="32"
            y1="8"
            x2="32"
            y2="58"
            stroke="black"
            strokeWidth="2.2"
            strokeDasharray="4.5 3.5"
          />
          {/* Left curved lane dashes */}
          <path
            d="M11 20 H20 C27 20 31.5 25.5 32 34"
            stroke="black"
            strokeWidth="2.2"
            strokeDasharray="4.5 3.5"
          />
          {/* Right curved lane dashes */}
          <path
            d="M53 20 H44 C37 20 32.5 25.5 32 34"
            stroke="black"
            strokeWidth="2.2"
            strokeDasharray="4.5 3.5"
          />
        </mask>
      </defs>

      <g mask={`url(#${maskId})`} fill="currentColor">
        {/* Main vertical stem */}
        <rect x="26" y="6" width="12" height="52" />
        {/* Left curving junction arm */}
        <path d="M8 14 H24 C29 14 32 18 32 25 V38 C32 30 26 26 19 26 H8 Z" />
        {/* Right curving junction arm */}
        <path d="M56 14 H40 C35 14 32 18 32 25 V38 C32 30 38 26 45 26 H56 Z" />
      </g>
    </svg>
  );
}

/**
 * 03. Architectural Garage Bay: pitched-roof bay silhouette with shutter beam
 * and grounded entry mark.
 */
export function GarageBayMark({ className = 'h-10 w-10' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Gabled architectural roof and outer piers */}
      <path
        d="M9 56 V25.5 C9 24.4 9.5 23.4 10.4 22.8 L30.2 9.4 C31.3 8.7 32.7 8.7 33.8 9.4 L53.6 22.8 C54.5 23.4 55 24.4 55 25.5 V56"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="square"
        strokeLinejoin="round"
      />
      {/* Inner recessed garage opening frame */}
      <path
        d="M17 56 V31.5 C17 28.8 19.2 26.6 21.9 26.6 H42.1 C44.8 26.6 47 28.8 47 31.5 V56"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="square"
      />
      {/* Horizontal shutter crossbeam */}
      <line x1="17" y1="35" x2="47" y2="35" stroke="currentColor" strokeWidth="3.4" />
      {/* Bay floor threshold marker */}
      <line x1="25" y1="47.5" x2="39" y2="47.5" stroke="currentColor" strokeWidth="3.6" strokeLinecap="square" />
    </svg>
  );
}

/**
 * 04. Dual-Ring Location Pin: interlocking figure-8 geometric pin over a concentric ring.
 */
export function PinLoopMark({ className = 'h-10 w-10' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Lower concentric anchor ring */}
      <circle cx="32" cy="41.5" r="13.5" stroke="currentColor" strokeWidth="5.2" strokeOpacity="0.35" />
      <path
        d="M21.2 33.5 A13.5 13.5 0 1 0 42.8 33.5"
        stroke="currentColor"
        strokeWidth="5.2"
        strokeLinecap="butt"
      />
      <circle cx="32" cy="41.5" r="4.5" fill="currentColor" />

      {/* Upper bold geometric location pin */}
      <path
        d="M32 7 C22.6 7 15 14.5 15 23.8 C15 33.4 25.5 41.2 32 46.5 C38.5 41.2 49 33.4 49 23.8 C49 14.5 41.4 7 32 7 Z"
        stroke="currentColor"
        strokeWidth="5.2"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="32" cy="23.5" r="4.8" fill="currentColor" />
    </svg>
  );
}

/**
 * Architectural EV Charging Bay mark: solid chamfered monolith with crisp
 * negative-space bolt cutout (replaces generic Zap icon tiles).
 */
export function EvBayMark({ className = 'h-10 w-10' }: BrandMarkProps) {
  const uid = useId();
  const maskId = `vp-evbay-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          <rect width="64" height="64" fill="white" />
          <polygon points="35,14 21,34 31,34 29,50 43,30 33,30" fill="black" />
        </mask>
      </defs>
      <polygon
        points="16,9 48,9 55,16 55,48 48,55 16,55 9,48 9,16"
        fill="currentColor"
        mask={`url(#${maskId})`}
      />
    </svg>
  );
}

/**
 * Architectural Monthly Grid mark: bold slotted bay calendar monolith for
 * reserved commuter passes.
 */
export function MonthlyGridMark({ className = 'h-10 w-10' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Vertical header pins */}
      <rect x="19" y="7" width="4.5" height="9" fill="currentColor" />
      <rect x="40.5" y="7" width="4.5" height="9" fill="currentColor" />
      {/* Outer bay slab */}
      <rect x="9" y="13" width="46" height="43" rx="3" stroke="currentColor" strokeWidth="3.8" />
      {/* Solid top header */}
      <rect x="9" y="13" width="46" height="11" fill="currentColor" />
      {/* Symmetric bay grid */}
      <rect x="16.5" y="30.5" width="7.5" height="7" fill="currentColor" />
      <rect x="28.25" y="30.5" width="7.5" height="7" fill="currentColor" />
      <rect x="40" y="30.5" width="7.5" height="7" fill="currentColor" />
      <rect x="16.5" y="42" width="7.5" height="7" fill="currentColor" />
      <rect x="28.25" y="42" width="7.5" height="7" fill="currentColor" />
      <rect x="40" y="42" width="7.5" height="7" fill="currentColor" opacity="0.35" />
    </svg>
  );
}
