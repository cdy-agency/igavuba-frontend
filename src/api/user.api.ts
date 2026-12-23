import type { UserListItem } from '@/types/admin';
import type { PaginatedResponse } from '@/types/pagination';
import { apiClient } from './api-client';

export interface UpdateUserActiveResponse {
  success: boolean;
  message: string;
  data: UserListItem;
}

export async function listUsers(
  params?: Record<string, string | number>,
): Promise<PaginatedResponse<UserListItem>> {
  const response = await apiClient.get<PaginatedResponse<UserListItem>>('/users', {
    params,
  });
  return response.data;
}

export async function inviteStaffUser(payload: {
  email: string;
  role: 'DATA_MANAGER';
  institutionId?: string;
}) {
  const response = await apiClient.post<{ success: boolean; message: string }>(
    '/users/staff/invite',
    payload,
  );
  return response.data;
}

export interface ActivateStaffUserResponse {
  success: boolean;
  message: string;
  data: {
    accessToken: string;
    refreshToken: string;
    user: {
      id: string;
      email: string;
      name: string;
      status: string;
      role: string;
    };
    institution: { id: string; name: string };
  };
}

export async function activateStaffUser(payload: {
  token: string;
  firstName: string;
  lastName: string;
  password: string;
  phoneNumber?: string;
}) {
  const response = await apiClient.post<ActivateStaffUserResponse>(
    '/users/staff/activate',
    payload,
  );
  return response.data;
}

export async function updateUserActive(id: string, active: boolean) {
  const response = await apiClient.patch<UpdateUserActiveResponse>(
    `/users/${id}/active`,
    { active },
  );
  return response.data;
}
