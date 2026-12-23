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

/** Round profile photo with a plain hairline, or a solid blue ring for stories. */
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
      className={`relative inline-block shrink-0 ${onClick ? 'cursor-pointer transition-transform active:scale-95' : ''}`}
    >
      {hasStreakRing && (
        <div
          className={`absolute -inset-[3px] rounded-full ${
            hasUnseen ? 'bg-[#0095F6]' : 'bg-[#0095F6]/45'
          }`}
        />
      )}

      <div
        className={`${sizes[size]} relative flex items-center justify-center overflow-hidden rounded-full border border-black/[0.08] bg-[#DBDBDB] font-semibold text-[#555555]`}
      >
        {src ? (
          <img
            src={src}
            alt={alt}
            className="h-full w-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <span>{initial}</span>
        )}
      </div>
      {hasStreakRing && streakDays ? (
        <span className="sr-only">{streakDays} day streak</span>
      ) : null}
    </div>
  );
};
