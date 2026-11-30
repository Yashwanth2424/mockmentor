"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/fetcher";
import SkeletonInterviewCard from "@/components/skeletons/SkeletonInterviewCard";
import PracticeFlow from "./PracticeFlow";
import ExampleSession from "./ExampleSession";
import PastSessions from "./PastSessions";
import "./practice.css";

export default function PracticePage() {
  // No refetch on focus: it could move the student to another step while they read feedback.
  const {
    data: status,
    error,
    mutate,
  } = useSWR("/api/practice", fetcher, {
    revalidateOnFocus: false,
  });

  let content;

  if (error) {
    content = <p className="practice-status">Could not load AI practice. Please refresh.</p>;
  } else if (!status) {
    content = <SkeletonInterviewCard />;
  } else if (!status.enabled) {
    content = <p className="practice-status">AI practice is switched off right now.</p>;
  } else if (status.demo) {
    content = <ExampleSession />;
  } else {
    // The key restarts the flow when the saved session is different from the one on screen.
    const today = status.today;
    const flowKey = `${today?.id ?? "new"}-${today?.turns.length ?? 0}-${Boolean(today?.summary)}`;

    content = <PracticeFlow key={flowKey} initial={today} onChange={() => mutate()} />;
  }

  return (
    <section className="practice-page">
      <div className="practice-header">
        <h1>AI Practice</h1>
        <p>
          Answer 7 questions and get feedback after each one. The feedback comes from an AI, so
          treat it as a hint.
        </p>
      </div>

      {content}

      {status?.enabled && !status.demo && <PastSessions sessions={status.sessions} />}
    </section>
  );
}
