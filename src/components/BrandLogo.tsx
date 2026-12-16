/**
 * GD Solutions logo. By default uses a light variant in dark mode so it stays visible;
 * variant="light" always uses the light version (for use on dark photos).
 */
export function GDLogo({ className = 'h-10 w-10', variant = 'auto' }: { className?: string; variant?: 'auto' | 'light' }) {
  if (variant === 'light') {
    return <img src="/gd-logo-light.png" alt="GD Solutions logo" className={className} />;
  }
  return (
    <>
      <img src="/gd-logo.png" alt="GD Solutions logo" className={`${className} dark:hidden`} />
      <img src="/gd-logo-light.png" alt="GD Solutions logo" className={`${className} hidden dark:block`} />
    </>
  );
}

/** "Designed and developed by GD Solutions" credit line. `light` = white text for use on photos. */
export function DesignedBy({ className = '', light = false }: { className?: string; light?: boolean }) {
  return (
    <p
      className={`flex items-center justify-center gap-2 text-xs ${
        light ? 'text-white/70' : 'text-gray-500 dark:text-gray-400'
      } ${className}`}
    >
      <GDLogo className="h-5 w-5" variant={light ? 'light' : 'auto'} />
      <span>
        This portal is designed and developed by{' '}
        <span className={`font-semibold ${light ? 'text-white' : 'text-gray-700 dark:text-gray-200'}`}>GD Solutions</span>
      </span>
    </p>
  );
}
