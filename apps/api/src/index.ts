import Fastify from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'

import authRoutes from './routes/auth'
import adminRoutes from './routes/admin'
import teacherRoutes from './routes/teacher'
import studentRoutes from './routes/student'

const PORT = parseInt(process.env.PORT ?? '3001', 10)

export async function buildApp() {
  const app = Fastify({ logger: process.env.NODE_ENV !== 'test' })

  await app.register(helmet)
  await app.register(cors, {
    origin: process.env.NODE_ENV === 'production' ? process.env.WEB_URL : true,
    credentials: true,
  })
  await app.register(rateLimit, { max: 100, timeWindow: '1 minute' })

  app.get('/health', async () => ({ status: 'ok' }))

  await app.register(authRoutes, { prefix: '/auth' })
  await app.register(adminRoutes, { prefix: '/admin' })
  await app.register(teacherRoutes, { prefix: '/teacher' })
  await app.register(studentRoutes, { prefix: '/student' })

  return app
}

if (require.main === module) {
  buildApp().then((app) => {
    app.listen({ port: PORT, host: '0.0.0.0' }, (err) => {
      if (err) {
        app.log.error(err)
        process.exit(1)
      }
    })
  })
}
