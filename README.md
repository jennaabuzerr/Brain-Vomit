# 🧠 Brain Vomit

A place to dump every thought crowding your brain — school, events, self care, chores — and let AI sort the chaos into something you can actually act on.

Type it all out, let AI make sense of it. Brain Vomit turns a messy, unfiltered brain dump into an organized, prioritized dashboard, with a countdown to every deadline and a bit of personality along the way.

## What it does

- **Accounts** — sign up or sign in (Clerk), and your brain is private: every task belongs to your account and no one else can see, edit, or delete it.
- **Brain Dump screen** — type everything on your mind into a thought bubble (or a full-width box on phones) and send it to your brain. AI reads the raw text and returns a structured task: name, category, priority, and deadline.
- **Home screen** — tasks are split into "Overdue," "Upcoming," and "Keep in Mind," each with a live countdown. Drag cards between sections or reorder them within a section; both are saved.
- **Clickable calendar** — dots mark deadline dates; click a date to filter the list to that day, click it again to clear.
- **Show/hide brain** — toggle between a clean brain graphic and your tasks scattered around it, color-coded by category and sized by priority.
- **Edit, declutter, clear** — edit or remove a single task, or clear everything in one click.
- **Category legend and brain color themes.**

## Screenshots

| | |
|---|---|
| **Sign in** — a private brain for every account<br><img src="docs/screenshots/landing.png" width="420"> | **Home** — countdowns, a clickable calendar, drag-and-drop sections<br><img src="docs/screenshots/home.png" width="420"> |
| **Brain** — tasks scattered around it, color-coded by category and sized by priority<br><img src="docs/screenshots/brain-scatter.png" width="420"> | **On your phone** — a full-width input and a collapsible calendar<br><img src="docs/screenshots/mobile-home.png" width="200"> <img src="docs/screenshots/mobile-dump.png" width="200"> |

*Screenshots use demo tasks.*

## Tech stack

- **Frontend:** React (Vite), custom CSS (no UI framework), `@dnd-kit` for drag-and-drop, Clerk for authentication
- **Backend:** Node.js + Express, Clerk token verification on every API route
- **Database:** PostgreSQL (hosted on Neon), every query filtered by user id
- **AI:** Anthropic Claude API, used to parse raw text into structured, categorized tasks
- **Hosting:** Vercel (frontend), Render (backend), Neon (database)

## Live demo

https://brain-vomit.vercel.app

## Getting started

```bash
# Backend
cd server
cp .env.example .env   # fill in your keys
npm install
node index.js

# Frontend (in a separate terminal)
cd client
cp .env.example .env.local   # fill in your Clerk publishable key
npm install
npm run dev
```

You'll need a free [Clerk](https://clerk.com) application (publishable + secret keys), an Anthropic API key, and a Postgres database (a free [Neon](https://neon.com) project works). Locally, put them in `server/.env` and `client/.env.local` (see the `.env.example` files).

In production: set `VITE_CLERK_PUBLISHABLE_KEY` and `VITE_API_URL` (your Render URL) on Vercel, and `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `ANTHROPIC_API_KEY`, and `DATABASE_URL` on Render. Render's free tier sleeps after 15 minutes idle, so the first request after a pause takes about a minute.

## On my use of AI

This project was built in two phases, and I want to be clear about which is which.

**v1 (core app).** I wrote the code myself while using Claude (Anthropic) as a tutor: it explained each concept before I wrote it, asked me comprehension questions, and pointed out bugs for me to fix rather than handing me corrected code. That covers the original task capture, AI categorization, home screen, countdowns, calendar, drag-and-drop between sections, and the deployment setup.

**v2 (accounts and polish).** I asked Claude to implement this round directly, and it wrote the code in my repo: Clerk authentication, per-user data isolation on the server, the mobile Brain Dump input, the clickable calendar, and saved task ordering. I directed the scope and priorities and reviewed the result. Claude also tested the server's per-user isolation with a stubbed login.

I'm noting the split because I'd rather be accurate than impressive: I wrote the v1 code myself, and v2 is code written by Claude at my direction.

## What I'd build next

- Weekly view for the calendar
- Always-on hosting (the free backend sleeps when idle)

---

Built by Jenna Abuzer as a portfolio project, 2026.
