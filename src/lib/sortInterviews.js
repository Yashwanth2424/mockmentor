// Upcoming interviews first with the soonest on top, then past ones with the newest on top.
export function sortInterviews(interviews, now = new Date()) {
  const time = (interview) => new Date(interview.date).getTime();
  const upcoming = interviews.filter((i) => time(i) > now.getTime());
  const past = interviews.filter((i) => time(i) <= now.getTime());

  return [...upcoming.sort((a, b) => time(a) - time(b)), ...past.sort((a, b) => time(b) - time(a))];
}
