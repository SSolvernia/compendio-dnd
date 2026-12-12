import { getDB } from "@/lib/server/env";
import { RegistrationError, registerWithInvite } from "@/lib/server/data/accounts";
import { fail, json, readJson, serverError } from "@/lib/server/http";

// Invite redemption. There is no public sign-up: an account only exists if an
// admin handed out a code. The client signs in afterwards with the same password.
export async function POST(request) {
  const body = await readJson(request);
  if (!body) return fail("Petición no válida", 400);
  try {
    await registerWithInvite(getDB(), body);
    return json({ ok: true });
  } catch (err) {
    if (err instanceof RegistrationError) return fail(err.message, 400, "registration");
    return serverError("register", err);
  }
}
