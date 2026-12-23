import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, expect, it } from "vitest";

const url = process.env.INTEGRATION_DATABASE_URL;
if (!url) throw new Error("INTEGRATION_DATABASE_URL is required.");
const sql = postgres(url, { max: 1 });
afterAll(async () => { await sql.end(); });

it("restricts suspended sessions and keeps business writes on the server", async () => {
  const id = randomUUID();
  await sql.begin(async (tx) => {
    await tx`insert into public.profiles (id, full_name, email, role)
      values (${id}, 'RLS test', ${id + "@example.invalid"}, 'admin')`;
    await tx`select set_config('request.jwt.claim.sub', ${id}, true)`;
    await tx`set local role authenticated`;
    const [permissions] = await tx`select
      has_table_privilege('public.member_plans', 'update') as quota,
      has_table_privilege('public.renewals', 'insert') as payment,
      has_column_privilege('public.profiles', 'full_name', 'update') as profile`;
    expect(permissions).toEqual({ quota: false, payment: false, profile: false });
    expect(await tx`select id from public.profiles where id = ${id}`).toHaveLength(1);
    await tx`reset role`;
    await tx`update public.profiles set status = 'suspended' where id = ${id}`;
    await tx`set local role authenticated`;
    expect(await tx`select id from public.profiles`).toHaveLength(0);
    await tx`reset role`;
    await tx`delete from public.profiles where id = ${id}`;
  });
});
