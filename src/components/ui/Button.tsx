'use client';

import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'success'
  | 'warning'
  | 'danger';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#6C4DFF] text-[#F5F5F7] hover:bg-[#7C61FF] active:bg-[#5B3CE6] shadow-[0_0_24px_rgba(108,77,255,0.28)] border border-[#7C61FF]/40',
  secondary:
    'bg-[#191923] text-[#F5F5F7] hover:bg-[#21212E] border border-[#292936]',
  outline:
    'bg-transparent text-[#F5F5F7] hover:bg-[#191923] border border-[#292936] hover:border-[#6C4DFF]/60',
  ghost:
    'bg-transparent text-[#9292A3] hover:text-[#F5F5F7] hover:bg-[#191923] border border-transparent',
  success:
    'bg-[#27C98A] text-[#0A0A0F] font-semibold hover:bg-[#32D897] border border-[#27C98A]/60',
  warning:
    'bg-[#F2B84B] text-[#0A0A0F] font-semibold hover:bg-[#F5C466] border border-[#F2B84B]/60',
  danger:
    'bg-[#F06464]/15 text-[#F06464] hover:bg-[#F06464] hover:text-[#0A0A0F] border border-[#F06464]/40',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm rounded-lg gap-2',
  lg: 'h-11 px-5 text-sm rounded-xl gap-2',
  xl: 'h-14 px-6 text-base rounded-xl gap-2.5 min-h-[52px]',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      disabled,
      leftIcon,
      rightIcon,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={cn(
          'inline-flex items-center justify-center font-medium tracking-tight transition-all duration-150 cursor-pointer select-none',
          'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none',
          'active:scale-[0.98]',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className
        )}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          leftIcon && <span className="shrink-0">{leftIcon}</span>
        )}
        <span>{children}</span>
        {!isLoading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';
