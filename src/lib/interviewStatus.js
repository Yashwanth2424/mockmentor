export const ACTIVE_STATUSES = ["PENDING", "ACCEPTED"];

export const STATUS_LABELS = {
  PENDING: "Pending",
  ACCEPTED: "Accepted",
  COMPLETED: "Completed",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

export const TRANSITIONS = {
  accept: { from: ["PENDING"], to: "ACCEPTED", needsFutureDate: true },
  reject: { from: ["PENDING"], to: "REJECTED", needsFutureDate: true },
  complete: { from: ["ACCEPTED"], to: "COMPLETED" },
  cancel: { from: ACTIVE_STATUSES, to: "CANCELLED" },
  reschedule: { from: ACTIVE_STATUSES, to: "PENDING" },
};

export function canTransition(action, status) {
  return TRANSITIONS[action]?.from.includes(status) ?? false;
}

// A request that nobody answered before its time is shown as expired.
// The stored status stays PENDING, so no job has to change it.
export function isExpired(interview, now = new Date()) {
  return interview.status === "PENDING" && new Date(interview.date) <= now;
}

export function displayStatus(interview, now = new Date()) {
  return isExpired(interview, now) ? "EXPIRED" : interview.status;
}
