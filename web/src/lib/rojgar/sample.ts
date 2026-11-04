/**
 * Sample data for the Rojgar screens (build step 1). Every screen reads from
 * here until its real backend lands (steps 3 to 11). Nothing here is a real
 * person or business.
 */

export type AccountType = "employer" | "seeker" | "admin";
export type JobStatus = "open" | "paused" | "closed" | "draft";
export type JobType = "Full time" | "Part time" | "Contract" | "Daily wage" | "Internship" | "Walk-in";
export type PayPeriod = "hour" | "day" | "month";
export type Stage = "applied" | "shortlisted" | "interview" | "hired" | "rejected";

export interface Job {
  id: string;
  title: string;
  business: string;
  businessId: string;
  logo: string;
  logoTone: "orange" | "green";
  rating: number;
  area: string;
  city: string;
  payMin: number;
  payMax: number | null;
  payNote?: string;
  period: PayPeriod;
  type: JobType;
  schedule: string;
  skills: string[];
  postedLabel: string;
  applicants: number;
  newApplicants: number;
  match: number;
  status: JobStatus;
  category: string;
  experience: number;
  education: string;
  openings: number;
  mode: "On site" | "Remote" | "Hybrid";
  benefits: string[];
  description: string;
  walkIn?: { date: string; time: string; venue: string };
  applied?: boolean;
  questions: { text: string; kind: "Yes or no" | "Short text" | "Choice"; required: boolean }[];
}

export const MY_SKILLS = ["Customer service", "Billing", "Cash handling", "Hindi", "English", "Inventory", "Tally"];

export const seeker = {
  name: "Ravi Kumar",
  initials: "RK",
  headline: "Counter sales and billing executive with 3 years in retail",
  summary: "Retail sales and billing · 3 years · Malviya Nagar, Jaipur",
  city: "Jaipur",
  years: 3,
  skills: MY_SKILLS,
  strength: 82,
  discoverable: true,
  resume: { name: "Ravi_Kumar_Resume.pdf", size: "182 KB", when: "Uploaded 12 Oct" },
  jobs: [
    { title: "Sales and billing executive", where: "Mithai Ghar, Raja Park", when: "Jun 2023 to now", did: "Counter sales, billing on Tally, daily cash closing, festival orders." },
    { title: "Store helper", where: "Jain Provision Store, Mansarovar", when: "Apr 2022 to May 2023", did: "Stock entry, shelf filling, home delivery packing." },
  ],
  education: [
    { course: "B.Com", where: "University of Rajasthan", year: "2022" },
    { course: "12th, Commerce", where: "Rajasthan Board", year: "2019" },
  ],
  career: [
    ["Job types wanted", "Full time, Part time"],
    ["Role category", "Retail and sales"],
    ["Preferred city", "Jaipur"],
    ["Expected pay", "₹15,000 / month"],
    ["Available from", "5 Nov 2026"],
    ["Phone", "Hidden until you apply"],
  ] as [string, string][],
  tips: ["+ Add a second job · 8%", "+ Add certificates · 5%", "+ Add a profile photo · 5%"],
  viewedBy: [
    { logo: "GM", name: "Gupta Mart Supermarket", sub: "Retail · Mansarovar", when: "Today" },
    { logo: "KF", name: "Khandelwal Fabrics", sub: "Textiles · Johari Bazaar", when: "Yesterday" },
    { logo: "DS", name: "Dhanvantri Medical Store", sub: "Pharmacy · Vaishali Nagar", when: "26 Oct" },
  ],
};

export const employer = {
  owner: "Priya Sharma",
  initials: "PS",
  business: "Sharma Sweets & Bakery",
  logo: "SS",
  city: "Jaipur",
  industry: "Food & restaurants",
  size: "11 to 50 staff",
  founded: "1998",
  address: "B-14, Malviya Nagar, Jaipur",
  website: "sharmasweets.example",
  about: "Family sweet shop and bakery in Malviya Nagar since 1998. Two counters, a small kitchen and home delivery.",
  benefits: ["Free lunch", "Diwali bonus", "Paid leave"],
  allBenefits: ["Free lunch", "Diwali bonus", "Paid leave", "Provident fund", "Health cover", "Travel allowance"],
  rating: 4.3,
  reviewCount: 7,
};

