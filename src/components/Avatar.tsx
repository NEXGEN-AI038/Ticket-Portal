import type { Profile } from '@/lib/supabase';

export function Avatar({
  user,
  size = 'md',
}: {
  user: Profile | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizeClasses = {
    sm: 'h-7 w-7 text-xs',
    md: 'h-9 w-9 text-sm',
    lg: 'h-12 w-12 text-base',
  };
  if (!user) {
    return (
      <div
        className={`${sizeClasses[size]} flex items-center justify-center rounded-full bg-gray-300 dark:bg-gray-700 font-semibold text-gray-600 dark:text-gray-300`}
      >
        ?
      </div>
    );
  }
  return (
    <div
      className={`${sizeClasses[size]} flex shrink-0 items-center justify-center rounded-full ${user.avatar_color} font-semibold text-white`}
      title={user.name}
    >
      {user.initials}
    </div>
  );
}
