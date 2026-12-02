import { z } from "zod";
import { capitalizeWords, hasEnoughText, isHttpsUrl } from "./format.js";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Invalid email address")
    .transform((val) => val.toLowerCase()),

  password: z.string().min(1, "Password is required"),
});

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(50, "Name too long"),

  email: z
    .string()
    .trim()
    .min(1, "Email is required")
    .email("Invalid email address")
    .transform((val) => val.toLowerCase()),

  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(100, "Password too long"),
});

// An empty text removes the link.
export const meetingLinkSchema = z.object({
  meetingLink: z
    .string()
    .trim()
    .max(300, "Link must be under 300 characters")
    .refine(
      (value) => value === "" || isHttpsUrl(value),
      "Please enter a link that starts with https://",
    )
    .transform((value) => value || null),
});

export const practiceStartSchema = z.object({
  topic: z
    .string()
    .trim()
    .min(2, "Topic must be at least 2 characters")
    .max(100, "Topic must be under 100 characters"),
});

export const practiceAnswerSchema = z.object({
  sessionId: z.string().min(1, "Session is required").max(100),
  position: z.number().int().min(0).max(6),
  answer: z
    .string()
    .trim()
    .min(1, "Please write an answer")
    .max(2000, "Answer must be under 2000 characters")
    .refine(hasEnoughText, "Please write a real answer with at least a few words"),
});

export const practiceFinishSchema = z.object({
  sessionId: z.string().min(1, "Session is required").max(100),
});

export const bookingSchema = z.object({
  topic: z
    .string()
    .trim()
    .min(3, "Topic must be at least 3 characters")
    .max(100, "Topic must be under 100 characters")
    .transform(capitalizeWords),

  date: z
    .string()
    .or(z.date())
    .refine((val) => !isNaN(new Date(val).getTime()), {
      message: "Invalid date format",
    }),

  mentorId: z.string().min(1, "Mentor is required"),
});

export const rescheduleSchema = z.object({
  date: z
    .string()
    .or(z.date())
    .refine((val) => !isNaN(new Date(val).getTime()), {
      message: "Invalid date format",
    }),

  mentorId: z.string().min(1, "Mentor is required"),
});

export const availabilitySchema = z.object({
  availability: z
    .array(
      z
        .object({
          dayOfWeek: z.number().int().min(0, "Invalid day").max(6, "Invalid day"),

          startHour: z.number().int().min(0, "Invalid start hour").max(23, "Invalid start hour"),

          endHour: z.number().int().min(1, "Invalid end hour").max(24, "Invalid end hour"),
        })
        .refine((val) => val.startHour < val.endHour, {
          message: "Start hour must be before end hour",
        }),
    )
    .min(1, "At least one availability slot is required")
    .refine((rows) => new Set(rows.map((row) => row.dayOfWeek)).size === rows.length, {
      message: "Each day can only be added once",
    }),
});

export const roleSchema = z.object({
  role: z.enum(["STUDENT", "MENTOR", "ADMIN"], { message: "Invalid role" }),
});

export const completeSchema = z.object({
  rating: z
    .number({ message: "Rating must be between 1 and 5" })
    .int("Rating must be between 1 and 5")
    .min(1, "Rating must be between 1 and 5")
    .max(5, "Rating must be between 1 and 5"),

  feedback: z
    .string({ message: "Feedback must be at least 5 characters" })
    .trim()
    .min(5, "Feedback must be at least 5 characters")
    .max(1000, "Feedback too long"),

  strengths: z.string().trim().max(1000, "Strengths too long").optional(),

  improvements: z.string().trim().max(1000, "Improvements too long").optional(),
});
