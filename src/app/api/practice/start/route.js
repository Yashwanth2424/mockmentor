import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { successResponse, errorResponse, readJson } from "@/lib/apiResponse";
import { rateLimit } from "@/lib/rateLimit";
import { practiceStartSchema } from "@/lib/validators";
import { generateQuestions } from "@/lib/practice";
import { DEMO_STUDENT_EMAIL } from "@/lib/demo";
import { getZonedParts } from "@/lib/time";
import { practiceErrorResponse, tooManyRequests } from "@/lib/practiceApi";

const DEFAULT_DAILY_LIMIT = 20;

function dailyLimit() {
  const value = Number(process.env.PRACTICE_DAILY_LIMIT);
  return Number.isInteger(value) && value > 0 ? value : DEFAULT_DAILY_LIMIT;
}

const STALE_RESERVATION_MS = 2 * 60 * 1000;

async function createSession(userId, topic, practiceDate) {
  try {
    return await prisma.practiceSession.create({
      data: { userId, topic, practiceDate },
      select: { id: true },
    });
  } catch (err) {
    if (err.code === "P2002") {
      return null;
    }
    throw err;
  }
}

// A reservation that never got its questions was left by a request that died halfway.
// After a few minutes it is removed, so the student does not lose the day.
async function reserveDay(userId, topic, practiceDate) {
  const session = await createSession(userId, topic, practiceDate);

  if (session) {
    return session;
  }

  const stale = await prisma.practiceSession.deleteMany({
    where: {
      userId,
      practiceDate,
      questions: { isEmpty: true },
      createdAt: { lt: new Date(Date.now() - STALE_RESERVATION_MS) },
    },
  });

  return stale.count > 0 ? createSession(userId, topic, practiceDate) : null;
}

// The AI can take a while. Vercel would otherwise use the default time limit of the plan.
export const maxDuration = 60;

export async function POST(req) {
  const limited = rateLimit(req, {
    key: "practice-start",
    limit: 5,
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

    const parsed = practiceStartSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(parsed.error.issues[0]?.message || "Invalid input", 400);
    }

    const { topic } = parsed.data;

    const account = await prisma.user.findUnique({
      where: { id: user.id },
      select: { email: true },
    });

    if (!account) {
      return errorResponse("Unauthorized", 401);
    }

    if (account.email === DEMO_STUDENT_EMAIL) {
      return errorResponse(
        "The demo account cannot use AI practice. Create your own account.",
        403,
      );
    }

    const practiceDate = getZonedParts(new Date()).dateString;

    const usedToday = await prisma.practiceSession.count({ where: { practiceDate } });

    if (usedToday >= dailyLimit()) {
      return errorResponse("The daily practice limit is reached. Please try again tomorrow.", 429);
    }

    // Reserve the day before calling the AI. The unique index lets only one request win.
    const session = await reserveDay(user.id, topic, practiceDate);

    if (!session) {
      return errorResponse("You already practiced today. Come back tomorrow.", 409);
    }

    let questions;

    try {
      questions = await generateQuestions(topic);
    } catch (err) {
      // Our problem should not cost the student their session for today.
      await prisma.practiceSession.delete({ where: { id: session.id } }).catch(() => {});
      throw err;
    }

    await prisma.practiceSession.update({
      where: { id: session.id },
      data: { questions },
    });

    return successResponse({ id: session.id, topic, questions }, 201);
  } catch (err) {
    console.error("PRACTICE START ERROR:", err);

    return practiceErrorResponse(err) || errorResponse("Could not start practice", 500);
  }
}
