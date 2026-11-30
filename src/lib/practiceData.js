import { prisma } from "@/lib/prisma";

// One practice session with its answers, only if it belongs to this user.
export async function findPracticeSession(id, userId) {
  const session = await prisma.practiceSession.findFirst({
    where: { id, userId },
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
    return null;
  }

  const { completedAt, ...rest } = session;

  return { ...rest, completed: Boolean(completedAt) };
}
