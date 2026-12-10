import * as React from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './Button';

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-lg bg-[#191923]', className)}
      aria-hidden="true"
      {...props}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-[#292936] bg-[#12121A]/60 px-6 py-12 text-center',
        className
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[#292936] bg-[#191923] text-[#A78BFA]">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <h4 className="text-sm font-semibold text-[#F5F5F7]">{title}</h4>
      <p className="mt-1 max-w-sm text-xs text-[#9292A3] leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load section',
  message,
  onRetry,
  className,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-[#F06464]/40 bg-[#F06464]/10 px-6 py-10 text-center',
        className
      )}
    >
      <AlertTriangle className="mb-3 h-6 w-6 text-[#F06464]" />
      <h4 className="text-sm font-semibold text-[#F5F5F7]">{title}</h4>
      <p className="mt-1 max-w-md text-xs text-[#D1C4FF]/80">{message}</p>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          className="mt-4"
        >
          Retry
        </Button>
      )}
    </div>
  );
}
