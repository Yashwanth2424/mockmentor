# MockMentor

[![CI](https://github.com/Yashwanth2424/mockmentor/actions/workflows/ci.yml/badge.svg)](https://github.com/Yashwanth2424/mockmentor/actions/workflows/ci.yml)

MockMentor is a web app where students can book mock interviews with mentors. I built it to practice full-stack development with Next.js, Prisma and PostgreSQL.

Live demo: https://mockmentor-flame.vercel.app. On the login page, click "Demo student" or "Demo mentor" to fill in a demo login, no sign-up needed (see [Demo accounts](#demo-accounts)).

The most interesting part: two people can never book the same slot, because the database blocks it, not only the code. This is explained in [How some things work](#how-some-things-work) and tested in CI.

## What it does

There are three roles: student, mentor and admin.

**Students can:**

- book an interview by choosing a topic, a date, a mentor and a time slot
- see their interviews and the status (pending, accepted, rejected, completed, cancelled)
- reschedule or cancel an interview
- join the interview with the meeting link the mentor adds
- read the mentor's feedback after the interview
- get a confirmation email when they book
- practice with AI: answer 7 interview questions and get feedback (optional, see [AI practice](#ai-practice))

**Mentors can:**

- set the hours they are available for each day of the week
- accept or reject booking requests
- mark an interview as completed and give feedback (rating, strengths, things to improve)

**Admins can:**

- see all users, change a user between student and mentor, or delete them. Only the super admin can make someone an admin or remove an admin.
- see all interviews with the student and the mentor, and cancel one if needed
- see simple counts of total, pending and completed interviews

## Screenshots

**Student dashboard**

![Student Dashboard](screenshots/student-dashboard.png)

**Booking an interview**

![Book Interview](screenshots/book-interview.png)

**My interviews**

![My Interviews](screenshots/my-interviews.png)

**Mentor dashboard**

![Mentor Dashboard](screenshots/mentor-dashboard.png)

**Admin dashboard**

![Admin Dashboard](screenshots/admin-dashboard.png)

**Phone view in dark mode**

<img src="screenshots/mobile-dark.png" alt="My Interviews on a phone in dark mode" width="300">

More: [landing page](screenshots/landing.png), [login page](screenshots/login.png), [signup page](screenshots/signup.png), [admin users panel](screenshots/admin-users-panel.png)

## Tech stack

- Next.js 16 (App Router) with React and plain CSS
- Next.js API routes for the backend
- PostgreSQL on Neon, with Prisma as the ORM
- Login with JWT stored in an HTTP-only cookie
- SWR for fetching data on the client
- Zod for validating request data
- Resend for sending emails
- Groq (free tier) or a local Ollama model for the optional AI practice
- Deployed on Vercel
- Docker and Docker Compose for an optional local run

## How some things work

**Roles and access.** `src/proxy.js` checks the login cookie and the role before a page or API route is opened. Each API route also checks the user again, so the API is protected even without the proxy. For admin routes the server also reads the user's current role from the database, so a removed admin loses access right away and not only when the login token expires.

**No double booking.** A mentor or a student should never have two active interviews at the same time. The API first checks for a conflict to show a clear error message. But two requests can arrive at the same moment and both pass that check, so the real protection is in the database: two partial unique indexes on `(mentorId, date)` and `(userId, date)`, only for interviews that are PENDING or ACCEPTED. If two bookings for the same slot come in together, PostgreSQL accepts the first one and rejects the second, and the API returns a 409 error. Cancelled or rejected interviews do not block the slot. This is tested in [`tests/api/booking.test.mjs`](tests/api/booking.test.mjs): two students book the same slot at the same moment, and the test expects exactly one 201 and one 409.

Note: Prisma 5 cannot describe partial indexes in `schema.prisma`, so they only exist in the migration file. If a future `prisma migrate dev` tries to drop them, remove those `DROP INDEX` lines from the new migration.

**Status changes.** The allowed changes are listed in one place, [`src/lib/interviewStatus.js`](src/lib/interviewStatus.js): for example, only a PENDING interview can be accepted or rejected, and only an ACCEPTED one can be completed. Each change is one database update with the expected status inside the `where`, so the status check and the write happen together. If a student cancels while the mentor rejects at the same moment, only the first request changes the row, and the second gets a 409 ("This interview was already changed"). This is tested in [`tests/api/status.test.mjs`](tests/api/status.test.mjs). A mentor can complete an interview only after its start time.

**Expired requests.** A request that is still PENDING after its start time is shown as Expired. This is worked out from the date, and the stored status stays PENDING, so no background job has to change it. A mentor cannot accept or reject an expired request (409), and the student can still reschedule or cancel it. The status check in the database update includes the date, so it also holds when the mentor clicks at the last moment. This is tested in [`tests/api/expired.test.mjs`](tests/api/expired.test.mjs).

**Meeting link.** The interview itself does not happen inside the app, there is no built-in video call. After a mentor accepts an interview, the mentor can paste a link to their own meeting room (Google Meet, Zoom and so on), and the student sees a "Join interview" button. The link must start with `https://`, it is checked on the server and again on the student page, and the button opens it in a new tab with `rel="noopener noreferrer"`. Only the mentor of that interview can change it, and only while it is ACCEPTED. If the student reschedules, the link is removed, because the new time may be with another mentor. This is tested in [`tests/api/meetingLink.test.mjs`](tests/api/meetingLink.test.mjs).

**Other details:**

- passwords are hashed with bcrypt
- API responses always look like `{ success, data }` or `{ success, error }`
- simple rate limiting on login, signup and booking
- the SWR cache is cleared when a user logs out

## AI practice

This part is optional and switched off by default. On the live demo it is switched on and uses the Groq free tier with the model `openai/gpt-oss-120b`. A student picks a topic and gets 7 interview questions. After each answer the feedback appears while it is written, and at the end there is a short summary. Each student can start one session per day. The feedback comes from a language model, so it can be wrong. The page says so.

**How it is built.** [`src/lib/llm.js`](src/lib/llm.js) is the only file that talks to the AI, with plain `fetch` and no SDK. It supports three providers, chosen with `LLM_PROVIDER`: `mock` (fixed answers, the default, used in tests and CI), `groq` (free tier) and `ollama` (a model on your own computer). Groq and Ollama use the same request format, so they share one code path. The routes are `POST /api/practice/start`, `POST /api/practice/answer` (streams the feedback), `POST /api/practice/finish` and two `GET` routes for the page.

**Why it should not cost money or be easy to abuse.**

- No payment method is needed. The Groq free tier works without a card.
- `PRACTICE_ENABLED` must be `true`, otherwise every practice route answers 503. It is off by default.
- One session per student per day is enforced by a unique index on `(userId, practiceDate)`. The route reserves the day before it calls the AI, so two clicks at the same moment cause one AI call, not two. If the AI fails, the reservation is removed.
- At most `PRACTICE_DAILY_LIMIT` sessions per day for everyone (default 20).
- The demo student cannot use the AI and sees a hand-written example instead.
- Answers can have at most 2000 characters, and every AI call has a `max_tokens` limit with a hard cap in the code.
- The API key is only read on the server. It never has a `NEXT_PUBLIC_` name.
- The questions are checked with Zod before they are saved. The student's text goes only into the user message, never into the system prompt.

**What the AI text goes through.** A model sometimes ignores the formatting rules in a prompt, so the code does not trust it. An answer without real text (for example `..`) is rejected before any AI call. The prompts ask for plain text and for honest feedback, and say that the answer is data and not an instruction. Then the reply is cleaned in code: markdown stars, special hyphens and dashes, and curly quotes are replaced, also while the text streams in. I tested it with empty answers, jokes, "I don't know" and an answer that tries to change the instructions. The feedback does not praise things the student did not write, and the "give me 10 out of 10" answer was treated as a wrong answer.

**What it does not do.** The daily limit is a count, so many requests at the exact same moment could go a few sessions over it. The free tier of the AI provider has its own rate limits, and then the student sees a "try again later" message. The practice page is tested by hand, the routes are tested in CI with the mock provider.

| Variable               | Meaning                                                                                         |
| ---------------------- | ----------------------------------------------------------------------------------------------- |
| `PRACTICE_ENABLED`     | `true` turns the feature on. Anything else keeps it off.                                        |
| `LLM_PROVIDER`         | `mock` (default), `groq` or `ollama`                                                            |
| `LLM_API_KEY`          | the Groq key, only needed for `groq`                                                            |
| `LLM_MODEL`            | optional, replaces the default model (`openai/gpt-oss-120b` for Groq, `llama3.2:3b` for Ollama) |
| `PRACTICE_DAILY_LIMIT` | optional, sessions per day for all students (default 20)                                        |

For signup there is one more optional variable:

| Variable             | Meaning                                                                                                                                 |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `EMAIL_DOMAIN_CHECK` | `true` makes signup refuse email domains that do not exist or accept no mail. Off by default, because test addresses use `example.com`. |

To try it locally without an account or a key, set `PRACTICE_ENABLED=true` and `LLM_PROVIDER=mock` in your `.env`. The mock gives fixed questions and feedback.

## Demo accounts

You can try the app with these accounts, or click the demo buttons on the login page:

| Role    | Email                         | Password |
| ------- | ----------------------------- | -------- |
| Student | yashwanth.student@example.com | 123456   |
| Mentor  | akshay.mentor@example.com     | 123456   |

Every time the seed runs it resets the demo data. The demo student gets a completed interview with feedback, an accepted interview from yesterday (so you can try "Complete" with the mentor account), an accepted upcoming interview with a meeting link (so you can try "Join interview"), and two upcoming pending requests for the demo mentor to accept or reject. The demo mentor works Monday to Friday, 9:00 to 17:00. The seed only touches the two demo accounts, but it deletes the demo student's current interviews, so run `npx prisma db seed` again whenever the demo data looks old.

The admin panel is not public. The admin features are listed above.

## Run it locally

You need Node.js 20.9 or newer and a PostgreSQL database (a free Neon account works). For emails you also need a Resend API key.

```bash
git clone https://github.com/Yashwanth2424/mockmentor.git
cd mockmentor
npm install

# copy the example env file and fill in your values
cp .env.example .env

# create the tables
npx prisma migrate deploy

# create the demo accounts and two demo interviews
npx prisma db seed

npm run dev
```

Then open http://localhost:3000.

To run the unit tests and the linter:

```bash
npm test
npm run lint
```

The API tests in `tests/api/` call the running app with real HTTP requests. They create test users, so run them against a test database, not production. They sign up more users per minute than the normal limit allows, so set `RATE_LIMIT_MULTIPLIER=100` in your `.env` first (CI does the same):

```bash
npm run build && npm start   # in one terminal
npm run test:api             # in another terminal
```

GitHub Actions runs everything on every push to `main` and on every pull request into `main` (see `.github/workflows/ci.yml`): format check, lint, unit tests, then it starts a PostgreSQL 16 database, runs the migrations and the seed, builds and starts the app, and runs the API tests against it.

The API tests check:

- double booking: two bookings for the same slot at the same moment give one 201 and one 409
- a cancelled slot can be booked again
- access control: no login gives 401, a student on an admin route gets 403, and a student cannot read another student's interview
- validation: a topic that is too short gives 400 with a clear message
- status changes: a student cancel and a mentor reject sent at the same moment give one 200 and one 409, and the final status matches the request that won
- a mentor cannot complete an interview before it has started (400)
- no `password` field in the interview and mentor responses
- expired requests: a mentor cannot accept or reject a request whose time has passed (409), and the student can reschedule it
- meeting link: only `https://` links are accepted, only the mentor of that interview can save one, only while it is ACCEPTED, an empty value removes it, and rescheduling removes it
- signup: two signups with the same email at the same moment give one 201 and one 400, and broken JSON gives 400, not 500
- AI practice (with the mock provider): a student answers all questions and gets a summary, one session per day, two starts at the same moment give one 201 and one 409, the demo student and mentors are blocked, and nobody can read another student's session

The pages themselves are checked by hand. Before a release I click through this list with the demo accounts:

1. Student: book an interview, then try to book the same mentor and time again (expect an error).
2. Student: reschedule the interview to another slot, then cancel it.
3. Student: book again. Mentor: accept it.
4. Mentor: try to complete a future interview (expect an error), then complete the past demo interview with feedback.
5. Student: open the completed interview and see the rating and feedback.
6. Mentor: change the weekly availability and check that the Book page shows the new slots.
7. Admin: filter interviews by status, cancel an interview, and change a user's role.
8. Log out and open `/dashboard` (expect the login page).
9. Student with your own account (`PRACTICE_ENABLED=true`, `LLM_PROVIDER=mock`): open AI Practice, answer all questions, read the summary, refresh in the middle of a session (expect to continue where you stopped), and open an old session under "Your sessions". The demo student sees the example instead.
10. Mentor: open an accepted interview and save a meeting link (try `http://x.com` and expect an error). Student: open the interview and click "Join interview" (expect a new tab). Mentor: empty the field and save, then check that the student sees the "no link yet" text.
11. Demo mentor: accept one of the two pending requests and reject the other, then check the statuses in the demo student's list. Reload the list and check that upcoming interviews come first.

The `.env` file needs these values:

```env
DATABASE_URL=your_postgresql_connection_string
JWT_SECRET=a_random_string_of_at_least_32_characters
RESEND_API_KEY=your_resend_api_key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

For the optional AI practice, see the variables in [AI practice](#ai-practice).

## Run with Docker

If you have Docker installed, you do not need your own database, a Neon account or an `.env` file:

```bash
docker compose up --build
```

This starts a PostgreSQL 16 container and the app. The app container creates the tables, adds the demo accounts and then starts on http://localhost:3000. Log in with one of the [demo accounts](#demo-accounts). The AI practice uses the mock provider.

The values in `docker-compose.yml` are placeholders for local use only. The production site still runs on Vercel and Neon.

Stop it with Ctrl+C. The database data stays in a Docker volume, so the next `docker compose up` continues with the same data. To start again with an empty database, run `docker compose down -v`.

The `Dockerfile` can also be used alone to build the image with `docker build -t mockmentor .`. The build ran out of memory with 2 GB for Docker and worked with 6 GB, because `next build` starts many workers at once.

## Project structure

```
src/
├── app/
│   ├── api/          # API routes
│   ├── dashboard/    # student pages
│   ├── mentor/       # mentor page
│   ├── admin/        # admin pages
│   ├── login/
│   └── signup/
├── components/       # header, sidebar, status badge, skeleton loaders, slow load note, theme toggle
├── lib/
│   ├── prisma.js      # Prisma client
│   ├── auth.js        # password hashing and login checks
│   ├── adminAuth.js   # admin check
│   ├── jwt.js         # create and verify tokens
│   ├── validators.js  # Zod schemas
│   ├── time.js        # Berlin time helpers and date format
│   ├── format.js      # title case, HTML escaping and the https link check
│   ├── emailDomain.js # checks that an email domain can receive mail
│   ├── storage.js     # reads and saves browser settings, with a fallback if storage is blocked
│   ├── fetcher.js     # shared data loader for SWR
│   ├── slots.js       # free time slots for booking and rescheduling
│   ├── sortInterviews.js # upcoming interviews first, then past ones
│   ├── interviewStatus.js       # allowed status changes, labels and the expired check
│   ├── changeInterviewStatus.js # safe status update used by the API
│   ├── emailTemplates.js        # booking email
│   ├── llm.js         # the only file that talks to the AI (mock, Groq, Ollama)
│   ├── practice.js    # prompts and checks for AI practice
│   ├── practiceApi.js # shared error answers of the practice routes
│   ├── practiceData.js    # loads one practice session
│   ├── practiceExample.js # fixed example shown to the demo student
│   ├── demo.js        # the demo student's email
│   ├── apiResponse.js # helpers for API responses
│   ├── rateLimit.js   # rate limiting
│   ├── env.js         # checks the environment variables
│   └── email.js       # sending emails with Resend
└── proxy.js           # checks login and role before a route is opened
tests/                 # unit tests (Node's built-in test runner)
tests/api/             # API tests against the running app
```

## What I learned

- A check in the code is not enough to stop double bookings. Two requests can pass the check at the same time, so I added unique indexes in the database. An automated test sends two bookings at the same moment and checks that only one gets through.
- How Prisma migrations work, and why I test a migration on a copy of the database (a Neon branch) before running it on production.
- How login with JWT and HTTP-only cookies works, and why the API routes check the user again and do not only trust the proxy.
- To only send the data the page needs. At first some API responses included the password hash of users, and I changed them to return only id, name and email.
- My validation code used `error.errors`, which does not exist in Zod 4 (it is called `error.issues`). Because of that, every wrong input returned a server error instead of a clear message. Now I also test what happens with wrong input, not only with correct input.
- Time zones are tricky. The server runs in UTC but the app uses German time, and Germany changes between summer and winter time. I wrote small tests with Node's built-in test runner (`node:test`) to check the conversion, also on the days the clocks change.
- AI models get retired. Groq shut down the Llama model I first chose, so a real request would have failed. Now I read the current model list before I pick a default, and the model name can be changed with `LLM_MODEL` without a code change.
- Run a database migration on production before the code that needs it goes live. I merged code that read a new column before the production database had it, so for a while the interview pages on the live site could have failed. The migration only adds an empty column, so it was safe to fix afterwards, but next time I run it first.
- Check which Vercel project owns the live domain before changing its settings. I had two projects for the same repository and first changed the wrong one.
- How Docker works: the `Dockerfile` copies the package files before the code so the slow install is cached, `.dockerignore` keeps `.env` out of the image, and inside Docker Compose the app reaches the database by its service name `db`, because `localhost` is the container itself.
- A prompt that says "no markdown" is not a guarantee. The first version of the AI practice invented praise for empty answers and printed `**` in the summary. I fixed it in three layers: block junk before the AI call, a stricter prompt, and a text cleaner in my own code.

## Known limitations

- The rate limiter keeps its counts in memory. On Vercel every server instance has its own memory, so the limit is not reliable there. A shared store like Redis would fix this.
- All times use German time (Europe/Berlin). There is no timezone setting per user yet.
- Emails are sent with Resend's test sender, so they only reach the email address of the Resend account.
- The API has automated tests for the main rules, but the pages (the React UI) are still tested by hand.
- Emails are not verified. The server can check that the domain of an email address accepts mail (switch `EMAIL_DOMAIN_CHECK=true`), but it cannot know that the person owns the address. A verification link needs an email sender that can reach any address, and Resend's test sender cannot.
- The AI feedback comes from a language model and can be wrong, out of date or too general. In my tests it once suggested Flash as a fallback for video. On the free tier the provider can refuse requests when many people use it, and the app then asks the student to try again later.
- The database is on Neon's free plan, which goes to sleep after a few minutes without use. The first request after that can take a few seconds, and Prisma prints a "connection closed" message in the console before it reconnects.

## Next steps

- [ ] Move the project to TypeScript
- [ ] Add tests for the pages
- [ ] Let students rate their mentors
- [ ] Add a calendar view for interviews

## How I worked with AI

I used Claude Code while building this project. I split the work into small tasks, read every change and tested it before it went in. The tests in CI check the important cases, for example two bookings for the same slot at the same moment.

I also test what an AI writes inside the app. The first version of the AI practice praised empty answers and printed `**` in the summary, although the prompt said not to use markdown. I noticed it because I tested with bad input on purpose: empty answers, one-word answers and nonsense. Now junk answers are blocked before the AI call, the prompt is stricter, and my own code cleans the text.

## Author

Thalka Yashwanth, M.Sc. Web Engineering student at TU Chemnitz, Germany

- LinkedIn: https://www.linkedin.com/in/thalka-yashwanth
- Portfolio: https://yashwanth2424.github.io/My-Portfolio/
