import { and, eq, gte, inArray, lt, ne } from "drizzle-orm";
import { getStudioDateTimeParts, parseStudioDateTimeInput } from "@/lib/datetime";
import { bookings } from "@/lib/db/schema";
import { FormFeedbackError } from "@/lib/form-action-state";
import type { BookingTransaction } from "./booking-transaction";

type PlanWindow = {
  startsAt: Date;
  endsAt: Date;
  maxBookingsPerDay: number | null;
  maxBookingsPerWeek: number | null;
};

export async function assertPlanEligibility(
  tx: BookingTransaction,
  plan: PlanWindow,
  memberId: string,
  startsAt: Date,
  endsAt: Date,
  excludeBookingId?: string,
) {
  if (startsAt.getTime() <= Date.now()) {
    throw new FormFeedbackError("Elegí un horario futuro para la reserva.");
  }
  if (startsAt < plan.startsAt || endsAt > plan.endsAt) {
    throw new FormFeedbackError("La reserva completa debe quedar dentro de la vigencia del plan.");
  }
  if (!plan.maxBookingsPerDay && !plan.maxBookingsPerWeek) return;

  // The caller holds the plan lock, including for bookings in different rooms.
  const { year, month, day, dayOfWeek } = getStudioDateTimeParts(startsAt);
  function midnight(offset: number) {
    const date = new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10);
    return parseStudioDateTimeInput(date + "T00:00");
  }
  const monday = -((dayOfWeek + 6) % 7);
  const existing = await tx.select({ startsAt: bookings.startsAt })
    .from(bookings)
    .where(and(
      eq(bookings.memberId, memberId),
      excludeBookingId ? ne(bookings.id, excludeBookingId) : undefined,
      inArray(bookings.status, ["pending", "confirmed", "completed", "no_show"]),
      gte(bookings.startsAt, midnight(monday)),
      lt(bookings.startsAt, midnight(monday + 7)),
    ));
  const start = midnight(0);
  const end = midnight(1);
  if (plan.maxBookingsPerDay &&
      existing.filter((booking) => booking.startsAt >= start && booking.startsAt < end).length >= plan.maxBookingsPerDay) {
    throw new FormFeedbackError("Se alcanzó el límite diario de reservas del plan.");
  }
  if (plan.maxBookingsPerWeek && existing.length >= plan.maxBookingsPerWeek) {
    throw new FormFeedbackError("Se alcanzó el límite semanal de reservas del plan.");
  }
}
