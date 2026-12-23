import { expect, test } from "@playwright/test";
import {
  createStudioFlowTestKit,
  getFutureStudioDateForWeekday,
  getFutureStudioSlot,
} from "./support/studioflow-testkit";

test.describe.configure({ mode: "serial" });
test.setTimeout(180_000);

test("alta de miembro desde admin crea acceso y plan inicial", async ({ page }, testInfo) => {
  const kit = await createStudioFlowTestKit(testInfo);

  try {
    const admin = await kit.createStaffUser({ role: "admin" });
    const plan = await kit.createPlan();
    const memberEmail = `${kit.prefix}-alta@studioflow.dev`;
    const memberPassword = "Member1234!";

    await kit.login(page, admin.email, admin.password);
    await page.goto("/admin/members/new");
    await page.locator("#fullName").fill("Miembro Alta E2E");
    await page.locator("#email").fill(memberEmail);
    await page.locator("#phone").fill("+54 11 5555 1111");
    await page.locator("#password").fill(memberPassword);
    await page.locator("#planId").selectOption(plan.id);
    await page.locator("#notes").fill("Alta automatizada E2E");
    await page.getByRole("button", { name: /crear miembro/i }).click();

    await expect.poll(async () => Boolean(await kit.findMemberByEmail(memberEmail))).toBe(true);

    await kit.trackMemberByEmail(memberEmail);
    await expect(page).toHaveURL(/\/admin\/members\/[a-f0-9-]{36}$/, { timeout: 20_000 });
    await page.goto("/admin/members");
    await expect(page.getByText(memberEmail)).toBeVisible();
    await expect(page.getByText("Miembro Alta E2E")).toBeVisible();

    await kit.login(page, memberEmail, memberPassword);
    await page.goto("/member/plan");
    await expect(page.getByText(plan.name)).toBeVisible();
  } finally {
    await kit.cleanup();
  }
});

test("miembro reserva un espacio y consume cupos", async ({ page }, testInfo) => {
  const kit = await createStudioFlowTestKit(testInfo);

  try {
    const plan = await kit.createPlan({ quotaAmount: 10 });
    const space = await kit.createSpace({ hourlyQuotaCost: 2 });
    const member = await kit.createMember({ planId: plan.id, quotaTotal: 10 });
    const slot = getFutureStudioSlot({ daysFromNow: 3, durationHours: 2, startHour: 10 });

    await kit.login(page, member.email, member.password);
    await page.goto("/member/bookings/new");
    await page.locator("#spaceId").selectOption(space.id);
    await page.locator("#date").selectOption(slot.startsAtInput.slice(0, 10));
    await page.locator("#duration").selectOption("2");
    await expect(
      page.locator("#startTime").locator(`option[value="${slot.startsAtInput.slice(11, 16)}"]`),
    ).toBeAttached();
    await page.locator("#startTime").selectOption(slot.startsAtInput.slice(11, 16));
    await page.getByRole("button", { name: /confirmar.*reserva/i }).click();
    await expect(page).toHaveURL(/\/member\/bookings$/, {
      timeout: 20_000,
    });

    await expect.poll(async () => Boolean(await kit.findLatestBookingForMember(member.memberId)), {
      timeout: 20_000,
    }).toBe(true);
    const booking = await kit.findLatestBookingForMember(member.memberId);
    expect(booking?.status).toBe("confirmed");
    if (booking) {
      kit.trackBooking(booking.id);
    }

    await expect.poll(async () => (await kit.getMemberPlan(member.memberPlanId))?.quotaRemaining).toBe(6);
    const memberPlan = await kit.getMemberPlan(member.memberPlanId);
    expect(memberPlan?.quotaRemaining).toBe(6);
    expect(memberPlan?.quotaUsed).toBe(4);

    await expect(page.getByRole("cell", { name: space.name })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole("cell", { name: "Confirmada" })).toBeVisible({
      timeout: 20_000,
    });
  } finally {
    await kit.cleanup();
  }
});

