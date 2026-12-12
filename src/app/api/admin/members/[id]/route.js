import { deleteMember } from "@/lib/server/data/admin";
import { fail, json, requireApiAdmin } from "@/lib/server/http";

// Deletes a non-admin member (and by cascade their sheets, favorites and sessions).
export async function DELETE(request, { params }) {
  const { user, db, error } = await requireApiAdmin(request);
  if (error) return error;
  const { id } = await params;
  return (await deleteMember(db, user.id, id)) ? json({ ok: true }) : fail("Miembro no encontrado", 404, "not_found");
}