const base = {
  city: "Jaipur",
  education: "12th pass",
  openings: 1,
  mode: "On site" as const,
  questions: [] as Job["questions"],
  benefits: [] as string[],
  logoTone: "orange" as const,
  applicants: 0,
  newApplicants: 0,
};

export const jobs: Job[] = [
  {
    ...base, id: "j1", title: "Counter Sales Assistant", business: "Sharma Sweets & Bakery", businessId: "sharma", logo: "SS", rating: 4.3,
    area: "Malviya Nagar", payMin: 14000, payMax: 18000, period: "month", type: "Full time", schedule: "1 to 9:30 pm",
    skills: ["Customer service", "Billing", "Cash handling", "Hindi"], postedLabel: "Posted 21 Oct", applicants: 9, newApplicants: 3,
    match: 95, status: "open", category: "Retail & sales", experience: 1, openings: 2, applied: true,
    benefits: ["Free lunch", "Diwali bonus", "Paid leave"],
    description: "Serve customers at our sweets counter, pack orders, and handle billing. Busy hours are 5 pm to 9 pm and festival weeks. We train you on our billing software.",
    questions: [
      { text: "Do you know billing software?", kind: "Yes or no", required: true },
      { text: "Can you work evenings and weekends?", kind: "Yes or no", required: true },
      { text: "How soon can you start?", kind: "Choice", required: false },
    ],
  },
  {
    ...base, id: "j2", title: "Delivery Rider (evenings)", business: "Sharma Sweets & Bakery", businessId: "sharma", logo: "SS", rating: 4.3,
    area: "Malviya Nagar", payMin: 130, payMax: null, period: "hour", type: "Part time", schedule: "5 to 9 pm",
    skills: ["Driving", "Local roads", "Hindi"], postedLabel: "Posted 24 Oct", applicants: 6, newApplicants: 1,
    match: 40, status: "open", category: "Delivery", experience: 0,
    description: "Deliver sweets and cake orders within 8 km. You bring your own two-wheeler. Fuel allowance paid every week.",
  },
  {
    ...base, id: "j3", title: "Part-time Accountant", business: "Sharma Sweets & Bakery", businessId: "sharma", logo: "SS", rating: 4.3,
    area: "Malviya Nagar", payMin: 12000, payMax: null, period: "month", type: "Part time", schedule: "4 hours a day",
    skills: ["Tally", "GST filing", "Excel"], postedLabel: "Posted 12 Oct", applicants: 3, newApplicants: 0,
    match: 55, status: "paused", category: "Accounts", experience: 2, mode: "Hybrid",
    description: "Keep daily books in Tally, file monthly GST and help at year end.",
  },
  {
    ...base, id: "j4", title: "Kitchen Helper", business: "Sharma Sweets & Bakery", businessId: "sharma", logo: "SS", rating: 4.3,
    area: "Malviya Nagar", payMin: 700, payMax: null, period: "day", type: "Daily wage", schedule: "6 am to 2 pm",
    skills: ["Kitchen work", "Cleanliness"], postedLabel: "Not published", applicants: 0, newApplicants: 0,
    match: 30, status: "draft", category: "Food & restaurants", experience: 0,
    description: "Help the head cook with cutting, cleaning and packing.",
  },
  {
    ...base, id: "j5", title: "Baker's Helper", business: "Sharma Sweets & Bakery", businessId: "sharma", logo: "SS", rating: 4.3,
    area: "Malviya Nagar", payMin: 13500, payMax: null, period: "month", type: "Full time", schedule: "5 am to 1 pm",
    skills: ["Baking", "Cleanliness"], postedLabel: "Hired 12 Oct", applicants: 11, newApplicants: 0,
    match: 35, status: "closed", category: "Food & restaurants", experience: 0,
    description: "Assist the baker with dough, trays and packing.",
  },
  {
    ...base, id: "j6", title: "Billing Executive", business: "Gupta Mart Supermarket", businessId: "gupta", logo: "GM", logoTone: "green", rating: 4.2,
    area: "Mansarovar", payMin: 15000, payMax: 17000, period: "month", type: "Full time", schedule: "9 am to 6 pm, Mon to Sat",
    skills: ["Billing", "Tally", "Cash handling", "GST invoicing"], postedLabel: "Posted 2 days ago", applicants: 14, newApplicants: 4,
    match: 88, status: "open", category: "Accounts", experience: 2, benefits: ["Free lunch", "Diwali bonus", "Paid leave"],
    description: "Run one of our three billing counters. Scan items, take cash, UPI and card payments, and close the counter at the end of the day. Help with stock entry in Tally when the store is quiet. Free lunch and a Diwali bonus.",
    questions: [
      { text: "Do you know Tally?", kind: "Yes or no", required: true },
      { text: "Can you work until 6 pm on Saturdays?", kind: "Yes or no", required: true },
      { text: "How many years have you done billing?", kind: "Short text", required: false },
    ],
  },
  {
    ...base, id: "j7", title: "Showroom Sales Staff (Walk-in)", business: "Rajasthan Furniture Mall", businessId: "rfm", logo: "RF", rating: 3.9,
    area: "Tonk Road", payMin: 12000, payMax: 15000, period: "month", type: "Walk-in", schedule: "4 Nov, 10 am",
    skills: ["Customer service", "Hindi", "Furniture sales"], postedLabel: "Posted yesterday", applicants: 5, newApplicants: 2,
    match: 80, status: "open", category: "Retail & sales", experience: 0,
    walkIn: { date: "4 Nov 2026", time: "10:00 am to 2:00 pm", venue: "Tonk Road showroom, near Gopalpura Bypass" },
    description: "Walk in with your resume. We interview on the spot and offer the same day.",
  },
  {
    ...base, id: "j8", title: "Showroom Sales Staff", business: "Khandelwal Fabrics", businessId: "khandelwal", logo: "KF", rating: 4.0,
    area: "Johari Bazaar", payMin: 13000, payMax: null, payNote: "+ incentive", period: "month", type: "Full time", schedule: "10 am to 8 pm",
    skills: ["Customer service", "Hindi", "English"], postedLabel: "Posted 3 days ago", applicants: 22, newApplicants: 5,
    match: 76, status: "open", category: "Retail & sales", experience: 1,
    description: "Help customers pick fabric, cut and bill. Incentive on monthly sales.",
  },
  {
    ...base, id: "j9", title: "Weekend Cashier", business: "Chai Corner Cafe", businessId: "chai", logo: "CC", logoTone: "green", rating: 4.5,
    area: "C-Scheme", payMin: 750, payMax: null, period: "day", type: "Part time", schedule: "Sat and Sun",
    skills: ["Cash handling", "Billing"], postedLabel: "Posted 5 days ago", applicants: 6, newApplicants: 0,
    match: 70, status: "open", category: "Retail & sales", experience: 0,
    description: "Take orders and payments at the counter on weekends.",
  },
  {
    ...base, id: "j10", title: "Store Inventory Assistant", business: "Pink City Mobiles", businessId: "pink", logo: "PM", rating: 3.8,
    area: "Raja Park", payMin: 12500, payMax: null, period: "month", type: "Full time", schedule: "10 am to 8 pm",
    skills: ["Inventory", "Excel", "Billing"], postedLabel: "Posted 1 week ago", applicants: 12, newApplicants: 0,
    match: 58, status: "open", category: "Retail & sales", experience: 1,
    description: "Keep stock records, receive deliveries and match them to bills.",
  },
];

