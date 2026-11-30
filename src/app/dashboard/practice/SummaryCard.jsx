export default function SummaryCard({ summary }) {
  return (
    <div className="practice-card">
      <h2 className="practice-question">Your summary</h2>

      <div className="practice-block practice-feedback">
        <p>{summary}</p>
      </div>

      <p className="practice-hint">Well done. Come back tomorrow for a new session.</p>
    </div>
  );
}
