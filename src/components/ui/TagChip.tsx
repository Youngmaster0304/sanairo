import React from 'react';

interface TagChipProps {
  label: string;
  selected?: boolean;
  onClick?: () => void;
  size?: 'sm' | 'md';
}

export const TagChip: React.FC<TagChipProps> = ({
  label,
  selected = false,
  onClick,
  size = 'md',
}) => {
  const sizeStyles = size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs font-medium';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full transition-all duration-200 inline-flex items-center gap-1 select-none ${sizeStyles} ${
        selected
          ? 'bg-[#F5B700] text-[#0D0D0D] font-semibold shadow-sm'
          : 'bg-[#F5B700]/10 text-[#F5B700] border border-[#F5B700]/30 hover:bg-[#F5B700]/20'
      }`}
    >
      <span>✨</span>
      <span>{label}</span>
    </button>
  );
};
