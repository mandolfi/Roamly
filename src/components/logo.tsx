export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width="30" height="30" viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="8" fill="#0b4f6c" />
        <circle cx="27.5" cy="12.5" r="3.4" fill="#f2c14e" />
        <path d="M6 30 L16.5 15 L22 23 L25.5 18.5 L34 30 Z" fill="#ffffff" />
        <path d="M6 30 L16.5 15 L19.5 19.5 L13 30 Z" fill="#d6efe4" />
      </svg>
      <span className={`text-lg font-extrabold tracking-tight ${light ? "text-white" : "text-blue"}`}>Roamly</span>
    </span>
  );
}
