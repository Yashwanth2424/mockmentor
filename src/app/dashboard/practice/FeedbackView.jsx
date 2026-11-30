export default function FeedbackView({ question, answer, feedback, done, last, onNext }) {
  return (
    <div className="practice-card">
      <h2 className="practice-question">{question}</h2>

      <div className="practice-block">
        <h3>Your answer</h3>
        <p>{answer}</p>
      </div>

      <div className="practice-block practice-feedback" aria-live="polite">
        <h3>Feedback</h3>
        <p>{feedback || "Reading your answer..."}</p>
      </div>

      {done && (
        <button type="button" className="practice-button" onClick={onNext}>
          {last ? "Get my summary" : "Next question"}
        </button>
      )}
    </div>
  );
}
