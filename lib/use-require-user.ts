"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "./use-user";

// Like useUser, but sends signed-out visitors to the login page.
export function useRequireUser() {
  const user = useUser();
  const router = useRouter();

  useEffect(() => {
    if (user === null) router.replace("/login");
  }, [user, router]);

  return user;
}
