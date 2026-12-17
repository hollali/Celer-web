import { neon } from "@neondatabase/serverless";

/**
 * Safe deployment diagnostics. Never returns connection strings or secrets.
 * GET /api/health
 */
export async function GET() {
  const databaseUrl = process.env.DATABASE_URL;

  const checks = {
    databaseUrl: Boolean(databaseUrl),
    clerkPublishableKey: Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY),
    clerkSecretKey: Boolean(process.env.CLERK_SECRET_KEY),
    paystackPublicKey: Boolean(process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY),
    paystackSecretKey: Boolean(process.env.PAYSTACK_SECRET_KEY),
  };

  if (!databaseUrl) {
    return Response.json(
      {
        ok: false,
        checks,
        database: {
          connected: false,
          error: "DATABASE_URL is not set in this environment",
        },
      },
      { status: 503 }
    );
  }

  try {
    const sql = neon(databaseUrl);
    const rows = await sql`SELECT current_database() AS name`;
    return Response.json({
      ok: true,
      checks,
      database: { connected: true, name: rows[0]?.name ?? null },
    });
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: string }).code
        : undefined;

    return Response.json(
      {
        ok: false,
        checks,
        database: {
          connected: false,
          code: code || null,
          error:
            "Could not connect to the database. Check DATABASE_URL in the deployment environment.",
        },
      },
      { status: 503 }
    );
  }
}
