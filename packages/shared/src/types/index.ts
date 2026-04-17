// ─── Enums ────────────────────────────────────────────────────────────────────

export type TRole = 'SUPER_ADMIN' | 'SCHOOL_ADMIN' | 'TEACHER' | 'PARENT' | 'STUDENT'

export type TPaymentStatus = 'PENDING' | 'VALIDATED' | 'REJECTED'

// ─── Entities ─────────────────────────────────────────────────────────────────

export interface TSchool {
  id: string
  name: string
  slug: string
  createdAt: string
}

export interface TUser {
  id: string
  email: string
  role: TRole
  firstName: string
  lastName: string
  schoolId: string
  createdAt: string
}

export interface TClass {
  id: string
  name: string
  level: string
  schoolId: string
}

export interface TSubject {
  id: string
  name: string
  schoolId: string
}

export interface TSchedule {
  id: string
  classId: string
  dayOfWeek: number
  startTime: string
  endTime: string
  subjectId: string
  teacherId: string
  room?: string
}

export interface THomework {
  id: string
  title: string
  description: string
  dueDate: string
  classId: string
  subjectId: string
  teacherId: string
  schoolId: string
  createdAt: string
}

export interface TExam {
  id: string
  title: string
  date: string
  startTime: string
  endTime: string
  classId: string
  subjectId: string
  trimester: 1 | 2 | 3
  schoolId: string
}

export interface TGrade {
  id: string
  value: number
  studentId: string
  examId: string
  subjectId: string
  trimester: 1 | 2 | 3
  schoolId: string
}

export interface TPayment {
  id: string
  studentId: string
  trimester: 1 | 2 | 3
  status: TPaymentStatus
  paidAt?: string
  amount: number
  schoolId: string
  createdAt: string
}

// ─── API response wrappers ─────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T
  meta?: {
    total: number
    page: number
    limit: number
  }
}

export interface ApiError {
  error: {
    code: string
    message: string
  }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export interface TJwtPayload {
  userId: string
  role: TRole
  schoolId: string
}

export interface TLoginResponse {
  token: string
  user: TUser
}