export const jobById = (id: string): Job => jobs.find((j) => j.id === id) ?? jobs[5];
export const myJobs = jobs.filter((j) => j.businessId === "sharma");
export const browseJobs = jobs.filter((j) => j.status === "open" && j.businessId !== "sharma" || j.id === "j1");

const inr = new Intl.NumberFormat("en-IN");
export function payLabel(j: Pick<Job, "payMin" | "payMax" | "period" | "payNote">): string {
  const range = j.payMax ? `₹${inr.format(j.payMin)} to ₹${inr.format(j.payMax)}` : `₹${inr.format(j.payMin)}`;
  return `${range} / ${j.period}${j.payNote ? " " + j.payNote : ""}`;
}

// ---------------------------------------------------------------- applicants / candidates
export interface Person {
  id: string;
  name: string;
  initials: string;
  tone: "orange" | "green";
  headline: string;
  years: number;
  area: string;
  match: number;
  wants: string;
  active: string;
  skills: string[];
}

export const people: Person[] = [
  { id: "p1", name: "Ravi Kumar", initials: "RK", tone: "green", headline: "Counter sales and billing", years: 3, area: "Malviya Nagar", match: 95, wants: "₹15,000", active: "Active today", skills: ["Customer service", "Billing", "Cash handling", "Hindi", "English", "Inventory", "Tally"] },
  { id: "p2", name: "Neha Gupta", initials: "NG", tone: "orange", headline: "Retail cashier", years: 5, area: "Malviya Nagar", match: 92, wants: "₹17,000", active: "Active today", skills: ["Cash handling", "Billing", "Customer service", "Hindi"] },
  { id: "p3", name: "Kavita Sharma", initials: "KS", tone: "green", headline: "Showroom sales", years: 4, area: "Malviya Nagar", match: 90, wants: "₹16,000", active: "Active yesterday", skills: ["Customer service", "Billing", "Hindi"] },
  { id: "p4", name: "Anil Choudhary", initials: "AC", tone: "orange", headline: "Billing clerk", years: 4, area: "Mansarovar", match: 88, wants: "₹15,500", active: "Active today", skills: ["Billing", "Tally", "Cash handling"] },
  { id: "p5", name: "Anjali Meena", initials: "AM", tone: "orange", headline: "Counter staff", years: 2, area: "Durgapura", match: 83, wants: "₹14,000", active: "Active 2 days ago", skills: ["Customer service", "Hindi", "Billing"] },
  { id: "p6", name: "Rahul Bairwa", initials: "RB", tone: "green", headline: "Grocery cashier", years: 2, area: "Bapu Nagar", match: 78, wants: "₹13,500", active: "Active 3 days ago", skills: ["Cash handling", "Billing", "Inventory"] },
  { id: "p7", name: "Pooja Saini", initials: "PS", tone: "orange", headline: "Store helper", years: 2, area: "Sanganer", match: 75, wants: "₹13,000", active: "Active 4 days ago", skills: ["Inventory", "Customer service"] },
  { id: "p8", name: "Mohit Verma", initials: "MV", tone: "green", headline: "Sales boy", years: 1, area: "Jagatpura", match: 70, wants: "₹12,000", active: "Active last week", skills: ["Customer service", "Hindi"] },
  { id: "p9", name: "Imran Khan", initials: "IK", tone: "orange", headline: "Waiter", years: 3, area: "Tonk Road", match: 62, wants: "₹14,000", active: "Active last week", skills: ["Customer service", "Cash handling"] },
  { id: "p10", name: "Deepak Jain", initials: "DJ", tone: "green", headline: "Fresher", years: 0, area: "Vaishali Nagar", match: 50, wants: "₹11,000", active: "Active last week", skills: ["Hindi", "English"] },
];
export const personById = (id: string): Person => people.find((p) => p.id === id) ?? people[0];

