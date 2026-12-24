export const AMBER_AFTER_MIN = 5;
export const RED_AFTER_MIN = 10;

export function minutesSince(iso: string, now: number) {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}

export function formatWait(min: number) {
  if (min < 1) return "just now";
  if (min < 60) return `${min}m`;
  return `${Math.floor(min / 60)}h ${min % 60}m`;
}

export type Urgency = "ok" | "amber" | "red";

export function urgency(min: number): Urgency {
  if (min > RED_AFTER_MIN) return "red";
  if (min > AMBER_AFTER_MIN) return "amber";
  return "ok";
}
