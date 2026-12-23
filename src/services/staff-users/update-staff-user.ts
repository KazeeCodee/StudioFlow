import { FormFeedbackError } from "@/lib/form-action-state";
import { canAssignStaffRole, canManageStaffUsers } from "@/lib/permissions/guards";
import { eq, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { auditLogs, profiles } from "@/lib/db/schema";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { StaffUserUpdateInput } from "@/modules/auth/schema";
import type { AuthenticatedProfile } from "@/modules/auth/types";

export async function updateStaffUser(
  {
    userId,
    input,
  }: {
    userId: string;
    input: StaffUserUpdateInput;
  },
  actor: AuthenticatedProfile,
) {
  const db = getDb();
  await db.transaction(async (tx) => {
    // Serialize competing edits and re-check both roles before changing Auth.
    const accounts = await tx
      .select({ id: profiles.id, role: profiles.role, status: profiles.status })
      .from(profiles)
      .where(inArray(profiles.id, [actor.id, userId]))
      .orderBy(profiles.id)
      .for("update");
    const manager = accounts.find((account) => account.id === actor.id);
    const currentProfile = accounts.find((account) => account.id === userId);

    if (!manager || manager.status !== "active" || !canManageStaffUsers(manager.role) || !currentProfile) {
      throw new FormFeedbackError("No tenés permisos para editar esta cuenta.");
    }

    if (manager.id === userId) {
      if (input.role !== manager.role || input.status !== "active") {
        throw new FormFeedbackError("No podés cambiar tu propio rol ni desactivar tu cuenta.");
      }
    } else if (
      !canAssignStaffRole(manager.role, currentProfile.role) ||
      !canAssignStaffRole(manager.role, input.role)
    ) {
      throw new FormFeedbackError("No tenés permisos para editar esta cuenta o asignar ese rol.");
    }

    await tx
      .update(profiles)
      .set({
        fullName: input.fullName,
        phone: input.phone ?? null,
        role: input.role,
        status: input.status,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, userId));

    await tx.insert(auditLogs).values({
      actorId: actor.id,
      actorRole: actor.role,
      action: "staff_user.updated",
      entityType: "profile",
      entityId: userId,
      metadata: {
        previousRole: currentProfile.role,
        previousStatus: currentProfile.status,
        role: input.role,
        status: input.status,
        passwordChanged: Boolean(input.password),
      },
    });

    const adminClient = createSupabaseAdminClient();
    const authPayload: {
      password?: string;
      user_metadata: {
        full_name: string;
      };
    } = {
      user_metadata: {
        full_name: input.fullName,
      },
    };

    if (input.password) {
      authPayload.password = input.password;
    }

    const authResult = await adminClient.auth.admin.updateUserById(userId, authPayload);

    if (authResult.error) {
      throw new FormFeedbackError("No se pudo actualizar el acceso del usuario.");
    }
  });
}
