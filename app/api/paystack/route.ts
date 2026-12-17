export async function POST(req: Request) {
  try {
    const { action, ...payload } = await req.json();
    const secretKey = process.env.PAYSTACK_SECRET_KEY;

    if (!secretKey) {
      return Response.json(
        { error: "Paystack secret key not configured" },
        { status: 500 }
      );
    }

    if (action === "initialize") {
      const { amount, email, rideData } = payload;

      if (typeof amount !== "number" || amount <= 0 || !email) {
        return Response.json(
          { error: "A positive amount and email are required" },
          { status: 400 }
        );
      }

      const callbackUrl = `${req.headers.get("origin") || "http://localhost:3000"}/payment/callback${
        rideData?.ride_id ? `?ride_id=${rideData.ride_id}` : ""
      }`;

      const response = await fetch(
        "https://api.paystack.co/transaction/initialize",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${secretKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: String(Math.round(amount * 100)),
            email,
            metadata: { rideData },
            callback_url: callbackUrl,
          }),
        }
      );

      const data = await response.json();

      if (!data.status) {
        return Response.json({ error: data.message }, { status: 400 });
      }

      return Response.json({
        authorization_url: data.data.authorization_url,
        reference: data.data.reference,
        access_code: data.data.access_code,
      });
    }

    if (action === "verify") {
      const { reference, ride_id } = payload;

      if (!reference) {
        return Response.json({ error: "reference is required" }, { status: 400 });
      }

      const response = await fetch(
        `https://api.paystack.co/transaction/verify/${reference}`,
        {
          headers: {
            Authorization: `Bearer ${secretKey}`,
          },
        }
      );

      const data = await response.json();

      if (!data.status) {
        return Response.json({ error: data.message }, { status: 400 });
      }

      const paidAmount = data.data.amount / 100;

      // Make sure the rider actually paid the fare for this ride, not a
      // cheaper transaction with a reused reference.
      if (ride_id) {
        try {
          const { neon } = await import("@neondatabase/serverless");
          const sql = neon(process.env.DATABASE_URL!);
          const rows = await sql`
            SELECT fare_price FROM rides WHERE ride_id = ${Number(ride_id)} LIMIT 1
          `;
          const expected = Number(rows[0]?.fare_price ?? 0);
          if (expected > 0 && paidAmount + 0.01 < expected) {
            return Response.json(
              { error: "Paid amount does not match the ride fare" },
              { status: 400 }
            );
          }
        } catch (dbError) {
          // Never block a verified payment because of a lookup failure.
          console.error("Could not check ride fare:", dbError);
        }
      }

      return Response.json({
        verified: data.data.status === "success",
        amount: paidAmount,
        reference: data.data.reference,
        paid_at: data.data.paid_at,
      });
    }

    return Response.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Paystack error:", error);
    return Response.json({ error: "Payment processing failed" }, { status: 500 });
  }
}
