import { neon } from "@neondatabase/serverless";
import type { NeonQueryFunction } from "@neondatabase/serverless";

const SENDER_TYPES = ["user", "driver", "support", "safety", "promo"];

type Sql = NeonQueryFunction<false, false>;

interface RideParticipants {
  ride_id: number;
  driver_id: number | null;
  user_id: number;
  user_name: string;
}

async function getRideParticipants(
  sql: Sql,
  rideId: number
): Promise<RideParticipants | null> {
  const rows = await sql`
    SELECT r.ride_id, r.driver_id, u.id AS user_id, u.name AS user_name
    FROM rides r
    JOIN users u ON (u.clerk_id = r.user_id OR u.id::text = r.user_id)
    WHERE r.ride_id = ${rideId}
    LIMIT 1
  `;
  return (rows[0] as RideParticipants | undefined) ?? null;
}

async function findConversation(
  sql: Sql,
  userId: number,
  driverId: number | null
): Promise<number | null> {
  const rows = await sql`
    SELECT id FROM conversations
    WHERE user_id = ${userId}
      AND driver_id IS NOT DISTINCT FROM ${driverId}
      AND is_support = false AND is_safety = false AND is_promo = false
    ORDER BY id
    LIMIT 1
  `;
  return rows[0]?.id ?? null;
}

export async function GET(req: Request) {
  try {
    const sql = neon(process.env.DATABASE_URL!);
    const { searchParams } = new URL(req.url);
    const rideId = searchParams.get("ride_id");
    const userEmail = searchParams.get("user_email");
    const conversationId = searchParams.get("conversation_id");

    /* Messages for one conversation */
    if (conversationId || rideId) {
      let conversation: number | null = conversationId
        ? Number(conversationId)
        : null;

      if (!conversation && rideId) {
        const participants = await getRideParticipants(sql, Number(rideId));
        if (!participants) {
          return Response.json({ error: "Ride not found" }, { status: 404 });
        }
        conversation = await findConversation(
          sql,
          participants.user_id,
          participants.driver_id
        );
      }

      if (!conversation) {
        return Response.json({ data: [], conversation_id: null });
      }

      const messages = await sql`
        SELECT * FROM messages
        WHERE conversation_id = ${conversation}
        ORDER BY created_at ASC
        LIMIT 200
      `;

      await sql`
        UPDATE conversations SET user_unread = 0 WHERE id = ${conversation}
      `;

      return Response.json({ data: messages, conversation_id: conversation });
    }

    /* Conversation list for a user */
    if (!userEmail) {
      return Response.json(
        { error: "Provide ride_id, conversation_id or user_email" },
        { status: 400 }
      );
    }

    const conversations = await sql`
      SELECT
        c.id AS conversation_id,
        c.driver_id,
        c.last_message,
        c.last_message_at,
        c.user_unread,
        d.first_name,
        d.last_name,
        d.profile_image_url,
        (
          SELECT r.ride_id FROM rides r
          WHERE (r.user_id = u.clerk_id OR r.user_id = u.id::text)
            AND r.driver_id IS NOT DISTINCT FROM c.driver_id
          ORDER BY r.created_at DESC
          LIMIT 1
        ) AS ride_id
      FROM conversations c
      JOIN users u ON u.id = c.user_id
      LEFT JOIN drivers d ON d.id = c.driver_id
      WHERE u.email = ${userEmail}
        AND c.is_support = false AND c.is_safety = false AND c.is_promo = false
      ORDER BY c.last_message_at DESC NULLS LAST
    `;

    return Response.json({ data: conversations });
  } catch (error) {
    console.error("Error fetching messages:", error);
    return Response.json({ error: "Failed to fetch messages" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sql = neon(process.env.DATABASE_URL!);
    const { ride_id, sender_type = "user", sender_name, message } = await req.json();

    if (!ride_id || !message?.trim()) {
      return Response.json(
        { error: "ride_id and message are required" },
        { status: 400 }
      );
    }

    if (!SENDER_TYPES.includes(sender_type)) {
      return Response.json({ error: "Invalid sender_type" }, { status: 400 });
    }

    const participants = await getRideParticipants(sql, Number(ride_id));
    if (!participants) {
      return Response.json({ error: "Ride not found" }, { status: 404 });
    }

    let conversation = await findConversation(
      sql,
      participants.user_id,
      participants.driver_id
    );

    if (!conversation) {
      const created = await sql`
        INSERT INTO conversations (user_id, driver_id, last_message, last_message_at)
        VALUES (${participants.user_id}, ${participants.driver_id}, ${message.trim()}, now())
        RETURNING id
      `;
      conversation = created[0].id;
    }

    const result = await sql`
      INSERT INTO messages (conversation_id, sender_type, sender_name, text)
      VALUES (
        ${conversation},
        ${sender_type},
        ${sender_name || "Rider"},
        ${message.trim()}
      )
      RETURNING *
    `;

    await sql`
      UPDATE conversations
      SET last_message = ${message.trim()},
          last_message_at = now(),
          user_unread = user_unread + ${sender_type === "driver" ? 1 : 0}
      WHERE id = ${conversation}
    `;

    return Response.json({ data: result[0] }, { status: 201 });
  } catch (error) {
    console.error("Error sending message:", error);
    return Response.json({ error: "Failed to send message" }, { status: 500 });
  }
}
