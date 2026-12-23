import { describe, expect, it } from "vitest";
import {
  canAssignStaffRole,
  canManageBookings,
  canManageMembers,
  canManagePlans,
  canManageSettings,
  canManageSpaces,
  canManageStaffUsers,
  canRenewPlans,
} from "@/lib/permissions/guards";

describe("guards", () => {
  it("limits admin account management to operators", () => {
    expect(canAssignStaffRole("admin", "super_admin")).toBe(false);
    expect(canAssignStaffRole("admin", "admin")).toBe(false);
    expect(canAssignStaffRole("admin", "operator")).toBe(true);
    expect(canAssignStaffRole("super_admin", "admin")).toBe(true);
    expect(canAssignStaffRole("super_admin", "member")).toBe(false);
    expect(canAssignStaffRole("operator", "operator")).toBe(false);
  });

  it("permite a admin gestionar planes", () => {
    expect(canManagePlans("admin")).toBe(true);
  });

  it("bloquea a operator en settings criticos", () => {
    expect(canManageSettings("operator")).toBe(false);
    expect(canManageStaffUsers("operator")).toBe(false);
  });

  it("limita a operator a la operacion diaria", () => {
    expect(canManageBookings("operator")).toBe(true);
    expect(canManageMembers("operator")).toBe(false);
    expect(canManagePlans("operator")).toBe(false);
    expect(canManageSpaces("operator")).toBe(false);
    expect(canRenewPlans("operator")).toBe(false);
  });
});
