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
  const baseStyles = 'ripple-host inline-flex items-center justify-center font-semibold rounded-full transition-all duration-200 active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none select-none';

  const variants = {
    gold: 'brand-gradient text-white shadow-[0_12px_30px_-14px_rgba(0,149,246,0.9)] hover:brightness-110 ring-1 ring-white/15',
    pink: 'bg-[#FF2E88] text-white hover:bg-[#ff4999] pink-glow',
    outline: 'border border-[#0095F6]/60 bg-[#0095F6]/5 text-[#4DAFFF] hover:bg-[#0095F6]/15',
    ghost: 'text-white/80 hover:bg-white/[0.07] hover:text-white',
    surface: 'bg-white/[0.07] text-[#F5F5F5] hover:bg-white/[0.12] border border-white/10',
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
