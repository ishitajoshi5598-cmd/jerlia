import "dotenv/config";
import { assertProductionEnv } from "./lib/productionEnv";
import { createApp } from "./app";
import { releaseExpiredReservations } from "./lib/stockReservations";

if (process.env.NODE_ENV === "production") {
  assertProductionEnv();
}

const app = createApp();
const port = Number(process.env.PORT) || 4000;

app.listen(port, "0.0.0.0", () => {
  console.log(`Jerlia backend listening on http://0.0.0.0:${port}`);
});

// Release stock held by unpaid orders whose 30-minute reservation has expired.
// Requests also sweep lazily, so this timer is only a safety net.
if (process.env.NODE_ENV !== "test") {
  const sweep = setInterval(() => {
    releaseExpiredReservations().catch(() => {
      console.error("Failed to release expired stock reservations");
    });
  }, 60_000);
  sweep.unref();
}
