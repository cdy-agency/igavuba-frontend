'use client';

import type { LucideIcon } from 'lucide-react';

interface AuthShellProps {
  children: React.ReactNode;
  heroLine1: string;
  heroLine2: string;
}

export function AuthShell({ children, heroLine1, heroLine2 }: AuthShellProps) {
  return (
    <div className="flex min-h-screen">
      <div className="auth-page-overlay relative hidden bg-cover bg-center bg-no-repeat lg:flex lg:w-1/2">
        <div className="relative z-10 flex h-full flex-col justify-center p-12 xl:p-16">
          <div className="max-w-md space-y-4">
            <h1 className="text-5xl font-bold leading-tight text-white">
              {heroLine1}
              <br />
              <span className="text-4xl font-light">{heroLine2}</span>
            </h1>
          </div>
        </div>
      </div>

      <div className="relative flex w-full items-center justify-center bg-panel px-6 py-12 sm:px-10 lg:w-1/2 lg:px-14">
        <div className="relative z-10 w-full max-w-lg">{children}</div>
      </div>
    </div>
  );
}

export function AuthFormHeader({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-10 space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-link">{eyebrow}</p>
      <h2 className="text-3xl font-bold tracking-tight text-white sm:text-[2rem]">{title}</h2>
      {description ? (
        <p className="max-w-md text-base leading-relaxed text-panel-muted">{description}</p>
      ) : null}
    </div>
  );
}

export function AuthFieldIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-panel-muted" />
  );
}

export const authInputClassName =
  'auth-input !h-12 !bg-panel-input !border-panel-border pl-10 pr-4 text-sm focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20';