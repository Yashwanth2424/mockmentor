const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

const DEMO_PASSWORD = "123456";

const STUDENT = { name: "Yashwanth", email: "yashwanth.student@example.com" };
const MENTOR = { name: "Akshay", email: "akshay.mentor@example.com" };

const WEEKDAYS = [1, 2, 3, 4, 5];
const START_HOUR = 9;
const END_HOUR = 17;

const PAST_DEMO_TOPIC = "Demo: JavaScript basics";
const UPCOMING_DEMO_TOPIC = "Demo: Node.js backend";
const MEETING_LINK = "https://meet.example.com/mockmentor-demo";

// These times are at 15:30 or 16:30 in Berlin (summer or winter), inside the mentor's hours.
// The automated tests book other times, so they never collide with these demo interviews.
const FUTURE_HOUR_UTC = 14;
const FUTURE_MINUTE_UTC = 30;

const PENDING_DEMO_TOPICS = ["Demo: React hooks", "Demo: SQL and databases"];

const COMPLETED_DEMO = {
  topic: "Demo: React Interview",
  rating: 4,
  feedback:
    "Good understanding of React basics and clear answers. Practise explaining your decisions a bit more before you start coding.",
  strengths: "Explained useState and useEffect well, and wrote clean components.",
  improvements: "Talk about trade-offs, for example when to lift state up or use a context.",
};

function daysFromNow(days, hour, minute) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hour, minute, 0, 0);
  return date;
}

// The next working days, starting the day after tomorrow.
function nextWorkdays(count) {
  const dates = [];

  for (let offset = 2; dates.length < count; offset++) {
    const date = daysFromNow(offset, FUTURE_HOUR_UTC, FUTURE_MINUTE_UTC);

    if (WEEKDAYS.includes(date.getUTCDay())) dates.push(date);
  }

  return dates;
}

async function upsertUser({ name, email }, role, password) {
  return prisma.user.upsert({
    where: { email },
    update: { name, role, password },
    create: { name, email, role, password },
  });
}

async function main() {
  const password = bcrypt.hashSync(DEMO_PASSWORD, 10);

  const student = await upsertUser(STUDENT, "STUDENT", password);
  const mentor = await upsertUser(MENTOR, "MENTOR", password);

  for (const dayOfWeek of WEEKDAYS) {
    await prisma.mentorAvailability.upsert({
      where: { mentorId_dayOfWeek: { mentorId: mentor.id, dayOfWeek } },
      update: { startHour: START_HOUR, endHour: END_HOUR },
      create: { mentorId: mentor.id, dayOfWeek, startHour: START_HOUR, endHour: END_HOUR },
    });
  }

  // Older test data can leave other days behind, so the demo mentor gets exactly these days.
  await prisma.mentorAvailability.deleteMany({
    where: { mentorId: mentor.id, dayOfWeek: { notIn: WEEKDAYS } },
  });

  // Running the seed again resets the demo student's interviews to a clean, current set.
  await prisma.interview.deleteMany({ where: { userId: student.id } });

  const yesterday = daysFromNow(-1, 8, 0);
  const lastWeek = daysFromNow(-7, 9, 0);
  const [firstDay, secondDay, thirdDay] = nextWorkdays(3);

  await prisma.interview.create({
    data: {
      ...COMPLETED_DEMO,
      date: lastWeek,
      status: "COMPLETED",
      completedAt: lastWeek,
      userId: student.id,
      mentorId: mentor.id,
    },
  });

  await prisma.interview.create({
    data: {
      topic: PAST_DEMO_TOPIC,
      date: yesterday,
      status: "ACCEPTED",
      userId: student.id,
      mentorId: mentor.id,
    },
  });

  await prisma.interview.create({
    data: {
      topic: UPCOMING_DEMO_TOPIC,
      date: firstDay,
      status: "ACCEPTED",
      meetingLink: MEETING_LINK,
      userId: student.id,
      mentorId: mentor.id,
    },
  });

  const pendingDates = [secondDay, thirdDay];

  for (const [index, topic] of PENDING_DEMO_TOPICS.entries()) {
    await prisma.interview.create({
      data: {
        topic,
        date: pendingDates[index],
        status: "PENDING",
        userId: student.id,
        mentorId: mentor.id,
      },
    });
  }

  console.log(`Seeded demo accounts: ${STUDENT.email}, ${MENTOR.email}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
