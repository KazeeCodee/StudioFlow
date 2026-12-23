import { getStudioDateTimeParts, parseStudioDateTimeInput } from "@/lib/datetime";

export type PlanDurationType = "weekly" | "monthly" | "custom";

export function calculateRenewalEndDate({
  anchorDate,
  durationType,
  durationValue,
}: {
  anchorDate: Date;
  durationType: PlanDurationType;
  durationValue: number;
}) {
  // Work with the studio's calendar, even if the browser and server have different zones.
  const { year, month, day, hour, minute, second } = getStudioDateTimeParts(anchorDate);
  const target = new Date(Date.UTC(year, month - 1, day));
  if (durationType === "monthly") {
    const last = new Date(Date.UTC(year, month + durationValue, 0)).getUTCDate();
    target.setUTCMonth(month - 1 + durationValue, Math.min(day, last));
  } else {
    target.setUTCDate(day + durationValue * (durationType === "weekly" ? 7 : 1));
  }
  const date = target.toISOString().slice(0, 10);
  const time = [hour, minute].map((value) => String(value).padStart(2, "0")).join(":");
  const result = parseStudioDateTimeInput(date + "T" + time);
  result.setUTCSeconds(second, anchorDate.getUTCMilliseconds());
  return result;
}

export function buildRenewalPreview({
  now,
  currentEndDate,
  durationType,
  durationValue,
  quotaAmount,
}: {
  now: Date;
  currentEndDate: Date;
  durationType: PlanDurationType;
  durationValue: number;
  quotaAmount: number;
}) {
  const anchorDate = currentEndDate > now ? currentEndDate : now;

  return {
    newEndDate: calculateRenewalEndDate({
      anchorDate,
      durationType,
      durationValue,
    }),
    quotaRemaining: quotaAmount,
    quotaUsed: 0,
  };
}
