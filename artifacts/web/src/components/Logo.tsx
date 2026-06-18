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
      {/* Head circle */}
      <circle cx="15" cy="18" r="12" stroke="currentColor" strokeWidth="2.2" fill="none" />

      {/* Left eye */}
      <circle cx="11" cy="14.5" r="1.4" fill="currentColor" />

      {/* Right eye */}
      <circle cx="19" cy="14.5" r="1.4" fill="currentColor" />

      {/* Open mouth — oval */}
      <ellipse cx="15" cy="22" rx="4" ry="3" fill="currentColor" />

      {/* Sound wave 1 */}
      <path
        d="M29 14 A5.5 5.5 0 0 1 29 22"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
      />

      {/* Sound wave 2 */}
      <path
        d="M33 11.5 A9 9 0 0 1 33 24.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
        opacity="0.45"
      />
    </svg>
  );
}
