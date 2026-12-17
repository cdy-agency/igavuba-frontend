'use client';

import '@fortawesome/fontawesome-svg-core/styles.css';
import { config } from '@fortawesome/fontawesome-svg-core';
import { faTiktok } from '@fortawesome/free-brands-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { cn } from '@/lib/utils';

config.autoAddCss = false;

export function FaTikTokIcon({ className }: { className?: string }) {
  return (
    <FontAwesomeIcon
      icon={faTiktok}
      className={cn('h-4 w-4', className)}
      aria-hidden
    />
  );
}