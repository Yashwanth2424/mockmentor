import { PRACTICE_EXAMPLE } from "@/lib/practiceExample";
import SummaryCard from "./SummaryCard";

export default function ExampleSession() {
  return (
    <div className="practice-example">
      <p className="practice-notice">
        This is an example. The demo account does not call the AI. Log out and create your own free
        account to practice with real questions.
      </p>

      {PRACTICE_EXAMPLE.turns.map((turn) => (
        <div className="practice-card" key={turn.question}>
          <h2 className="practice-question">{turn.question}</h2>

          <div className="practice-block">
            <h3>Answer</h3>
            <p>{turn.answer}</p>
          </div>

          <div className="practice-block practice-feedback">
            <h3>Feedback</h3>
            <p>{turn.feedback}</p>
          </div>
        </div>
      ))}

      <SummaryCard summary={PRACTICE_EXAMPLE.summary} />
    </div>
  );
}
