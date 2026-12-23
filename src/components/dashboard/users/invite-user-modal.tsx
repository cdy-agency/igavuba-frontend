'use client';

import { useEffect, useMemo, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useInstitutionsList,
  useInviteInstitutionAdmin,
  useInviteStaffUser,
} from '@/hooks/use-admin-tables';
import { useInviteLecturer } from '@/hooks/use-lecturers';
import { useInviteStudent } from '@/hooks/use-students';
import type { InstitutionListItem } from '@/types/admin';
import { useDashboard } from '@/contexts/dashboard-context';
import { UserRole } from '@/types/enum';
import {
  getInviteRoleLabel,
  getInvitableRoles,
  isInstitutionScopedInviteRole,
} from '@/lib/user-invite-permissions';
import { buildMinimalStudentInvitePayload } from '@/lib/minimal-student-invite';
import { toast } from '@/lib/toast';

export function InviteUserModal({
  open,
  onOpenChange,
  onOpenBulkInvite,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenBulkInvite?: () => void;
}) {
  const { role: viewerRole, institution } = useDashboard();
  const invitableRoles = useMemo(() => getInvitableRoles(viewerRole), [viewerRole]);

  const [targetRole, setTargetRole] = useState<UserRole>(UserRole.LEARNER);
  const [institutionId, setInstitutionId] = useState('');
  const [email, setEmail] = useState('');

  const isSuperAdmin = viewerRole === UserRole.SUPER_ADMIN;
  const needsInstitutionPicker =
    isSuperAdmin && isInstitutionScopedInviteRole(targetRole);

  const { data: institutionsData } = useInstitutionsList({
    page: 1,
    limit: 100,
  });
  const institutions = needsInstitutionPicker ? (institutionsData?.data ?? []) : [];

  const resolvedInstitutionId = isSuperAdmin
    ? institutionId
    : institution?.id ?? '';

  const inviteStaff = useInviteStaffUser();
  const inviteStudent = useInviteStudent();
  const inviteLecturer = useInviteLecturer();
  const inviteInstitutionAdmin = useInviteInstitutionAdmin(
    resolvedInstitutionId || '__unset__',
  );

  useEffect(() => {
    if (!open) return;
    setTargetRole(invitableRoles[0] ?? UserRole.LEARNER);
    setInstitutionId('');
    setEmail('');
  }, [open, invitableRoles]);

  const isSubmitting =
    inviteStaff.isPending ||
    inviteStudent.isPending ||
    inviteLecturer.isPending ||
    inviteInstitutionAdmin.isPending;

  const canSubmit =
    email.trim().length > 0 &&
    (!needsInstitutionPicker || Boolean(resolvedInstitutionId));

  const institutionIdForApi = isSuperAdmin ? resolvedInstitutionId : undefined;

  const handleSendInvite = async () => {
    if (!canSubmit) {
      if (needsInstitutionPicker && !resolvedInstitutionId) {
        toast.error('Select an institution first.');
      }
      return;
    }

    const trimmedEmail = email.trim();

    try {
      if (targetRole === UserRole.LEARNER) {
        await inviteStudent.mutateAsync({
          ...buildMinimalStudentInvitePayload(trimmedEmail),
          ...(institutionIdForApi ? { institutionId: institutionIdForApi } : {}),
        });
      } else if (targetRole === UserRole.LECTURER) {
        await inviteLecturer.mutateAsync({
          email: trimmedEmail,
          ...(institutionIdForApi ? { institutionId: institutionIdForApi } : {}),
        });
      } else if (targetRole === UserRole.DATA_MANAGER) {
        await inviteStaff.mutateAsync({
          email: trimmedEmail,
          role: 'DATA_MANAGER',
          ...(institutionIdForApi ? { institutionId: institutionIdForApi } : {}),
        });
      } else if (targetRole === UserRole.INSTITUTION_ADMIN) {
        if (!resolvedInstitutionId) {
          toast.error('Select an institution first.');
          return;
        }
        await inviteInstitutionAdmin.mutateAsync({
          email: trimmedEmail,
        });
      }

      setEmail('');
      onOpenChange(false);
    } catch {
      // Hooks show toast on error
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="space-y-1 border-b border-border/70 px-6 py-5 pr-12 text-left">
          <DialogTitle className="text-lg font-semibold">Invite team members</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            We&apos;ll email them instructions and a link to create an account.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 px-6 py-5">
          {needsInstitutionPicker ? (
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">Institution</Label>
              <Select value={institutionId} onValueChange={setInstitutionId}>
                <SelectTrigger className="h-10 bg-background">
                  <SelectValue placeholder="Select institution" />
                </SelectTrigger>
                <SelectContent>
                  {institutions.map((item: InstitutionListItem) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="invite-email" className="text-xs font-medium text-muted-foreground">
                Invite email
              </Label>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Input
                  id="invite-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Enter email address"
                  className="h-10 min-w-0 flex-1 bg-background shadow-none"
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void handleSendInvite();
                    }
                  }}
                />
                <Button
                  type="button"
                  className="h-10 shrink-0 px-5 sm:w-auto"
                  disabled={!canSubmit || isSubmitting}
                  onClick={() => void handleSendInvite()}
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    'Send invite'
                  )}
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">Role</Label>
              <Select
                value={targetRole}
                onValueChange={(value) => setTargetRole(value as UserRole)}
              >
                <SelectTrigger className="h-10 w-full bg-background">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {invitableRoles.map((role) => (
                    <SelectItem key={role} value={role}>
                      {getInviteRoleLabel(role)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {onOpenBulkInvite && targetRole === UserRole.LEARNER ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 px-0 text-muted-foreground hover:text-foreground"
                onClick={onOpenBulkInvite}
              >
                <Upload className="mr-2 h-4 w-4" />
                Bulk invite from file
              </Button>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}