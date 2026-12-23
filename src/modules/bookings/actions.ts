"use server";

import { toFormActionError } from "@/lib/form-action-state";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logger } from "@/lib/logger";
import { requireAuthenticatedContext, requireMemberContext, requireStaffContext } from "@/modules/auth/queries";
import { bookingSchema, cancellationSchema, rescheduleSchema } from "@/modules/bookings/schema";
import { cancelBooking } from "@/services/bookings/cancel-booking";
import { createBooking } from "@/services/bookings/create-booking";
import { rescheduleBooking } from "@/services/bookings/reschedule-booking";
import {
  sendBookingCancelledNotifications,
  sendBookingCreatedNotifications,
  sendBookingRescheduledNotifications,
} from "@/services/notifications/dispatcher";

async function notifySafely(task: () => Promise<void>) {
  try {
    await task();
  } catch (error) {
    logger.error("notification_delivery_failed", {
      errorType: error instanceof Error ? error.name : "unknown",
    });
  }
}

export async function createAdminBookingAction(formData: FormData) {
  const { profile } = await requireStaffContext();
  try {
    const input = bookingSchema.parse({
      memberId: formData.get("memberId"),
      spaceId: formData.get("spaceId"),
      startsAt: formData.get("startsAt"),
      endsAt: formData.get("endsAt"),
    });

    const booking = await createBooking(input, profile);
    await notifySafely(() => sendBookingCreatedNotifications(booking.id));
  } catch (error) {
    return toFormActionError(error, "No se pudo crear la reserva. Volvé a consultar los horarios.");
  }

  revalidatePath("/admin/bookings");
  revalidatePath("/admin/calendar");
  redirect("/admin/bookings");
}

export async function createMemberBookingAction(formData: FormData) {
  const { profile } = await requireMemberContext();
  try {
    const input = bookingSchema.parse({
      spaceId: formData.get("spaceId"),
      startsAt: formData.get("startsAt"),
      endsAt: formData.get("endsAt"),
    });

    const booking = await createBooking(input, profile);
    await notifySafely(() => sendBookingCreatedNotifications(booking.id));
  } catch (error) {
    return toFormActionError(error, "No se pudo crear la reserva. Volvé a consultar los horarios.");
  }

  revalidatePath("/member/bookings");
  revalidatePath("/admin/calendar");
  redirect("/member/bookings");
}

export async function cancelBookingAction(formData: FormData) {
  const { profile } = await requireAuthenticatedContext();
  let redirectTo: string;
  let bookingId: string;
  try {
    const input = cancellationSchema.parse({
      bookingId: formData.get("bookingId"),
      reason: formData.get("reason") ?? undefined,
      redirectTo: formData.get("redirectTo"),
    });

    const cancellation = await cancelBooking(
      {
        bookingId: input.bookingId,
        reason: input.reason,
      },
      profile,
    );
    await notifySafely(() => sendBookingCancelledNotifications(cancellation.bookingId));

    bookingId = cancellation.bookingId;
    redirectTo = input.redirectTo || (profile.role === "member" ? "/member/bookings" : "/admin/bookings");
  } catch (error) {
    return toFormActionError(error, "No se pudo actualizar la reserva. Revisá los datos e intentá de nuevo.");
  }

  revalidatePath("/admin/bookings");
  revalidatePath("/member/bookings");
  revalidatePath(`/admin/bookings/${bookingId}`);
  revalidatePath(`/member/bookings/${bookingId}`);
  revalidatePath("/admin/calendar");
  redirect(redirectTo);
}

export async function rescheduleBookingAction(formData: FormData) {
  const { profile } = await requireAuthenticatedContext();
  let redirectTo: string;
  let bookingId: string;
  try {
    const input = rescheduleSchema.parse({
      bookingId: formData.get("bookingId"),
      startsAt: formData.get("startsAt"),
      endsAt: formData.get("endsAt"),
      reason: formData.get("reason") ?? undefined,
      redirectTo: formData.get("redirectTo"),
    });

    const result = await rescheduleBooking(
      {
        bookingId: input.bookingId,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        reason: input.reason,
      },
      profile,
    );
    await notifySafely(() => sendBookingRescheduledNotifications(result.bookingId));

    bookingId = result.bookingId;
    redirectTo = input.redirectTo || (profile.role === "member" ? "/member/bookings" : "/admin/bookings");
  } catch (error) {
    return toFormActionError(error, "No se pudo actualizar la reserva. Revisá los datos e intentá de nuevo.");
  }

  revalidatePath("/admin/bookings");
  revalidatePath("/member/bookings");
  revalidatePath(`/admin/bookings/${bookingId}`);
  revalidatePath(`/member/bookings/${bookingId}`);
  revalidatePath("/admin/calendar");
  redirect(redirectTo);
}
