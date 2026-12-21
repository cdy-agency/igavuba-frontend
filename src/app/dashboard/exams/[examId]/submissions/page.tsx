'use client';

import { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { RoleGuard } from '@/guards/role-guard';
import { UserRole } from '@/types/enum';
import { ExamSubmissionsList } from '@/components/dashboard/exams/exam-submissions-list';

const EXAM_MANAGER_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.INSTITUTION_ADMIN,
  UserRole.LECTURER,
];

function ExamSubmissionsPageContent() {
  const params = useParams<{ examId: string }>();
  return <ExamSubmissionsList examId={params.examId} />;
}

export default function ExamSubmissionsPage() {
  return (
    <RoleGuard allowedRoles={EXAM_MANAGER_ROLES}>
      <Suspense
        fallback={
          <div className="flex min-h-[240px] items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        }
      >
        <ExamSubmissionsPageContent />
      </Suspense>
    </RoleGuard>
  );
}
