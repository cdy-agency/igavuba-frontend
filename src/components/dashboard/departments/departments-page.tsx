'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { RoleGuard } from '@/guards/role-guard';
import { DepartmentsTable } from '@/components/dashboard/departments/departments-table';
import { CreateDepartmentModal } from '@/components/dashboard/departments/create-department-modal';
import { useDashboard } from '@/contexts/dashboard-context';
import { UserRole } from '@/types/enum';
import { Button } from '@/components/ui/button';

const DEPARTMENT_VIEWER_ROLES = [
  UserRole.INSTITUTION_ADMIN,
  UserRole.SUPER_ADMIN,
  UserRole.LECTURER,
];

export function DepartmentsPage() {
  const { role } = useDashboard();
  const canManage = role === UserRole.INSTITUTION_ADMIN;
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <RoleGuard allowedRoles={DEPARTMENT_VIEWER_ROLES}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <h1 className="text-2xl font-semibold">Departments</h1>
          {canManage ? (
              <Button className="h-9 gap-2" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Create department
              </Button>
            ) : null}
        </div>
        <DepartmentsTable />
        {canManage ? (
          <CreateDepartmentModal open={createOpen} onOpenChange={setCreateOpen} />
        ) : null}
      </div>
    </RoleGuard>
  );
}
