import { requireRole } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/apiResponse";
import { practiceErrorResponse } from "@/lib/practiceApi";
import { findPracticeSession } from "@/lib/practiceData";

export async function GET(req, { params }) {
  try {
    const user = requireRole(req, ["STUDENT"]);

    const { id } = await params;

    const session = await findPracticeSession(id, user.id);

    if (!session) {
      return errorResponse("Practice session not found", 404);
    }

    return successResponse(session);
  } catch (err) {
    console.error("PRACTICE DETAIL ERROR:", err);

    return practiceErrorResponse(err) || errorResponse("Could not load the session", 500);
  }
}
