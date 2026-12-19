export function formatTime(seconds: number) {
  const whole = Math.floor(seconds + 0.001);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function fileSlug(title: string) {
  return (
    title
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-|-$/g, '') || 'score'
  );
}

export const megabytes = (bytes: number) => Math.round(bytes / 1_000_000);

/** Whole days between then and now on the calendar, so last night counts as yesterday. */
export function daysAgo(time: number) {
  const midnight = (date: Date) => date.setHours(0, 0, 0, 0);
  return Math.round((midnight(new Date()) - midnight(new Date(time))) / 86_400_000);
}
