export type RegistrationDecision = "confirmed" | "waitlisted" | "full";

export function decideRegistrationStatus(input: {
  confirmedCount: number;
  capacity: number | null | undefined;
  waitlistEnabled: boolean;
}): RegistrationDecision {
  const { confirmedCount, capacity, waitlistEnabled } = input;
  if (capacity == null || confirmedCount < capacity) return "confirmed";
  return waitlistEnabled ? "waitlisted" : "full";
}

export function isRegistrationWindowOpen(input: {
  status: string;
  registrationStartAt?: Date | null;
  registrationEndAt?: Date | null;
  now?: Date;
}): boolean {
  const now = input.now ?? new Date();
  if (input.status !== "published") return false;
  if (input.registrationStartAt && now < input.registrationStartAt) return false;
  if (input.registrationEndAt && now > input.registrationEndAt) return false;
  return true;
}
