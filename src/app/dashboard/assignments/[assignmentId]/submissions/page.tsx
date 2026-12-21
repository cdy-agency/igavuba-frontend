'use client';

import { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { RoleGuard } from '@/guards/role-guard';
import { UserRole } from '@/types/enum';
import { AssignmentSubmissionsList } from '@/components/dashboard/assignments/assignment-submissions-list';

const ASSIGNMENT_MANAGER_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.INSTITUTION_ADMIN,
  UserRole.LECTURER,
];

function AssignmentSubmissionsPageContent() {
  const params = useParams<{ assignmentId: string }>();
  return <AssignmentSubmissionsList assignmentId={params.assignmentId} />;
}

export default function AssignmentSubmissionsPage() {
  return (
    <RoleGuard allowedRoles={ASSIGNMENT_MANAGER_ROLES}>
      <Suspense
        fallback={
          <div className="flex min-h-[240px] items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        }
      >
        <AssignmentSubmissionsPageContent />
      </Suspense>
    </RoleGuard>
  );
}
