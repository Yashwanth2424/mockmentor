import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { successResponse, errorResponse, readJson } from "@/lib/apiResponse";
import { rateLimit } from "@/lib/rateLimit";
import { signupSchema } from "@/lib/validators";
import { canReceiveMail } from "@/lib/emailDomain";
import { NextResponse } from "next/server";

export async function POST(req) {
  const limited = rateLimit(req, {
    key: "signup",
    limit: 3,
    windowMs: 60 * 1000,
  });

  if (limited) {
    return NextResponse.json(
      {
        success: false,
        error: `Too many signup attempts. Try again in ${limited.retryAfter} seconds.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limited.retryAfter) },
      },
    );
  }

  try {
    const body = await readJson(req);

    if (body === null) {
      return errorResponse("Invalid request body", 400);
    }

    const parsed = signupSchema.safeParse(body);

    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message || "Invalid input";
      return errorResponse(message, 400);
    }

    const { name, email, password } = parsed.data;

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return errorResponse("Email already registered", 400);
    }

    if (process.env.EMAIL_DOMAIN_CHECK === "true") {
      const domain = email.split("@")[1];

      if (!(await canReceiveMail(domain))) {
        return errorResponse(
          "This email domain can not receive mail. Please check the address.",
          400,
        );
      }
    }

    const hashedPassword = await hashPassword(password);

    const user = await prisma.user.create({
      data: { name, email, password: hashedPassword },
    });

    return successResponse({ message: "User created successfully", userId: user.id }, 201);
  } catch (err) {
    // Two signups with the same email at the same moment can both pass the check above.
    if (err.code === "P2002") {
      return errorResponse("Email already registered", 400);
    }

    console.error("SIGNUP ERROR:", err);
    return errorResponse("Internal server error", 500);
  }
}
