import { FastifyPluginAsync } from 'fastify'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../../lib/prisma'
import { signToken, withAuth } from '../../middlewares/auth'

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  schoolSlug: z.string().min(1),
})

const authRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/login', async (request, reply) => {
    const body = loginSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ error: { code: 'VALIDATION_ERROR', message: body.error.message } })
    }

    const { email, password, schoolSlug } = body.data

    const school = await prisma.school.findUnique({ where: { slug: schoolSlug } })
    if (!school) {
      return reply.code(401).send({ error: { code: 'INVALID_CREDENTIALS', message: 'School not found' } })
    }

    const user = await prisma.user.findUnique({
      where: { email_schoolId: { email, schoolId: school.id } },
    })
    if (!user) {
      return reply.code(401).send({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid credentials' } })
    }

    const valid = await bcrypt.compare(password, user.password)
    if (!valid) {
      return reply.code(401).send({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid credentials' } })
    }

    const token = await signToken({ userId: user.id, role: user.role as any, schoolId: user.schoolId })

    return reply.send({
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          firstName: user.firstName,
          lastName: user.lastName,
          schoolId: user.schoolId,
        },
      },
    })
  })

  fastify.post('/logout', { preHandler: [withAuth] }, async (_request, reply) => {
    return reply.send({ data: { message: 'Logged out successfully' } })
  })
}

export default authRoutes
