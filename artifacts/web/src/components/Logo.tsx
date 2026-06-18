interface LogoProps {
  size?: number;
  className?: string;
}

export function BuzzlieLogo({ size = 36, className = "" }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/*
        Profile silhouette facing RIGHT.
        Mouth is a triangular notch cut into the right side of the face.
        The contour goes: top-of-head → forehead → nose → upper-lip →
        deep into mouth (leftward vertex) → lower-lip → chin → back-of-head.
      */}
      <path
        d="
          M 3 3
          C 3 0, 18 0, 20 7
          L 21 12
          Q 22 15, 20 17
          L 9 21
          L 20 25
          Q 21 30, 14 34
          L 3 34
          Q 0 18, 3 3 Z
        "
        fill="currentColor"
      />

      {/* Eye — white triangle pointing right (toward the face direction) */}
      <polygon points="10,9 10,16 18,12" fill="white" />

      {/* Sound wave — inner */}
      <path
        d="M 25 15 A 6 6 0 0 1 25 24"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
      />

      {/* Sound wave — outer */}
      <path
        d="M 30 12 A 10 10 0 0 1 30 27"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
        opacity="0.4"
      />
    </svg>
  );
}
