'use client';

import { format } from 'date-fns';
import { Mail, Phone, Shield, UserRound } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getPersonInitials, ModernStatusBadge } from '@/components/dashboard/shared/modern-table';
import { cn } from '@/lib/utils';

function ContactTile({
  label,
  value,
  icon: Icon,
  href,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
}) {
  const inner = href ? (
    <a href={href} className="whitespace-nowrap font-medium text-primary hover:underline">
      {value}
    </a>
  ) : (
    <span className="whitespace-nowrap font-medium text-foreground">{value}</span>
  );

  return (
    <div className="flex items-start gap-3 rounded-lg border border-border/80 bg-muted/15 p-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border/70 bg-background">
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="flex-1 overflow-visible">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <div className="mt-0.5 text-sm">{inner}</div>
      </div>
    </div>
  );
}

export function PersonDetailModal({
  open,
  onOpenChange,
  title = 'User details',
  name,
  email,
  phoneNumber,
  profileImage,
  subtitle,
  statusBadge,
  sections,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  name: string | null;
  email: string;
  phoneNumber?: string | null;
  profileImage?: string | null;
  subtitle?: string | null;
  statusBadge?: React.ReactNode;
  sections: Array<{
    title: string;
    rows: Array<{
      label: string;
      value: React.ReactNode;
    }>;
  }>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-2xl gap-0 overflow-hidden p-0 sm:rounded-lg">
        <DialogHeader className="sr-only">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Profile and contact details</DialogDescription>
        </DialogHeader>

        <div className="border-b border-border/70 bg-muted/25 px-5 py-5">
          <div className="flex items-start gap-4">
            <Avatar className="h-16 w-16 rounded-lg border-2 border-background shadow-sm">
              {profileImage ? <AvatarImage src={profileImage} alt={name ?? email} /> : null}
              <AvatarFallback className="rounded-lg bg-primary/10 text-lg font-semibold text-primary">
                {getPersonInitials(name, email)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1 space-y-1.5 pt-0.5">
              <p className="text-lg font-semibold leading-tight text-foreground">
                {name?.trim() || 'Unnamed user'}
              </p>
              {subtitle ? (
                <p className="text-sm text-muted-foreground">{subtitle}</p>
              ) : null}
              {statusBadge ? <div className="pt-0.5">{statusBadge}</div> : null}
            </div>
          </div>
        </div>

        <div className="max-h-[min(70vh,28rem)] space-y-4 overflow-y-auto px-5 py-4 custom-scrollbar custom-scrollbar-light">
          <div className="grid gap-2 sm:grid-cols-2 sm:items-stretch">
            <ContactTile label="Email" value={email} icon={Mail} href={`mailto:${email}`} />
            <ContactTile
              label="Phone"
              value={phoneNumber?.trim() || 'Not provided'}
              icon={Phone}
              href={phoneNumber?.trim() ? `tel:${phoneNumber.replace(/\s/g, '')}` : undefined}
            />
          </div>

          {sections.map((section) => (
            <section key={section.title} className="space-y-2">
              <div className="flex items-center gap-2 border-b border-border/60 pb-2">
                <UserRound className="h-4 w-4 text-muted-foreground" />
                <h3 className="text-sm font-semibold text-foreground">{section.title}</h3>
              </div>
              <dl className="divide-y divide-border/60 rounded-lg border border-border/80">
                {section.rows.map((row) => (
                  <div
                    key={row.label}
                    className="flex flex-col gap-0.5 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                  >
                    <dt className="text-xs font-medium text-muted-foreground">{row.label}</dt>
                    <dd className={cn('text-sm font-medium text-foreground sm:text-right')}>
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function formatDetailDate(value?: string | null) {
  if (!value) return '—';
  try {
    return format(new Date(value), 'MMM d, yyyy');
  } catch {
    return value;
  }
}

export function VerifiedBadge({ verified }: { verified: boolean }) {
  return (
    <ModernStatusBadge
      label={verified ? 'Verified' : 'Not verified'}
      tone={verified ? 'success' : 'neutral'}
      icon={Shield}
    />
  );
}