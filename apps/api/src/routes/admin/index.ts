import { FastifyPluginAsync } from 'fastify'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import { withAuth, withRole } from '../../middlewares/auth'

const createClassSchema = z.object({
  name: z.string().min(1),
  level: z.string().min(1),
})

const createStudentSchema = z.object({
  email: z.string().email(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  password: z.string().min(6),
})

const adminRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', withAuth)
  fastify.addHook('preHandler', withRole(['SCHOOL_ADMIN', 'SUPER_ADMIN']))

  // ─── Classes ──────────────────────────────────────────────────────────────
  fastify.get('/classes', async (request, reply) => {
    const { schoolId } = request.user
    const classes = await prisma.class.findMany({ where: { schoolId } })
    return reply.send({ data: classes })
  })

  fastify.post('/classes', async (request, reply) => {
    const body = createClassSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: { code: 'VALIDATION_ERROR', message: body.error.message } })
    }
    const { schoolId } = request.user
    const cls = await prisma.class.create({ data: { ...body.data, schoolId } })
    return reply.code(201).send({ data: cls })
  })

  // ─── Students ─────────────────────────────────────────────────────────────
  fastify.get('/students', async (request, reply) => {
    const { schoolId } = request.user
    const students = await prisma.user.findMany({
      where: { schoolId, role: 'STUDENT' },
      select: { id: true, email: true, firstName: true, lastName: true, role: true, schoolId: true, createdAt: true },
    })
    return reply.send({ data: students })
  })

  fastify.post('/students', async (request, reply) => {
    const body = createStudentSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: { code: 'VALIDATION_ERROR', message: body.error.message } })
    }
    const { schoolId } = request.user
    const hashed = await bcrypt.hash(body.data.password, 12)
    const student = await prisma.user.create({
      data: { ...body.data, password: hashed, role: 'STUDENT', schoolId },
      select: { id: true, email: true, firstName: true, lastName: true, role: true, schoolId: true, createdAt: true },
    })
    return reply.code(201).send({ data: student })
  })

  // ─── Payments ─────────────────────────────────────────────────────────────
  fastify.get('/payments', async (request, reply) => {
    const { schoolId } = request.user
    const { trimester } = request.query as { trimester?: string }
    const where: any = { schoolId }
    if (trimester) where.trimester = parseInt(trimester, 10)
    const payments = await prisma.payment.findMany({ where })
    return reply.send({ data: payments })
  })

  fastify.patch('/payments/:id/validate', async (request, reply) => {
    const { schoolId } = request.user
    const { id } = request.params as { id: string }
    const payment = await prisma.payment.findFirst({ where: { id, schoolId } })
    if (!payment) {
      return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Payment not found' } })
    }
    const updated = await prisma.payment.update({
      where: { id },
      data: { status: 'VALIDATED', paidAt: new Date() },
    })
    return reply.send({ data: updated })
  })

  // ─── Exams ────────────────────────────────────────────────────────────────
  fastify.get('/exams', async (request, reply) => {
    const { schoolId } = request.user
    const exams = await prisma.exam.findMany({ where: { schoolId } })
    return reply.send({ data: exams })
  })

  fastify.post('/exams', async (request, reply) => {
    const examSchema = z.object({
      title: z.string().min(1),
      date: z.string(),
      startTime: z.string(),
      endTime: z.string(),
      classId: z.string(),
      subjectId: z.string(),
      trimester: z.number().int().min(1).max(3),
    })
    const body = examSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: { code: 'VALIDATION_ERROR', message: body.error.message } })
    }
    const { schoolId } = request.user
    const exam = await prisma.exam.create({
      data: { ...body.data, date: new Date(body.data.date), schoolId },
    })
    return reply.code(201).send({ data: exam })
  })
}

export default adminRoutes
