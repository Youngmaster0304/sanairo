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
    gold: 'border border-[#0095F6]/40',
    pink: 'border border-[#ED4956]/40',
    none: 'border border-black/[0.08]',
  };

  return (
    <div
      className={twMerge(
        clsx(
          'bg-white rounded-xl p-4',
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