export const stages: { key: Stage; label: string }[] = [
  { key: "applied", label: "Applied" },
  { key: "shortlisted", label: "Shortlisted" },
  { key: "interview", label: "Interview" },
  { key: "hired", label: "Hired" },
];

export interface BoardCard { personId: string; stage: Stage; tag?: string; when: string; isNew?: boolean }
export const board: BoardCard[] = [
  { personId: "p4", stage: "applied", when: "Today", isNew: true },
  { personId: "p7", stage: "applied", when: "Yesterday", isNew: true },
  { personId: "p9", stage: "applied", when: "28 Oct" },
  { personId: "p10", stage: "applied", when: "26 Oct" },
  { personId: "p2", stage: "shortlisted", when: "27 Oct" },
  { personId: "p8", stage: "shortlisted", when: "27 Oct" },
  { personId: "p1", stage: "interview", when: "27 Oct", tag: "Mon 2 Nov, 11 am" },
  { personId: "p5", stage: "interview", when: "26 Oct", tag: "Tue 3 Nov, 4:30 pm" },
];

export const answers = [
  { q: "Do you know billing software?", a: "Yes, Tally and Busy" },
  { q: "Can you work evenings and weekends?", a: "Yes" },
  { q: "How soon can you start?", a: "1 week" },
];

