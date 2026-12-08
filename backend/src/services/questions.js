const critical = new Set(['project objective','deliverables','deadline/timeline','budget','definition of done/acceptance criteria'])
const lower = new Set(['design preferences','hosting/maintenance'])
export function questionsFor(requirements, conflicts = []) {
  const questions = new Map()
  function add(text, priority, source) {
    const key = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
    if (!questions.has(key)) questions.set(key,{id:source, text,priority,source})
  }
  for (const item of conflicts.filter(item=>!item.resolved)) add(item.question,item.severity || 'High',item.id)
  for (const item of requirements.filter(item=>item.status !== 'confirmed')) {
    add(item.question || `Could you clarify the ${item.category}?`,critical.has(item.category)?'High':lower.has(item.category)?'Low':'Medium',item.id)
  }
  return [...questions.values()]
}
