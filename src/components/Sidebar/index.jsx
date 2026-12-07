"use client";

import { LayoutDashboard, CalendarPlus, ClipboardList, Sparkles, LogOut, X } from "lucide-react";

import Link from "next/link";
import { usePathname } from "next/navigation";
import useSWR, { mutate } from "swr";
import { fetcher } from "@/lib/fetcher";
import "./sidebar.css";

export default function Sidebar({ open, setOpen }) {
  const pathname = usePathname();

  // The link only shows while the feature is switched on.
  const { data: practice } = useSWR("/api/practice", fetcher, { revalidateOnFocus: false });

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });

    // Clear entire SWR cache so next user
    // does not see previous user's data
    await mutate(() => true, undefined, { revalidate: false });

    window.location.replace("/login");
  }

  return (
    <aside className={`sidebar ${open ? "open" : ""}`}>
      <button className="close-btn" onClick={() => setOpen(false)} aria-label="Close menu">
        <X size={20} />
      </button>

      <h2 className="logo">MockMentor</h2>

      <div className="menu">
        <Link
          className={
            pathname === "/dashboard" &&
            !pathname.includes("/dashboard/book") &&
            !pathname.includes("/dashboard/interviews")
              ? "active"
              : ""
          }
          href="/dashboard"
          onClick={() => setOpen(false)}
        >
          <LayoutDashboard size={18} />
          Dashboard
        </Link>

        <Link
          className={pathname.includes("/dashboard/book") ? "active" : ""}
          href="/dashboard/book"
          onClick={() => setOpen(false)}
        >
          <CalendarPlus size={18} />
          Book Interview
        </Link>

        <Link
          className={pathname.includes("/dashboard/interviews") ? "active" : ""}
          href="/dashboard/interviews"
          onClick={() => setOpen(false)}
        >
          <ClipboardList size={18} />
          My Interviews
        </Link>

        {practice?.enabled && (
          <Link
            className={pathname.includes("/dashboard/practice") ? "active" : ""}
            href="/dashboard/practice"
            onClick={() => setOpen(false)}
          >
            <Sparkles size={18} />
            AI Practice
          </Link>
        )}
      </div>

      <div className="sidebar-footer">
        <button onClick={handleLogout}>
          <LogOut size={18} />
          Logout
        </button>
      </div>
    </aside>
  );
}