export const employerTimeline = [
  { tone: "g", title: "Interview confirmed", sub: "Ravi picked Mon 11 am · 30 Oct" },
  { tone: "", title: "Interview times sent", sub: "by Priya · 29 Oct" },
  { tone: "", title: "Shortlisted", sub: "by Priya · 28 Oct" },
  { tone: "", title: "Applied", sub: "27 Oct" },
];

// ---------------------------------------------------------------- seeker side
export const myApplications: { jobId: string; status: "Applied" | "Viewed by employer" | "Shortlisted" | "Interview invite" | "Not selected"; when: string }[] = [
  { jobId: "j1", status: "Interview invite", when: "applied 27 Oct" },
  { jobId: "j6", status: "Viewed by employer", when: "applied 29 Oct" },
  { jobId: "j8", status: "Shortlisted", when: "applied 26 Oct" },
  { jobId: "j9", status: "Applied", when: "applied 30 Oct" },
  { jobId: "j10", status: "Not selected", when: "applied 18 Oct" },
];

export const slotsOffered = ["Mon 2 Nov · 11:00 am", "Mon 2 Nov · 5:00 pm", "Tue 3 Nov · 11:00 am"];

export const savedJobIds = ["j6", "j8", "j7"];
export const alerts = [
  { name: "Sales, Jaipur", filters: "Full time · 2 to 4 years · ₹12,000+", freq: "Daily" },
  { name: "Billing or cashier, Mansarovar", filters: "Any type · any experience", freq: "Weekly" },
  { name: "Walk-in, Jaipur", filters: "Walk-in jobs only", freq: "Paused" },
];

export const similarJobs = [
  { title: "Cashier", where: "Pink Mart · Raja Park", match: 82 },
  { title: "Accounts Assistant", where: "Jain Traders · Bapu Nagar", match: 74 },
  { title: "Store Billing Clerk", where: "City Mart · Vaishali Nagar", match: 71 },
];

// ---------------------------------------------------------------- companies and reviews
export const company = {
  id: "gupta",
  name: "Gupta Mart Supermarket",
  logo: "GM",
  meta: "Retail · Mansarovar, Jaipur · 11 to 50 staff · Since 2009",
  rating: 4.2,
  reviewCount: 18,
  about: "A neighborhood supermarket in Mansarovar since 2009. 22 staff, open every day. We train new people on billing and stock, and pay on the 5th of every month.",
  benefits: ["Free lunch", "Diwali bonus", "Paid leave", "Provident fund"],
  details: [["Industry", "Retail"], ["Size", "11 to 50"], ["Address", "Sector 5, Mansarovar"]] as [string, string][],
  reviews: [
    { stars: 5, title: "Fair and on time", good: "pay comes on the 5th, owner listens.", bad: "long hours at festival time.", who: "Billing staff · Anonymous · Oct 2026" },
    { stars: 3, title: "Okay place to start", good: "good training.", bad: "no weekly off in busy weeks.", who: "Store helper · Anonymous · Aug 2026" },
  ],
  openJobs: [
    { id: "j6", title: "Billing Executive", sub: "Full time · ₹15,000 to ₹17,000 / month", match: 88 },
    { id: "j6", title: "Shelf Stocker", sub: "Full time · ₹12,000 / month", match: 64 },
    { id: "j6", title: "Delivery Boy", sub: "Part time · ₹120 / hour", match: 51 },
  ],
};

export const ownReviews = [{ text: "Friendly owner, clear pay.", who: "Anonymous · Oct 2026" }];

export const salary = {
  role: "Billing executive",
  city: "Jaipur",
  jobs: 23,
  low: 11000,
  mid: 15000,
  high: 22000,
  bands: [
    { band: "0 to 1 year", mid: 12000, jobs: 7 },
    { band: "2 to 4 years", mid: 15500, jobs: 11 },
    { band: "5+ years", mid: 19000, jobs: 5 },
  ],
};

