import express, { Application, Request, Response, NextFunction } from "express";
import cors from "cors";
import dotenv from "dotenv";
import apiRouter from "./routes/auth/api";

dotenv.config();

const app: Application = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");
const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || "127.0.0.1";

const allowedOrigins = (
  process.env.CORS_ORIGINS || "http://localhost:3000"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
  })
);

app.use(express.json());

app.get("/", (_req: Request, res: Response) => {
  res.json({ message: "API is running" });
});

app.use("/api", apiRouter);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Unexpected error:", err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(Number(PORT), HOST, () => {
  console.log(`Server listening on ${HOST}:${PORT}`);
});
