import { revokeInvite } from "@/lib/server/data/admin";
import { fail, json, requireApiAdmin } from "@/lib/server/http";

// Only unused codes can be revoked.
export async function DELETE(request, { params }) {
  const { db, error } = await requireApiAdmin(request);
  if (error) return error;
  const { code } = await params;
  return (await revokeInvite(db, code)) ? json({ ok: true }) : fail("Código no encontrado o ya usado", 404, "not_found");
}
