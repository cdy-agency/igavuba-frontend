/** Derive required student invite fields when only an email is collected in the UI. */
export function buildMinimalStudentInvitePayload(email: string) {
  const normalized = email.trim().toLowerCase();
  const localPart = normalized.split('@')[0] ?? 'student';
  const nameParts = localPart.split(/[._-]+/).filter(Boolean);

  const capitalize = (value: string) =>
    value ? value.charAt(0).toUpperCase() + value.slice(1) : value;

  const firstName = capitalize(nameParts[0] ?? 'Student');
  const lastName = capitalize(nameParts[1] ?? 'Invitee');
  const studentId = localPart.replace(/[^a-z0-9]/gi, '').slice(0, 48) || `INV${Date.now()}`;

  return {
    email: normalized,
    firstName,
    lastName,
    studentId,
  };
}