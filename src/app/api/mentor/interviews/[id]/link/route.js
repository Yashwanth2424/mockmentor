import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { successResponse, errorResponse, readJson } from "@/lib/apiResponse";
import { meetingLinkSchema } from "@/lib/validators";

export async function PATCH(req, { params }) {
  try {
    const mentor = requireRole(req, ["MENTOR"]);
    const { id } = await params;

    const body = await readJson(req);

    if (body === null) {
      return errorResponse("Invalid request body", 400);
    }

    const parsed = meetingLinkSchema.safeParse(body);

    if (!parsed.success) {
      return errorResponse(parsed.error.issues[0]?.message || "Invalid input", 400);
    }

    const { meetingLink } = parsed.data;

    // The status is part of the where, so a link can not be saved on an interview that just changed.
    const { count } = await prisma.interview.updateMany({
      where: { id, mentorId: mentor.id, status: "ACCEPTED" },
      data: { meetingLink },
    });

    if (count === 1) {
      return successResponse({ id, meetingLink });
    }

    const interview = await prisma.interview.findUnique({
      where: { id },
      select: { mentorId: true },
    });

    if (!interview) {
      return errorResponse("Interview not found", 404);
    }

    if (interview.mentorId !== mentor.id) {
      return errorResponse("Forbidden", 403);
    }

    return errorResponse("A meeting link can only be saved for an accepted interview", 409);
  } catch (err) {
    console.error("MEETING LINK ERROR:", err);

    if (err.message === "Unauthorized") return errorResponse("Unauthorized", 401);
    if (err.message === "Forbidden") return errorResponse("Forbidden", 403);

    return errorResponse("Failed to save the link", 500);
  }
}
