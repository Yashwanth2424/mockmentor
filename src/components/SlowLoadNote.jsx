"use client";

import { useEffect, useState } from "react";

// Shown only while a page is loading. The free database can take several seconds to wake up.
export default function SlowLoadNote({ delay = 3000 }) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), delay);

    return () => clearTimeout(timer);
  }, [delay]);

  if (!slow) return null;

  return (
    <p className="slow-note" role="status">
      Waking up the database... this can take a few seconds.
    </p>
  );
}
