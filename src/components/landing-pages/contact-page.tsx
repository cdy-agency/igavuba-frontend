'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ExternalLink, Instagram, Mail, MapPin, Phone } from 'lucide-react';
import { FaTikTokIcon } from '@/components/icons/fa-tiktok-icon';
import LandingHeader from '@/components/landing-pages/header';
import { ContactForm } from '@/components/landing-pages/contact-form';
import { LandingFooter } from '@/components/landing-pages/landingFooter';
import { PublicCatalogHeroLayout } from '@/components/public/public-catalog-hero-layout';
import {
  CONTACT_ILLUSTRATION_SRC,
  platformContact,
  platformSocialLinks,
} from '@/lib/contact-info';
import { cn } from '@/lib/utils';

function ContactInfoRow({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof MapPin;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-none bg-primary-subtle text-primary">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <div className="text-sm leading-relaxed text-muted-foreground">{children}</div>
      </div>
    </div>
  );
}

export function ContactPage() {
  return (
    <div className="min-h-screen bg-background">
      <LandingHeader />

      <PublicCatalogHeroLayout
        aside={
          <img
            src={CONTACT_ILLUSTRATION_SRC}
            alt=""
            width={340}
            height={260}
            className="h-auto max-h-[220px] w-full max-w-[300px] object-contain lg:max-h-[240px] lg:max-w-[340px]"
            fetchPriority="high"
          />
        }
      >
        <nav className="text-sm text-panel-muted">
          <Link href="/" className="transition-colors hover:text-panel-foreground">
            Home
          </Link>
          <span className="mx-2 text-panel-muted/60">/</span>
          <span className="text-panel-subtle">Contact</span>
        </nav>
        <h1 className="!text-2xl font-bold leading-tight !text-panel-foreground sm:!text-3xl lg:!text-[2rem]">
          {platformContact.headline}
        </h1>
        <p className="max-w-3xl text-base text-panel-subtle sm:text-lg">
          {platformContact.subheadline}
        </p>
      </PublicCatalogHeroLayout>

      <div className="relative z-10 mx-auto max-w-7xl px-4 pb-16 md:-mt-6 lg:-mt-8">
        <div className="overflow-hidden border border-border bg-card shadow-lg">
          <div className="grid lg:grid-cols-2 lg:items-stretch">
            <div className="flex flex-col gap-8 border-b border-border p-6 sm:p-8 lg:border-b-0 lg:border-r lg:py-10">
              <div className="space-y-2">
                <h2 className="!text-xl font-bold !text-foreground">Get in touch</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {platformContact.getInTouchIntro}
                </p>
              </div>

              <div className="space-y-6">
                <ContactInfoRow icon={MapPin} title="Head office">
                  <p>{platformContact.address}</p>
                  <a
                    href={platformContact.mapLinkUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    Open in Google Maps
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </ContactInfoRow>

                <ContactInfoRow icon={Mail} title="Email us">
                  <ul className="space-y-1">
                    {platformContact.emails.map((email) => (
                      <li key={email}>
                        <a
                          href={`mailto:${email}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {email}
                        </a>
                      </li>
                    ))}
                  </ul>
                </ContactInfoRow>

                <ContactInfoRow icon={Phone} title="Call us">
                  <p>
                    <a
                      href={platformContact.phoneHref}
                      className="font-medium text-foreground hover:text-primary"
                    >
                      {platformContact.phoneDisplay}
                    </a>
                  </p>
                  <p className="mt-1">
                    <a
                      href={platformContact.whatsappHref}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-primary hover:underline"
                    >
                      Chat on WhatsApp
                    </a>
                  </p>
                </ContactInfoRow>
              </div>

              <div className="mt-auto space-y-3 border-t border-border pt-6">
                <p className="text-sm font-semibold text-foreground">Follow our social media</p>
                <div className="flex flex-wrap gap-2">
                  {platformSocialLinks.map((social) => (
                    <a
                      key={social.name}
                      href={social.href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={social.name}
                      className={cn(
                        'flex h-10 w-10 items-center justify-center rounded-none',
                        'bg-primary-subtle text-primary transition-colors hover:bg-primary hover:text-primary-foreground',
                      )}
                    >
                      {social.name === 'TikTok' ? (
                        <FaTikTokIcon />
                      ) : (
                        <Instagram className="h-4 w-4" aria-hidden />
                      )}
                    </a>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col p-6 sm:p-8 lg:py-10">
              <div className="mb-6 space-y-2">
                <h2 className="!text-xl font-bold !text-foreground">Send us a message</h2>
                <p className="text-sm text-muted-foreground">
                  Fill in the form and we will reply to your email as soon as we can.
                </p>
              </div>
              <ContactForm />
            </div>
          </div>
        </div>

        <div className="mt-8 overflow-hidden border border-border bg-card shadow-sm lg:mt-10">
          <iframe
            title="CDY Tech-Marketing Company location"
            src={platformContact.mapEmbedUrl}
            className="h-[280px] w-full border-0 sm:h-[360px]"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
          <div className="flex justify-end border-t border-border bg-surface px-4 py-2.5 sm:px-6">
            <a
              href={platformContact.mapLinkUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              Open in Google Maps
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>

      <LandingFooter />
    </div>
  );
}