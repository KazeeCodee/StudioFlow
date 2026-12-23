import { ActionForm } from "@/components/forms/action-form";
import { formatStudioDateTime, formatStudioDateTimeInputValue } from "@/lib/datetime";
import type { AppRole } from "@/modules/auth/types";
import { cancelBookingAction, rescheduleBookingAction } from "@/modules/bookings/actions";
import { BookingStatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type BookingTimelineEntry = {
  id: string;
  kind: "status" | "audit";
  createdAt: Date;
  actorName: string | null;
  label: string;
  description: string | null;
};

type BookingDetailData = {
  id: string;
  status: React.ComponentProps<typeof BookingStatusBadge>["status"];
  startsAt: Date;
  endsAt: Date;
  durationHours: number;
  quotaConsumed: number;
  cancellationReason: string | null;
  cancelledAt: Date | null;
  memberName: string;
  memberEmail: string;
  spaceName: string;
  createdAt: Date;
  updatedAt: Date;
  cancellationPolicyHours: number | null;
  timeline: BookingTimelineEntry[];
};

type BookingDetailProps = {
  role: AppRole;
  booking: BookingDetailData;
  cancelAction?: React.ComponentProps<typeof ActionForm>["action"];
  rescheduleAction?: React.ComponentProps<typeof ActionForm>["action"];
};

export function BookingDetail({
  role,
  booking,
  cancelAction = cancelBookingAction,
  rescheduleAction = rescheduleBookingAction,
}: BookingDetailProps) {
  const redirectTo = role === "member" ? `/member/bookings/${booking.id}` : `/admin/bookings/${booking.id}`;
  const isFuture = booking.startsAt > new Date();
  const canReschedule = isFuture && booking.status === "confirmed";
  const canCancel = isFuture && (booking.status === "pending" || booking.status === "confirmed");
  const policyHours = booking.cancellationPolicyHours ?? 24;
  const notice = policyHours === 1 ? "1 hora" : policyHours + " horas";
  const penaltyCopy = policyHours === 0
    ? "Podés recuperar los cupos del ciclo vigente si cancelás o reprogramás antes del inicio."
    : `Para recuperar los cupos del ciclo vigente, cancelá o reprogramá con al menos ${notice} de anticipación. Después de ese límite, los cupos siguen consumidos.`;

  return (
    <div className="space-y-6">
      <Card className="rounded-[28px] border-border/70">
        <CardHeader>
          <CardTitle>{`Reserva #${booking.id}`}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-border/70 bg-background p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Miembro</p>
            <p className="mt-2 font-semibold">{booking.memberName}</p>
            <p className="text-sm text-muted-foreground">{booking.memberEmail}</p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-background p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Espacio</p>
            <p className="mt-2 font-semibold">{booking.spaceName}</p>
            <BookingStatusBadge status={booking.status} className="mt-1" />
          </div>
          <div className="rounded-2xl border border-border/70 bg-background p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Horario</p>
            <p className="mt-2 font-semibold">{formatStudioDateTime(booking.startsAt)}</p>
            <p className="text-sm text-muted-foreground">{formatStudioDateTime(booking.endsAt)}</p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-background p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Cupos</p>
            <p className="mt-2 font-semibold">{booking.quotaConsumed}</p>
            <p className="text-sm text-muted-foreground">{booking.durationHours} {booking.durationHours === 1 ? "hora" : "horas"}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="rounded-[28px] border-border/70">
          <CardHeader>
            <CardTitle>{role === "member" ? "Historial de la reserva" : "Historial y auditoría"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {booking.timeline.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Todavía no hay movimientos registrados para esta reserva.
              </p>
            ) : (
              booking.timeline.map((entry) => (
                <div key={entry.id} className="rounded-2xl border border-border/70 bg-background p-4">
                  <div className="flex items-center justify-between gap-4">
                    <p className="font-medium">{entry.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatStudioDateTime(entry.createdAt)}
                    </p>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {entry.actorName ?? "Sistema"}
                  </p>
                  {entry.description ? (
                    <p className="mt-2 text-sm text-muted-foreground">{entry.description}</p>
                  ) : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card className="rounded-[28px] border-border/70">
            <CardHeader>
            <CardTitle>Reprogramar reserva</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionForm action={rescheduleAction} className="space-y-4">
                <input type="hidden" name="bookingId" value={booking.id} />
                <input type="hidden" name="redirectTo" value={redirectTo} />

                <div className="space-y-2">
                  <Label htmlFor="startsAt">Nuevo inicio</Label>
                  <Input
                    id="startsAt"
                    name="startsAt"
                    type="datetime-local"
                    defaultValue={formatStudioDateTimeInputValue(booking.startsAt)}
                    required
                    disabled={!canReschedule}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endsAt">Nuevo fin</Label>
                  <Input
                    id="endsAt"
                    name="endsAt"
                    type="datetime-local"
                    defaultValue={formatStudioDateTimeInputValue(booking.endsAt)}
                    required
                    disabled={!canReschedule}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reason">Motivo</Label>
                  <Textarea
                    id="reason"
                    name="reason"
                    placeholder="Cambio operativo o solicitud del miembro..."
                    disabled={!canReschedule}
                  />
                </div>
                <p className="text-sm text-muted-foreground">{penaltyCopy}</p>

                <Button type="submit" disabled={!canReschedule}>
                  Guardar reprogramación
                </Button>
              </ActionForm>
            </CardContent>
          </Card>

          <Card className="rounded-[28px] border-border/70">
            <CardHeader>
              <CardTitle>Cancelar reserva</CardTitle>
            </CardHeader>
            <CardContent>
              <ActionForm action={cancelAction} className="space-y-4">
                <input type="hidden" name="bookingId" value={booking.id} />
                <input type="hidden" name="redirectTo" value={redirectTo} />

                <div className="space-y-2">
                  <Label htmlFor="cancel-reason">Motivo</Label>
                  <Textarea
                    id="cancel-reason"
                    name="reason"
                    placeholder="Dejá un motivo para auditoría y seguimiento..."
                    disabled={!canCancel}
                  />
                </div>
                <p className="text-sm text-muted-foreground">{penaltyCopy}</p>

                <Button type="submit" variant="outline" disabled={!canCancel}>
                  Cancelar reserva
                </Button>
              </ActionForm>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
