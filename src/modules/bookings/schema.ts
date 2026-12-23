import { z } from "zod";
import { getSafeInternalPath } from "@/lib/safe-redirect";

const optionalBookingRedirectSchema = z
  .string()
  .trim()
  .nullish()
  .transform((value) => {
    const safePath = getSafeInternalPath(value, "");
    return safePath || undefined;
  });

export const bookingAvailabilityQuerySchema = z.object({
  date: z.iso.date().refine((date) => date >= "1000-01-01" && date < "9999-12-31"),
  durationHours: z.coerce.number().int().min(1).max(24),
});

const studioDateTime = z.iso.datetime({ local: true, precision: -1, error: "Ingresá una fecha y hora válidas." })
  .refine((s) => s.length === 16 && s[0] !== "0", "Ingresá la hora local del estudio.");

export const bookingSchema = z
  .object({
    memberId: z.string().uuid().optional(),
    spaceId: z.string().uuid("Seleccioná un espacio válido."),
    startsAt: studioDateTime,
    endsAt: studioDateTime,
  })
  .refine((input) => input.startsAt < input.endsAt, {
    path: ["endsAt"],
    message: "El fin debe ser posterior al inicio.",
  });

export const cancellationSchema = z.object({
  bookingId: z.string().uuid(),
  reason: z.string().trim().max(500, "El motivo admite hasta 500 caracteres.").optional(),
  redirectTo: optionalBookingRedirectSchema,
});

export const rescheduleSchema = z
  .object({
    bookingId: z.string().uuid(),
    startsAt: studioDateTime,
    endsAt: studioDateTime,
    reason: z.string().trim().max(500, "El motivo admite hasta 500 caracteres.").optional(),
    redirectTo: optionalBookingRedirectSchema,
  })
  .refine((input) => input.startsAt < input.endsAt, {
    path: ["endsAt"],
    message: "El fin debe ser posterior al inicio.",
  });

export type BookingInput = z.infer<typeof bookingSchema>;
export type CancellationInput = z.infer<typeof cancellationSchema>;
export type RescheduleInput = z.infer<typeof rescheduleSchema>;
