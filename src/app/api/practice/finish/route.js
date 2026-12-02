import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { successResponse, errorResponse, readJson } from "@/lib/apiResponse";
import { rateLimit } from "@/lib/rateLimit";
import { practiceFinishSchema } from "@/lib/validators";
import { generateSummary } from "@/lib/practice";
import { practiceErrorResponse, tooManyRequests } from "@/lib/practiceApi";

// The AI can take a while. Vercel would otherwise use the default time limit of the plan.
export const maxDuration = 60;

export async function POST(req) {
  const limited = rateLimit(req, {
    key: "practice-finish",
    limit: 10,
    windowMs: 60 * 1000,
  });

  if (limited) {
    return tooManyRequests(limited);
  }

  try {
    const user = requireRole(req, ["STUDENT"]);

    if (process.env.PRACTICE_ENABLED !== "true") {
      return errorResponse("AI practice is switched off right now", 503);
    }

    const body = await readJson(req);

    if (body === null) {
      return errorResponse("Invalid request body", 400);
    }

    const parsed = practiceFinishSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(parsed.error.issues[0]?.message || "Invalid input", 400);
    }

    const { sessionId } = parsed.data;

    const session = await prisma.practiceSession.findFirst({
      where: { id: sessionId, userId: user.id },
      select: {
        topic: true,
        questions: true,
        summary: true,
        turns: {
          orderBy: { position: "asc" },
          select: { question: true, answer: true },
        },
      },
    });

    if (!session) {
      return errorResponse("Practice session not found", 404);
    }

    if (session.summary) {
      return successResponse({ summary: session.summary });
    }

    if (session.turns.length < session.questions.length) {
      return errorResponse("Please answer all questions first", 409);
    }

    const summary = await generateSummary(session.topic, session.turns);

    // Only the first finished request saves its summary, a second one reads that saved summary.
    const saved = await prisma.practiceSession.updateMany({
      where: { id: sessionId, summary: null },
      data: { summary, completedAt: new Date() },
    });

    if (saved.count === 0) {
      const current = await prisma.practiceSession.findUnique({
        where: { id: sessionId },
        select: { summary: true },
      });

      return successResponse({ summary: current.summary });
    }

    return successResponse({ summary });
  } catch (err) {
    console.error("PRACTICE FINISH ERROR:", err);

    return practiceErrorResponse(err) || errorResponse("Could not finish the session", 500);
  }
}