test("miembro reserva dentro del segundo de dos rangos separados", async ({ page }, testInfo) => {
  const kit = await createStudioFlowTestKit(testInfo);

  try {
    const plan = await kit.createPlan({ quotaAmount: 10 });
    const space = await kit.createSpace({
      hourlyQuotaCost: 2,
      availabilityRules: [
        { dayOfWeek: 1, startTime: "08:00", endTime: "12:00" },
        { dayOfWeek: 1, startTime: "14:00", endTime: "22:00" },
      ],
    });
    const member = await kit.createMember({ planId: plan.id, quotaTotal: 10 });
    const monday = getFutureStudioDateForWeekday({ dayOfWeek: 1, minDaysFromNow: 3 });

    await kit.login(page, member.email, member.password);
    await page.goto("/member/bookings/new");
    await page.locator("#spaceId").selectOption(space.id);
    await page.locator("#date").selectOption(monday);
    await page.locator("#duration").selectOption("2");

    const startTime = page.locator("#startTime");
    await expect(startTime.locator('option[value="10:00"]')).toBeAttached();
    await expect(startTime.locator('option[value="14:00"]')).toBeAttached();
    for (const unavailable of ["11:00", "12:00", "13:00", "21:00"]) {
      await expect(startTime.locator(`option[value="${unavailable}"]`)).toHaveCount(0);
    }

    await startTime.selectOption("14:00");
    await page.getByRole("button", { name: /confirmar.*reserva/i }).click();
    await expect(page).toHaveURL(/\/member\/bookings$/, { timeout: 20_000 });
    await expect.poll(async () => (await kit.getMemberPlan(member.memberPlanId))?.quotaRemaining).toBe(6);
  } finally {
    await kit.cleanup();
  }
});

