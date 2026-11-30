"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import StartForm from "./StartForm";
import AnswerStep from "./AnswerStep";
import FeedbackView from "./FeedbackView";
import SummaryCard from "./SummaryCard";

async function postJson(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  return res;
}

async function errorMessage(res) {
  const json = await res.json().catch(() => null);

  return json?.error || "Something went wrong";
}

function firstStep(initial) {
  if (!initial) {
    return "choose";
  }

  if (initial.summary) {
    return "summary";
  }

  // All questions are answered but the summary is missing, so only the last step is left.
  if (initial.turns.length >= initial.questions.length) {
    return "reviewed";
  }

  return "answering";
}

// step is one of: choose, preparing, answering, feedback, reviewed, finishing, summary
export default function PracticeFlow({ initial, onChange }) {
  const [step, setStep] = useState(() => firstStep(initial));
  const [session, setSession] = useState(initial);
  const [position, setPosition] = useState(() => {
    if (!initial) return 0;
    return Math.min(initial.turns.length, initial.questions.length - 1);
  });
  const [answer, setAnswer] = useState(() => initial?.turns.at(-1)?.answer ?? "");
  const [feedback, setFeedback] = useState(() => initial?.turns.at(-1)?.feedback ?? "");
  const [summary, setSummary] = useState(initial?.summary ?? "");

  async function startPractice(topic) {
    setStep("preparing");

    try {
      const res = await postJson("/api/practice/start", { topic });

      if (!res.ok) {
        toast.error(await errorMessage(res));
        setStep("choose");
        return;
      }

      const { data } = await res.json();

      setSession(data);
      setPosition(0);
      setStep("answering");
    } catch {
      toast.error("Something went wrong");
      setStep("choose");
    }
  }

  async function submitAnswer(text) {
    setAnswer(text);
    setFeedback("");
    setStep("feedback");

    try {
      const res = await postJson("/api/practice/answer", {
        sessionId: session.id,
        position,
        answer: text,
      });

      if (!res.ok) {
        toast.error(await errorMessage(res));
        setStep("answering");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        const piece = decoder.decode(value, { stream: true });
        setFeedback((current) => current + piece);
      }

      setStep("reviewed");
    } catch {
      toast.error("The feedback was interrupted. Please send your answer again.");
      setStep("answering");
    }
  }

  async function finishSession() {
    setStep("finishing");

    try {
      const res = await postJson("/api/practice/finish", { sessionId: session.id });

      if (!res.ok) {
        toast.error(await errorMessage(res));
        setStep("reviewed");
        return;
      }

      const { data } = await res.json();

      setSummary(data.summary);
      setStep("summary");
      onChange();
    } catch {
      toast.error("Something went wrong");
      setStep("reviewed");
    }
  }

  function nextQuestion() {
    if (position + 1 < session.questions.length) {
      setPosition(position + 1);
      setStep("answering");
      return;
    }

    finishSession();
  }

  if (step === "choose") {
    return <StartForm onStart={startPractice} />;
  }

  if (step === "preparing") {
    return <p className="practice-status">Preparing your questions...</p>;
  }

  if (step === "answering") {
    return (
      <AnswerStep
        key={position}
        question={session.questions[position]}
        number={position + 1}
        total={session.questions.length}
        onSubmit={submitAnswer}
      />
    );
  }

  if (step === "finishing") {
    return <p className="practice-status">Writing your summary...</p>;
  }

  if (step === "summary") {
    return <SummaryCard summary={summary} />;
  }

  return (
    <FeedbackView
      question={session.questions[position]}
      answer={answer}
      feedback={feedback}
      done={step === "reviewed"}
      last={position + 1 >= session.questions.length}
      onNext={nextQuestion}
    />
  );
}
