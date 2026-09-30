/** GD Solutions logo. Uses a light variant in dark mode so it stays visible. */
export function GDLogo({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <>
      <img src="/gd-logo.png" alt="GD Solutions logo" className={`${className} dark:hidden`} />
      <img src="/gd-logo-light.png" alt="GD Solutions logo" className={`${className} hidden dark:block`} />
    </>
  );
}

/** "Designed by GD Solutions" credit line. */
export function DesignedBy({ className = '' }: { className?: string }) {
  return (
    <p className={`flex items-center justify-center gap-2 text-xs text-gray-500 dark:text-gray-400 ${className}`}>
      <GDLogo className="h-5 w-5" />
      <span>
        This portal is designed by <span className="font-semibold text-gray-700 dark:text-gray-200">GD Solutions</span>
      </span>
    </p>
  );
}
