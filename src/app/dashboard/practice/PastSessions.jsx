"use client";

import { useState } from "react";
import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";

function PastSession({ session }) {
  const [open, setOpen] = useState(false);

  const { data, error } = useSWR(open ? `/api/practice/${session.id}` : null, fetcher);

  return (
    <li className="practice-past-item">
      <button
        type="button"
        className="practice-past-row"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="practice-past-topic">{session.topic}</span>
        <span className="practice-past-date">{session.practiceDate}</span>
        <span className="practice-past-state">
          {session.completed ? "Completed" : `${session.answered}/${session.total} answered`}
        </span>
      </button>

      {open && error && <p className="practice-hint">Could not load this session.</p>}

      {open && !data && !error && <p className="practice-hint">Loading...</p>}

      {open && data && (
        <div className="practice-past-details">
          {data.turns.map((turn) => (
            <div key={turn.position}>
              <h3>{turn.question}</h3>
              <p>
                <strong>Your answer:</strong> {turn.answer}
              </p>
              <p>
                <strong>Feedback:</strong> {turn.feedback}
              </p>
            </div>
          ))}

          {data.summary && (
            <div>
              <h3>Summary</h3>
              <p>{data.summary}</p>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export default function PastSessions({ sessions }) {
  if (sessions.length === 0) {
    return null;
  }

  return (
    <div className="practice-past">
      <h2>Your sessions</h2>

      <ul>
        {sessions.map((s) => (
          <PastSession key={s.id} session={s} />
        ))}
      </ul>
    </div>
  );
}
