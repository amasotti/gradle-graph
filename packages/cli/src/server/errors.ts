import type { FastifyReply } from 'fastify'

export interface ProblemDetails {
  type: string
  title: string
  status: number
  detail?: string
  [key: string]: unknown
}

export function problem(reply: FastifyReply, body: ProblemDetails): FastifyReply {
  return reply
    .code(body.status)
    .header('content-type', 'application/problem+json')
    .send(body)
}
