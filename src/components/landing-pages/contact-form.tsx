'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Send } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { submitContactMessage } from '@/api/contact.api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { getApiErrorMessage } from '@/lib/auth';
import { toast } from '@/lib/toast';
import {
  contactMessageSchema,
  type ContactMessageFormData,
} from '@/schema/contact.schema';
import { cn } from '@/lib/utils';

/** Underline fields — no focus ring/glow (overrides shadcn Input defaults). */
const underlineFieldClassName = cn(
  'h-11 w-full rounded-none border-0 border-b border-border bg-transparent px-0 shadow-none',
  'text-foreground placeholder:text-muted-foreground',
  'transition-[border-color] duration-200',
  'focus-visible:border-primary focus-visible:outline-none',
  'focus-visible:ring-0 focus-visible:ring-offset-0',
  'disabled:cursor-not-allowed disabled:opacity-50',
);

const underlineTextareaClassName = cn(
  underlineFieldClassName,
  'min-h-[148px] h-auto resize-y py-3 leading-relaxed',
);

export function ContactForm() {
  const form = useForm<ContactMessageFormData>({
    resolver: zodResolver(contactMessageSchema),
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      subject: '',
      message: '',
    },
  });

  const { isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const response = await submitContactMessage(values);
      toast.success(response.message);
      form.reset();
    } catch (error) {
      toast.error(
        getApiErrorMessage(error, 'Unable to send your message. Please try again later.'),
      );
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <fieldset disabled={isSubmitting} className="m-0 min-w-0 space-y-6 border-0 p-0">
        <div className="space-y-2.5">
          <Label htmlFor="contact-name" className="text-xs font-semibold uppercase tracking-wide text-foreground-subtle">
            Name
          </Label>
          <Input
            id="contact-name"
            autoComplete="name"
            placeholder="Your full name"
            className={underlineFieldClassName}
            {...form.register('name')}
          />
          {form.formState.errors.name ? (
            <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
          ) : null}
        </div>

        <div className="grid gap-x-6 gap-y-6 sm:grid-cols-2">
          <div className="space-y-2.5">
            <Label
              htmlFor="contact-phone"
              className="text-xs font-semibold uppercase tracking-wide text-foreground-subtle"
            >
              Phone
            </Label>
            <Input
              id="contact-phone"
              type="tel"
              autoComplete="tel"
              placeholder="+250 7XX XXX XXX"
              className={underlineFieldClassName}
              {...form.register('phone')}
            />
          </div>
          <div className="space-y-2.5">
            <Label
              htmlFor="contact-email"
              className="text-xs font-semibold uppercase tracking-wide text-foreground-subtle"
            >
              Email
            </Label>
            <Input
              id="contact-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className={underlineFieldClassName}
              {...form.register('email')}
            />
            {form.formState.errors.email ? (
              <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
            ) : null}
          </div>
        </div>

        <div className="space-y-2.5">
          <Label
            htmlFor="contact-subject"
            className="text-xs font-semibold uppercase tracking-wide text-foreground-subtle"
          >
            Subject
          </Label>
          <Input
            id="contact-subject"
            placeholder="What is this regarding?"
            className={underlineFieldClassName}
            {...form.register('subject')}
          />
          {form.formState.errors.subject ? (
            <p className="text-xs text-destructive">{form.formState.errors.subject.message}</p>
          ) : null}
        </div>

        <div className="space-y-2.5">
          <Label
            htmlFor="contact-message"
            className="text-xs font-semibold uppercase tracking-wide text-foreground-subtle"
          >
            Message
          </Label>
          <Textarea
            id="contact-message"
            rows={5}
            placeholder="Tell us how we can help you..."
            className={underlineTextareaClassName}
            {...form.register('message')}
          />
          {form.formState.errors.message ? (
            <p className="text-xs text-destructive">{form.formState.errors.message.message}</p>
          ) : null}
        </div>

        <Button
          type="submit"
          size="lg"
          className="landing-btn brand-btn-primary w-full gap-2 sm:w-auto sm:min-w-[10rem]"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          Send message
        </Button>
      </fieldset>
    </form>
  );
}