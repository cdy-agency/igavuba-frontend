'use client';

import { RoleGuard } from '@/guards/role-guard';
import { UserRole } from '@/types/enum';
import { StudentsTable } from '@/components/dashboard/students/students-table';

const STUDENT_VIEWER_ROLES = [UserRole.LECTURER, UserRole.DATA_MANAGER];

export function StudentsPage() {
  return (
    <RoleGuard allowedRoles={STUDENT_VIEWER_ROLES}>
      <div className="space-y-5">
        <div className="border-b border-border pb-4"><h1 className="text-2xl font-semibold">Students</h1></div>
        <StudentsTable />
      </div>
    </RoleGuard>
  );
}
