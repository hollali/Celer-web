import { neon } from "@neondatabase/serverless";

export async function GET(req: Request) {
  try {
    const sql = neon(process.env.DATABASE_URL!);
    const { searchParams } = new URL(req.url);
    const email = searchParams.get("email");
    const clerkId = searchParams.get("clerk_id");

    if (!email && !clerkId) {
      return Response.json(
        { error: "Provide email or clerk_id" },
        { status: 400 }
      );
    }

    const result = email
      ? await sql`SELECT * FROM users WHERE email = ${email} LIMIT 1`
      : await sql`SELECT * FROM users WHERE clerk_id = ${clerkId} LIMIT 1`;

    return Response.json({ data: result[0] ?? null });
  } catch (error) {
    console.error("Error fetching user:", error);
    return Response.json({ error: "Failed to fetch user" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sql = neon(process.env.DATABASE_URL!);
    const { name, email, clerkId } = await req.json();

    if (!name || !email || !clerkId) {
      return Response.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Upsert by hand so this works without a unique constraint on the table.
    const existing = await sql`
      SELECT id FROM users
      WHERE clerk_id = ${clerkId} OR email = ${email}
      LIMIT 1
    `;

    const result = existing.length > 0
      ? await sql`
          UPDATE users
          SET name = ${name}, email = ${email}, clerk_id = ${clerkId}
          WHERE id = ${existing[0].id}
          RETURNING *
        `
      : await sql`
          INSERT INTO users (name, email, clerk_id)
          VALUES (${name}, ${email}, ${clerkId})
          RETURNING *
        `;

    return Response.json(
      { data: result[0] },
      { status: existing.length > 0 ? 200 : 201 }
    );
  } catch (error) {
    console.error("Error saving user:", error);
    return Response.json({ error: "Failed to save user" }, { status: 500 });
  }
}
