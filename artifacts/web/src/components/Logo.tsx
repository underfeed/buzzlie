interface LogoProps {
  size?: number;
  className?: string;
}

export function BuzzlieLogo({ size = 36, className = "" }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Outer speech bubble */}
      <rect x="2" y="2" width="28" height="22" rx="7" fill="url(#bubbleGrad)" />

      {/* Tail of the speech bubble */}
      <path
        d="M10 24 L7 32 L18 26"
        fill="url(#bubbleGrad)"
      />

      {/* Lightning bolt / buzz symbol inside bubble */}
      <path
        d="M19 8 L13 17 H17.5 L15 26 L22 15 H17.5 L19 8Z"
        fill="white"
        opacity="0.95"
      />

      {/* Subtle sparkle top right */}
      <circle cx="27" cy="5" r="1.5" fill="white" opacity="0.7" />
      <circle cx="31" cy="9" r="1" fill="white" opacity="0.5" />
      <circle cx="30" cy="3" r="0.8" fill="white" opacity="0.4" />

      <defs>
        <linearGradient id="bubbleGrad" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7C6FE8" />
          <stop offset="100%" stopColor="#5A4BD1" />
        </linearGradient>
      </defs>
    </svg>
  );
}
