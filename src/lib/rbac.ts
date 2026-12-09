import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth, type AppRole } from "./auth";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: AppRole;
  department: string;
  verticalSlug: string;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session?.user) return null;

  const rawRole = String(
    (session.user as Record<string, unknown>).role || "PARTNERSHIP"
  ).toUpperCase();
  const role: AppRole =
    rawRole === "ADMIN" || rawRole === "OPERATIONS" || rawRole === "PARTNERSHIP"
      ? rawRole
      : "PARTNERSHIP";

  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role,
    department: String(
      (session.user as Record<string, unknown>).department || "General"
    ),
    verticalSlug: String(
      (session.user as Record<string, unknown>).verticalSlug || "all"
    ),
  };
}

export async function requireUser(allowedRoles?: AppRole[]): Promise<
  | { ok: true; user: SessionUser }
  | { ok: false; response: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required. Please sign in." },
        { status: 401 }
      ),
    };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Access denied for role ${user.role}. Required: ${allowedRoles.join(" or ")}.`,
        },
        { status: 403 }
      ),
    };
  }
  return { ok: true, user };
}
