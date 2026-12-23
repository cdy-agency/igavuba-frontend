'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { z } from 'zod';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useActivateStaff } from '@/hooks/use-staff-invite';
import { getApiErrorMessage } from '@/lib/auth';
import { useAuth } from '@/lib/hooks/use-auth';
import { PROTECTED_ROUTES } from '@/lib/routes';
import { toast } from '@/lib/toast';

const schema = z
  .object({
    firstName: z.string().trim().min(1, 'First name is required').max(100),
    lastName: z.string().trim().min(1, 'Last name is required').max(100),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(8),
    phoneNumber: z.string().trim().max(30).optional(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type FormValues = z.infer<typeof schema>;

function FormField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

export function ActivateStaffForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSession } = useAuth();
  const token = searchParams.get('token') ?? '';
  const activateStaff = useActivateStaff();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: '',
      lastName: '',
      password: '',
      confirmPassword: '',
      phoneNumber: '',
    },
  });

  const { errors } = form.formState;

  const onSubmit = async (values: FormValues) => {
    if (!token) {
      toast.error('Invitation token is missing.');
      return;
    }

    try {
      const response = await activateStaff.mutateAsync({
        token,
        firstName: values.firstName,
        lastName: values.lastName,
        password: values.password,
        phoneNumber: values.phoneNumber?.trim() || undefined,
      });

      setSession({
        accessToken: response.data.accessToken,
        refreshToken: response.data.refreshToken,
        user: response.data.user,
      });

      toast.success(response.message || 'Account activated successfully.');
      router.push(PROTECTED_ROUTES.DASHBOARD);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to activate account'));
    }
  };

  if (!token) {
    return (
      <p className="text-center text-sm text-muted-foreground">
        Invalid invitation link. Check your email for the correct URL.
      </p>
    );
  }

  return (
    <form
      className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-sm"
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <div>
        <h1 className="text-xl font-semibold">Activate your account</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Set your name and password to finish joining your institution.
        </p>
      </div>

      <FormField label="First name" error={errors.firstName?.message}>
        <Input {...form.register('firstName')} />
      </FormField>
      <FormField label="Last name" error={errors.lastName?.message}>
        <Input {...form.register('lastName')} />
      </FormField>
      <FormField label="Phone (optional)" error={errors.phoneNumber?.message}>
        <Input {...form.register('phoneNumber')} />
      </FormField>
      <FormField label="Password" error={errors.password?.message}>
        <div className="relative">
          <Input type={showPassword ? 'text' : 'password'} {...form.register('password')} />
          <button
            type="button"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            onClick={() => setShowPassword((value) => !value)}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </FormField>
      <FormField label="Confirm password" error={errors.confirmPassword?.message}>
        <div className="relative">
          <Input
            type={showConfirmPassword ? 'text' : 'password'}
            {...form.register('confirmPassword')}
          />
          <button
            type="button"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            onClick={() => setShowConfirmPassword((value) => !value)}
          >
            {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </FormField>

      <Button type="submit" className="w-full" disabled={activateStaff.isPending}>
        {activateStaff.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
        Activate account
      </Button>
    </form>
  );
}