import { buildApp } from '../index'
import { FastifyInstance } from 'fastify'
import { signToken } from '../middlewares/auth'

// Mock Prisma
jest.mock('../lib/prisma', () => ({
  prisma: {
    school: {
      findUnique: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
    class: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    payment: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    exam: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    homework: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    grade: {
      findMany: jest.fn(),
    },
    classStudent: {
      findFirst: jest.fn(),
    },
    classTeacher: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    schedule: {
      findMany: jest.fn(),
    },
  },
}))

import { prisma } from '../lib/prisma'
const mockPrisma = prisma as jest.Mocked<typeof prisma>

describe('Health check', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildApp()
  })

  afterAll(async () => {
    await app.close()
  })

  it('GET /health returns ok', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' })
    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body)).toEqual({ status: 'ok' })
  })
})

describe('Auth routes', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildApp()
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('POST /auth/login - missing fields returns 400', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'not-an-email' },
    })
    expect(res.statusCode).toBe(400)
  })

  it('POST /auth/login - school not found returns 401', async () => {
    ;(mockPrisma.school.findUnique as jest.Mock).mockResolvedValue(null)

    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'admin@test.com', password: 'password123', schoolSlug: 'unknown-school' },
    })
    expect(res.statusCode).toBe(401)
    expect(JSON.parse(res.body).error.code).toBe('INVALID_CREDENTIALS')
  })

  it('POST /auth/login - user not found returns 401', async () => {
    ;(mockPrisma.school.findUnique as jest.Mock).mockResolvedValue({ id: 'school1', slug: 'test-school' })
    ;(mockPrisma.user.findUnique as jest.Mock).mockResolvedValue(null)

    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'notfound@test.com', password: 'password123', schoolSlug: 'test-school' },
    })
    expect(res.statusCode).toBe(401)
  })

  it('POST /auth/logout - without token returns 401', async () => {
    const res = await app.inject({ method: 'POST', url: '/auth/logout' })
    expect(res.statusCode).toBe(401)
  })
})

describe('Admin routes', () => {
  let app: FastifyInstance
  let adminToken: string

  beforeAll(async () => {
    app = await buildApp()
    adminToken = await signToken({ userId: 'user1', role: 'SCHOOL_ADMIN', schoolId: 'school1' })
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('GET /admin/classes - no token returns 401', async () => {
    const res = await app.inject({ method: 'GET', url: '/admin/classes' })
    expect(res.statusCode).toBe(401)
  })

  it('GET /admin/classes - returns class list', async () => {
    const mockClasses = [{ id: 'c1', name: '6ème A', level: '6ème', schoolId: 'school1' }]
    ;(mockPrisma.class.findMany as jest.Mock).mockResolvedValue(mockClasses)

    const res = await app.inject({
      method: 'GET',
      url: '/admin/classes',
      headers: { authorization: `Bearer ${adminToken}` },
    })
    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body).data).toEqual(mockClasses)
  })

  it('POST /admin/classes - creates a class', async () => {
    const newClass = { id: 'c2', name: '5ème B', level: '5ème', schoolId: 'school1' }
    ;(mockPrisma.class.create as jest.Mock).mockResolvedValue(newClass)

    const res = await app.inject({
      method: 'POST',
      url: '/admin/classes',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { name: '5ème B', level: '5ème' },
    })
    expect(res.statusCode).toBe(201)
    expect(JSON.parse(res.body).data).toEqual(newClass)
  })

  it('GET /admin/payments - filters by trimester', async () => {
    ;(mockPrisma.payment.findMany as jest.Mock).mockResolvedValue([])

    const res = await app.inject({
      method: 'GET',
      url: '/admin/payments?trimester=1',
      headers: { authorization: `Bearer ${adminToken}` },
    })
    expect(res.statusCode).toBe(200)
    expect(mockPrisma.payment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ trimester: 1 }) })
    )
  })

  it('PATCH /admin/payments/:id/validate - payment not found returns 404', async () => {
    ;(mockPrisma.payment.findFirst as jest.Mock).mockResolvedValue(null)

    const res = await app.inject({
      method: 'PATCH',
      url: '/admin/payments/nonexistent/validate',
      headers: { authorization: `Bearer ${adminToken}` },
    })
    expect(res.statusCode).toBe(404)
  })

  it('GET /admin/students - returns student list', async () => {
    ;(mockPrisma.user.findMany as jest.Mock).mockResolvedValue([])

    const res = await app.inject({
      method: 'GET',
      url: '/admin/students',
      headers: { authorization: `Bearer ${adminToken}` },
    })
    expect(res.statusCode).toBe(200)
  })
})

