import { NextResponse } from "next/server";
import { getAuth } from "@/lib/server/auth";
import { ALLOWED_AUTH_ENDPOINTS } from "@/lib/server/auth-options";

// Better Auth handler restricted to the endpoints the app uses. Public sign-up
// is off (registration needs an invite code: /api/register), and
// update-user, change-email and password reset are not exposed.
async function handler(request) {
  const path = new URL(request.url).pathname.replace(/^\/api\/auth/, "") || "/";
  if (!ALLOWED_AUTH_ENDPOINTS.has(`${request.method} ${path}`)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const response = await getAuth().handler(request);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export { handler as GET, handler as POST };
