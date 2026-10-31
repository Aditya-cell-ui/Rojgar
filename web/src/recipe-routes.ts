/**
 * Recipe SPA routes and sidebar links. EMPTY in the base template.
 *
 * A recipe pack (for example `command-center-shell-ui`) REPLACES this whole
 * file with a complete module that exports the same names. The platform's
 * composition engine writes a pack's version over the file wholesale, so
 * a pack must ship a complete module here, never a fragment.
 *
 *   - `routes.ts` merges `recipeRoutes` over the base routes, so a recipe
 *     can add pages and can take over "/" (its home page).
 *   - `Sidebar.svelte` renders `recipeNavItems` first. A recipe item whose
 *     path is "/" replaces the base Dashboard link.
 *
 *   - `routes.ts` treats every pattern in `recipePublicRoutes` as public:
 *     a signed-out visitor sees the page instead of being sent to /login.
 *
 * Add a recipe page here, not in routes.ts: routes.ts stays base-owned.
 * To make a page public, list its route key in `recipePublicRoutes`; never
 * edit PUBLIC_LITERAL_ROUTES or isPublicRoute in routes.ts.
 */

export interface RecipeNavItem {
  /** Route path without the leading "#", for example "/reports". */
  path: string;
  label: string;
  /** An icon name Sidebar.svelte knows (grid, activity, chart, users, plug, settings, ...). */
  icon: string;
  /** Suffix for the link's data-testid: `sidebar-nav-<testId>`. */
  testId: string;
  /**
   * Hide the link from roles that cannot use the page. Display only: the
   * API enforces access on every request.
   */
  visibleTo?: (role: string) => boolean;
}

import { viewStore } from "./stores/view.svelte";
import Home from "./routes/rojgar/Home.svelte";
import Welcome from "./routes/rojgar/Welcome.svelte";
import PostJob from "./routes/rojgar/PostJob.svelte";
import JobApplicants from "./routes/rojgar/JobApplicants.svelte";
import Candidate from "./routes/rojgar/Candidate.svelte";
import FindCandidates from "./routes/rojgar/FindCandidates.svelte";
import BusinessProfile from "./routes/rojgar/BusinessProfile.svelte";
import JobDetail from "./routes/rojgar/JobDetail.svelte";
import CompanyPage from "./routes/rojgar/CompanyPage.svelte";
import SavedAlerts from "./routes/rojgar/SavedAlerts.svelte";
import MyApplications from "./routes/rojgar/MyApplications.svelte";
import MyProfile from "./routes/rojgar/MyProfile.svelte";
import SalaryInsights from "./routes/rojgar/SalaryInsights.svelte";
import Messages from "./routes/rojgar/Messages.svelte";
import Interviews from "./routes/rojgar/Interviews.svelte";
import Admin from "./routes/rojgar/Admin.svelte";

// Same widening as routes.ts: Svelte 5 component types do not unify
// under one brand, and svelte-spa-router accepts any component.
// deno-lint-ignore no-explicit-any
export const recipeRoutes: Record<string, any> = {
  // "/" is the start page for the account type: Hiring home, Find jobs or Admin.
  "/": Home,
  "/welcome": Welcome,
  // Employer
  "/post-job": PostJob,
  "/applicants": JobApplicants,
  "/applicants/:jobId": JobApplicants,
  "/candidate/:id": Candidate,
  "/find-candidates": FindCandidates,
  "/business": BusinessProfile,
  // Seeker
  "/job/:id": JobDetail,
  "/saved": SavedAlerts,
  "/applications": MyApplications,
  "/profile": MyProfile,
  // Shared
  "/company/:id": CompanyPage,
  "/salaries": SalaryInsights,
  "/messages": Messages,
  "/interviews": Interviews,
  // Admin
  "/admin": Admin,
};

// Which links each kind of account sees. The API enforces access on every
// request; this only hides links that do nothing for that account.
const employer = () => viewStore.isEmployer;
const seeker = () => viewStore.isSeeker;
const hirerOrSeeker = () => viewStore.isEmployer || viewStore.isSeeker;

export const recipeNavItems: RecipeNavItem[] = [
  { path: "/", label: "Hiring home", icon: "home", testId: "home-employer", visibleTo: employer },
  { path: "/", label: "Find jobs", icon: "search", testId: "home-seeker", visibleTo: seeker },
  { path: "/", label: "Admin", icon: "shield", testId: "home-admin", visibleTo: () => viewStore.isAdmin },
  { path: "/post-job", label: "Post a job", icon: "plus", testId: "post-job", visibleTo: employer },
  { path: "/applicants", label: "Applicants", icon: "people", testId: "applicants", visibleTo: employer },
  { path: "/find-candidates", label: "Find candidates", icon: "search", testId: "find-candidates", visibleTo: employer },
  { path: "/saved", label: "Saved & alerts", icon: "bookmark", testId: "saved", visibleTo: seeker },
  { path: "/applications", label: "My applications", icon: "list", testId: "applications", visibleTo: seeker },
  { path: "/messages", label: "Messages", icon: "chat", testId: "messages", visibleTo: hirerOrSeeker },
  { path: "/interviews", label: "Interviews", icon: "cal", testId: "interviews", visibleTo: hirerOrSeeker },
  { path: "/salaries", label: "Salary insights", icon: "money", testId: "salaries", visibleTo: hirerOrSeeker },
  { path: "/profile", label: "My profile", icon: "user", testId: "profile", visibleTo: seeker },
  { path: "/business", label: "Business profile", icon: "building", testId: "business", visibleTo: employer },
];

/**
 * Route keys from `recipeRoutes` that need no session, written exactly as in
 * the route table ("/", "/pricing", "/share/:id", "/docs/*"). Public only
 * means the SPA does not send a signed-out visitor to /login, and the page
 * renders without the signed-in layout. Every API call behind the page must
 * still check access on the server.
 */
export const recipePublicRoutes: string[] = [];
