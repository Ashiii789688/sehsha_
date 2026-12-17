import { useEffect, useState } from "react";
import { api } from "@/shared/api";
import type { AdminUser } from "@/shared/api/types";

export function useSession() {
  // undefined = still checking, null = signed out
  const [user, setUser] = useState<AdminUser | null | undefined>(undefined);
  useEffect(() => api.onAuthChange(setUser), []);
  return user;
}
