// A fixed example for the demo account. It is written by hand, no AI is called for it.
export const PRACTICE_EXAMPLE = {
  topic: "React",
  turns: [
    {
      question: "Explain the difference between state and props in React.",
      answer:
        "Props are values a parent passes to a component and the component must not change them. State is data the component owns and can update, and an update makes it render again.",
      feedback:
        "Good: you named who owns the data and what an update does. To make it stronger, add a small example, like a counter button that keeps its number in state. Also mention that changing state is what triggers the new render.",
    },
    {
      question: "When would you use useEffect, and when would you avoid it?",
      answer:
        "I use it to fetch data or to subscribe to something when the component appears. I avoid it for values I can calculate during rendering.",
      feedback:
        "Good: you separated real side effects from calculated values. Next time, mention the cleanup function and the dependency array, because interviewers often ask about them. A short example of a subscription that gets cleaned up would help.",
    },
  ],
  summary:
    "You explain the basics clearly and in your own words. Your answers would improve with one small concrete example each and with the details of the dependency array and cleanup. Next step: take two of your own projects and explain one state decision in each.",
};
