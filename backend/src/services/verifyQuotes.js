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
  const match = verifyQuote(item.quote,sources[quoteSource])
  if (match) return {...item,...match,quoteSource}
  return {...item,...cleared,status:'unclear',needsReview:true,explanation:'Supporting quote could not be verified'}
}
