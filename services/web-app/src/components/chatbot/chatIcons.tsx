// Icônes autonomes (SVG inline) pour l'assistant bancaire — le sprite `public/icons.svg` existant
// ne contient que les icônes du template Vite (github, discord...), donc plutôt que d'y toucher,
// ces quelques icônes vivent directement ici, sans dépendance supplémentaire.
import type { SVGProps } from "react";

export function RobotIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M12 3v3" />
      <rect x="5" y="6" width="14" height="12" rx="3" />
      <circle cx="9.5" cy="12" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="14.5" cy="12" r="1.15" fill="currentColor" stroke="none" />
      <path d="M9 15.5h6" />
      <path d="M3 11v3" />
      <path d="M21 11v3" />
    </svg>
  );
}

export function SendIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M4.5 12L20 4l-6.5 16-2.7-6.8L4.5 12z" />
    </svg>
  );
}

export function CloseIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
