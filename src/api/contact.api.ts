import publicApiClient from '@/api/public-api-client';
import type { ContactMessageFormData } from '@/schema/contact.schema';

export async function submitContactMessage(payload: ContactMessageFormData) {
  const { data } = await publicApiClient.post<{ message: string }>('/contact/messages', {
    name: payload.name.trim(),
    phone: payload.phone?.trim() || undefined,
    email: payload.email.trim(),
    subject: payload.subject.trim(),
    message: payload.message.trim(),
  });
  return data;
}