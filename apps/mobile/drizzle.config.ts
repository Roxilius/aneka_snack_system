import type { Config } from "drizzle-kit";

// drizzle-kit generate → src/db/migrations (dialect expo-sqlite).
export default {
  schema: "./src/db/schema/index.ts",
  out: "./src/db/migrations",
  dialect: "sqlite",
  driver: "expo",
} satisfies Config;
