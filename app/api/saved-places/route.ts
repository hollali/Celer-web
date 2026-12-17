import { neon } from "@neondatabase/serverless";
import type { NeonQueryFunction } from "@neondatabase/serverless";

async function getUserId(
  sql: NeonQueryFunction<false, false>,
  email: string
): Promise<number | null> {
  const rows = await sql`SELECT id FROM users WHERE email = ${email} LIMIT 1`;
  return rows[0]?.id ?? null;
}

export async function GET(req: Request) {
  try {
    const sql = neon(process.env.DATABASE_URL!);
    const { searchParams } = new URL(req.url);
    const email = searchParams.get("user_email");

    if (!email) {
      return Response.json({ error: "user_email is required" }, { status: 400 });
    }

    const userId = await getUserId(sql, email);
    if (!userId) return Response.json({ data: [] });

    const places = await sql`
      SELECT * FROM saved_places
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
    `;

    return Response.json({ data: places });
  } catch (error) {
    console.error("Error fetching saved places:", error);
    return Response.json({ error: "Failed to fetch saved places" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sql = neon(process.env.DATABASE_URL!);
    const { user_email, label, address, latitude, longitude, icon } = await req.json();

    if (!user_email || !label?.trim() || !address || latitude == null || longitude == null) {
      return Response.json(
        { error: "user_email, label, address, latitude and longitude are required" },
        { status: 400 }
      );
    }

    const userId = await getUserId(sql, user_email);
    if (!userId) {
      return Response.json({ error: "User not found" }, { status: 404 });
    }

    const result = await sql`
      INSERT INTO saved_places (user_id, label, address, latitude, longitude, icon)
      VALUES (${userId}, ${label.trim()}, ${address}, ${Number(latitude)}, ${Number(longitude)}, ${icon ?? "location"})
      RETURNING *
    `;

    return Response.json({ data: result[0] }, { status: 201 });
  } catch (error) {
    console.error("Error saving place:", error);
    return Response.json({ error: "Failed to save place" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const sql = neon(process.env.DATABASE_URL!);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const email = searchParams.get("user_email");

    if (!id || !email) {
      return Response.json({ error: "id and user_email are required" }, { status: 400 });
    }

    const userId = await getUserId(sql, email);
    if (!userId) {
      return Response.json({ error: "User not found" }, { status: 404 });
    }

    const result = await sql`
      DELETE FROM saved_places
      WHERE id = ${Number(id)} AND user_id = ${userId}
      RETURNING id
    `;

    if (result.length === 0) {
      return Response.json({ error: "Place not found" }, { status: 404 });
    }

    return Response.json({ data: { id: result[0].id } });
  } catch (error) {
    console.error("Error deleting place:", error);
    return Response.json({ error: "Failed to delete place" }, { status: 500 });
  }
}
