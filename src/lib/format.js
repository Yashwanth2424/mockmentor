export function capitalizeWords(text) {
  return text.replace(/(^|\s)(\p{L})/gu, (match, space, letter) => space + letter.toUpperCase());
}

// An answer like ".." or "!!!" has no real text. We ask for at least 3 letters or numbers.
export function hasEnoughText(text) {
  return (String(text ?? "").match(/[\p{L}\p{N}]/gu) || []).length >= 3;
}

const HTML_ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}
