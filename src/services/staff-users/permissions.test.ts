import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateStaffUser } from "./update-staff-user";
import { createStaffUser } from "./create-staff-user";

const { readAccounts, update, admin } = vi.hoisted(() => ({
  readAccounts: vi.fn(),
  update: vi.fn(),
  admin: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  getDb: () => ({
    transaction: (fn: (tx: unknown) => unknown) => fn({
      select: () => ({
        from: () => ({ where: () => ({ orderBy: () => ({ for: readAccounts }) }) }),
      }),
      update,
    }),
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: admin }));

const actor = { id: "admin", role: "admin", status: "active", fullName: "Admin", email: "admin@example.invalid" } as const;
const input = { fullName: "Test", phone: undefined, role: "operator", status: "active", password: "test-only" } as const;

describe("staff changes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    readAccounts.mockResolvedValue([actor, { id: "owner", role: "super_admin", status: "active" }]);
  });
  it("rejects creating a privileged account before calling Auth", async () => {
    await expect(createStaffUser({ ...input, role: "super_admin", email: actor.email }, actor)).rejects.toThrow(/permiso/);
    expect(admin).not.toHaveBeenCalled();
  });
  it("prevents changing a superior's password even when requesting a lower role", async () => {
    await expect(updateStaffUser({ userId: "owner", input }, actor)).rejects.toThrow(/permiso/);
    expect(admin).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });
  it("prevents changing your own role", async () => {
    await expect(updateStaffUser({ userId: actor.id, input }, actor)).rejects.toThrow(/propio rol/);
    expect(admin).not.toHaveBeenCalled();
  });
});
