export function getDefaultEventSlot(day: Date) {
  const start = new Date(day);
  start.setHours(9, 0, 0, 0);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  return { startAt: start.toISOString(), endAt: end.toISOString() };
}