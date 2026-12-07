import { z } from 'zod'
import { BUDGETS, MESSAGE_TOPICS, PROJECT_TYPES } from './format'

const trimmed = (max: number) => z.string().trim().max(max)
const name = z.string().trim().min(1, 'Please enter your name.').max(120)
const email = z.string().trim().max(254).pipe(z.email('Please enter a valid email address.'))

/** Honeypot: real people never see or fill this field. */
export const honeypot = z.string().max(0).optional().or(z.literal(''))

export const messageSchema = z.object({
  name,
  email,
  topic: z.enum(MESSAGE_TOPICS),
  message: z.string().trim().min(1, 'Please write a message.').max(5000),
  company: z.string().optional(),
})

export const subscribeSchema = z.object({ email, company: z.string().optional() })

export const commissionSchema = z.object({
  name,
  email,
  phone: trimmed(40).optional().default(''),
  projectType: z.enum(PROJECT_TYPES),
  size: trimmed(80),
  budget: z.enum(BUDGETS),
  neededBy: z
    .string()
    .trim()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Please use a valid date.')
    .optional()
    .default(''),
  message: z.string().trim().min(1, 'Please tell Neely about your idea.').max(5000),
  referenceToken: z.string().max(2000).optional().default(''),
  company: z.string().optional(),
})

export const checkoutStartSchema = z.object({
  pieceId: z.uuid(),
})

export const checkoutConfirmSchema = z.object({
  pieceId: z.uuid(),
  code: z.string().regex(/^N-[0-9A-Z]{4}$/),
  name,
  email,
  note: trimmed(1000).optional().default(''),
  company: z.string().optional(),
})

export const referenceUploadSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']),
  size: z.number().int().positive().max(15 * 1024 * 1024, 'Reference images can be up to 15 MB.'),
})

export function firstError(err: z.ZodError): string {
  return err.issues[0]?.message || 'Please check the form and try again.'
}