// ---------------------------------------------------------------- interviews
export interface InterviewRow {
  day: string;
  time: string;
  who: string;
  initials: string;
  job: string;
  how: string;
  status: "Confirmed" | "Waiting for a pick";
  personId?: string;
}
export const employerInterviews: InterviewRow[] = [
  { day: "Monday 2 November", time: "11:00 am", who: "Ravi Kumar", initials: "RK", job: "Counter Sales Assistant", how: "in person · Shop, B-14 Malviya Nagar", status: "Confirmed", personId: "p1" },
  { day: "Tuesday 3 November", time: "4:30 pm", who: "Anjali Meena", initials: "AM", job: "Counter Sales Assistant", how: "phone call", status: "Confirmed", personId: "p5" },
  { day: "Waiting for a pick", time: "3 times offered", who: "Sunil Yadav", initials: "SY", job: "Delivery Rider (evenings)", how: "video call", status: "Waiting for a pick", personId: "p8" },
  { day: "Friday 6 November", time: "10:00 am", who: "Neha Gupta", initials: "NG", job: "Counter Sales Assistant", how: "in person", status: "Confirmed", personId: "p2" },
];
export const seekerInterviews: InterviewRow[] = [
  { day: "Monday 2 November", time: "11:00 am", who: "Sharma Sweets & Bakery", initials: "SS", job: "Counter Sales Assistant", how: "in person · Shop, B-14 Malviya Nagar", status: "Confirmed" },
  { day: "Tuesday 3 November", time: "4:30 pm", who: "Gupta Mart Supermarket", initials: "GM", job: "Billing Executive", how: "phone call", status: "Confirmed" },
  { day: "Waiting for a pick", time: "3 times offered", who: "Khandelwal Fabrics", initials: "KF", job: "Showroom Sales Staff", how: "video call", status: "Waiting for a pick" },
  { day: "Friday 6 November", time: "10:00 am", who: "Chai Corner Cafe", initials: "CC", job: "Weekend Cashier", how: "in person", status: "Confirmed" },
];

// ---------------------------------------------------------------- messages, bell
export interface Convo { id: string; initials: string; tone: "orange" | "green"; name: string; job: string; last: string; unread: number; thread: { me: boolean; text: string; meta: string }[] }
export const employerConvos: Convo[] = [
  { id: "c1", initials: "RK", tone: "green", name: "Ravi Kumar", job: "Counter Sales Assistant", last: "Yes, Monday 11 works.", unread: 0, thread: [
    { me: true, text: "Hi Ravi, thanks for applying. Can you come in on Monday at 11?", meta: "Priya · 29 Oct, 5:10 pm" },
    { me: false, text: "Yes, Monday 11 works. I will bring my resume.", meta: "Ravi · 29 Oct, 6:02 pm" },
    { me: true, text: "Great. Ask for Priya at the counter.", meta: "Priya · 30 Oct, 9:15 am" },
  ] },
  { id: "c2", initials: "PS", tone: "orange", name: "Pooja Saini", job: "Counter Sales Assistant", last: "Thank you for the call.", unread: 0, thread: [
    { me: true, text: "Hi Pooja, we received your application.", meta: "Priya · 28 Oct, 11:00 am" },
    { me: false, text: "Thank you for the call.", meta: "Pooja · 28 Oct, 2:20 pm" },
  ] },
  { id: "c3", initials: "KS", tone: "green", name: "Kavita Sharma", job: "Invited to apply", last: "I will apply today.", unread: 1, thread: [
    { me: true, text: "Hi Kavita, we think you fit our Counter Sales job. Please apply.", meta: "Priya · 30 Oct, 10:00 am" },
    { me: false, text: "I will apply today.", meta: "Kavita · 30 Oct, 4:45 pm" },
  ] },
];
export const seekerConvos: Convo[] = [
  { id: "c1", initials: "SS", tone: "orange", name: "Sharma Sweets & Bakery", job: "Counter Sales Assistant", last: "Great. Ask for Priya at the counter.", unread: 1, thread: [
    { me: false, text: "Hi Ravi, thanks for applying. Can you come in on Monday at 11?", meta: "Priya · 29 Oct, 5:10 pm" },
    { me: true, text: "Yes, Monday 11 works. I will bring my resume.", meta: "Ravi · 29 Oct, 6:02 pm" },
    { me: false, text: "Great. Ask for Priya at the counter.", meta: "Priya · 30 Oct, 9:15 am" },
  ] },
  { id: "c2", initials: "GM", tone: "green", name: "Gupta Mart Supermarket", job: "Billing Executive", last: "We saw your profile.", unread: 0, thread: [
    { me: false, text: "We saw your profile. Are you free for a call?", meta: "Gupta Mart · 29 Oct, 12:30 pm" },
  ] },
];

