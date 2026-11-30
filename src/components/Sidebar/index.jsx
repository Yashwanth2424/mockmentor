"use client";

import { LayoutDashboard, CalendarPlus, ClipboardList, Sparkles, LogOut, X } from "lucide-react";

import { useRouter, usePathname } from "next/navigation";
import useSWR, { mutate } from "swr";
import { fetcher } from "@/lib/fetcher";
import "./sidebar.css";

export default function Sidebar({ open, setOpen }) {
  const router = useRouter();
  const pathname = usePathname();

  // The link only shows while the feature is switched on.
  const { data: practice } = useSWR("/api/practice", fetcher, { revalidateOnFocus: false });

  function nav(path) {
    if (pathname === path) {
      setOpen(false);
      return;
    }
    router.push(path);
    setOpen(false);
  }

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
        <button
          className={
            pathname === "/dashboard" &&
            !pathname.includes("/dashboard/book") &&
            !pathname.includes("/dashboard/interviews")
              ? "active"
              : ""
          }
          onClick={() => nav("/dashboard")}
        >
          <LayoutDashboard size={18} />
          Dashboard
        </button>

        <button
          className={pathname.includes("/dashboard/book") ? "active" : ""}
          onClick={() => nav("/dashboard/book")}
        >
          <CalendarPlus size={18} />
          Book Interview
        </button>

        <button
          className={pathname.includes("/dashboard/interviews") ? "active" : ""}
          onClick={() => nav("/dashboard/interviews")}
        >
          <ClipboardList size={18} />
          My Interviews
        </button>

        {practice?.enabled && (
          <button
            className={pathname.includes("/dashboard/practice") ? "active" : ""}
            onClick={() => nav("/dashboard/practice")}
          >
            <Sparkles size={18} />
            AI Practice
          </button>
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
