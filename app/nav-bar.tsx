"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useUser } from "@/lib/use-user";
import ThemeToggle from "./theme-toggle";

const LINKS = [
  { href: "/", label: "Events" },
  { href: "/vendors", label: "Vendors" },
  { href: "/people", label: "People" },
  { href: "/history", label: "History" },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/events");
  return pathname.startsWith(href);
}

export default function NavBar() {
  const pathname = usePathname();
  const router = useRouter();
  const user = useUser();

  async function logOut() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <nav className="nav no-print">
      <Link href="/" className="brand">
        Palau Event Planner
      </Link>
      <div className="nav-links">
        {LINKS.map((l) => {
          const active = isActive(pathname, l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              className={active ? "nav-link active" : "nav-link"}
              aria-current={active ? "page" : undefined}
            >
              {l.label}
            </Link>
          );
        })}
      </div>
      <div className="nav-actions">
        {user && (
          <>
            <span className="nav-email" title={user.email}>
              {user.email}
            </span>
            <button type="button" className="nav-button" onClick={logOut}>
              Log out
            </button>
          </>
        )}
        {user === null && pathname !== "/login" && (
          <Link href="/login" className="nav-button">
            Log in
          </Link>
        )}
        <ThemeToggle />
      </div>
    </nav>
  );
}
