import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/apiResponse";
import { practiceErrorResponse } from "@/lib/practiceApi";

export async function GET(req, { params }) {
  try {
    const user = requireRole(req, ["STUDENT"]);

    const { id } = await params;

    const session = await prisma.practiceSession.findFirst({
      where: { id, userId: user.id },
      select: {
        id: true,
        topic: true,
        questions: true,
        summary: true,
        completedAt: true,
        turns: {
          orderBy: { position: "asc" },
          select: { position: true, question: true, answer: true, feedback: true },
        },
      },
    });

    if (!session) {
      return errorResponse("Practice session not found", 404);
    }

    const { completedAt, ...rest } = session;

    return successResponse({ ...rest, completed: Boolean(completedAt) });
  } catch (err) {
    console.error("PRACTICE DETAIL ERROR:", err);

    return practiceErrorResponse(err) || errorResponse("Could not load the session", 500);
  }
}
