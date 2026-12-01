import type { ReactNode } from "react";

// Íconos en pixel art (16x16) de la misma familia que el rayo de XP. Van
// dibujados en el código: no descargan ninguna imagen y se ven nítidos a 16 y
// 32 px.
type IconProps = { size?: number; className?: string };

function PixelSvg({ size = 16, className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`shrink-0 ${className ?? ""}`}
    >
      {children}
    </svg>
  );
}

/** Libro abierto: lecciones. */
export function LessonsIcon(props: IconProps) {
  return (
    <PixelSvg {...props}>
      <path fill="#12151d" d="M1 2h6v1h-6zM9 2h6v1h-6zM0 3h1v1h-1zM7 3h2v1h-2zM15 3h1v1h-1zM0 4h1v1h-1zM15 4h1v1h-1zM0 5h1v1h-1zM15 5h1v1h-1zM0 6h1v1h-1zM15 6h1v1h-1zM0 7h1v1h-1zM15 7h1v1h-1zM0 8h1v1h-1zM15 8h1v1h-1zM0 9h1v1h-1zM15 9h1v1h-1zM0 10h1v1h-1zM15 10h1v1h-1zM0 11h1v1h-1zM15 11h1v1h-1zM0 12h1v1h-1zM15 12h1v1h-1zM0 13h1v1h-1zM15 13h1v1h-1zM1 14h14v1h-14z" />
      <path fill="#f6f8fd" d="M1 3h6v1h-6zM9 3h6v1h-6zM1 4h1v1h-1zM6 4h1v1h-1zM9 4h1v1h-1zM14 4h1v1h-1zM1 5h6v1h-6zM9 5h6v1h-6zM1 6h1v1h-1zM6 6h1v1h-1zM9 6h1v1h-1zM14 6h1v1h-1zM1 7h6v1h-6zM9 7h6v1h-6zM1 8h1v1h-1zM5 8h2v1h-2zM9 8h1v1h-1zM13 8h2v1h-2zM1 9h6v1h-6zM9 9h6v1h-6zM1 10h6v1h-6zM9 10h6v1h-6zM2 11h5v1h-5zM9 11h5v1h-5z" />
      <path fill="#8fa6cf" d="M2 4h4v1h-4zM10 4h4v1h-4zM2 6h4v1h-4zM10 6h4v1h-4zM2 8h3v1h-3zM10 8h3v1h-3z" />
      <path fill="#c3cfe6" d="M7 4h2v1h-2zM7 5h2v1h-2zM7 6h2v1h-2zM7 7h2v1h-2zM7 8h2v1h-2zM7 9h2v1h-2zM7 10h2v1h-2zM7 11h2v1h-2z" />
      <path fill="#2f8bff" d="M1 11h1v1h-1zM14 11h1v1h-1zM1 12h6v1h-6zM9 12h6v1h-6z" />
      <path fill="#123a94" d="M7 12h2v1h-2zM7 13h2v1h-2z" />
      <path fill="#1b57cf" d="M1 13h6v1h-6zM9 13h6v1h-6z" />
    </PixelSvg>
  );
}

/** Capas: módulos. */
export function ModulesIcon(props: IconProps) {
  return (
    <PixelSvg {...props}>
      <path fill="#12151d" d="M6 1h4v1h-4zM4 2h2v1h-2zM10 2h2v1h-2zM2 3h2v1h-2zM12 3h2v1h-2zM0 4h2v1h-2zM14 4h2v1h-2zM0 5h1v1h-1zM15 5h1v1h-1zM0 6h1v1h-1zM15 6h1v1h-1zM0 7h1v1h-1zM15 7h1v1h-1zM0 8h3v1h-3zM13 8h3v1h-3zM0 9h1v1h-1zM3 9h2v1h-2zM11 9h2v1h-2zM15 9h1v1h-1zM0 10h1v1h-1zM5 10h2v1h-2zM9 10h2v1h-2zM15 10h1v1h-1zM0 11h2v1h-2zM7 11h2v1h-2zM14 11h2v1h-2zM2 12h2v1h-2zM12 12h2v1h-2zM4 13h2v1h-2zM10 13h2v1h-2zM6 14h4v1h-4z" />
      <path fill="#b48cff" d="M6 2h4v1h-4zM4 3h8v1h-8zM2 4h12v1h-12zM1 5h14v1h-14zM3 6h10v1h-10zM5 7h6v1h-6zM7 8h2v1h-2z" />
      <path fill="#8a5cf0" d="M1 6h2v1h-2zM13 6h2v1h-2zM1 7h4v1h-4zM11 7h4v1h-4zM3 8h4v1h-4zM9 8h4v1h-4zM5 9h6v1h-6zM7 10h2v1h-2z" />
      <path fill="#6a47d6" d="M1 9h2v1h-2zM13 9h2v1h-2zM1 10h4v1h-4zM11 10h4v1h-4zM2 11h5v1h-5zM9 11h5v1h-5zM4 12h8v1h-8zM6 13h4v1h-4z" />
    </PixelSvg>
  );
}
