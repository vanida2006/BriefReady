import {analysisFrom} from './normalise.js'

const patterns = [
  ['design preferences',/\b(?:modern|professional|clean|colou?rful)\b/giu,'What visual style or reference would you like us to use?'],
  ['required features',/\b(?:easy to use|user-friendly|simple)\b/giu,'Which tasks should users be able to complete easily?'],
  ['deadline/timeline',/\b(?:quickly|soon|ASAP|(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:,?\s+\d{4})?)\b/giu,'What is the full deadline, including the year?'],
  ['number of pages/screens',/\b(?:single|one|two|three|four|five|six|\d+)[ -]pages?\b/giu,'How many pages are required and what should they contain?'],
  ['design preferences',/\b(?:blue|white|black|red|green|purple|yellow|orange)\b/giu,'Which colours should be used, and where?'],
]
export function fallbackAnalyzer(text) {
  const requirements = []
  const vagueTerms = []
  for (const [category,pattern,question] of patterns) {
    const match = [...text.matchAll(pattern)].slice(0,3)
    for (const [quote] of match) {
      const explanation = 'A local pattern matched this phrase. Review its meaning in context.'
      requirements.push({category,title:quote,description:quote,quote,explanation,status:'unclear',question})
      vagueTerms.push({quote,explanation,question,possibilities:[]})
    }
  }
  return analysisFrom({requirements,vagueTerms,conflicts:[]},text,true)
}