describe('Teacher routes', () => {
  let app: FastifyInstance
  let teacherToken: string

  beforeAll(async () => {
    app = await buildApp()
    teacherToken = await signToken({ userId: 'teacher1', role: 'TEACHER', schoolId: 'school1' })
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('GET /teacher/classes - returns teacher classes', async () => {
    ;(mockPrisma.classTeacher.findMany as jest.Mock).mockResolvedValue([
      { class: { id: 'c1', name: '6ème A', level: '6ème', schoolId: 'school1' } },
    ])

    const res = await app.inject({
      method: 'GET',
      url: '/teacher/classes',
      headers: { authorization: `Bearer ${teacherToken}` },
    })
    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.data).toHaveLength(1)
  })

  it('POST /teacher/homeworks - teacher not assigned to class returns 403', async () => {
    ;(mockPrisma.classTeacher.findFirst as jest.Mock).mockResolvedValue(null)

    const res = await app.inject({
      method: 'POST',
      url: '/teacher/homeworks',
      headers: { authorization: `Bearer ${teacherToken}` },
      payload: {
        title: 'Exercice 1',
        description: 'Faire les exercices p.42',
        dueDate: '2026-05-01',
        classId: 'c1',
        subjectId: 's1',
      },
    })
    expect(res.statusCode).toBe(403)
  })

  it('POST /teacher/homeworks - creates homework successfully', async () => {
    ;(mockPrisma.classTeacher.findFirst as jest.Mock).mockResolvedValue({ classId: 'c1', teacherId: 'teacher1' })
    const hw = { id: 'hw1', title: 'Exercice 1', schoolId: 'school1' }
    ;(mockPrisma.homework.create as jest.Mock).mockResolvedValue(hw)

    const res = await app.inject({
      method: 'POST',
      url: '/teacher/homeworks',
      headers: { authorization: `Bearer ${teacherToken}` },
      payload: {
        title: 'Exercice 1',
        description: 'Faire les exercices p.42',
        dueDate: '2026-05-01',
        classId: 'c1',
        subjectId: 's1',
      },
    })
    expect(res.statusCode).toBe(201)
  })

  it('GET /teacher/classes - admin token returns 403', async () => {
    const adminToken = await signToken({ userId: 'admin1', role: 'SCHOOL_ADMIN', schoolId: 'school1' })
    const res = await app.inject({
      method: 'GET',
      url: '/teacher/classes',
      headers: { authorization: `Bearer ${adminToken}` },
    })
    expect(res.statusCode).toBe(403)
  })
})

describe('Student routes', () => {
  let app: FastifyInstance
  let parentToken: string

  beforeAll(async () => {
    app = await buildApp()
    parentToken = await signToken({ userId: 'parent1', role: 'PARENT', schoolId: 'school1' })
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('GET /student/:id/schedule - returns empty if no class', async () => {
    ;(mockPrisma.classStudent.findFirst as jest.Mock).mockResolvedValue(null)

    const res = await app.inject({
      method: 'GET',
      url: '/student/student1/schedule',
      headers: { authorization: `Bearer ${parentToken}` },
    })
    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body).data).toEqual([])
  })

  it('GET /student/:id/average - returns null when no grades', async () => {
    ;(mockPrisma.grade.findMany as jest.Mock).mockResolvedValue([])

    const res = await app.inject({
      method: 'GET',
      url: '/student/student1/average?trimester=1',
      headers: { authorization: `Bearer ${parentToken}` },
    })
    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body).data.average).toBeNull()
  })

  it('GET /student/:id/average - calculates average correctly', async () => {
    ;(mockPrisma.grade.findMany as jest.Mock).mockResolvedValue([
      { value: 15 },
      { value: 17 },
      { value: 13 },
    ])

    const res = await app.inject({
      method: 'GET',
      url: '/student/student1/average?trimester=1',
      headers: { authorization: `Bearer ${parentToken}` },
    })
    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body).data.average).toBe(15)
  })
})
