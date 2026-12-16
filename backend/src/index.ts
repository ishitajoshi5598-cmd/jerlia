import path from "path";
import express from "express";
import cors from "cors";
import { healthRouter } from "./routes/health";

const app = express();
const port = Number(process.env.PORT) || 4000;

app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());

app.use("/api", healthRouter);

app.listen(port, "0.0.0.0", () => {
  console.log(`Jerlia backend listening on http://0.0.0.0:${port}`);
});
