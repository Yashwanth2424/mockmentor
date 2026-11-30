"use client";

import { useEffect, useSyncExternalStore } from "react";
import { FiSun, FiMoon } from "react-icons/fi";
import { readSetting, saveSetting } from "@/lib/storage";
import "./ThemeToggle.css";

function subscribe(callback) {
  window.addEventListener("themechange", callback);
  return () => window.removeEventListener("themechange", callback);
}

function getTheme() {
  return readSetting("theme") || "light";
}

export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "light");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const toggleTheme = () => {
    saveSetting("theme", theme === "dark" ? "light" : "dark");
    window.dispatchEvent(new Event("themechange"));
  };

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="themeToggleBtn"
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
    >
      {theme === "dark" ? <FiSun /> : <FiMoon />}
    </button>
  );
}
