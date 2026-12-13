import { useEffect, useState } from "react";
import { backend } from "@/shared/backend";
import type { AdminUser } from "@/shared/backend/types";

export function useSession() {
  // undefined = still checking, null = signed out
  const [user, setUser] = useState<AdminUser | null | undefined>(undefined);
  useEffect(() => backend.onAuthChange(setUser), []);
  return user;
}
