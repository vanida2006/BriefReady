import {describe,expect,it} from 'vitest'
import {verifyQuote,verifyRequirement} from '../services/verifyQuotes.js'
import {analysisFrom} from '../services/normalise.js'
import {questionsFor} from '../services/questions.js'
import {makeBrief,makeChecklist} from '../../../frontend/src/review.js'

const source='Create a website. Include a contact form.'
const item={category:'deliverables',title:'Website',description:'Create a website',status:'confirmed',quote:'Create a website',explanation:'Explicitly stated.',question:''}

describe('Proof Mode',()=>{
  it.each([
    ['Make a website','a website','a website'],
    ['Use the “blue” theme','the "BLUE" theme','the “blue” theme'],
    ['Make  a\r\nwebsite','Make a website','Make  a\r\nwebsite'],
    ['Use a Ｆｕｌｌｗｉｄｔｈ name','Fullwidth','Ｆｕｌｌｗｉｄｔｈ'],
    ['Cafe\u0301 project','CAFÉ','Cafe\u0301'],
    ['Use a ﬁle','file','ﬁle'],
  ])('maps source offsets for %s',(text,quote,exact)=>{
    const result=verifyQuote(quote,text)
    expect(result?.quote).toBe(exact)
    expect(text.slice(result.quoteStart,result.quoteEnd)).toBe(exact)
  })
  it('rejects invented, partial and common one-word evidence',()=>{
    expect(verifyQuote('create a phone app',source)).toBeNull()
    expect(verifyQuote('form','Create a platform')).toBeNull()
    expect(verifyQuote('a',source)).toBeNull()
  })
  it('downgrades a confirmed item quoted from the wrong source',()=>{
    expect(verifyRequirement({...item,origin:'reply'},{original:source,reply:'Use the old domain.'}))
      .toMatchObject({status:'unclear',quote:null,verified:false,needsReview:true})
  })
  it('keeps original words for multilingual text',()=>{
    expect(verifyQuote('फ़ॉर्म जोड़ें','वेबसाइट पर फ़ॉर्म जोड़ें।')?.quote).toBe('फ़ॉर्म जोड़ें')
  })
})
describe('Brief and questions',()=>{
  it('uses confirmed items and keeps unresolved fields open',()=>{
    const analysis=analysisFrom({requirements:[item,{...item,category:'deadline/timeline',quote:'Tomorrow'}],vagueTerms:[],conflicts:[]},source)
    expect(analysis.requirements).toHaveLength(13)
    expect(makeBrief(analysis)).toMatchObject({Deliverables:'Create a website',Timeline:'To be confirmed'})
    expect(makeChecklist(analysis)).toEqual([{id:'r-1-0',text:'Create a website',done:false}])
  })
  it('keeps budget as missing unless explicit numeric evidence appears',()=>{
    const analysis=analysisFrom({requirements:[{...item,category:'budget',quote:'Make it affordable'}],conflicts:[],vagueTerms:[]},'Make it affordable')
    expect(analysis.requirements.find(row=>row.category==='budget')).toMatchObject({status:'missing',quote:null})
  })
  it('deduplicates equivalent questions and prioritizes conflicts',()=>{
    const result=questionsFor([{id:'r1',status:'unclear',category:'deliverables',question:'What is the scope?'},{id:'r2',status:'missing',category:'design preferences',question:'WHAT is the scope!'}],[{id:'c1',question:'Which timeline is correct?'}])
    expect(result.map(({priority,source})=>[priority,source])).toEqual([['High','c1'],['High','r1']])
  })
})
