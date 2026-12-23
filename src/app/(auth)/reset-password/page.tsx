import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Nueva contraseña | StudioFlow",
  description: "Restablecer contraseña de acceso.",
};

const errorMessages: Record<string, string> = {
  invalid_password: "Ingresá dos contraseñas iguales de al menos 8 caracteres.",
  session_missing: "La sesión de recuperación no está disponible o ya venció.",
  update_failed: "No se pudo actualizar la contraseña. Probá con un nuevo enlace.",
  auth_callback_failed:
    "No pudimos validar el enlace de recuperación. Pedí uno nuevo desde el login.",
};

type ResetPasswordPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const params = await searchParams;
  const error = params.error && Object.hasOwn(errorMessages, params.error) ? errorMessages[params.error] : undefined;

  return (
    <main className="min-h-screen bg-muted/30">
      <div className="mx-auto flex min-h-screen w-full max-w-xl items-center justify-center px-6 py-12">
        <Card className="w-full border-border/70 shadow-sm">
          <CardHeader className="space-y-3">
            <CardTitle className="text-2xl">Definir nueva contraseña</CardTitle>
            <p className="text-sm leading-6 text-muted-foreground">
              Elegí una contraseña nueva para volver a entrar a StudioFlow.
            </p>
          </CardHeader>
          <CardContent className="space-y-6">
            <ResetPasswordForm initialError={error} />

            <div className="flex justify-end text-sm">
              <Button asChild variant="link" className="px-0">
                <Link href="/login">Volver al login</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