test("miembro cancela antes de la politica y recupera los cupos", async ({ page }, testInfo) => {
  const kit = await createStudioFlowTestKit(testInfo);

  try {
    const plan = await kit.createPlan({ quotaAmount: 10, cancellationPolicyHours: 24 });
    const space = await kit.createSpace({ hourlyQuotaCost: 2 });
    const member = await kit.createMember({
      planId: plan.id,
      quotaTotal: 10,
      quotaRemaining: 6,
      quotaUsed: 4,
    });
    const slot = getFutureStudioSlot({ daysFromNow: 4, durationHours: 2, startHour: 9 });
    const booking = await kit.createBooking({
      memberId: member.memberId,
      memberPlanId: member.memberPlanId,
      spaceId: space.id,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      hourlyQuotaCost: 2,
      quotaConsumed: 4,
      createdBy: member.profileId,
    });

    await kit.login(page, member.email, member.password);
    await page.goto(`/member/bookings/${booking.id}`);
    await page.locator("#cancel-reason").fill("No voy a poder asistir");
    await page.getByRole("button", { name: /cancelar reserva/i }).click();

    await expect.poll(async () => (await kit.getBooking(booking.id))?.status).toBe("cancelled_by_user");
    const cancelledBooking = await kit.getBooking(booking.id);
    expect(cancelledBooking?.status).toBe("cancelled_by_user");

    await expect.poll(async () => (await kit.getMemberPlan(member.memberPlanId))?.quotaRemaining).toBe(10);
    const memberPlan = await kit.getMemberPlan(member.memberPlanId);
    expect(memberPlan?.quotaRemaining).toBe(10);
    expect(memberPlan?.quotaUsed).toBe(0);

    await expect(page.getByText("Cancelada", { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("Historial de la reserva")).toBeVisible();
    await expect(page.getByText("Historial y auditoría")).toHaveCount(0);
    await page.goto("/member/plan");
    await expect(page.getByText("de 10 disponibles")).toBeVisible();
  } finally {
    await kit.cleanup();
  }
});

test("admin registra una renovacion manual y reinicia cupos del plan", async ({ page }, testInfo) => {
  const kit = await createStudioFlowTestKit(testInfo);

  try {
    const admin = await kit.createStaffUser({ role: "admin" });
    const plan = await kit.createPlan({ quotaAmount: 12, durationValue: 1, durationType: "monthly" });
    const member = await kit.createMember({
      planId: plan.id,
      quotaTotal: 12,
      quotaRemaining: 1,
      quotaUsed: 11,
      nextPaymentDueAt: kit.addDays(new Date(), 2),
      endsAt: kit.addDays(new Date(), 2),
    });

    await kit.login(page, admin.email, admin.password);
    await page.goto("/admin/renewals");
    await page.getByRole("button", { name: `Revisar pago de ${member.fullName}` }).click();
    const review = page.getByRole("region", { name: `Verificar pago de ${member.fullName}` });
    await review.getByLabel("Importe recibido").fill("25000");
    await review.getByLabel(/^Referencia/).fill("E2E-TRX-9001");
    await review.getByLabel(/Nota interna/).fill("Pago validado por E2E");
    await review.getByRole("checkbox", { name: /confirmo que verifiqu/i }).check();
    await review.getByRole("button", { name: "Confirmar pago y renovar" }).click();

    await expect.poll(async () => (await kit.getMemberPlan(member.memberPlanId))?.quotaRemaining).toBe(12);
    const memberPlan = await kit.getMemberPlan(member.memberPlanId);
    expect(memberPlan?.quotaRemaining).toBe(12);
    expect(memberPlan?.quotaUsed).toBe(0);
    expect(memberPlan?.renewedManually).toBe(true);

    await expect.poll(async () => Boolean(await kit.findLatestRenewalForMemberPlan(member.memberPlanId))).toBe(true);
    const renewal = await kit.findLatestRenewalForMemberPlan(member.memberPlanId);
    expect(renewal?.notes).toBe("Pago validado por E2E");
    expect(renewal?.amountReceived).toBe("25000.00");
    expect(renewal?.paymentMethod).toBe("bank_transfer");
    expect(renewal?.externalReference).toBe("E2E-TRX-9001");
    const receipt = page.getByRole("region", { name: `Pago registrado para ${member.fullName}` });
    await expect(receipt.getByText("12 cupos disponibles")).toBeVisible({ timeout: 20_000 });
    await expect(receipt.getByText(/renovado/i)).toBeVisible();
    await receipt.getByRole("button", { name: "Revisar siguiente" }).click();
    await expect(receipt).toHaveCount(0);
    await expect(page.getByRole("button", { name: `Revisar pago de ${member.fullName}` })).toHaveCount(0);
  } finally {
    await kit.cleanup();
  }
});

test("en móvil un operador navega, busca y puede cerrar sesión", async ({ page }, testInfo) => {
  const kit = await createStudioFlowTestKit(testInfo);
  try {
    const operator = await kit.createStaffUser({ role: "operator" });
    await page.setViewportSize({ width: 375, height: 812 });
    await kit.login(page, operator.email, operator.password);
    await page.goto("/");
    await expect(page).toHaveURL(/\/admin$/);
    await page.getByRole("button", { name: "Abrir menú" }).click();
    const menu = page.getByRole("dialog");
    await expect(menu.getByRole("link", { name: "Equipo" })).toHaveCount(0);
    await menu.getByRole("link", { name: "Reservas" }).click();
    await expect(page).toHaveURL(/\/admin\/bookings$/);
    const search = page.getByRole("searchbox", { name: "Buscar reservas" });
    await search.fill("sin-resultados-" + kit.prefix.slice(-8));
    await search.press("Enter");
    await expect(page.getByText(/No se encontraron reservas/)).toBeVisible();
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/admin$/);
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL(/\/login$/);
  } finally {
    await kit.cleanup();
  }
});
