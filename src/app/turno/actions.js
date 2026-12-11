"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  TURN_COOKIE,
  TURN_COOKIE_MAX_AGE,
  checkPassword,
  isTurnConfigured,
  turnToken,
} from "@/lib/turn-access";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Unlocks the private section. Used with useActionState: (prevState, formData) => state.
export async function unlockTurn(_prev, formData) {
  if (!isTurnConfigured()) return { error: "Sección no disponible." };
  const candidate = String(formData.get("password") || "").trim().slice(0, 200);
  if (!checkPassword(candidate)) {
    await wait(800); // slows down guessing
    return { error: "Contraseña incorrecta." };
  }
  const store = await cookies();
  store.set(TURN_COOKIE, turnToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: TURN_COOKIE_MAX_AGE,
  });
  redirect("/turno");
}

export async function lockTurn() {
  const store = await cookies();
  store.delete(TURN_COOKIE);
  redirect("/turno");
}
