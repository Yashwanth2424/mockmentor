import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { errorResponse, readJson } from "@/lib/apiResponse";
import { rateLimit } from "@/lib/rateLimit";
import { practiceAnswerSchema } from "@/lib/validators";
import { buildFeedbackMessages, cleanPiece, cleanText } from "@/lib/practice";
import { LlmError, streamLlm } from "@/lib/llm";
import { practiceErrorResponse, tooManyRequests } from "@/lib/practiceApi";

// The AI can take a while. Vercel would otherwise use the default time limit of the plan.
export const maxDuration = 60;

export async function POST(req) {
  const limited = rateLimit(req, {
    key: "practice-answer",
    limit: 20,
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

    const parsed = practiceAnswerSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(parsed.error.issues[0]?.message || "Invalid input", 400);
    }

    const { sessionId, position, answer } = parsed.data;

    const session = await prisma.practiceSession.findFirst({
      where: { id: sessionId, userId: user.id },
      select: {
        questions: true,
        completedAt: true,
        _count: { select: { turns: true } },
      },
    });

    if (!session) {
      return errorResponse("Practice session not found", 404);
    }

    if (session.completedAt) {
      return errorResponse("This session is already finished", 409);
    }

    const answered = session._count.turns;

    if (answered >= session.questions.length) {
      return errorResponse("All questions are already answered", 409);
    }

    // The browser tells us which question it answers, but only the next open one is accepted.
    if (position !== answered) {
      return errorResponse("This question was already answered. Please refresh.", 409);
    }

    const question = session.questions[position];

    // Reserve the position first, so two parallel requests can not both reach the AI.
    let turn;

    try {
      turn = await prisma.practiceTurn.create({
        data: { sessionId, position, question, answer, feedback: "" },
        select: { id: true },
      });
    } catch (err) {
      if (err.code === "P2002") {
        return errorResponse("This question was already answered. Please refresh.", 409);
      }
      throw err;
    }

    const removeTurn = () => prisma.practiceTurn.delete({ where: { id: turn.id } }).catch(() => {});

    const pieces = streamLlm({
      messages: buildFeedbackMessages(question, answer),
      maxTokens: 500,
    })[Symbol.asyncIterator]();

    // Wait for the first piece, so an AI error can still get a proper status code.
    let first;

    try {
      first = await pieces.next();

      if (first.done) {
        throw new LlmError("bad_response", "The AI sent no feedback");
      }
    } catch (err) {
      await removeTurn();
      throw err;
    }

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        let feedback = "";

        function send(piece) {
          const clean = cleanPiece(piece);

          if (clean) {
            feedback += clean;
            controller.enqueue(encoder.encode(clean));
          }
        }

        send(first.value);

        try {
          while (true) {
            const next = await pieces.next();

            if (next.done) {
              break;
            }

            send(next.value);
          }

          await prisma.practiceTurn.update({
            where: { id: turn.id },
            data: { feedback: cleanText(feedback) },
          });
          controller.close();
        } catch (err) {
          console.error("PRACTICE STREAM ERROR:", err);
          // Without saved feedback the student should be able to answer again.
          await removeTurn();
          controller.error(err);
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("PRACTICE ANSWER ERROR:", err);

    return practiceErrorResponse(err) || errorResponse("Could not check the answer", 500);
  }
}