export const notifications = {
  employer: [
    { title: "New applicant: Anil Choudhary", body: "Counter Sales Assistant · 88% match", when: "Today", unread: true, href: "#/candidate/p4" },
    { title: "Ravi Kumar confirmed Monday 11 am", body: "Interview for Counter Sales Assistant", when: "Yesterday", unread: true, href: "#/interviews" },
    { title: "Kavita Sharma replied", body: "I will apply today.", when: "30 Oct", unread: true, href: "#/messages" },
  ],
  seeker: [
    { title: "Priya invited you to an interview", body: "Counter Sales Assistant · pick a time", when: "Today", unread: true, href: "#/applications" },
    { title: "Gupta Mart viewed your application", body: "Billing Executive", when: "Yesterday", unread: true, href: "#/applications" },
    { title: "3 new jobs match your alert", body: "Sales, Jaipur", when: "30 Oct", unread: true, href: "#/saved" },
  ],
  admin: [
    { title: "4 reports need a look", body: "1 job, 1 review, 1 account, 1 message", when: "Today", unread: true, href: "#/admin" },
    { title: "18 new businesses this week", body: "Up from 11 last week", when: "Yesterday", unread: false, href: "#/admin" },
    { title: "Report resolved", body: "Review on Gupta Mart removed", when: "28 Oct", unread: false, href: "#/admin" },
  ],
};

// ---------------------------------------------------------------- employer home, candidates, admin
export const upcomingInterviews = [
  { name: "Ravi Kumar", initials: "RK", tone: "green", sub: "Counter Sales · in person", when: "Mon 2 Nov", time: "11:00 am", id: "p1" },
  { name: "Anjali Meena", initials: "AM", tone: "orange", sub: "Counter Sales · phone", when: "Tue 3 Nov", time: "4:30 pm", id: "p5" },
  { name: "Sunil Yadav", initials: "SY", tone: "green", sub: "Delivery Rider", when: "", time: "Waiting for pick", id: "p8" },
];

export const savedSearches = [{ name: "Billing, Jaipur", note: "3 new since Monday" }, { name: "Riders, Malviya Nagar", note: "No new" }];
export const folders = [{ name: "Counter shortlist", n: 6 }, { name: "Maybe later", n: 4 }];

export const adminStats = [
  { label: "Businesses", value: "412", hint: "+18 this week" },
  { label: "Job seekers", value: "5,830", hint: "+240 this week" },
  { label: "Open jobs", value: "1,126", hint: "" },
  { label: "Applications", value: "9,402", hint: "" },
  { label: "Hires this month", value: "87", hint: "" },
];
export const reports = [
  { kind: "Job", what: "Work from home data entry", reason: "Asks for money to apply", when: "Today", actions: ["Remove job", "Pause", "Dismiss"] },
  { kind: "Review", what: "on Pink City Mobiles", reason: "Abusive words", when: "Yesterday", actions: ["Remove review", "Dismiss"] },
  { kind: "Account", what: "QuickHire Agency", reason: "Fake business", when: "27 Oct", actions: ["Suspend account", "Dismiss"] },
  { kind: "Message", what: "in a chat with a seeker", reason: "Spam", when: "26 Oct", actions: ["Open chat", "Dismiss"] },
];
export const adminJobs = [
  { title: "Counter Sales Assistant", biz: "Sharma Sweets", status: "Open" },
  { title: "Billing Executive", biz: "Gupta Mart", status: "Open" },
  { title: "Part-time Accountant", biz: "Sharma Sweets", status: "Paused" },
  { title: "Work from home data entry", biz: "QuickHire Agency", status: "Reported" },
];
export const adminAccounts = [
  { name: "Priya Sharma", type: "Employer", status: "Active" },
  { name: "Ravi Kumar", type: "Seeker", status: "Active" },
  { name: "Anil Choudhary", type: "Seeker", status: "Active" },
  { name: "QuickHire Agency", type: "Employer", status: "Reported" },
];

export const categories = ["Retail & sales", "Accounts", "Delivery", "Food & restaurants", "Office & admin", "Drivers", "Healthcare", "Education"];
