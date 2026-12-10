import * as React from 'react';
import { cn } from '@/lib/utils';

export function Card({
  className,
  elevated = false,
  interactive = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  elevated?: boolean;
  interactive?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border border-[#292936]',
        elevated ? 'bg-[#191923]' : 'bg-[#12121A]',
        interactive &&
          'transition-all duration-200 hover:border-[#6C4DFF]/60 hover:bg-[#161621] hover:-translate-y-0.5',
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('px-5 py-4 border-b border-[#292936]/80 flex items-start justify-between gap-4', className)}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn('text-base font-semibold tracking-tight text-[#F5F5F7]', className)}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn('text-xs text-[#9292A3] mt-0.5 leading-relaxed', className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5', className)} {...props} />;
}

export function CardFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('px-5 py-3.5 border-t border-[#292936]/80 flex items-center justify-between gap-3', className)}
      {...props}
    />
  );
}
