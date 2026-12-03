import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  borderAccent?: 'gold' | 'pink' | 'none';
}

export const Card: React.FC<CardProps> = ({
  children,
  borderAccent = 'none',
  className,
  ...props
}) => {
  const borderStyles = {
    gold: 'border border-[#F5B700]/50 gold-glow',
    pink: 'border border-[#FF2E88]/50 pink-glow',
    none: 'border border-white/5',
  };

  return (
    <div
      className={twMerge(
        clsx(
          'bg-[#1A1A1A] rounded-card p-4 transition-all duration-200',
          borderStyles[borderAccent],
          className
        )
      )}
      {...props}
    >
      {children}
    </div>
  );
};
