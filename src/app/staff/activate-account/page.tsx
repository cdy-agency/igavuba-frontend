import { Suspense } from 'react';
import { ActivateStaffForm } from '@/components/staff/activate-staff-form';

export default function ActivateStaffAccountPage() {
  return (
    <div className="min-h-screen bg-surface px-4 py-10">
      <Suspense
        fallback={
          <div className="flex min-h-[50vh] items-center justify-center">
            <p className="text-sm text-muted-foreground">Loading...</p>
          </div>
        }
      >
        <div className="mx-auto max-w-md">
          <ActivateStaffForm />
        </div>
      </Suspense>
    </div>
  );
}