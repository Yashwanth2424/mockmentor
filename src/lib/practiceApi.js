import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/apiResponse";
import { LlmError } from "@/lib/llm";

export function tooManyRequests(limited) {
  return NextResponse.json(
    {
      success: false,
      error: `Too many attempts. Try again in ${limited.retryAfter} seconds.`,
    },
    {
      status: 429,
      headers: { "Retry-After": String(limited.retryAfter) },
    },
  );
}

// Turns the errors every practice route can throw into a response. Returns null for anything else.
export function practiceErrorResponse(err) {
  if (err.message === "Unauthorized") {
    return errorResponse("Unauthorized", 401);
  }

  if (err.message === "Forbidden") {
    return errorResponse("Only students can use AI practice", 403);
  }

  if (err instanceof LlmError && err.code === "rate_limited") {
    return errorResponse("The AI is busy right now. Please try again later.", 429);
  }

  if (err instanceof LlmError) {
    return errorResponse("AI practice is not available right now. Please try again later.", 503);
  }

  return null;
}
