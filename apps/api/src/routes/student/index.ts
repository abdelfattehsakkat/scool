import { FastifyPluginAsync } from 'fastify'
import { prisma } from '../../lib/prisma'
import { withAuth, withRole } from '../../middlewares/auth'

const studentRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', withAuth)
  fastify.addHook('preHandler', withRole(['PARENT', 'STUDENT', 'SCHOOL_ADMIN', 'SUPER_ADMIN']))

  fastify.get('/:studentId/schedule', async (request, reply) => {
    const { studentId } = request.params as { studentId: string }
    const { schoolId } = request.user

    const classStudent = await prisma.classStudent.findFirst({ where: { studentId } })
    if (!classStudent) {
      return reply.send({ data: [] })
    }

    const schedules = await prisma.schedule.findMany({
      where: { classId: classStudent.classId },
    })
    return reply.send({ data: schedules })
  })

  fastify.get('/:studentId/homeworks', async (request, reply) => {
    const { studentId } = request.params as { studentId: string }
    const { schoolId } = request.user

    const classStudent = await prisma.classStudent.findFirst({ where: { studentId } })
    if (!classStudent) {
      return reply.send({ data: [] })
    }

    const homeworks = await prisma.homework.findMany({
      where: { classId: classStudent.classId, schoolId },
      orderBy: { dueDate: 'asc' },
    })
    return reply.send({ data: homeworks })
  })

  fastify.get('/:studentId/exams', async (request, reply) => {
    const { studentId } = request.params as { studentId: string }
    const { schoolId } = request.user

    const classStudent = await prisma.classStudent.findFirst({ where: { studentId } })
    if (!classStudent) {
      return reply.send({ data: [] })
    }

    const exams = await prisma.exam.findMany({
      where: { classId: classStudent.classId, schoolId },
      orderBy: { date: 'asc' },
    })
    return reply.send({ data: exams })
  })

  fastify.get('/:studentId/grades', async (request, reply) => {
    const { studentId } = request.params as { studentId: string }
    const { schoolId } = request.user
    const { trimester } = request.query as { trimester?: string }

    const where: any = { studentId, schoolId }
    if (trimester) where.trimester = parseInt(trimester, 10)

    const grades = await prisma.grade.findMany({ where })
    return reply.send({ data: grades })
  })

  fastify.get('/:studentId/average', async (request, reply) => {
    const { studentId } = request.params as { studentId: string }
    const { schoolId } = request.user
    const { trimester } = request.query as { trimester?: string }

    const where: any = { studentId, schoolId }
    if (trimester) where.trimester = parseInt(trimester, 10)

    const grades = await prisma.grade.findMany({ where })
    if (grades.length === 0) {
      return reply.send({ data: { average: null } })
    }

    const average = grades.reduce((sum: number, g: { value: number }) => sum + g.value, 0) / grades.length
    return reply.send({ data: { average: Math.round(average * 100) / 100 } })
  })
}

export default studentRoutes
