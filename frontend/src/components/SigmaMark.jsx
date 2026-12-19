export default function SigmaMark({ className = 'h-10 w-10' }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#0B4F9E" />
      <path d="M14 14h14v14H14zM36 14h14v14H36zM14 36h14v14H14z" fill="none" stroke="#fff" strokeWidth="4" />
      <path d="M36 50c4-10 8-10 14-16" fill="none" stroke="#D71920" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
