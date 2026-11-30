import { useState } from "react";

const TOPIC_MIN = 2;
const TOPIC_MAX = 100;

const SUGGESTIONS = ["React", "JavaScript", "TypeScript", "Node.js", "Next.js", "SQL"];

export default function StartForm({ onStart }) {
  const [topic, setTopic] = useState("");

  const valid = topic.trim().length >= TOPIC_MIN;

  function handleSubmit(e) {
    e.preventDefault();

    if (valid) {
      onStart(topic.trim());
    }
  }

  return (
    <form className="practice-card" onSubmit={handleSubmit}>
      <div className="practice-field">
        <label htmlFor="practice-topic">What do you want to practice?</label>
        <input
          id="practice-topic"
          type="text"
          list="practice-topics"
          placeholder="React, SQL, Node.js..."
          maxLength={TOPIC_MAX}
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        />
        <datalist id="practice-topics">
          {SUGGESTIONS.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      </div>

      <p className="practice-hint">You get 7 questions. You can start one session per day.</p>

      <button type="submit" className="practice-button" disabled={!valid}>
        Start practice
      </button>
    </form>
  );
}
