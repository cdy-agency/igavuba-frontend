'use client';

import { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { RoleGuard } from '@/guards/role-guard';
import { UserRole } from '@/types/enum';
import { CourseAssessmentRedirect } from '@/components/dashboard/courses/course-assessment-redirect';

const ASSESSMENT_MANAGER_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.INSTITUTION_ADMIN,
  UserRole.LECTURER,
];

function CourseAssessmentRedirectPageContent() {
  const params = useParams<{ slug: string; assessmentId: string }>();

  return (
    <CourseAssessmentRedirect
      courseSlug={params.slug}
      assessmentId={params.assessmentId}
    />
  );
}

export default function CourseAssessmentRedirectPage() {
  return (
    <RoleGuard allowedRoles={ASSESSMENT_MANAGER_ROLES}>
      <Suspense
        fallback={
          <div className="flex min-h-[40vh] items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        <CourseAssessmentRedirectPageContent />
      </Suspense>
    </RoleGuard>
  );
}