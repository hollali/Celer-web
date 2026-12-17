import { neon } from "@neondatabase/serverless";
import { RIDE_STATUSES, type RideStatus } from "@/lib/ride-status";

const PAYMENT_STATUSES = ["pending", "paid", "failed", "canceled"];

export async function GET(req: Request) {
  try {
    const sql = neon(process.env.DATABASE_URL!);
    const { searchParams } = new URL(req.url);
    const userEmail = searchParams.get("user_email");
    const rideId = searchParams.get("ride_id");

    // Rides are private: never return another rider's data.
    if (!userEmail) {
      return Response.json({ error: "user_email is required" }, { status: 400 });
    }

    const result = rideId
      ? await sql`
          SELECT rides.*,
            CASE WHEN drivers.id IS NULL THEN NULL ELSE json_build_object(
              'first_name', drivers.first_name,
              'last_name', drivers.last_name,
              'car_seats', drivers.car_seats,
              'profile_image_url', drivers.profile_image_url,
              'rating', drivers.rating
            ) END as driver
          FROM rides
          LEFT JOIN drivers ON rides.driver_id = drivers.id
          WHERE rides.ride_id = ${Number(rideId)}
            AND rides.user_id IN (
              SELECT clerk_id FROM users WHERE email = ${userEmail}
              UNION
              SELECT id::text FROM users WHERE email = ${userEmail}
            )
          LIMIT 1
        `
      : await sql`
          SELECT rides.*,
            CASE WHEN drivers.id IS NULL THEN NULL ELSE json_build_object(
              'first_name', drivers.first_name,
              'last_name', drivers.last_name,
              'car_seats', drivers.car_seats,
              'profile_image_url', drivers.profile_image_url,
              'rating', drivers.rating
            ) END as driver
          FROM rides
          LEFT JOIN drivers ON rides.driver_id = drivers.id
          WHERE rides.user_id IN (
            SELECT clerk_id FROM users WHERE email = ${userEmail}
            UNION
            SELECT id::text FROM users WHERE email = ${userEmail}
          )
          ORDER BY rides.created_at DESC
          LIMIT 50
        `;

    return Response.json({ data: rideId ? result[0] ?? null : result });
  } catch (error) {
    console.error("Error fetching rides:", error);
    return Response.json({ error: "Failed to fetch rides" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sql = neon(process.env.DATABASE_URL!);
    const body = await req.json();

    const {
      origin_address,
      destination_address,
      origin_latitude,
      origin_longitude,
      destination_latitude,
      destination_longitude,
      ride_time,
      fare_price,
      payment_status,
      driver_id,
      user_id,
      promo_code,
    } = body;

    const required = {
      origin_address,
      destination_address,
      origin_latitude,
      origin_longitude,
      destination_latitude,
      destination_longitude,
      driver_id,
      user_id,
    };

    const missing = Object.entries(required)
      .filter(([, value]) => value === undefined || value === null || value === "")
      .map(([key]) => key);

    if (missing.length > 0) {
      return Response.json(
        { error: `Missing required fields: ${missing.join(", ")}` },
        { status: 400 }
      );
    }

    if (!Number.isFinite(Number(fare_price)) || Number(fare_price) < 0) {
      return Response.json({ error: "Invalid fare price" }, { status: 400 });
    }

    const result = await sql`
      INSERT INTO rides (
        origin_address, destination_address,
        origin_latitude, origin_longitude,
        destination_latitude, destination_longitude,
        ride_time, fare_price, payment_status,
        driver_id, user_id, promo_code
      ) VALUES (
        ${origin_address}, ${destination_address},
        ${origin_latitude}, ${origin_longitude},
        ${destination_latitude}, ${destination_longitude},
        ${String(ride_time ?? 0)}, ${Number(fare_price)},
        ${payment_status === "paid" ? "paid" : "pending"},
        ${driver_id}, ${String(user_id)}, ${promo_code ?? null}
      )
      RETURNING *
    `;

    return Response.json({ data: result[0] }, { status: 201 });
  } catch (error) {
    console.error("Error creating ride:", error);
    return Response.json({ error: "Failed to create ride" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const sql = neon(process.env.DATABASE_URL!);
    const { ride_id, payment_status, ride_status, status } = await req.json();

    if (!ride_id) {
      return Response.json({ error: "ride_id is required" }, { status: 400 });
    }

    const nextStatus: RideStatus | null = ride_status ?? status ?? null;

    if (nextStatus && !RIDE_STATUSES.includes(nextStatus)) {
      return Response.json({ error: "Invalid ride status" }, { status: 400 });
    }

    if (payment_status && !PAYMENT_STATUSES.includes(payment_status)) {
      return Response.json({ error: "Invalid payment status" }, { status: 400 });
    }

    if (!payment_status && !nextStatus) {
      return Response.json(
        { error: "Nothing to update: provide ride_status or payment_status" },
        { status: 400 }
      );
    }

    const result = await sql`
      UPDATE rides
      SET ride_status = COALESCE(${nextStatus}, ride_status),
          payment_status = COALESCE(${payment_status ?? null}, payment_status),
          cancelled_at = CASE
            WHEN ${nextStatus} = 'canceled' THEN now()
            WHEN ${nextStatus} IS NOT NULL THEN NULL
            ELSE cancelled_at
          END,
          completed_at = CASE
            WHEN ${nextStatus} = 'completed' THEN now()
            WHEN ${nextStatus} IS NOT NULL THEN NULL
            ELSE completed_at
          END,
          updated_at = now()
      WHERE ride_id = ${ride_id}
      RETURNING *
    `;

    if (result.length === 0) {
      return Response.json({ error: "Ride not found" }, { status: 404 });
    }

    return Response.json({ data: result[0] });
  } catch (error) {
    console.error("Error updating ride:", error);
    return Response.json({ error: "Failed to update ride" }, { status: 500 });
  }
}
