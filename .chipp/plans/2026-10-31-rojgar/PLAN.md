---
title: Rojgar
status: draft
kind: new-app
created: 2026-10-31
prototype: prototype/index.html
---

## Overview
Rojgar is a hiring marketplace. A business owner posts a job, gets applicants, schedules interviews and hires. A job seeker builds a profile, finds jobs that fit their skills, applies and picks an interview time. A platform admin keeps the marketplace clean.

The one job it must do well: take a business from "I need someone" to "I hired someone" with as few steps as possible.

Three kinds of user:
- **Employer**: a business. Posts jobs, reviews applicants, schedules interviews, hires. Each business is one organization in the template, so teammates can be invited to help hire (existing invite flow).
- **Job seeker**: one person. Keeps a profile and resume, searches and applies, answers interview invites.
- **Admin**: Rojgar staff. Sees platform numbers, handles reports, pauses or removes jobs and accounts.

Assumptions (comment if wrong):
- Posting jobs and applying are free. No payments in this plan.
- Pay is shown in Indian rupees (₹), per hour, day or month. The app is in English.
- Interview scheduling is built into Rojgar: the employer offers up to 3 time slots, the seeker picks one, both get an email. No outside calendar is connected.
- A person picks "I want to hire" or "I want a job" once, at sign-up. One email is one kind of account.
- Admins are the emails listed in the `ROJGAR_ADMIN_EMAILS` setting.
- Open jobs are also public web pages (`/jobs`), so seekers can find them from Google before they sign up. Applying needs an account.

## Screens
Signed-in screens live in the app (`web/`, hash routes under `/app`), added in `web/src/recipe-routes.ts`. The sidebar shows employer items to employers, seeker items to seekers and the Admin item to admins (`visibleTo` on each nav item). Settings is the template's existing page.

### Welcome (choose your path)
`prototype/onboarding.html`. First screen after sign-up. Two large cards: "I want to hire" and "I want a job". Then a short form: employers enter business name, city and industry; seekers enter headline, city, skills and years of experience. Done goes to Hiring home (employer) or Find jobs (seeker).

### Hiring home (employer)
`prototype/index.html`. The employer's start page. Counters (open jobs, new applicants this week, interviews this week), a list of the business's jobs with applicant counts and status chips (open, paused, closed), "Upcoming interviews" (next 5), and a "Post a job" button. Each job row goes to Job applicants; "Post a job" goes to Post a job.

### Post a job (employer)
`prototype/post-job.html`. One form, also used to edit. Sections: Basics (title, category, description), Pay (min, max, per hour/day/month), Skills and experience (skill chips, minimum years), Job type and schedule (full time, part time, contract, daily wage, internship; shift, days, hours), Place (city, on site / remote / hybrid), Openings. Buttons: Save draft, Publish. Publish goes to Job applicants for that job.

### Job applicants (employer)
`prototype/applicants.html`. One job's hiring pipeline. Header with job title, status and actions (edit, pause, close). Tabs or columns by stage: Applied, Shortlisted, Interview, Hired, Rejected. Each applicant card shows name, headline, years, match % (skills overlap) and applied date. A "Suggested candidates" strip lists visible seekers with the best match who have not applied yet, with an "Invite to apply" button. The Rojgar AI Agent panel sits on the right to help pick and compare candidates. A card goes to Candidate.

