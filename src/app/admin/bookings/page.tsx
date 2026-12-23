import { BookingStatusBadge } from "@/components/ui/status-badge";
import { ActionForm } from "@/components/forms/action-form";
import { requireStaffContext } from "@/modules/auth/queries";
import Link from "next/link";
import { Plus } from "lucide-react";
import { formatStudioDateTime } from "@/lib/datetime";
import { cancelBookingAction } from "@/modules/bookings/actions";
import { listAdminBookings } from "@/modules/bookings/queries";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  await requireStaffContext();
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const items = await listAdminBookings(query);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Reservas</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">Agenda operativa</h2>
        </div>
        <Button asChild>
          <Link href="/admin/bookings/new">
            <Plus className="mr-2 h-4 w-4" />
            Nueva reserva
          </Link>
        </Button>
      </div>

      {query ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="break-all">Resultados para “{query}”</span>
          <Link className="underline" href="/admin/bookings">Limpiar búsqueda</Link>
        </div>
      ) : null}

      <Card className="rounded-[28px] border-border/70">
        <CardHeader>
          <CardTitle>Reservas cargadas</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Miembro</TableHead>
                <TableHead>Espacio</TableHead>
                <TableHead>Inicio</TableHead>
                <TableHead>Fin</TableHead>
                <TableHead>Cupos</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-muted-foreground">
                    {query ? "No se encontraron reservas para esa búsqueda." : "Todavía no hay reservas."}
                  </TableCell>
                </TableRow>
              ) : (
                items.map((booking) => (
                  <TableRow key={booking.id}>
                    <TableCell>{booking.memberName}</TableCell>
                    <TableCell>{booking.spaceName}</TableCell>
                    <TableCell>{formatStudioDateTime(booking.startsAt)}</TableCell>
                    <TableCell>{formatStudioDateTime(booking.endsAt)}</TableCell>
                    <TableCell>{booking.quotaConsumed}</TableCell>
                    <TableCell><BookingStatusBadge status={booking.status} /></TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button asChild variant="ghost">
                          <Link href={`/admin/bookings/${booking.id}`}>Ver detalle</Link>
                        </Button>
                        {booking.status === "confirmed" && booking.startsAt > new Date() ? (
                          <ActionForm action={cancelBookingAction} confirmation="¿Cancelar esta reserva? El reintegro depende de la anticipación. Consultá el detalle si tenés dudas.">
                            <input type="hidden" name="bookingId" value={booking.id} />
                            <input type="hidden" name="redirectTo" value="/admin/bookings" />
                            <Button type="submit" variant="outline">
                              Cancelar
                            </Button>
                          </ActionForm>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
