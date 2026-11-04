---
title: Rojgar
status: approved
kind: new-app
created: 2026-10-31
prototype: prototype/index.html
approvedAt: 2026-10-31T09:35:45.910Z
approvedBy: Aditya Patel
---

## Overview
Rojgar is a job portal in the style of Naukri, with a warm neighborhood feel. A business posts a job, searches the profile database, gets applicants, chats, schedules interviews and hires. A job seeker builds a full profile, searches and filters jobs, saves jobs, sets job alerts, applies, chats with employers and picks an interview time. Companies have public pages with ratings and reviews. A platform admin keeps the marketplace clean.

The one job it must do well: take a business from "I need someone" to "I hired someone", and a seeker from "I need work" to "I start Monday", in as few steps as possible.

Three kinds of user:
- **Employer**: a business. Posts jobs, searches candidates, reviews applicants, chats, schedules interviews, hires. Each business is one organization in the template, so teammates can be invited to help hire (existing invite flow).
- **Job seeker**: one person. Keeps a profile and resume, searches jobs, saves jobs, sets alerts, applies, chats, answers interview invites.
- **Admin**: Rojgar staff. Sees platform numbers, handles reports, removes reviews, pauses or removes jobs and accounts.

About Naukri: the Naukri home page would not load for me, so this plan uses what I know of Naukri's public features. It copies the kinds of features, never Naukri's name, logo, words or design. The look stays the "Warm & local" look you picked. Tell me if a Naukri feature is missing.

Assumptions (comment if wrong):
- Posting jobs, applying and searching are free. Naukri's paid plans (resume boost, priority applicant, paid database access, extra job posts) are not in this plan. They can come later through Chipp Payments.
- Pay is shown in Indian rupees (₹), per hour, day or month. The app is in English.
- Interview scheduling is built in: the employer offers up to 3 time slots, the seeker picks one, both get an email. No outside calendar is connected.
- A person picks "I want to hire" or "I want a job" once, at sign-up. One email is one kind of account.
- Admins are the emails listed in the `ROJGAR_ADMIN_EMAILS` setting.
- Open jobs and company pages are public web pages, so seekers find them from Google before they sign up. Applying, saving and chatting need an account.
- Company ratings, reviews and salary insights start empty. They fill up from real use. Nothing is invented. Salary insights come only from pay on jobs posted on Rojgar, and show only when there are at least 5 jobs for a role and city.
- Only seekers who applied to the same company can review it. Reviews are anonymous to the public and visible to admins.
- Chat between a seeker and an employer opens only after the employer messages first or after an application. This stops spam to seekers.
- The "Who viewed my profile" list shows the business name only, not the individual recruiter.

## Screens
Signed-in screens live in the app (`web/`, hash routes under `/app`), added in `web/src/recipe-routes.ts`. The sidebar shows employer items to employers, seeker items to seekers and the Admin item to admins (`visibleTo` on each nav item). A bell in the top bar opens notifications. Settings is the template's existing page.

### Welcome (choose your path)
`prototype/onboarding.html`. First screen after sign-up. Two large cards: "I want to hire" and "I want a job". Then a short form: employers enter business name, city and industry; seekers enter headline, city, skills, years of experience and upload a resume (the resume fills in the profile where it can). Done goes to Hiring home (employer) or Find jobs (seeker).

### Find jobs (seeker)
`prototype/find-jobs.html`. The seeker's start page, as in Naukri. A big search bar: keyword (title, skill or company), city, and experience (years). A left filter column: freshness, job type, work mode, pay range, role category, education, industry, company type, and "Walk-in only". Tabs: "Recommended" (sorted by match), "All jobs", "Saved". Job cards show title, business, rating, city, pay, job type, skills, posted date, match %, and a save (bookmark) icon. "Create job alert for this search" button. The Rojgar AI Agent panel sits in a right column that drops below on small screens. A card goes to Job detail.

