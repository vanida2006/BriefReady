const segmenter = new Intl.Segmenter()

export function normalise(text) {
  let value = ''
  const offsets = []
  for (const {segment, index} of segmenter.segment(text)) {
    const piece = segment.normalize('NFKC').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').toLowerCase()
    for (const unit of piece.split('')) {
      const space = /\s/.test(unit)
      if (space && value.endsWith(' ')) {
        offsets.at(-1)[1] = index + segment.length
        continue
      }
      value += space ? ' ' : unit
      offsets.push([index, index + segment.length])
    }
  }
  return {value, offsets}
}

export function verifyQuote(quote, source) {
  if (!quote || !source) return null
  const needle = normalise(quote).value.trim()
  if (needle.length < 2 || /^(an?|the|it|is|to|of|and|in|or|for)$/i.test(needle)) return null
  const {value, offsets} = normalise(source)
  let start = value.indexOf(needle)
  while (start >= 0) {
    const end = start + needle.length - 1
    const quoteStart = offsets[start][0]
    const quoteEnd = offsets[end][1]
    const before = value[start - 1] || ''
    const after = value[end + 1] || ''
    const word = /[\p{L}\p{N}]/u
    const embedded = /^[\p{Script=Latin}0-9]+$/u.test(needle) && (word.test(before) || word.test(after))
    if (!embedded && normalise(source.slice(quoteStart, quoteEnd)).value.trim() === needle) {
      return {quote:source.slice(quoteStart,quoteEnd), quoteStart,quoteEnd,verified:true}
    }
    start = value.indexOf(needle,start+1)
  }
  return null
}

export function verifyRequirement(item, sources) {
  const cleared = {quote:null,quoteSource:null,quoteStart:null,quoteEnd:null,verified:false}
  if (item.status === 'missing' || item.origin === 'manual') return {...item,...cleared}
  const quoteSource = item.origin === 'reply' ? 'reply' : 'original'
  const source=sources[quoteSource]
  const match = verifyQuote(item.quote,source)
  if (match) {
    const prefix=source.slice(Math.max(0,match.quoteStart-160),match.quoteStart).split(/[.!?;\n]/u).at(-1)
    const suffix=source.slice(match.quoteEnd,match.quoteEnd+120).split(/[.!?;\n]/u)[0]
    const clause=normalise(prefix+match.quote+suffix).value
    const meaning=normalise(item.title+' '+item.description).value
    const optional=/\b(?:maybe|perhaps|optional|might include|might add|only if|if (?:the |our )?(?:budget|time)|if feasible|if possible|if approved|if needed|provided that|nice to have|could consider)\b/u.test(clause)
    const prohibition=/\b(?:do not|don't|must not|should not|never add|never include|exclude|out of scope|without)\b/u
    const affirmative=/\b(?:add|include|implement|enable|provide|support|integrate|build)\b/u
    const droppedRestriction=prohibition.test(clause)&&(!prohibition.test(meaning)||
      [item.title,item.description].some(part=>{const text=normalise(part||'').value;return affirmative.test(text)&&!prohibition.test(text)}))
    const comparison=/\b(?:like|similar to|inspired by)\s+[\p{L}\p{N}]/u.test(normalise(match.quote).value)
    const importedFeature=comparison&&['required features','functional requirements','non-functional requirements','technical constraints'].includes(item.category)&&
      !/\b(?:add|include|implement|enable|provide|support|integrate)\b/u.test(normalise(match.quote).value)
    const numberTokens=value=>normalise(value).value.match(/\d+(?:[,.]\d+)*/gu)?.map(number=>number.replaceAll(',',''))||[]
    const sensitive=['budget','deadline/timeline','number of pages/screens'].includes(item.category)
    const unsupportedNumber=sensitive&&numberTokens(meaning).some(number=>!numberTokens(match.quote).includes(number))
    if(item.status==='confirmed'&&(optional||droppedRestriction||importedFeature||unsupportedNumber)){
      return {...item,...match,quoteSource,status:'unclear',needsReview:true,
        explanation:optional?'The wording is optional or conditional. Confirm the condition before agreeing scope.':importedFeature?'The quotation refers to a comparison product. It does not explicitly request this feature.':unsupportedNumber?'The proposed amount, date or count is absent from the supporting quotation.':'The source contains a restriction that the extracted wording may have dropped.',
        question:optional?'Should this be included, and under what condition?':importedFeature?'Which specific features should the project include?':unsupportedNumber?'Can you confirm the exact value?':'Can you confirm what should be excluded from scope?'}
    }
    return {...item,...match,quoteSource}
  }
  return {...item,...cleared,status:'unclear',needsReview:true,explanation:'Supporting quote could not be verified'}
}
