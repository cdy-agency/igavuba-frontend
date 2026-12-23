'use client';

import { useMutation } from '@tanstack/react-query';
import { activateStaffUser } from '@/api/user.api';
import { getApiErrorMessage } from '@/lib/auth';
import { toast } from '@/lib/toast';

export function useActivateStaff() {
  return useMutation({
    mutationFn: activateStaffUser,
    onError: (error) => {
      toast.error(getApiErrorMessage(error, 'Failed to activate account'));
    },
  });
}