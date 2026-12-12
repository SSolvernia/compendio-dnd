import "server-only";
import { env } from "cloudflare:workers";

// Worker bindings declared in cloudflare.config.ts. Never import this module
// from client components.
export function getEnv() {
  return env;
}

export function getDB() {
  if (!env.DB) throw new Error("D1 binding DB is not configured");
  return env.DB;
}
