import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { successResponse, errorResponse } from "@/lib/apiResponse";
import { practiceErrorResponse } from "@/lib/practiceApi";
import { DEMO_STUDENT_EMAIL } from "@/lib/demo";
import { getZonedParts } from "@/lib/time";

const SESSION_LIMIT = 20;

export async function GET(req) {
  try {
    const user = requireRole(req, ["STUDENT"]);

    const account = await prisma.user.findUnique({
      where: { id: user.id },
      select: { email: true },
    });

    if (!account) {
      return errorResponse("Unauthorized", 401);
    }

    const rows = await prisma.practiceSession.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: SESSION_LIMIT,
      select: {
        id: true,
        topic: true,
        practiceDate: true,
        completedAt: true,
        questions: true,
        _count: { select: { turns: true } },
      },
    });

    const sessions = rows.map((row) => ({
      id: row.id,
      topic: row.topic,
      practiceDate: row.practiceDate,
      completed: Boolean(row.completedAt),
      answered: row._count.turns,
      total: row.questions.length,
    }));

    const today = getZonedParts(new Date()).dateString;

    return successResponse({
      enabled: process.env.PRACTICE_ENABLED === "true",
      demo: account.email === DEMO_STUDENT_EMAIL,
      todaySessionId: sessions.find((s) => s.practiceDate === today)?.id ?? null,
      sessions,
    });
  } catch (err) {
    console.error("PRACTICE LIST ERROR:", err);

    return practiceErrorResponse(err) || errorResponse("Could not load practice sessions", 500);
  }
}
