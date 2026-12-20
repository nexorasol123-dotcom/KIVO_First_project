export function normalizeJobNumber(value: string): string {
  const match = /^(?:JOB[\s-]*)?(\d{1,8})$/i.exec(value.trim());
  return match ? `JOB-${String(Number(match[1])).padStart(5, '0')}` : '';
}
