import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'gold' | 'pink' | 'outline' | 'ghost' | 'surface';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  children: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'gold',
  size = 'md',
  fullWidth = false,
  className,
  children,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center justify-center font-medium rounded-full transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:pointer-events-none select-none';

  const variants = {
    gold: 'bg-[#F5B700] text-[#0D0D0D] hover:bg-[#ffc61a] font-semibold gold-glow',
    pink: 'bg-[#FF2E88] text-white hover:bg-[#ff4999] font-semibold pink-glow',
    outline: 'border border-[#F5B700] text-[#F5B700] hover:bg-[#F5B700]/10',
    ghost: 'text-[#F5F5F5] hover:bg-[#1A1A1A]',
    surface: 'bg-[#1A1A1A] text-[#F5F5F5] hover:bg-[#262626] border border-white/5',
  };

  const sizes = {
    sm: 'text-xs px-3 py-1.5 gap-1.5',
    md: 'text-sm px-4 py-2.5 gap-2',
    lg: 'text-base px-6 py-3.5 gap-2.5',
  };

  return (
    <button
      className={twMerge(
        clsx(
          baseStyles,
          variants[variant],
          sizes[size],
          fullWidth && 'w-full',
          className
        )
      )}
      {...props}
    >
      {children}
    </button>
  );
};