### Candidate (employer)
`prototype/candidate.html`. One application. Seeker profile (headline, city, skills with the job's skills highlighted, experience, about), resume download, the cover note, and a status timeline. Actions: Shortlist, Reject, Mark hired, and "Schedule interview", which opens a modal to offer up to 3 slots with mode (in person, phone, video) and place or link. Back goes to Job applicants.

### Find jobs (seeker)
`prototype/find-jobs.html`. The seeker's start page. Search box, filters (city, category, job type, pay range, remote), and a list of job cards sorted by match: title, business, city, pay, job type, match % and "Applied" badge if already applied. The Rojgar AI Agent panel sits on the right to suggest jobs and explain matches. A card goes to Job detail.

### Job detail (seeker)
`prototype/job.html`. Full job: pay, type, schedule, place, skills (the seeker's matching skills highlighted), description, business card. "Apply" opens a modal with an optional cover note and the resume on file. "Report this job" sends a report to admins. After applying, goes to My applications.

### My applications (seeker)
`prototype/applications.html`. Every application with its stage chip. An application with an interview invite shows the offered slots; the seeker picks one or asks for other times. Withdraw is available until hired. Each row links to its Job detail.

### My profile (seeker)
`prototype/profile.html`. Edit headline, city, skills, years of experience, preferred job types, availability, about, and upload a resume (PDF). A switch: "Let employers find me" (shows the profile in Suggested candidates).

### Interviews (both)
`prototype/interviews.html`. An agenda list grouped by day: time, job, the other side's name, mode, place or link, status (waiting for a pick, confirmed, cancelled, done). Employers can reschedule, cancel or mark done; seekers can confirm or cancel. Rows link to Candidate (employer) or My applications (seeker).

### Admin
`prototype/admin.html`. Visible only to admins. Counters (businesses, seekers, open jobs, hires this month), a Reports queue (reported jobs and accounts with reason; actions: dismiss, pause job, remove job, suspend account), and searchable lists of jobs and accounts with their status.

### Public pages (not in the app)
- Home page at `/`: the Astro landing site (see ## Landing page).
- `/jobs` and `/jobs/<slug>`: server-rendered public job list and job pages, readable by search engines, with an "Apply on Rojgar" button that leads to sign-up and then the Job detail screen. Not drawn in the prototype; they use the landing site's look.

## Data model
Already in the template: `organizations` (one per business; a seeker also gets one at sign-up, unused), `users` (email, name, role inside the org), `invites`, `uploaded_files` (resumes and logos), `email_outbox`, `scheduled_jobs`, `events`.

New tables:
- **account_profiles**: user_id (FK users, unique), account_type (`employer` | `seeker`), status (`active` | `suspended`), created_at.
- **employer_profiles**: organization_id (FK organizations, unique), business_name, city, industry, about, logo_file_id (FK uploaded_files, nullable), created_at, updated_at.
- **seeker_profiles**: user_id (FK users, unique), headline, city, skills (text[]), experience_years, preferred_job_types (text[]), availability, about, resume_file_id (FK uploaded_files, nullable), discoverable (bool), created_at, updated_at.
- **jobs**: id, organization_id (FK), created_by (FK users), slug, title, category, description, skills (text[]), min_experience_years, job_type (`full_time` | `part_time` | `contract` | `daily_wage` | `internship`), schedule (text: shift, days, hours), pay_min, pay_max, pay_period (`hour` | `day` | `month`), city, work_mode (`on_site` | `remote` | `hybrid`), openings, status (`draft` | `open` | `paused` | `closed` | `removed`), published_at, created_at, updated_at.
- **applications**: id, job_id (FK jobs), seeker_user_id (FK users), cover_note, resume_file_id (snapshot), status (`applied` | `shortlisted` | `interview` | `hired` | `rejected` | `withdrawn`), source (`applied` | `invited`), created_at, updated_at. Unique (job_id, seeker_user_id).
- **application_events**: id, application_id (FK), from_status, to_status, actor_user_id, created_at. Feeds the Candidate timeline.
- **interviews**: id, application_id (FK), mode (`in_person` | `phone` | `video`), location_or_link, duration_minutes, status (`proposed` | `confirmed` | `cancelled` | `completed`), scheduled_at (set when confirmed), notes, created_by, created_at, updated_at.
- **interview_slots**: id, interview_id (FK), starts_at, chosen (bool).
- **reports**: id, target_type (`job` | `account`), target_id, reason, details, reporter_user_id, status (`open` | `dismissed` | `actioned`), resolved_by, resolved_at, created_at.

Access rules: open jobs are readable by everyone. An employer reads applications only for their own organization's jobs, and sees a seeker's profile and resume only when that seeker applied or is discoverable. A seeker reads only their own applications and interviews. Admin routes check `ROJGAR_ADMIN_EMAILS`.

## Features checklist
- [ ] Sign up and choose "I want to hire" or "I want a job"
- [ ] Employer sets up a business profile
- [ ] Employer posts a job with pay, skills, experience, job type and schedule
- [ ] Employer saves a draft, edits, pauses and closes a job
- [ ] Seeker builds a profile and uploads a PDF resume
- [ ] Seeker searches and filters jobs and sees a match % on each
- [ ] Seeker applies with a cover note
- [ ] Employer sees applicants by stage and moves them (shortlist, reject, hire)
- [ ] Employer sees suggested candidates and invites one to apply
- [ ] Employer offers up to 3 interview slots; seeker picks one
- [ ] Both see upcoming interviews on the Interviews page; reschedule and cancel work
- [ ] Emails go out for a new applicant, a stage change, an interview invite, a confirmed time and a reminder the day before
- [ ] Rojgar AI Agent suggests jobs to a seeker and candidates to an employer
- [ ] Anyone can report a job; admin handles the report and can pause or remove the job
- [ ] Admin sees platform counts and can suspend an account
- [ ] Open jobs show as public pages at /jobs that Google can read
- [ ] Teammates invited to a business can help hire

## Style
Waiting for the person's look.

## Landing page
**Headline:** Hire the right person for your business, fast

**Subhead:** Rojgar is a hiring app for small businesses and job seekers. Businesses post a job, see who fits, and book interviews in one place. Job seekers find work that matches their skills and apply in minutes.

**Features**
- **Post a job in minutes**: Add the pay, skills, experience, job type and shift, and your job is live.
- **See who fits first**: Every applicant shows a skills match, so the best people are at the top.
- **Interviews without phone tag**: Offer up to three times, the candidate picks one, and both get a reminder.
- **An AI helper for matching**: Ask Rojgar AI Agent which candidates fit a job, or which jobs fit you.
- **Jobs that match your skills**: Seekers see a match score on every job and filter by city, pay and type.
- **Track every application**: Both sides see where each application stands, from applied to hired.

**Who it is for**
- **Small business owners**: Shops, restaurants, clinics and offices that need to hire without a recruiter.
- **Job seekers**: People looking for full-time, part-time, daily wage or contract work near them.
- **Hiring teams**: A manager and a few teammates who share one list of applicants.

**How it works**
1. Sign up and choose to hire or to find a job.
2. Businesses post a job; seekers build a profile and apply.
3. Book an interview, meet, and mark the hire.

**Pricing:** None

**FAQ**
- **Is Rojgar right for my business?** It depends on how you hire. Rojgar fits businesses that hire a few people at a time and want one place to post, compare and interview. A large company with its own hiring system may need more.
- **What does a job post include?** The title, description, pay, required skills and experience, job type and schedule, and the city or remote option.
- **How do interviews work?** The business offers up to three time slots. The candidate picks one, and both get an email and a reminder the day before.
- **How does matching work?** Rojgar compares the skills a job asks for with the skills on a seeker's profile and shows the overlap as a match score. Rojgar AI Agent can explain a match.
- **Can my team help hire?** Yes. Invite teammates to your business, and they see the same jobs and applicants.

## Integrations & secrets
| Service | Why | Env var | Needed at step |
|---|---|---|---|
| Platform admins | Emails that can open the Admin screen | ROJGAR_ADMIN_EMAILS | 8 |

No outside tools are connected. Email uses the template's built-in sender.

## Modules
- inboundEmail: off. Rojgar does not read incoming email.
- import: off. Jobs and profiles are entered in forms, not spreadsheets.
- fileReview: off. Resumes go straight to the employers a seeker applies to; reports cover abuse.
- docs: off. The screens and the AI Agent explain the app; no help section needed.
- portal: off. Seekers have full accounts of their own, not a tokenized portal.
- api: off. No outside software needs to call Rojgar.
- mcp: off. Not needed for this app.

## Chipp agent
**Rojgar AI Agent** (already exists). Purpose: match jobs to seekers, and seekers to jobs.

**Instructions summary:** Warm, short, plain English. For a seeker, suggest open jobs that fit their profile and say why (shared skills, experience, city, pay). For an employer, suggest which applicants or discoverable seekers fit a job and why, and help write a clear job post. Use the app's tools for real jobs and profiles; never invent a job, a candidate or a pay figure. Never judge a person on age, gender, religion, caste or other personal traits; match on skills, experience, location and availability only. Never promise a hire or an interview. It cannot change application stages or send messages on its own; writes go through tools that ask the person first. The stray copy of the request in its current instructions is removed in step 1.

**Knowledge** (markdown under `chipp/knowledge/`):
- `how-rojgar-works.md`: account types, posting, applying, stages, interviews, reports.
- `writing-a-good-job-post.md`: what to put in title, pay, skills, schedule.
- `matching-guide.md`: how the match % is worked out and the fair-matching rules above.
- No public links.

**Where it appears:** an inline panel on Find jobs (seeker) and on Job applicants (employer). No floating widget.

**Page context keys:** `page` (find-jobs or job-applicants), `viewerType` (employer or seeker), `jobTitle`, `jobCategory`, `jobType`, `filterCity`, `filterSkills`. No names, emails or record ids.

**Agent tools** (in `src/services/agent-tools/`, scoped to the signed-in user): `search_open_jobs`, `get_my_seeker_profile`, `list_my_jobs` (employer), `rank_applicants_for_job` (employer, own jobs only), `suggest_candidates_for_job` (employer, discoverable seekers only).

## Build steps
1. **Screens on sample data.** Turn the prototype into the real app: every screen above in `web/src/routes/`, registered in `web/src/recipe-routes.ts`, with sidebar items per account type (`visibleTo`), on hard-coded realistic sample data. Point the app's home route to Hiring home or Find jobs by account type. Write `chipp/agent.json` (instructions, welcome, context keys) and the three knowledge documents, sync the agent, and place `<EmbeddedAgentPanel>` on Find jobs and Job applicants.
2. **Landing page:** build the public home page from the ## Landing page section, in the app's look, with a screenshot of the main screen.
3. **Accounts and profiles.** Migration for `account_profiles`, `employer_profiles`, `seeker_profiles`; services and routes; Welcome saves the choice and profile; My profile saves edits and the resume upload (`UploadField`). Welcome and My profile work on real data.
4. **Jobs.** Migration for `jobs`; post, edit, publish, pause, close; search and filters with the skills match %. Post a job, Hiring home's job list, Find jobs and Job detail work on real data. Register `search_open_jobs`, `get_my_seeker_profile`, `list_my_jobs`.
5. **Applications.** Migration for `applications` and `application_events`; apply, withdraw, stage changes, suggested candidates and invite to apply, resume access rules. Job applicants, Candidate, My applications and Hiring home's counters work on real data. Register `rank_applicants_for_job`, `suggest_candidates_for_job`.
6. **Interviews.** Migration for `interviews` and `interview_slots`; offer slots, pick, confirm, reschedule, cancel, mark done. The Schedule interview modal, My applications' slot picker, Interviews and Hiring home's upcoming list work on real data.
7. **Emails.** Register email kinds and send through the outbox: new applicant (to the business), stage change and interview invite (to the seeker), interview confirmed (both), reminder 24 hours before (scheduled with `sendAt`). Shown on the dev outbox and in the inboxes.
8. **Admin and reports.** Migration for `reports`; "Report this job" on Job detail; admin gate from `ROJGAR_ADMIN_EMAILS`; counts, reports queue, pause or remove job, suspend account (a suspended account cannot sign in or post). The Admin screen works on real data.
9. **Public job pages.** Server-rendered `/jobs` and `/jobs/<slug>` route modules (`src/services/storefront/jobs.routes.ts`) with titles, descriptions, Open Graph tags, JobPosting JSON-LD and sitemap entries; link them from the landing page; "Apply on Rojgar" leads to sign-up and back to Job detail.
