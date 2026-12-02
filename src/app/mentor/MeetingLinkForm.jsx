"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import { isHttpsUrl } from "@/lib/format";

export default function MeetingLinkForm({ interviewId, initial, onSaved }) {
  const [value, setValue] = useState(initial || "");
  const [saving, setSaving] = useState(false);

  const trimmed = value.trim();
  // An empty field is allowed, it removes the link
  const isValid = trimmed === "" || isHttpsUrl(trimmed);
  const isChanged = trimmed !== (initial || "");

  async function handleSave(e) {
    e.preventDefault();
    if (!isValid || !isChanged) return;

    setSaving(true);

    try {
      const res = await fetch(`/api/mentor/interviews/${interviewId}/link`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meetingLink: trimmed }),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        toast.error(json.error || "Failed to save the link");
        onSaved();
        return;
      }

      toast.success(trimmed ? "Meeting link saved" : "Meeting link removed");
      onSaved();
    } catch {
      toast.error("Server error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="meeting-link-form" onSubmit={handleSave}>
      <label htmlFor={`link-${interviewId}`} className="meeting-link-label">
        Meeting link
      </label>

      <div className="meeting-link-row">
        <input
          id={`link-${interviewId}`}
          type="url"
          className="meeting-link-input"
          placeholder="https://meet.google.com/..."
          value={value}
          maxLength={300}
          onChange={(e) => setValue(e.target.value)}
        />

        <button
          type="submit"
          className="btn btn-accept meeting-link-save"
          disabled={saving || !isValid || !isChanged}
        >
          {saving ? "Saving..." : "Save"}
        </button>
      </div>

      {!isValid ? (
        <p className="meeting-link-hint meeting-link-error">
          Please enter a link that starts with https://
        </p>
      ) : (
        <p className="meeting-link-hint">The student sees a Join button. Leave empty to remove.</p>
      )}
    </form>
  );
}
