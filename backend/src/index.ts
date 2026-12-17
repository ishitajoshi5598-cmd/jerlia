import "dotenv/config";
import { assertProductionEnv } from "./lib/productionEnv";
import { createApp } from "./app";

if (process.env.NODE_ENV === "production") {
  assertProductionEnv();
}

const app = createApp();
const port = Number(process.env.PORT) || 4000;

app.listen(port, "0.0.0.0", () => {
  console.log(`Jerlia backend listening on http://0.0.0.0:${port}`);
});
