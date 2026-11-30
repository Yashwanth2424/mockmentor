import { useState } from "react";
import { hasEnoughText } from "@/lib/format";

const ANSWER_MAX = 2000;

export default function AnswerStep({ question, number, total, onSubmit }) {
  const [text, setText] = useState("");

  const ready = hasEnoughText(text);

  return (
    <div className="practice-card">
      <p className="practice-progress">
        Question {number} of {total}
      </p>

      <h2 className="practice-question">{question}</h2>

      <div className="practice-field">
        <label htmlFor="practice-answer">Your answer</label>
        <textarea
          id="practice-answer"
          rows={8}
          maxLength={ANSWER_MAX}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <p className="practice-hint">
          {text.length} / {ANSWER_MAX}
        </p>
      </div>

      <button
        type="button"
        className="practice-button"
        disabled={!ready}
        onClick={() => onSubmit(text.trim())}
      >
        Get feedback
      </button>
    </div>
  );
}
