import { z } from 'zod'
import { fields,statuses,projectCategories } from '../services/canonicalFields.js'

const line = z.string().trim().min(1).max(500)
const quote = z.string().min(1).max(500)
const category = z.enum(fields)
export const requirement = z.object({category,title:line,description:line,status:z.enum(statuses),quote:quote.nullable(),
  explanation:line, question:z.string().max(300)})
export const projectCategory=z.enum(projectCategories)
export const analysisSchema = z.object({
  projectCategory:projectCategory.optional(),
  requirements:z.array(requirement).max(32),
  vagueTerms:z.array(z.object({quote,explanation:line,possibilities:z.array(line).max(4),question:line})).max(14),
  conflicts:z.array(z.object({first:quote,second:quote,explanation:line,question:line,
    severity:z.enum(['High','Medium','Low']).optional(),impact:line.optional()})).max(10),
})
export const replySchema = z.object({
  changes:z.array(requirement.extend({targetId:z.string().max(100),conflictsWithPrevious:z.boolean(),operation:z.enum(['update','remove']).optional()})).max(25),
  resolvedConflicts:z.array(z.object({id:line,quote,explanation:line})).max(10),
})
export const outputLanguage = z.enum(['English','Hindi','Kannada','Tamil','Malayalam','Telugu'])
export const textInput = max => z.string().refine(value=>value.trim().length>=15,'Enter at least 15 characters and three words.')
  .max(max,`Enter no more than ${max.toLocaleString('en-US')} characters.`)
  .refine(value=>value.trim().split(/\s+/u).length>=3 || /[\p{Script=Han}\p{Script=Thai}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(value),'Enter at least three words.')
export const reviewInput = z.object({
  requirements:z.array(z.object({id:line,category,title:line,description:line,status:z.enum(statuses),quote:quote.nullable()})).max(55),
  conflicts:z.array(z.object({id:line,question:line,resolved:z.boolean().optional()})).max(10),
})
