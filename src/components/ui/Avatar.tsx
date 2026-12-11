import React from 'react';

interface AvatarProps {
  src?: string | null;
  alt?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  hasStreakRing?: boolean;
  hasUnseen?: boolean;
  streakDays?: number;
  onClick?: () => void;
}

export const Avatar: React.FC<AvatarProps> = ({
  src,
  alt = 'Avatar',
  size = 'md',
  hasStreakRing = false,
  hasUnseen = false,
  streakDays,
  onClick,
}) => {
  const sizes = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-base',
    xl: 'w-20 h-20 text-lg',
  };

  const initial = (alt && alt !== 'Avatar' ? alt : 'S').slice(0, 1).toUpperCase();

  return (
    <div
      onClick={onClick}
      className={`relative inline-block cursor-pointer group ${
        onClick ? 'active:scale-95 transition-transform' : ''
      }`}
    >
      {/* Optional Gold Streak Ring / Gradient Ring */}
      {hasStreakRing && (
        <div
          className={`absolute -inset-1 rounded-full bg-gradient-to-tr ${
            hasUnseen ? 'from-[#F5B700] via-[#FF2E88] to-[#F5B700] animate-pulse' : 'from-[#F5B700] to-[#F5B700]/40'
          } p-[2px]`}
        />
      )}

      <div
        className={`${sizes[size]} relative rounded-full overflow-hidden bg-[#1A1A1A] border border-white/10 flex items-center justify-center font-semibold text-[#F5B700]`}
      >
        {src ? (
          <img
            src={src}
            alt={alt}
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <span className="text-[#F5B700]">{initial}</span>
        )}
      </div>

      {/* Streak Badge */}
      {streakDays !== undefined && streakDays > 0 && (
        <div className="absolute -bottom-1 -right-1 bg-[#F5B700] text-[#0D0D0D] text-[10px] font-bold px-1.5 py-0.5 rounded-full border border-[#0D0D0D] flex items-center gap-0.5 shadow-md">
          <span>🔥</span>
          <span>{streakDays}</span>
        </div>
      )}
    </div>
  );
};
