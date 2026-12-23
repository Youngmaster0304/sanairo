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
  const baseStyles = 'ripple-host inline-flex items-center justify-center font-semibold rounded-lg transition-colors active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none select-none';

  const variants = {
    gold: 'bg-[#0095F6] text-white hover:bg-[#0084DA]',
    pink: 'bg-[#ED4956] text-white hover:bg-[#DC3E4B]',
    outline: 'border border-[#0095F6] bg-transparent text-[#0095F6] hover:bg-[#0095F6]/10',
    ghost: 'text-[#0095F6] hover:bg-[#0095F6]/10',
    surface: 'bg-black/[0.06] text-[#111111] hover:bg-black/[0.1]',
  };

  const sizes = {
    sm: 'text-xs px-3 py-1.5 gap-1.5',
    md: 'text-sm px-4 py-2.5 gap-2',
    lg: 'text-[15px] px-6 py-3.5 gap-2.5',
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
