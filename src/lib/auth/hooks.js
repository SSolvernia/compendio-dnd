"use client";

import { useSyncExternalStore } from "react";
import { getAccountSnapshot, getServerAccountSnapshot, subscribeAccount } from "./account-store";

// { status: "loading" | "anon" | "authed", user, favorites: Set<spellId>, ready }
export function useAccount() {
  return useSyncExternalStore(subscribeAccount, getAccountSnapshot, getServerAccountSnapshot);
}
