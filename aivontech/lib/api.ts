export interface ApiErrorDetail {
  field?: string;
  message: string;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: ApiErrorDetail[] | string | null;

  constructor(
    status: number,
    message: string,
    code = "api_error",
    details?: ApiErrorDetail[] | string | null,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface UserPublic {
  id: string;
  email: string;
  name: string;
  avatar_url?: string | null;
  is_active: boolean;
  is_verified: boolean;
  must_change_password?: boolean;
  role: string;
  created_at: string;
}

export interface AuthResponse {
  user: UserPublic;
  message: string;
}

export interface MessageResponse {
  message: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ContactCreatePayload {
  full_name: string;
  email: string;
  phone?: string;
  company?: string;
  service_needed: string;
  estimated_budget?: string;
  message: string;
  website_hp?: string;
}

export interface ContactRecord {
  id: string;
  user_id?: string | null;
  full_name: string;
  email: string;
  phone?: string | null;
  company?: string | null;
  service_needed: string;
  estimated_budget?: string | null;
  message: string;
  status: "new" | "in_review" | "contacted" | "closed";
  created_at: string;
  updated_at: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  is_active: boolean;
  subscribed_at: string;
  unsubscribed_at?: string | null;
}

export interface JobPosting {
  id: string;
  title: string;
  company: string;
  category: string;
  department: string;
  location: string;
  type: string;
  employment_type: string;
  salary?: string | null;
  description: string;
  requirements: string[];
  responsibilities: string[];
  deadline?: string | null;
  status: "draft" | "active" | "closed";
  is_active: boolean;
  deleted_at?: string | null;
  applications_count?: number;
  created_at?: string;
  updated_at?: string;
}

export type ApplicationStatus = "pending" | "reviewed" | "shortlisted" | "rejected" | "hired";

export interface JobApplicationRecord {
  id: string;
  job_id?: string | null;
  job_title: string;
  user_id?: string | null;
  first_name: string;
  last_name: string;
  applicant_name: string;
  email: string;
  phone?: string | null;
  portfolio_url?: string | null;
  cover_letter?: string | null;
  resume_filename: string;
  resume_mime_type: string;
  resume_size_bytes: number;
  status: ApplicationStatus;
  admin_notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: ApiErrorDetail[] | string | null;
}

export interface JobCreatePayload {
  title: string;
  company: string;
  location: string;
  type: string;
  salary?: string | null;
  category: string;
  description: string;
  requirements: string[];
  responsibilities?: string[];
  deadline?: string | null;
  status: "draft" | "active" | "closed";
}

export interface AdminOverviewData {
  users_count: number;
  contacts_count: number;
  subscribers_count: number;
  jobs_total: number;
  jobs_by_status: Record<string, number>;
  applications_total: number;
  applications_by_status: Record<string, number>;
  top_jobs: JobPosting[];
}

export interface AdminApplicationsListData {
  items: JobApplicationRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  status_counts: Record<string, number>;
}

interface ChatMessageRecord {
  id: string;
  session_id: string;
  role: "user" | "bot";
  text: string;
  created_at: string;
}

export interface ChatSource {
  title: string;
  path: string;
}

export interface ChatReplyResponse {
  session_id: string;
  user_message: ChatMessageRecord;
  reply: ChatMessageRecord;
  sources?: ChatSource[];
}

export type CourseStatus = "draft" | "active" | "inactive";
export type CourseLevel = "beginner" | "intermediate" | "advanced";
export type BatchStatus = "upcoming" | "active" | "completed" | "cancelled";
export type EnrollmentStatus = "applied" | "approved" | "active" | "completed" | "dropped";

export interface SyllabusModule {
  module: number;
  title: string;
  topics: string[];
  duration?: string | null;
}

export interface InstructorSummary {
  id: string;
  full_name: string;
  title?: string | null;
  specialization?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
}

export interface InstructorRecord extends InstructorSummary {
  email?: string | null;
  phone?: string | null;
  is_active: boolean;
  is_sample: boolean;
  courses_count: number;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface InstructorPayload {
  full_name: string;
  email?: string | null;
  phone?: string | null;
  title?: string | null;
  specialization?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  is_active?: boolean;
}

export interface CourseRecord {
  id: string;
  title: string;
  slug: string;
  short_description?: string | null;
  description: string;
  syllabus: SyllabusModule[];
  category: string;
  level: CourseLevel;
  duration: string;
  fee: number;
  currency: string;
  instructor_id?: string | null;
  instructor?: InstructorSummary | null;
  thumbnail_url?: string | null;
  total_seats: number;
  enrolled_count: number;
  seats_left: number;
  start_date?: string | null;
  status: CourseStatus;
  is_featured: boolean;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface CoursePayload {
  title: string;
  slug?: string | null;
  short_description?: string | null;
  description: string;
  syllabus?: SyllabusModule[];
  category: string;
  level: CourseLevel;
  duration: string;
  fee: number;
  currency?: string;
  instructor_id?: string | null;
  thumbnail_url?: string | null;
  total_seats: number;
  start_date?: string | null;
  status: CourseStatus;
  is_featured?: boolean;
}

export interface CategorySummary {
  name: string;
  course_count: number;
}

export interface ThumbnailUploadData {
  thumbnail_url: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
}

export interface StudentProfileRecord {
  id: string;
  user_id: string;
  enrollment_code: string;
  name: string;
  email: string;
  phone?: string | null;
  city?: string | null;
  education?: string | null;
  guardian_name?: string | null;
  guardian_phone?: string | null;
  date_of_birth?: string | null;
  bio?: string | null;
  is_active: boolean;
  enrollments_count: number;
  active_courses_count: number;
  completed_courses_count: number;
  created_at: string;
  updated_at: string;
}

export interface StudentProfileUpdatePayload {
  name?: string;
  phone?: string | null;
  city?: string | null;
  education?: string | null;
  guardian_name?: string | null;
  guardian_phone?: string | null;
  date_of_birth?: string | null;
  bio?: string | null;
}

export interface StudentAuthData {
  user: UserPublic;
  student: StudentProfileRecord;
}

export interface StudentSessionData {
  authenticated: boolean;
  user: UserPublic | null;
  student: StudentProfileRecord | null;
}

export interface BatchSummary {
  id: string;
  name: string;
  timing: string;
  start_date?: string | null;
  end_date?: string | null;
  status: BatchStatus;
  instructor_name?: string | null;
}

export interface BatchRecord {
  id: string;
  course_id: string;
  course_title: string;
  course_slug: string;
  instructor_id?: string | null;
  instructor_name?: string | null;
  name: string;
  timing: string;
  start_date?: string | null;
  end_date?: string | null;
  capacity: number;
  enrolled_count: number;
  status: BatchStatus;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
}

export interface BatchPayload {
  course_id: string;
  instructor_id?: string | null;
  name: string;
  timing: string;
  start_date?: string | null;
  end_date?: string | null;
  capacity: number;
  status: BatchStatus;
}

export interface EnrollmentCourseSummary {
  id: string;
  title: string;
  slug: string;
  category: string;
  level: string;
  duration: string;
  fee: number;
  currency: string;
  thumbnail_url?: string | null;
  start_date?: string | null;
}

export interface EnrollmentRecord {
  id: string;
  student_id: string;
  student_name: string;
  student_email: string;
  enrollment_code: string;
  course_id: string;
  course: EnrollmentCourseSummary;
  batch_id?: string | null;
  batch?: BatchSummary | null;
  status: EnrollmentStatus;
  progress_percent: number;
  application_notes?: string | null;
  admin_notes?: string | null;
  applied_at: string;
  approved_at?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface EnrollmentApplyPayload {
  course_id: string;
  batch_id?: string | null;
  application_notes?: string | null;
}

export interface AdminEnrollmentUpdatePayload {
  status?: EnrollmentStatus;
  batch_id?: string | null;
  progress_percent?: number;
  admin_notes?: string | null;
}

export interface AdminEnrollmentListData {
  items: EnrollmentRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  status_counts: Record<string, number>;
}

export interface AdminStudentUpdatePayload extends StudentProfileUpdatePayload {
  is_active?: boolean;
}

export type AttendanceStatus = "present" | "absent" | "late" | "excused";
export type AssessmentType = "quiz" | "assignment" | "midterm" | "final" | "project" | "exam";
export type FeeStatus = "pending" | "partial" | "paid";

export interface AttendanceMarkItem {
  student_id: string;
  status: AttendanceStatus;
  remarks?: string | null;
}

export interface AttendanceBulkMarkPayload {
  batch_id: string;
  attendance_date: string;
  entries: AttendanceMarkItem[];
}

export interface AttendanceSheetRow {
  student_id: string;
  enrollment_id: string;
  enrollment_code: string;
  student_name: string;
  student_email: string;
  status: AttendanceStatus | null;
  remarks: string | null;
  marked_at: string | null;
}

export interface AttendanceSheetData {
  batch_id: string;
  batch_name: string;
  course_title: string;
  attendance_date: string;
  rows: AttendanceSheetRow[];
}

export interface AttendanceRecord {
  id: string;
  batch_id: string;
  batch_name: string;
  course_id: string | null;
  course_title: string;
  student_id: string;
  enrollment_code: string;
  student_name: string;
  attendance_date: string;
  status: AttendanceStatus;
  remarks: string | null;
  created_at: string;
  updated_at: string;
}

export interface AttendanceListData {
  items: AttendanceRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface StudentAttendanceSummary {
  total_classes: number;
  present_count: number;
  late_count: number;
  absent_count: number;
  excused_count: number;
  attendance_percentage: number;
  records: AttendanceRecord[];
}

export interface ResultRecord {
  id: string;
  student_id: string;
  enrollment_code: string;
  student_name: string;
  course_id: string;
  course_title: string;
  course_slug: string;
  enrollment_id: string | null;
  assessment_title: string;
  assessment_type: AssessmentType;
  marks_obtained: number;
  max_marks: number;
  percentage: number;
  grade: string | null;
  remarks: string | null;
  evaluated_at: string;
  created_at: string;
  updated_at: string;
}

export interface ResultListData {
  items: ResultRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ResultCreatePayload {
  student_id: string;
  course_id: string;
  enrollment_id?: string | null;
  assessment_title: string;
  assessment_type?: AssessmentType;
  marks_obtained: number;
  max_marks: number;
  grade?: string | null;
  remarks?: string | null;
}

export interface ResultUpdatePayload {
  assessment_title?: string;
  assessment_type?: AssessmentType;
  marks_obtained?: number;
  max_marks?: number;
  grade?: string | null;
  remarks?: string | null;
}

export interface FeeRecord {
  id: string;
  student_id: string;
  enrollment_code: string;
  student_name: string;
  student_email: string;
  course_id: string;
  course_title: string;
  course_slug: string;
  enrollment_id: string | null;
  total_amount: number;
  paid_amount: number;
  pending_amount: number;
  currency: string;
  status: FeeStatus;
  due_date: string | null;
  paid_at: string | null;
  payment_method: string | null;
  reference_number: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface FeeSummaryTotals {
  total_billed: number;
  total_collected: number;
  total_pending: number;
  counts_by_status: Record<string, number>;
}

export interface FeeListData {
  items: FeeRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  summary: FeeSummaryTotals;
}

export interface FeeCreatePayload {
  student_id: string;
  course_id: string;
  enrollment_id?: string | null;
  total_amount: number;
  paid_amount?: number;
  currency?: string;
  due_date?: string | null;
  payment_method?: string | null;
  reference_number?: string | null;
  notes?: string | null;
}

export interface FeeUpdatePayload {
  total_amount?: number;
  paid_amount?: number;
  currency?: string;
  due_date?: string | null;
  payment_method?: string | null;
  reference_number?: string | null;
  notes?: string | null;
}

export interface FeePaymentPayload {
  amount: number;
  payment_method?: string | null;
  reference_number?: string | null;
  notes?: string | null;
}

export interface StudentFeesSummaryData {
  summary: FeeSummaryTotals;
  items: FeeRecord[];
}

export type AnnouncementPriority = "normal" | "important" | "urgent";

export interface AnnouncementRecord {
  id: string;
  course_id: string | null;
  course_title: string | null;
  course_slug: string | null;
  title: string;
  content: string;
  priority: AnnouncementPriority;
  is_published: boolean;
  published_at: string;
  created_at: string;
  updated_at: string;
}

export interface AnnouncementListData {
  items: AnnouncementRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface AnnouncementCreatePayload {
  course_id?: string | null;
  title: string;
  content: string;
  priority?: AnnouncementPriority;
  is_published?: boolean;
}

export interface AnnouncementUpdatePayload {
  course_id?: string | null;
  title?: string;
  content?: string;
  priority?: AnnouncementPriority;
  is_published?: boolean;
}

export interface CertificateRecord {
  id: string;
  student_id: string;
  enrollment_code: string;
  student_name: string;
  student_email: string;
  course_id: string;
  course_title: string;
  course_slug: string;
  enrollment_id: string;
  certificate_number: string;
  verification_code: string;
  grade: string | null;
  issued_at: string;
  is_revoked: boolean;
  revoked_reason: string | null;
  verify_path: string;
  download_path: string;
  created_at: string;
  updated_at: string;
}

export interface CertificateListData {
  items: CertificateRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface CertificateIssuePayload {
  enrollment_id: string;
  grade?: string | null;
}

export interface CertificateRevokePayload {
  is_revoked: boolean;
  revoked_reason?: string | null;
}

export interface PublicCertificateVerifyData {
  valid: boolean;
  certificate_number: string;
  verification_code: string;
  student_name: string;
  enrollment_code: string;
  course_title: string;
  course_slug: string;
  course_category: string;
  course_duration: string;
  grade: string | null;
  issued_at: string;
  is_revoked: boolean;
  revoked_reason: string | null;
}

export type InquiryStatus = "new" | "contacted" | "resolved" | "closed";

export interface InstituteInquiryPayload {
  full_name: string;
  email: string;
  phone?: string | null;
  course_id?: string | null;
  message: string;
  website_hp?: string | null;
}

export interface InstituteInquiryRecord {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  course_id: string | null;
  course_title: string | null;
  course_slug: string | null;
  message: string;
  status: InquiryStatus;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface InstituteInquiryListData {
  items: InstituteInquiryRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  counts_by_status: Record<string, number>;
}

export interface CourseOverviewRow {
  course_id: string;
  course_title: string;
  course_slug: string;
  course_status: CourseStatus;
  total_seats: number;
  seats_left: number;
  total_enrollments: number;
  applied_count: number;
  approved_count: number;
  active_count: number;
  completed_count: number;
  dropped_count: number;
}

export interface InstituteOverviewData {
  total_students: number;
  active_students: number;
  total_courses: number;
  active_courses: number;
  total_instructors: number;
  active_batches: number;
  total_enrollments: number;
  active_enrollments: number;
  new_applications: number;
  completed_enrollments: number;
  fees_billed: number;
  fees_collected: number;
  fees_pending: number;
  total_inquiries: number;
  pending_inquiries: number;
  certificates_issued: number;
  courses_by_status: Record<string, number>;
  enrollments_by_status: Record<string, number>;
  fees_by_status: Record<string, number>;
  inquiries_by_status: Record<string, number>;
  enrollments_per_course: CourseOverviewRow[];
}

const API_BASE = "/api/v1";
const NON_REFRESHABLE_PATHS = new Set([
  `${API_BASE}/auth/login`,
  `${API_BASE}/auth/admin/login`,
  `${API_BASE}/auth/signup`,
  `${API_BASE}/auth/refresh`,
  `${API_BASE}/auth/logout`,
  `${API_BASE}/institute/auth/login`,
  `${API_BASE}/institute/auth/signup`,
  `${API_BASE}/institute/auth/activate-student`,
  `${API_BASE}/institute/auth/refresh`,
  `${API_BASE}/institute/auth/logout`,
  `${API_BASE}/institute/auth/session`,
]);

let refreshPromise: Promise<boolean> | null = null;
let studentRefreshPromise: Promise<boolean> | null = null;

async function refreshAccessToken(scope: "default" | "student" = "default"): Promise<boolean> {
  if (scope === "student") {
    if (!studentRefreshPromise) {
      studentRefreshPromise = (async () => {
        try {
          const res = await fetch(`${API_BASE}/institute/auth/refresh`, {
            method: "POST",
            credentials: "include",
          });
          return res.ok;
        } catch {
          return false;
        } finally {
          studentRefreshPromise = null;
        }
      })();
    }
    return studentRefreshPromise;
  }

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });
        return res.ok;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  try {
    const data = await res.json();
    if (data?.success === false) {
      const details = data.errors ?? data?.error?.details;
      let msg = String(data.message || data?.error?.message || "Request failed.").replace(
        /^Value error,\s*/i,
        "",
      );
      if (Array.isArray(details) && details.length > 0 && details[0]?.message) {
        const cleanDetail = String(details[0].message).replace(/^Value error,\s*/i, "");
        const rawField = details[0]?.field ? String(details[0].field) : "";
        const formattedField = rawField
          ? `${rawField
              .replace(/^body\./i, "")
              .replace(/_/g, " ")
              .replace(/\b\w/g, (ch) => ch.toUpperCase())}: `
          : "";
        msg = `${formattedField}${cleanDetail}`;
      }
      return new ApiError(res.status, msg, data?.error?.code || "api_error", details);
    }
    if (data?.error) {
      return new ApiError(
        res.status,
        data.error.message || "Request failed.",
        data.error.code || "api_error",
        data.error.details,
      );
    }
    if (typeof data?.detail === "string") {
      return new ApiError(res.status, data.detail);
    }
  } catch {
    // Response body is not JSON
  }
  return new ApiError(res.status, res.statusText || "Request failed.");
}

async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean; refreshScope?: "default" | "student" } = {},
): Promise<T> {
  const {
    skipAuthRefresh = false,
    refreshScope = "default",
    headers: customHeaders,
    body,
    ...rest
  } = options;
  const url = path.startsWith("/api/") ? path : `${API_BASE}${path}`;

  const headers = new Headers(customHeaders);
  if (!headers.has("X-Requested-With")) {
    headers.set("X-Requested-With", "XMLHttpRequest");
  }
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  if (!isFormData && body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res = await fetch(url, {
    ...rest,
    headers,
    body,
    credentials: "include",
  });

  if (
    res.status === 401 &&
    !skipAuthRefresh &&
    !NON_REFRESHABLE_PATHS.has(url)
  ) {
    const refreshed = await refreshAccessToken(refreshScope);
    if (refreshed) {
      res = await fetch(url, {
        ...rest,
        headers,
        body,
        credentials: "include",
      });
    }
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

export const api = {
  auth: {
    signup: (payload: { email: string; name: string; password: string }) =>
      apiFetch<AuthResponse>("/auth/signup", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    login: (payload: { email: string; password: string }) =>
      apiFetch<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    adminLogin: (payload: { email: string; password: string }) =>
      apiFetch<AuthResponse>("/auth/admin/login", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    changePassword: (payload: { current_password: string; new_password: string }) =>
      apiFetch<AuthResponse>("/auth/change-password", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    logout: () =>
      apiFetch<MessageResponse>("/auth/logout", {
        method: "POST",
      }),
    me: () => apiFetch<UserPublic>("/auth/me"),
    session: () =>
      apiFetch<{ authenticated: boolean; user: UserPublic | null }>("/auth/session", {
        skipAuthRefresh: true,
      }),
    verifyEmail: (token: string) =>
      apiFetch<MessageResponse>("/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ token }),
        skipAuthRefresh: true,
      }),
    resendVerification: (email: string) =>
      apiFetch<MessageResponse>("/auth/resend-verification", {
        method: "POST",
        body: JSON.stringify({ email }),
        skipAuthRefresh: true,
      }),
    forgotPassword: (email: string) =>
      apiFetch<MessageResponse>("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
        skipAuthRefresh: true,
      }),
    resetPassword: (payload: { token: string; new_password: string }) =>
      apiFetch<MessageResponse>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify(payload),
        skipAuthRefresh: true,
      }),
    googleLoginUrl: (nextPath?: string) => {
      const base = process.env.NEXT_PUBLIC_GOOGLE_AUTH_URL || `${API_BASE}/auth/google/login`;
      if (
        nextPath &&
        nextPath.startsWith("/institute") &&
        !nextPath.startsWith("//") &&
        !nextPath.includes("\\")
      ) {
        const sep = base.includes("?") ? "&" : "?";
        return `${base}${sep}next=${encodeURIComponent(nextPath)}`;
      }
      return base;
    },
  },
  users: {
    updateMe: (payload: { name?: string; avatar_url?: string }) =>
      apiFetch<UserPublic>("/users/me", {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    listAll: (page = 1, pageSize = 20) =>
      apiFetch<PaginatedResponse<UserPublic>>(`/users?page=${page}&page_size=${pageSize}`),
    updateRole: (userId: string, role: "user" | "admin") =>
      apiFetch<UserPublic>(`/users/${userId}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      }),
  },
  contact: {
    submit: (payload: ContactCreatePayload) =>
      apiFetch<ContactRecord>("/contact", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    listMine: (page = 1, pageSize = 20) =>
      apiFetch<PaginatedResponse<ContactRecord>>(`/contact/me?page=${page}&page_size=${pageSize}`),
    listAll: (page = 1, pageSize = 20) =>
      apiFetch<PaginatedResponse<ContactRecord>>(`/contact?page=${page}&page_size=${pageSize}`),
    updateStatus: (id: string, status: ContactRecord["status"]) =>
      apiFetch<ContactRecord>(`/contact/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
  },
  newsletter: {
    subscribe: (email: string, website_hp = "") =>
      apiFetch<NewsletterSubscriber>("/newsletter/subscribe", {
        method: "POST",
        body: JSON.stringify({ email, website_hp }),
      }),
    unsubscribe: (email: string) =>
      apiFetch<MessageResponse>("/newsletter/unsubscribe", {
        method: "POST",
        body: JSON.stringify({ email }),
      }),
    listAll: (page = 1, pageSize = 20) =>
      apiFetch<PaginatedResponse<NewsletterSubscriber>>(
        `/newsletter?page=${page}&page_size=${pageSize}&active_only=false`,
      ),
  },
  careers: {
    listJobs: (page = 1, pageSize = 50) =>
      apiFetch<PaginatedResponse<JobPosting>>(`/careers/jobs?page=${page}&page_size=${pageSize}`),
    submitApplication: (formData: FormData) =>
      apiFetch<JobApplicationRecord>("/careers/applications", {
        method: "POST",
        body: formData,
      }),
    listMyApplications: (page = 1, pageSize = 20) =>
      apiFetch<PaginatedResponse<JobApplicationRecord>>(
        `/careers/applications/me?page=${page}&page_size=${pageSize}`,
      ),
    listAllApplications: (page = 1, pageSize = 20) =>
      apiFetch<PaginatedResponse<JobApplicationRecord>>(
        `/careers/applications?page=${page}&page_size=${pageSize}`,
      ),
    updateApplicationStatus: (id: string, status: JobApplicationRecord["status"]) =>
      apiFetch<JobApplicationRecord>(`/careers/applications/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    resumeDownloadUrl: (id: string) => `${API_BASE}/careers/applications/${id}/resume`,
  },
  admin: {
    overview: () => apiFetch<ApiEnvelope<AdminOverviewData>>("/admin/overview"),
    listJobs: (params: { page?: number; pageSize?: number; search?: string; status?: string; category?: string } = {}) => {
      const sp = new URLSearchParams();
      sp.set("page", String(params.page ?? 1));
      sp.set("page_size", String(params.pageSize ?? 20));
      if (params.search?.trim()) sp.set("search", params.search.trim());
      if (params.status) sp.set("status", params.status);
      if (params.category) sp.set("category", params.category);
      return apiFetch<ApiEnvelope<PaginatedResponse<JobPosting>>>(`/admin/jobs?${sp.toString()}`);
    },
    createJob: (payload: JobCreatePayload) =>
      apiFetch<ApiEnvelope<JobPosting>>("/admin/jobs", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    updateJob: (id: string, payload: Partial<JobCreatePayload>) =>
      apiFetch<ApiEnvelope<JobPosting>>(`/admin/jobs/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    toggleJobStatus: (id: string) =>
      apiFetch<ApiEnvelope<JobPosting>>(`/admin/jobs/${id}/toggle-status`, {
        method: "PATCH",
      }),
    deleteJob: (id: string) =>
      apiFetch<ApiEnvelope<{ id: string; deleted_at: string; preserved_applications: number }>>(
        `/admin/jobs/${id}`,
        { method: "DELETE" },
      ),
    listApplications: (params: {
      page?: number;
      pageSize?: number;
      search?: string;
      jobId?: string;
      status?: string;
      dateFrom?: string;
      dateTo?: string;
      sortBy?: string;
      sortDir?: "asc" | "desc";
    } = {}) => {
      const sp = new URLSearchParams();
      sp.set("page", String(params.page ?? 1));
      sp.set("page_size", String(params.pageSize ?? 15));
      if (params.search?.trim()) sp.set("search", params.search.trim());
      if (params.jobId) sp.set("job_id", params.jobId);
      if (params.status) sp.set("status", params.status);
      if (params.dateFrom) sp.set("date_from", params.dateFrom);
      if (params.dateTo) sp.set("date_to", params.dateTo);
      if (params.sortBy) sp.set("sort_by", params.sortBy);
      if (params.sortDir) sp.set("sort_dir", params.sortDir);
      return apiFetch<ApiEnvelope<AdminApplicationsListData>>(`/admin/applications?${sp.toString()}`);
    },
    getApplication: (id: string) =>
      apiFetch<ApiEnvelope<JobApplicationRecord>>(`/admin/applications/${id}`),
    updateApplication: (
      id: string,
      payload: { status?: JobApplicationRecord["status"]; admin_notes?: string | null },
    ) =>
      apiFetch<ApiEnvelope<JobApplicationRecord>>(`/admin/applications/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    exportApplicationsCsvUrl: (params: {
      search?: string;
      jobId?: string;
      status?: string;
      dateFrom?: string;
      dateTo?: string;
    } = {}) => {
      const sp = new URLSearchParams();
      if (params.search?.trim()) sp.set("search", params.search.trim());
      if (params.jobId) sp.set("job_id", params.jobId);
      if (params.status) sp.set("status", params.status);
      if (params.dateFrom) sp.set("date_from", params.dateFrom);
      if (params.dateTo) sp.set("date_to", params.dateTo);
      const q = sp.toString();
      return `${API_BASE}/admin/applications/export${q ? `?${q}` : ""}`;
    },
    resumeUrl: (id: string, inline = false) =>
      `${API_BASE}/admin/applications/${id}/resume${inline ? "?inline=true" : ""}`,
  },
  chat: {
    sendMessage: (payload: { session_id?: string; message: string }) =>
      apiFetch<ChatReplyResponse>("/chat/messages", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  },
  institute: {
    listCourses: (
      params: {
        page?: number;
        pageSize?: number;
        search?: string;
        category?: string;
        level?: string;
        isFeatured?: boolean;
        sortBy?: string;
        sortDir?: "asc" | "desc";
      } = {},
    ) => {
      const sp = new URLSearchParams();
      sp.set("page", String(params.page ?? 1));
      sp.set("page_size", String(params.pageSize ?? 12));
      if (params.search?.trim()) sp.set("search", params.search.trim());
      if (params.category) sp.set("category", params.category);
      if (params.level) sp.set("level", params.level);
      if (params.isFeatured !== undefined) sp.set("is_featured", String(params.isFeatured));
      if (params.sortBy) sp.set("sort_by", params.sortBy);
      if (params.sortDir) sp.set("sort_dir", params.sortDir);
      return apiFetch<ApiEnvelope<PaginatedResponse<CourseRecord>>>(`/institute/courses?${sp.toString()}`);
    },
    getCourseBySlug: (slug: string) =>
      apiFetch<ApiEnvelope<CourseRecord>>(`/institute/courses/${encodeURIComponent(slug)}`),
    listCategories: () => apiFetch<ApiEnvelope<CategorySummary[]>>("/institute/categories"),
    verifyCertificate: (code: string) =>
      apiFetch<ApiEnvelope<PublicCertificateVerifyData>>(
        `/institute/verify/${encodeURIComponent(code)}`,
      ),
    submitInquiry: (payload: InstituteInquiryPayload) =>
      apiFetch<ApiEnvelope<InstituteInquiryRecord>>("/institute/inquiries", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    admin: {
      uploadThumbnail: (file: File) => {
        const fd = new FormData();
        fd.append("file", file);
        return apiFetch<ApiEnvelope<ThumbnailUploadData>>("/institute/admin/uploads/thumbnail", {
          method: "POST",
          body: fd,
        });
      },
      listInstructors: (
        params: {
          page?: number;
          pageSize?: number;
          search?: string;
          isActive?: boolean;
          sortBy?: string;
          sortDir?: "asc" | "desc";
        } = {},
      ) => {
        const sp = new URLSearchParams();
        sp.set("page", String(params.page ?? 1));
        sp.set("page_size", String(params.pageSize ?? 20));
        if (params.search?.trim()) sp.set("search", params.search.trim());
        if (params.isActive !== undefined) sp.set("is_active", String(params.isActive));
        if (params.sortBy) sp.set("sort_by", params.sortBy);
        if (params.sortDir) sp.set("sort_dir", params.sortDir);
        return apiFetch<ApiEnvelope<PaginatedResponse<InstructorRecord>>>(
          `/institute/admin/instructors?${sp.toString()}`,
        );
      },
      createInstructor: (payload: InstructorPayload) =>
        apiFetch<ApiEnvelope<InstructorRecord>>("/institute/admin/instructors", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      updateInstructor: (id: string, payload: Partial<InstructorPayload>) =>
        apiFetch<ApiEnvelope<InstructorRecord>>(`/institute/admin/instructors/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      toggleInstructorActive: (id: string) =>
        apiFetch<ApiEnvelope<InstructorRecord>>(`/institute/admin/instructors/${id}/toggle-active`, {
          method: "PATCH",
        }),
      deleteInstructor: (id: string) =>
        apiFetch<ApiEnvelope<{ id: string; deleted_at: string; detached_courses: number }>>(
          `/institute/admin/instructors/${id}`,
          { method: "DELETE" },
        ),
      listCourses: (
        params: {
          page?: number;
          pageSize?: number;
          search?: string;
          category?: string;
          level?: string;
          status?: string;
          instructorId?: string;
          sortBy?: string;
          sortDir?: "asc" | "desc";
        } = {},
      ) => {
        const sp = new URLSearchParams();
        sp.set("page", String(params.page ?? 1));
        sp.set("page_size", String(params.pageSize ?? 15));
        if (params.search?.trim()) sp.set("search", params.search.trim());
        if (params.category) sp.set("category", params.category);
        if (params.level) sp.set("level", params.level);
        if (params.status) sp.set("status", params.status);
        if (params.instructorId) sp.set("instructor_id", params.instructorId);
        if (params.sortBy) sp.set("sort_by", params.sortBy);
        if (params.sortDir) sp.set("sort_dir", params.sortDir);
        return apiFetch<ApiEnvelope<PaginatedResponse<CourseRecord>>>(
          `/institute/admin/courses?${sp.toString()}`,
        );
      },
      createCourse: (payload: CoursePayload) =>
        apiFetch<ApiEnvelope<CourseRecord>>("/institute/admin/courses", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      updateCourse: (id: string, payload: Partial<CoursePayload>) =>
        apiFetch<ApiEnvelope<CourseRecord>>(`/institute/admin/courses/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      toggleCourseStatus: (id: string) =>
        apiFetch<ApiEnvelope<CourseRecord>>(`/institute/admin/courses/${id}/toggle-status`, {
          method: "PATCH",
        }),
      deleteCourse: (id: string) =>
        apiFetch<ApiEnvelope<{ id: string; deleted_at: string; preserved_enrollments: number }>>(
          `/institute/admin/courses/${id}`,
          { method: "DELETE" },
        ),
      listBatches: (
        params: {
          page?: number;
          pageSize?: number;
          search?: string;
          courseId?: string;
          instructorId?: string;
          status?: string;
          sortBy?: string;
          sortDir?: "asc" | "desc";
        } = {},
      ) => {
        const sp = new URLSearchParams();
        sp.set("page", String(params.page ?? 1));
        sp.set("page_size", String(params.pageSize ?? 20));
        if (params.search?.trim()) sp.set("search", params.search.trim());
        if (params.courseId) sp.set("course_id", params.courseId);
        if (params.instructorId) sp.set("instructor_id", params.instructorId);
        if (params.status) sp.set("status", params.status);
        if (params.sortBy) sp.set("sort_by", params.sortBy);
        if (params.sortDir) sp.set("sort_dir", params.sortDir);
        return apiFetch<ApiEnvelope<PaginatedResponse<BatchRecord>>>(
          `/institute/admin/batches?${sp.toString()}`,
        );
      },
      createBatch: (payload: BatchPayload) =>
        apiFetch<ApiEnvelope<BatchRecord>>("/institute/admin/batches", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      updateBatch: (id: string, payload: Partial<BatchPayload>) =>
        apiFetch<ApiEnvelope<BatchRecord>>(`/institute/admin/batches/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      deleteBatch: (id: string) =>
        apiFetch<ApiEnvelope<{ id: string; deleted_at: string; detached_enrollments: number }>>(
          `/institute/admin/batches/${id}`,
          { method: "DELETE" },
        ),
      listEnrollments: (
        params: {
          page?: number;
          pageSize?: number;
          search?: string;
          courseId?: string;
          batchId?: string;
          studentId?: string;
          status?: string;
        } = {},
      ) => {
        const sp = new URLSearchParams();
        sp.set("page", String(params.page ?? 1));
        sp.set("page_size", String(params.pageSize ?? 15));
        if (params.search?.trim()) sp.set("search", params.search.trim());
        if (params.courseId) sp.set("course_id", params.courseId);
        if (params.batchId) sp.set("batch_id", params.batchId);
        if (params.studentId) sp.set("student_id", params.studentId);
        if (params.status) sp.set("status", params.status);
        return apiFetch<ApiEnvelope<AdminEnrollmentListData>>(
          `/institute/admin/enrollments?${sp.toString()}`,
        );
      },
      updateEnrollment: (id: string, payload: AdminEnrollmentUpdatePayload) =>
        apiFetch<ApiEnvelope<EnrollmentRecord>>(`/institute/admin/enrollments/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      listStudents: (
        params: {
          page?: number;
          pageSize?: number;
          search?: string;
          isActive?: boolean;
        } = {},
      ) => {
        const sp = new URLSearchParams();
        sp.set("page", String(params.page ?? 1));
        sp.set("page_size", String(params.pageSize ?? 20));
        if (params.search?.trim()) sp.set("search", params.search.trim());
        if (params.isActive !== undefined) sp.set("is_active", String(params.isActive));
        return apiFetch<ApiEnvelope<PaginatedResponse<StudentProfileRecord>>>(
          `/institute/admin/students?${sp.toString()}`,
        );
      },
      updateStudent: (id: string, payload: AdminStudentUpdatePayload) =>
        apiFetch<ApiEnvelope<StudentProfileRecord>>(`/institute/admin/students/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      exportStudentsCsvUrl: (params: { search?: string; isActive?: boolean } = {}) => {
        const sp = new URLSearchParams();
        if (params.search?.trim()) sp.set("search", params.search.trim());
        if (params.isActive !== undefined) sp.set("is_active", String(params.isActive));
        const q = sp.toString();
        return `${API_BASE}/institute/admin/students/export${q ? `?${q}` : ""}`;
      },
      getAttendanceSheet: (batchId: string, attendanceDate: string) => {
        const sp = new URLSearchParams({
          batch_id: batchId,
          attendance_date: attendanceDate,
        });
        return apiFetch<ApiEnvelope<AttendanceSheetData>>(
          `/institute/admin/attendance/sheet?${sp.toString()}`,
        );
      },
      markAttendanceBulk: (payload: AttendanceBulkMarkPayload) =>
        apiFetch<ApiEnvelope<AttendanceRecord[]>>("/institute/admin/attendance/bulk", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      listAttendance: (
        params: {
          page?: number;
          pageSize?: number;
          batchId?: string;
          studentId?: string;
          status?: string;
          attendanceDate?: string;
        } = {},
      ) => {
        const sp = new URLSearchParams();
        if (params.page) sp.set("page", String(params.page));
        if (params.pageSize) sp.set("page_size", String(params.pageSize));
        if (params.batchId) sp.set("batch_id", params.batchId);
        if (params.studentId) sp.set("student_id", params.studentId);
        if (params.status) sp.set("status", params.status);
        if (params.attendanceDate) sp.set("attendance_date", params.attendanceDate);
        const q = sp.toString();
        return apiFetch<ApiEnvelope<AttendanceListData>>(
          `/institute/admin/attendance${q ? `?${q}` : ""}`,
        );
      },
      listResults: (
        params: {
          page?: number;
          pageSize?: number;
          search?: string;
          studentId?: string;
          courseId?: string;
          assessmentType?: string;
        } = {},
      ) => {
        const sp = new URLSearchParams();
        if (params.page) sp.set("page", String(params.page));
        if (params.pageSize) sp.set("page_size", String(params.pageSize));
        if (params.search?.trim()) sp.set("search", params.search.trim());
        if (params.studentId) sp.set("student_id", params.studentId);
        if (params.courseId) sp.set("course_id", params.courseId);
        if (params.assessmentType) sp.set("assessment_type", params.assessmentType);
        const q = sp.toString();
        return apiFetch<ApiEnvelope<ResultListData>>(
          `/institute/admin/results${q ? `?${q}` : ""}`,
        );
      },
      createResult: (payload: ResultCreatePayload) =>
        apiFetch<ApiEnvelope<ResultRecord>>("/institute/admin/results", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      updateResult: (id: string, payload: ResultUpdatePayload) =>
        apiFetch<ApiEnvelope<ResultRecord>>(`/institute/admin/results/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      deleteResult: (id: string) =>
        apiFetch<ApiEnvelope<Record<string, unknown>>>(`/institute/admin/results/${id}`, {
          method: "DELETE",
        }),
      listFees: (
        params: {
          page?: number;
          pageSize?: number;
          search?: string;
          studentId?: string;
          courseId?: string;
          status?: string;
        } = {},
      ) => {
        const sp = new URLSearchParams();
        if (params.page) sp.set("page", String(params.page));
        if (params.pageSize) sp.set("page_size", String(params.pageSize));
        if (params.search?.trim()) sp.set("search", params.search.trim());
        if (params.studentId) sp.set("student_id", params.studentId);
        if (params.courseId) sp.set("course_id", params.courseId);
        if (params.status) sp.set("status", params.status);
        const q = sp.toString();
        return apiFetch<ApiEnvelope<FeeListData>>(
          `/institute/admin/fees${q ? `?${q}` : ""}`,
        );
      },
      createFee: (payload: FeeCreatePayload) =>
        apiFetch<ApiEnvelope<FeeRecord>>("/institute/admin/fees", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      updateFee: (id: string, payload: FeeUpdatePayload) =>
        apiFetch<ApiEnvelope<FeeRecord>>(`/institute/admin/fees/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      recordFeePayment: (id: string, payload: FeePaymentPayload) =>
        apiFetch<ApiEnvelope<FeeRecord>>(`/institute/admin/fees/${id}/payments`, {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      deleteFee: (id: string) =>
        apiFetch<ApiEnvelope<Record<string, unknown>>>(`/institute/admin/fees/${id}`, {
          method: "DELETE",
        }),
      listAnnouncements: (
        params: {
          page?: number;
          pageSize?: number;
          search?: string;
          courseId?: string;
          priority?: string;
          isPublished?: boolean;
        } = {},
      ) => {
        const sp = new URLSearchParams();
        if (params.page) sp.set("page", String(params.page));
        if (params.pageSize) sp.set("page_size", String(params.pageSize));
        if (params.search?.trim()) sp.set("search", params.search.trim());
        if (params.courseId) sp.set("course_id", params.courseId);
        if (params.priority) sp.set("priority", params.priority);
        if (params.isPublished !== undefined) sp.set("is_published", String(params.isPublished));
        const q = sp.toString();
        return apiFetch<ApiEnvelope<AnnouncementListData>>(
          `/institute/admin/announcements${q ? `?${q}` : ""}`,
        );
      },
      createAnnouncement: (payload: AnnouncementCreatePayload) =>
        apiFetch<ApiEnvelope<AnnouncementRecord>>("/institute/admin/announcements", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      updateAnnouncement: (id: string, payload: AnnouncementUpdatePayload) =>
        apiFetch<ApiEnvelope<AnnouncementRecord>>(`/institute/admin/announcements/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      deleteAnnouncement: (id: string) =>
        apiFetch<ApiEnvelope<Record<string, unknown>>>(`/institute/admin/announcements/${id}`, {
          method: "DELETE",
        }),
      listCertificates: (
        params: {
          page?: number;
          pageSize?: number;
          search?: string;
          courseId?: string;
          isRevoked?: boolean;
        } = {},
      ) => {
        const sp = new URLSearchParams();
        if (params.page) sp.set("page", String(params.page));
        if (params.pageSize) sp.set("page_size", String(params.pageSize));
        if (params.search?.trim()) sp.set("search", params.search.trim());
        if (params.courseId) sp.set("course_id", params.courseId);
        if (params.isRevoked !== undefined) sp.set("is_revoked", String(params.isRevoked));
        const q = sp.toString();
        return apiFetch<ApiEnvelope<CertificateListData>>(
          `/institute/admin/certificates${q ? `?${q}` : ""}`,
        );
      },
      issueCertificate: (payload: CertificateIssuePayload) =>
        apiFetch<ApiEnvelope<CertificateRecord>>("/institute/admin/certificates", {
          method: "POST",
          body: JSON.stringify(payload),
        }),
      revokeCertificate: (id: string, payload: CertificateRevokePayload) =>
        apiFetch<ApiEnvelope<CertificateRecord>>(`/institute/admin/certificates/${id}/revoke`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      deleteCertificate: (id: string) =>
        apiFetch<ApiEnvelope<Record<string, unknown>>>(`/institute/admin/certificates/${id}`, {
          method: "DELETE",
        }),
      getOverview: () =>
        apiFetch<ApiEnvelope<InstituteOverviewData>>("/institute/admin/overview"),
      listInquiries: (
        params: {
          page?: number;
          pageSize?: number;
          search?: string;
          status?: string;
          courseId?: string;
        } = {},
      ) => {
        const sp = new URLSearchParams();
        if (params.page) sp.set("page", String(params.page));
        if (params.pageSize) sp.set("page_size", String(params.pageSize));
        if (params.search?.trim()) sp.set("search", params.search.trim());
        if (params.status) sp.set("status", params.status);
        if (params.courseId) sp.set("course_id", params.courseId);
        const q = sp.toString();
        return apiFetch<ApiEnvelope<InstituteInquiryListData>>(
          `/institute/admin/inquiries${q ? `?${q}` : ""}`,
        );
      },
      updateInquiry: (
        id: string,
        payload: { status?: InquiryStatus; admin_notes?: string | null },
      ) =>
        apiFetch<ApiEnvelope<InstituteInquiryRecord>>(`/institute/admin/inquiries/${id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }),
      deleteInquiry: (id: string) =>
        apiFetch<ApiEnvelope<Record<string, unknown>>>(`/institute/admin/inquiries/${id}`, {
          method: "DELETE",
        }),
    },
    auth: {
      signup: (payload: {
        name: string;
        email: string;
        password: string;
        phone?: string | null;
        city?: string | null;
        education?: string | null;
        website_hp?: string;
      }) =>
        apiFetch<ApiEnvelope<StudentAuthData>>("/institute/auth/signup", {
          method: "POST",
          body: JSON.stringify(payload),
          skipAuthRefresh: true,
        }),
      login: (payload: { email: string; password: string }) =>
        apiFetch<ApiEnvelope<StudentAuthData>>("/institute/auth/login", {
          method: "POST",
          body: JSON.stringify(payload),
          skipAuthRefresh: true,
        }),
      activateStudent: (payload?: {
        phone?: string | null;
        city?: string | null;
        education?: string | null;
      }) =>
        apiFetch<ApiEnvelope<StudentAuthData>>("/institute/auth/activate-student", {
          method: "POST",
          body: payload ? JSON.stringify(payload) : undefined,
          skipAuthRefresh: true,
        }),
      session: () =>
        apiFetch<ApiEnvelope<StudentSessionData>>("/institute/auth/session", {
          skipAuthRefresh: true,
        }),
      refresh: () =>
        apiFetch<ApiEnvelope<StudentSessionData>>("/institute/auth/refresh", {
          method: "POST",
          skipAuthRefresh: true,
        }),
      logout: () =>
        apiFetch<ApiEnvelope<{ logged_out: boolean }>>("/institute/auth/logout", {
          method: "POST",
          skipAuthRefresh: true,
        }),
    },
    student: {
      me: () =>
        apiFetch<ApiEnvelope<StudentProfileRecord>>("/institute/student/me", {
          refreshScope: "student",
        }),
      updateMe: (payload: StudentProfileUpdatePayload) =>
        apiFetch<ApiEnvelope<StudentProfileRecord>>("/institute/student/me", {
          method: "PATCH",
          body: JSON.stringify(payload),
          refreshScope: "student",
        }),
      listEnrollments: () =>
        apiFetch<ApiEnvelope<EnrollmentRecord[]>>("/institute/student/enrollments", {
          refreshScope: "student",
        }),
      applyCourse: (payload: EnrollmentApplyPayload) =>
        apiFetch<ApiEnvelope<EnrollmentRecord>>("/institute/student/enrollments", {
          method: "POST",
          body: JSON.stringify(payload),
          refreshScope: "student",
        }),
      getAttendance: (batchId?: string) => {
        const sp = new URLSearchParams();
        if (batchId) sp.set("batch_id", batchId);
        const q = sp.toString();
        return apiFetch<ApiEnvelope<StudentAttendanceSummary>>(
          `/institute/student/attendance${q ? `?${q}` : ""}`,
          { refreshScope: "student" },
        );
      },
      listResults: (courseId?: string) => {
        const sp = new URLSearchParams();
        if (courseId) sp.set("course_id", courseId);
        const q = sp.toString();
        return apiFetch<ApiEnvelope<ResultRecord[]>>(
          `/institute/student/results${q ? `?${q}` : ""}`,
          { refreshScope: "student" },
        );
      },
      listFees: () =>
        apiFetch<ApiEnvelope<StudentFeesSummaryData>>("/institute/student/fees", {
          refreshScope: "student",
        }),
      listAnnouncements: () =>
        apiFetch<ApiEnvelope<AnnouncementRecord[]>>("/institute/student/announcements", {
          refreshScope: "student",
        }),
      listCertificates: () =>
        apiFetch<ApiEnvelope<CertificateRecord[]>>("/institute/student/certificates", {
          refreshScope: "student",
        }),
      certificateDownloadUrl: (certificateId: string) =>
        `${API_BASE}/institute/student/certificates/${certificateId}/download`,
    },
  },
};
