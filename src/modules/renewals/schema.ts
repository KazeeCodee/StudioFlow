import { z } from "zod";
import {
  parseStudioDateTimeInput,
} from "@/lib/datetime";

export const renewalViewSchema = z.enum(["pending", "all", "history"]);

export const renewalFiltersSchema = z.object({
  view: renewalViewSchema.default("pending"),
  q: z.string().trim().max(100).default(""),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
});

const paymentVerifiedSchema = z.preprocess(
  (value) => value === true || value === "true",
  z.literal(true, {
    error: "Confirma que verificaste el pago.",
  }),
);

const paidAtSchema = z.preprocess((value) => {
  if (value instanceof Date) return value;
  if (typeof value !== "string") return Number.NaN;
  if (z.iso.datetime({ offset: true }).safeParse(value).success) return value;
  if (!z.iso.date().safeParse(value).success || Number(value.slice(0, 4)) < 1000) return Number.NaN;
  return parseStudioDateTimeInput(`${value}T00:00`);
}, z.coerce.date({ error: "Ingresa la fecha del pago." }));

export const renewalPaymentSchema = z
  .object({
    memberPlanId: z.string().uuid("El plan a renovar no es valido."),
    expectedNextPaymentDueAt: z.coerce.date({
      error: "La fecha esperada del plan no es valida.",
    }),
    amountReceived: z.union([
      z.number(),
      z.string().trim().regex(/^\d+(?:[.,]\d{1,2})?$/, "Ingresá un importe con hasta dos decimales.")
        .transform((amount) => Number(amount.replace(",", "."))),
    ], { error: "Ingresá el importe recibido." }).pipe(z.number()
      .multipleOf(0.01, "El importe admite hasta dos decimales.")
      .min(0, "El importe recibido no puede ser negativo.")
      .max(99_999_999.99, "El importe recibido es demasiado alto.")),
    currency: z.literal("ARS").default("ARS"),
    paymentMethod: z.enum([
      "bank_transfer",
      "cash",
      "card",
      "other",
    ]),
    paidAt: paidAtSchema.refine((date) => date.getTime() <= Date.now(), "La fecha del pago no puede estar en el futuro."),
    externalReference: z.string().trim().max(120).optional(),
    notes: z.string().trim().max(500).optional(),
    paymentVerified: paymentVerifiedSchema,
  })
  .superRefine((value, context) => {
    if (
      ["bank_transfer", "card"].includes(value.paymentMethod) &&
      !value.externalReference
    ) {
      context.addIssue({
        code: "custom",
        path: ["externalReference"],
        message: "Ingresa la referencia del pago.",
      });
    }
  });

export type RenewalFilters = z.infer<typeof renewalFiltersSchema>;
export type RenewalPaymentInput = z.infer<typeof renewalPaymentSchema>;
