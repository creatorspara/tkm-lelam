import * as React from 'react';
import { cn } from '@/lib/utils';

export function Label({
  className,
  required,
  children,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }) {
  return (
    <label
      className={cn(
        'block text-xs font-semibold uppercase tracking-[0.06em] text-[#D1C4FF] mb-1.5',
        className
      )}
      {...props}
    >
      {children}
      {required && (
        <span className="ml-1 text-[#F06464]" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, hasError, ...props }, ref) => {
    return (
      <input
        ref={ref}
        aria-invalid={hasError ? 'true' : undefined}
        className={cn(
          'w-full h-10 px-3.5 rounded-lg bg-[#0A0A0F] border text-sm text-[#F5F5F7] placeholder:text-[#6B6B7D]',
          'transition-colors duration-150',
          'focus:outline-none focus:ring-2 focus:ring-[#6C4DFF]/50 focus:border-[#6C4DFF]',
          hasError
            ? 'border-[#F06464] focus:border-[#F06464] focus:ring-[#F06464]/30'
            : 'border-[#292936] hover:border-[#3A3A4D]',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        aria-invalid={hasError ? 'true' : undefined}
        className={cn(
          'w-full min-h-[96px] p-3.5 rounded-lg bg-[#0A0A0F] border text-sm text-[#F5F5F7] placeholder:text-[#6B6B7D]',
          'transition-colors duration-150',
          'focus:outline-none focus:ring-2 focus:ring-[#6C4DFF]/50 focus:border-[#6C4DFF]',
          hasError
            ? 'border-[#F06464] focus:border-[#F06464] focus:ring-[#F06464]/30'
            : 'border-[#292936] hover:border-[#3A3A4D]',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          className
        )}
        {...props}
      />
    );
  }
);
Textarea.displayName = 'Textarea';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, hasError, children, ...props }, ref) => {
    return (
      <select
        ref={ref}
        aria-invalid={hasError ? 'true' : undefined}
        className={cn(
          'w-full h-10 px-3 rounded-lg bg-[#0A0A0F] border text-sm text-[#F5F5F7]',
          'transition-colors duration-150 cursor-pointer',
          'focus:outline-none focus:ring-2 focus:ring-[#6C4DFF]/50 focus:border-[#6C4DFF]',
          hasError ? 'border-[#F06464]' : 'border-[#292936] hover:border-[#3A3A4D]',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          className
        )}
        {...props}
      >
        {children}
      </select>
    );
  }
);
Select.displayName = 'Select';

export function FormField({
  id,
  label,
  required,
  hint,
  error,
  children,
  className,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-[#F06464]">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-[#9292A3]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
