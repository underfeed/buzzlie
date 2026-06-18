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
      {/* Dot — the source of the buzz */}
      <circle cx="10" cy="18" r="2.5" fill="currentColor" />

      {/* Inner arc */}
      <path
        d="M16 11.5 A9 9 0 0 1 16 24.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
      />

      {/* Outer arc */}
      <path
        d="M20 7.5 A13.5 13.5 0 0 1 20 28.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
        opacity="0.5"
      />
    </svg>
  );
}