### Job detail (seeker)
`prototype/job.html`. Full job: pay, type, schedule, place, experience, education, role category, benefits, skills (the seeker's matching skills highlighted), description, openings, number of applicants, walk-in date and venue when it is a walk-in job. Buttons: Apply, Save, Share, "Report this job". Apply opens a modal with the resume on file, an optional cover note and the employer's screening questions (Naukri's recruiter questions). Side column: business card with rating (links to Company page) and "Similar jobs".

### Company page (public and in app)
`prototype/company.html`. Business name, logo, rating, size, industry, city, website, about, photos of the place (optional), open jobs, and reviews. Seekers who applied there can write a review (rating 1 to 5, pros, cons) and "Follow" a company to get its new jobs in notifications. Employers edit this page from Business profile.

### Saved & alerts (seeker)
`prototype/saved.html`. Two tabs. Saved jobs (list with remove and Apply). Job alerts: each alert is a saved search (keywords, city, experience, job type, pay) with how often to email (daily, weekly, off), pause and delete. New alerts are made from Find jobs.

### My applications (seeker)
`prototype/applications.html`. Every application with a status chip as in Naukri: Applied, Viewed by employer, Shortlisted, Interview, Hired, Not selected, Withdrawn. An application with an interview invite shows the offered slots; the seeker picks one or asks for other times. Withdraw is available until hired. Each row links to its Job detail and to chat.

### My profile (seeker)
`prototype/profile.html`. A profile like Naukri's, with a Profile strength meter (percent, with "add X to reach 100%" tips). Sections: Resume (upload, replace, download), Headline, Key skills, Employment (company, title, dates, what I did), Education, Career profile (preferred job type, city, role category, expected pay, availability), Personal details, About. A switch "Let employers find me". A card "Who viewed your profile" (business names and dates, last 30 days). Resume builder: a "Make a resume PDF from my profile" button that prints a clean one-page resume.

### Salary insights
`prototype/salaries.html` (seeker view) and `prototype/salaries-employer.html` (employer view). Search a role and a city. Shows pay range, middle value and number of jobs behind it (from Rojgar jobs only), by experience band. Shows "not enough jobs yet" under 5 jobs. Open to seekers and employers.

### Messages (both)
`prototype/messages.html` (seeker view) and `prototype/messages-employer.html` (employer view). Chat like Naukri's recruiter chat. Left: conversation list (person or business, job title, last message). Right: the thread with a text box. Employers can start a chat from Candidate or Find candidates; seekers can reply, or write after applying. Block and report buttons in each thread.

### Interviews (both)
`prototype/interviews.html` (employer view) and `prototype/interviews-seeker.html` (seeker view). An agenda list grouped by day: time, job, the other side's name, mode (in person, phone, video), place or link, status (waiting for a pick, confirmed, cancelled, done). Employers can reschedule, cancel or mark done; seekers can confirm or cancel.

### Hiring home (employer)
`prototype/index.html`. The employer's start page. Counters (open jobs, new applicants this week, interviews this week, hires this month), a list of the business's jobs with applicant counts and status chips (open, paused, closed, draft), "Upcoming interviews" (next 3) and a "Find candidates" shortcut. "Post a job" button.

### Post a job (employer)
`prototype/post-job.html`. One form, also used to edit, with a live preview. Sections: Basics (title, role category, description), Pay (min, max, per hour/day/month), Skills and experience (skill chips, minimum years, education), Job type and schedule (full time, part time, contract, daily wage, internship, walk-in; shift, days, hours), Place (city, on site / remote / hybrid), Openings, Benefits (chips), Screening questions (up to 5; yes/no, short text or choice; each can be required), and for walk-in jobs: date, time and venue. Buttons: Save draft, Publish.

### Job applicants (employer)
`prototype/applicants.html`. One job's hiring pipeline. Header with job title, status and actions (edit, pause, close). Board columns: Applied, Shortlisted, Interview, Hired (Rejected and Withdrawn hidden behind a link). Filter bar: match %, experience, city, expected pay, answered-screening-questions. Each card shows name, headline, years, match % and applied date. A "Suggested candidates" strip lists discoverable seekers with the best match who have not applied, with "Invite to apply". The Rojgar AI Agent panel sits on the right. Bulk actions: shortlist or reject several at once.

### Candidate (employer)
`prototype/candidate.html`. One application. Seeker profile (headline, city, skills with the job's skills highlighted, employment, education, career profile, about), resume download, cover note, screening answers, and a status timeline. Actions: Shortlist, Reject, Mark hired, Message, Save to folder, and "Schedule interview", which opens a modal to offer up to 3 slots with mode and place or link.

### Find candidates (employer)
`prototype/candidates.html`. Naukri's resume database, free. Search by keyword or skill, with filters: city, experience, expected pay, job type wanted, education, role category, notice and availability. Only seekers with "Let employers find me" on appear. Cards show name, headline, skills, experience, city, match % against a chosen job, and last active. Actions: View profile, Message, Invite to apply (pick a job), Save to folder. "Save this search" keeps the filters. Side panel: saved searches and candidate folders. Each profile view is recorded for the seeker's "Who viewed your profile". Each employer can message at most 30 new seekers a day.

### Business profile (employer)
`prototype/company-edit.html`. Edit the company page: logo, about, size, founded, website, address, photos, benefits. Preview link opens Company page. Reviews of the business are read-only here, with "Report review".

### Admin
`prototype/admin.html`. Visible only to admins. Counters (businesses, seekers, open jobs, applications, hires this month), a Reports queue (reported jobs, accounts and reviews with reason; actions: dismiss, pause job, remove job, remove review, suspend account), and searchable lists of jobs and accounts with their status.

### Public pages (not in the app)
- Home page at `/`: the Astro landing site (see ## Landing page).
- `/jobs`, `/jobs/<slug>`, `/companies/<slug>`: server-rendered public job list, job pages and company pages, readable by search engines, with an "Apply on Rojgar" button that leads to sign-up and then to Job detail. Not drawn in the prototype; they use the landing site's look.

## Data model
Already in the template: `organizations` (one per business; a seeker also gets one at sign-up, unused), `users` (email, name, role inside the org), `invites`, `uploaded_files` (resumes, logos, photos), `email_outbox`, `scheduled_jobs`, `events`.

New tables:
- **account_profiles**: user_id (FK users, unique), account_type (`employer` | `seeker`), status (`active` | `suspended`), created_at.
- **employer_profiles** (the company page): organization_id (FK, unique), business_name, slug, city, industry, size_band, founded_year, website, about, address, logo_file_id, benefits (text[]), created_at, updated_at.
- **company_photos**: id, organization_id, file_id, sort_order.
- **company_reviews**: id, organization_id, reviewer_user_id, rating (1 to 5), pros, cons, status (`visible` | `removed`), created_at. Unique (organization_id, reviewer_user_id). Allowed only if the reviewer has an application to that business.
- **company_follows**: user_id, organization_id, created_at.
- **seeker_profiles**: user_id (FK, unique), headline, city, skills (text[]), experience_years, preferred_job_types (text[]), preferred_role_category, preferred_city, expected_pay, expected_pay_period, availability, education_level, about, resume_file_id, discoverable (bool), created_at, updated_at.
- **seeker_experiences**: id, user_id, company_name, title, start_date, end_date (null = current), description.
- **seeker_educations**: id, user_id, level, course, institute, year.
- **jobs**: id, organization_id, created_by, slug, title, role_category, description, skills (text[]), min_experience_years, education_required, job_type (`full_time` | `part_time` | `contract` | `daily_wage` | `internship` | `walk_in`), schedule, pay_min, pay_max, pay_period, city, work_mode, openings, benefits (text[]), walk_in_at, walk_in_venue, status (`draft` | `open` | `paused` | `closed` | `removed`), published_at, created_at, updated_at. A search index on title, skills, city.
- **job_questions**: id, job_id, position, question, kind (`yes_no` | `text` | `choice`), choices (text[]), required.
- **applications**: id, job_id, seeker_user_id, cover_note, resume_file_id (snapshot), status (`applied` | `viewed` | `shortlisted` | `interview` | `hired` | `rejected` | `withdrawn`), source (`applied` | `invited`), created_at, updated_at. Unique (job_id, seeker_user_id).
- **application_answers**: id, application_id, question_id, answer.
- **application_events**: id, application_id, from_status, to_status, actor_user_id, created_at.
- **interviews**: id, application_id, mode, location_or_link, duration_minutes, status (`proposed` | `confirmed` | `cancelled` | `completed`), scheduled_at, notes, created_by, created_at, updated_at.
- **interview_slots**: id, interview_id, starts_at, chosen.
- **saved_jobs**: user_id, job_id, created_at.
- **job_alerts**: id, user_id, name, filters (jsonb), frequency (`daily` | `weekly` | `off`), last_sent_at, created_at.
- **profile_views**: id, seeker_user_id, viewer_organization_id, created_at (one per business per day).
- **candidate_folders**: id, organization_id, name; **folder_candidates**: folder_id, seeker_user_id, note.
- **saved_candidate_searches**: id, organization_id, name, filters (jsonb).
- **conversations**: id, organization_id, seeker_user_id, job_id (nullable), created_by_side (`employer` | `seeker`), blocked_by (nullable), created_at. Unique (organization_id, seeker_user_id).
- **messages**: id, conversation_id, sender_user_id, body, read_at, created_at.
- **notifications**: id, user_id, kind, title, body, link, read_at, created_at.
- **reports**: id, target_type (`job` | `account` | `review` | `message`), target_id, reason, details, reporter_user_id, status, resolved_by, resolved_at, created_at.

Computed, not stored: match % (skills overlap, with experience and city as small bonuses), profile strength %, salary insights (aggregate over `jobs`), company rating (average of visible reviews).

Access rules: open jobs and company pages are readable by everyone. An employer reads a seeker's full profile and resume only when that seeker applied or is discoverable. A seeker reads only their own applications, interviews, saved items and alerts. A review can be written only by a seeker with an application to that business. Reviews never show the reviewer's name. Admin routes check `ROJGAR_ADMIN_EMAILS`. Every query is scoped by the session user's organization or user id.

## Features checklist
Seeker
- [ ] Sign up, choose "I want a job", upload a resume to start a profile
- [ ] Build a full profile: skills, employment, education, career profile, about
- [ ] See a profile strength meter with tips
- [ ] Make a one-page resume PDF from the profile
- [ ] Search jobs by keyword, city and experience, with filters
- [ ] See a match % on every job and a "Recommended" tab
- [ ] Save jobs and see them under Saved
- [ ] Create, pause and delete job alerts; get alert emails
- [ ] Apply with a cover note and answers to screening questions
- [ ] Track applications by status, including "Viewed by employer"
- [ ] Withdraw an application
- [ ] See who viewed my profile
- [ ] Switch "Let employers find me" on or off
- [ ] Follow a company and get its new jobs in notifications
- [ ] Review a company I applied to
- [ ] See salary insights for a role and city
- [ ] Find walk-in jobs with date and venue
- [ ] Chat with employers; block and report
- [ ] Pick an interview time; confirm or cancel
- [ ] See notifications in a bell and by email

Employer
- [ ] Set up a business profile and a public company page with photos
- [ ] Post a job with pay, skills, experience, education, type, schedule, benefits, openings
- [ ] Add up to 5 screening questions to a job
- [ ] Post a walk-in job with date, time and venue
- [ ] Save a draft, edit, pause, close a job
- [ ] See applicants by stage, filter them and act on several at once
- [ ] See suggested candidates and invite one to apply
- [ ] Search the profile database of discoverable seekers with filters
- [ ] Save a search; keep candidates in folders
- [ ] Message seekers; see replies
- [ ] Offer up to 3 interview slots; reschedule, cancel, mark done
- [ ] Mark a hire
- [ ] Invite teammates to help hire
- [ ] Get emails for new applicants, replies and confirmed interviews

Platform
- [ ] Rojgar AI Agent suggests jobs to seekers and candidates to employers
- [ ] Anyone can report a job, review, message or account; admin acts on it
- [ ] Admin sees platform counts and can suspend an account
- [ ] Open jobs and company pages are public pages that Google can read

## Style
"Warm & local": friendly and approachable, like a neighborhood job board people trust. All values come from `web/src/design/design.json`.

- **Colors:** primary #d9731a (saffron orange: main buttons, active nav, links), accent #15803d (green: match %, "Hired", confirmed interviews, success), background #fdf7ef (warm cream page), surface #ffffff (cards, sidebar, forms), text #2b2117 (warm dark brown). Tints of these (light orange and light green washes, soft brown lines) mark chips and highlighted skills.
- **Type:** headings in Poppins (600), body in Nunito (400, 600 for labels). Short, plain, friendly words.
- **Shape:** large corners (lg: 10px small, 14px medium, 20px cards, 12px buttons and fields), soft shadows, 1px warm lines.
- **Layout:** left sidebar with the Rojgar mark and items for the account type; a cream content area with white cards. Lists are cards, not dense tables, so they read well on a phone. On Find jobs, Job applicants and Find candidates, the Rojgar AI Agent panel or the filters sit in a side column that drops below the content on small screens. Naukri's layout ideas (big search bar, filter column, recommended tab, profile strength meter, company pages) are used, in this look.
- **Tone:** warm and direct, like a helpful shopkeeper. "Find work near you", "Who fits best", never corporate jargon.

## Landing page
**Headline:** Find work or find people, close to home

**Subhead:** Rojgar is a job portal for small businesses and job seekers. Seekers search jobs, set alerts and apply in minutes. Businesses post a job, search profiles, chat and book interviews in one place.

**Features**
- **Search jobs your way**: Search by skill, city and experience, and filter by pay, job type and walk-in dates.
- **A match score on every job**: See how well your skills fit before you apply.
- **Job alerts and saved jobs**: Save jobs for later and get an email when a new job fits your search.
- **A profile that gets you found**: Add your skills, work history and resume, and let businesses find you.
- **Search candidates, free**: Search profiles by skill, city and experience, and message people who fit.
- **Interviews without phone tag**: Offer up to three times, the candidate picks one, and both get a reminder.
- **Company pages and reviews**: Read what people say about a business before you apply.
- **An AI helper for matching**: Ask Rojgar AI Agent which jobs fit you, or which candidates fit a job.

**Who it is for**
- **Small business owners**: Shops, restaurants, clinics and offices that need to hire without a recruiter.
- **Job seekers**: People looking for full-time, part-time, daily wage, walk-in or contract work near them.
- **Hiring teams**: A manager and a few teammates who share one list of applicants.

**How it works**
1. Sign up and choose to hire or to find a job.
2. Seekers build a profile and apply; businesses post jobs and search profiles.
3. Chat, book an interview, meet, and mark the hire.

**Pricing:** None

**FAQ**
- **Is Rojgar right for my business?** It depends on how you hire. Rojgar fits businesses that hire a few people at a time and want one place to post, search, compare and interview. A large company with its own hiring system may need more.
- **Is Rojgar free?** Yes. Searching, posting jobs, applying and chatting cost nothing as of October 2026.
- **What does a job post include?** The title, description, pay, required skills and experience, education, job type and schedule, benefits, the city or remote option, and optional screening questions.
- **How do interviews work?** The business offers up to three time slots. The candidate picks one, and both get an email and a reminder the day before.
- **How does matching work?** Rojgar compares the skills a job asks for with the skills on a seeker's profile and shows the overlap as a match score. Rojgar AI Agent can explain a match.
- **Who can see my profile?** Only businesses you applied to, and businesses searching profiles if you turn on "Let employers find me". You can turn it off any time.
- **Can my team help hire?** Yes. Invite teammates to your business, and they see the same jobs and applicants.

## Integrations & secrets
| Service | Why | Env var | Needed at step |
|---|---|---|---|
| Platform admins | Emails that can open the Admin screen | ROJGAR_ADMIN_EMAILS | 11 |

No outside tools are connected. Email uses the template's built-in sender. Resume text for the profile starter uses the LLM proxy, so no key is needed.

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

**Instructions summary:** Warm, short, plain English. For a seeker, suggest open jobs that fit their profile and say why (shared skills, experience, city, pay), and tell them what to add to the profile to match more jobs. For an employer, suggest which applicants or discoverable seekers fit a job and why, and help write a clear job post and screening questions. Use the app's tools for real jobs and profiles; never invent a job, a candidate, a review, a salary or a pay figure. Never judge a person on age, gender, religion, caste or other personal traits; match on skills, experience, location and availability only. Never promise a hire or an interview. Writes (save a job, create an alert) go through tools that ask the person first. It cannot change application stages or send messages on its own. The stray copy of the request in its current instructions is removed in step 1.

**Knowledge** (markdown under `chipp/knowledge/`):
- `how-rojgar-works.md`: account types, search, saving, alerts, applying, stages, chat, interviews, reviews, reports.
- `writing-a-good-job-post.md`: what to put in title, pay, skills, schedule, screening questions.
- `building-a-strong-profile.md`: what each profile section does and how profile strength is worked out.
- `matching-guide.md`: how the match % is worked out and the fair-matching rules above.
- No public links.

**Where it appears:** an inline panel on Find jobs (seeker), Job applicants and Find candidates (employer). No floating widget.

**Page context keys:** `page` (find-jobs, job-applicants or find-candidates), `viewerType` (employer or seeker), `jobTitle`, `jobCategory`, `jobType`, `filterCity`, `filterSkills`. No names, emails or record ids.

**Agent tools** (in `src/services/agent-tools/`, scoped to the signed-in user): `search_open_jobs`, `get_my_seeker_profile`, `profile_gaps` (what to add to reach more matches), `save_job` (write), `create_job_alert` (write), `list_my_jobs` (employer), `rank_applicants_for_job` (employer, own jobs only), `suggest_candidates_for_job` (employer, discoverable seekers only).

## Build steps
1. **Screens on sample data.** Turn the prototype into the real app: every screen above in `web/src/routes/`, registered in `web/src/recipe-routes.ts`, with sidebar items per account type (`visibleTo`) and the notifications bell, on hard-coded realistic sample data. Point the app's home route to Hiring home or Find jobs by account type. Write `chipp/agent.json` (instructions, welcome, context keys) and the four knowledge documents, sync the agent, and place `<EmbeddedAgentPanel>` on Find jobs, Job applicants and Find candidates.
2. **Landing page:** build the public home page from the ## Landing page section, in the app's look, with a screenshot of the main screen.
3. **Accounts, profiles and companies.** Migration for `account_profiles`, `employer_profiles`, `company_photos`, `seeker_profiles`, `seeker_experiences`, `seeker_educations`; services and routes; Welcome saves the choice and profile; My profile saves every section, the resume upload (`UploadField`), profile strength and the printable resume; Business profile saves the company page.
4. **Jobs and search.** Migration for `jobs` and `job_questions`; post, edit, publish, pause, close, walk-in fields, screening questions; keyword, city and experience search with filters and the match %. Post a job, Hiring home's job list, Find jobs and Job detail work on real data. Register `search_open_jobs`, `get_my_seeker_profile`, `profile_gaps`, `list_my_jobs`.
5. **Saved jobs and alerts.** Migration for `saved_jobs` and `job_alerts`; save and unsave; alerts from a search; a scheduled job sends alert emails (daily or weekly) through the outbox. Saved & alerts works on real data. Register `save_job` and `create_job_alert`.
6. **Applications.** Migration for `applications`, `application_answers` and `application_events`; apply with screening answers, withdraw, status changes (including "viewed" when an employer opens the application), bulk actions, suggested candidates, invite to apply. Job applicants, Candidate, My applications and Hiring home's counters work on real data. Register `rank_applicants_for_job` and `suggest_candidates_for_job`.
7. **Find candidates and profile views.** Migration for `profile_views`, `candidate_folders`, `folder_candidates` and `saved_candidate_searches`; the discoverable-only search with filters; folders and saved searches; the 30-a-day new-message limit; "Who viewed your profile".
8. **Messages and notifications.** Migration for `conversations`, `messages` and `notifications`; chat rules (employer first or after an application), block and report; the bell and unread counts; new notifications for each event below. Messages works on real data.
9. **Interviews.** Migration for `interviews` and `interview_slots`; offer slots, pick, confirm, reschedule, cancel, mark done. The Schedule interview modal, My applications' slot picker, Interviews and Hiring home's upcoming list work on real data.
10. **Emails.** Register email kinds and send through the outbox: new applicant (to the business), stage change and interview invite (to the seeker), interview confirmed (both), reminder 24 hours before (scheduled with `sendAt`), new message (once per hour per conversation), job alert digest. Shown on the dev outbox.
11. **Company reviews, salary insights, admin and reports.** Migration for `company_reviews`, `company_follows` and `reports`; reviews and follows; salary insights from posted jobs (5-job minimum); "Report" on jobs, reviews, accounts and messages; admin gate from `ROJGAR_ADMIN_EMAILS`; counts, reports queue, pause or remove job, remove review, suspend account (a suspended account cannot sign in or post). The Company page, Salary insights and Admin screens work on real data.
12. **Public pages.** Server-rendered `/jobs`, `/jobs/<slug>` and `/companies/<slug>` route modules (`src/services/storefront/`) with titles, descriptions, Open Graph tags, JobPosting and Organization JSON-LD and sitemap entries; link them from the landing page; "Apply on Rojgar" leads to sign-up and back to Job detail.
