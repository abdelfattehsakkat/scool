import { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import { withAuth, withRole } from '../../middlewares/auth'

const homeworkSchema = z.object({
  title: z.string().min(1),
  description: z.string(),
  dueDate: z.string(),
  classId: z.string(),
  subjectId: z.string(),
})

const teacherRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', withAuth)
  fastify.addHook('preHandler', withRole(['TEACHER']))

  fastify.get('/classes', async (request, reply) => {
    const { userId, schoolId } = request.user
    const classTeachers = await prisma.classTeacher.findMany({
      where: { teacherId: userId },
      include: { class: true },
    })
    const classes = classTeachers
      .map((ct: { class: { id: string; name: string; level: string; schoolId: string } }) => ct.class)
      .filter((c: { schoolId: string }) => c.schoolId === schoolId)
    return reply.send({ data: classes })
  })

  fastify.post('/homeworks', async (request, reply) => {
    const body = homeworkSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: { code: 'VALIDATION_ERROR', message: body.error.message } })
    }
    const { userId, schoolId } = request.user

    // Verify teacher owns this class
    const ct = await prisma.classTeacher.findFirst({
      where: { teacherId: userId, classId: body.data.classId },
    })
    if (!ct) {
      return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Not your class' } })
    }

    const homework = await prisma.homework.create({
      data: {
        ...body.data,
        dueDate: new Date(body.data.dueDate),
        teacherId: userId,
        schoolId,
      },
    })
    return reply.code(201).send({ data: homework })
  })

  fastify.get('/homeworks', async (request, reply) => {
    const { userId, schoolId } = request.user
    const homeworks = await prisma.homework.findMany({
      where: { teacherId: userId, schoolId },
    })
    return reply.send({ data: homeworks })
  })
}

export default teacherRoutes
