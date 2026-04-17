import { FastifyRequest, FastifyReply } from 'fastify'
import { jwtVerify, SignJWT } from 'jose'
import { TJwtPayload, TRole } from '@scool/shared'

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? 'dev_secret_change_in_prod_min_64_chars_xxxxxxxxxxx'
)

export async function signToken(payload: TJwtPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(JWT_SECRET)
}

export async function verifyToken(token: string): Promise<TJwtPayload> {
  const { payload } = await jwtVerify(token, JWT_SECRET)
  return payload as unknown as TJwtPayload
}

declare module 'fastify' {
  interface FastifyRequest {
    user: TJwtPayload
  }
}

export async function withAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const authHeader = request.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    reply.code(401).send({ error: { code: 'UNAUTHORIZED', message: 'Missing or invalid token' } })
    return
  }

  const token = authHeader.slice(7)
  try {
    request.user = await verifyToken(token)
  } catch {
    reply.code(401).send({ error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' } })
  }
}

export function withRole(roles: TRole[]) {
  return async function (request: FastifyRequest, reply: FastifyReply): Promise<void> {
    if (!request.user) {
      reply.code(401).send({ error: { code: 'UNAUTHORIZED', message: 'Not authenticated' } })
      return
    }
    if (!roles.includes(request.user.role)) {
      reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Insufficient permissions' } })
    }
  }
}
