import { NextResponse, type NextRequest } from "next/server";
import { auth, hasAuthEnv } from "@/lib/auth/server";

let guard: ((request: NextRequest) => Promise<NextResponse>) | null = null;

// Protege o painel do casal: sem login, vai para /login.
export async function proxy(request: NextRequest) {
  if (!hasAuthEnv()) return NextResponse.next();
  guard ??= auth().middleware({ loginUrl: "/login" });
  return guard(request);
}

export const config = {
  matcher: ["/app/:path*"],
};
