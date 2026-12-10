import {describe,expect,it} from 'vitest'
import {verifyQuote,verifyRequirement} from '../services/verifyQuotes.js'

describe('Meaning safeguards',()=>{
  const verify=(original,quote,description)=>verifyRequirement({status:'confirmed',origin:'ai',quote,title:'Feature',description},{original})
  it.each([
    ['Maybe include a blog.','include a blog','Add a blog.'],
    ['If the budget allows, add live chat.','add live chat','Add live chat.'],
    ['Do not add online payments.','add online payments','Add online payments.'],
  ])('requires review for %s even when the extracted quote omits the qualifier',(source,quote,description)=>{
    expect(verify(source,quote,description)).toMatchObject({verified:true,status:'unclear',needsReview:true})
  })
  it('retains explicitly excluded features and distinct unqualified deadlines',()=>{
    expect(verify('Do not add online payments.','Do not add online payments','Do not add online payments.').status).toBe('confirmed')
    const source='Deliver the prototype Friday and the final version Monday.'
    expect(verify(source,'Deliver the prototype Friday','Prototype due Friday').status).toBe('confirmed')
    expect(verify(source,'final version Monday','Final version due Monday').status).toBe('confirmed')
  })
})
import {analysisFrom} from '../services/normalise.js'
import {questionsFor} from '../services/questions.js'
import {makeBrief,makeChecklist} from '../../../frontend/src/review.js'
import {fallbackAnalyzer,fallbackReply} from '../services/fallbackAnalyzer.js'
import {diffBriefs,readiness} from '../../../frontend/src/projectTools.js'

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

describe('First-run review and project comparison',()=>{
  it('uses exact evidence for direct wording and leaves an incomplete date open',()=>{
    const text='  Create a five-page website. I will provide the images and text. Complete it by December 20.  '
    const analysis=fallbackAnalyzer(text)
    expect(analysis.offline).toBe(true)
    expect(analysis.requirements.some(row=>row.category==='deliverables'&&row.status==='confirmed')).toBe(true)
    expect(analysis.requirements.find(row=>row.category==='deadline/timeline')).toMatchObject({status:'unclear',quote:'Complete it by December 20'})
    for (const row of analysis.requirements.filter(row=>row.verified)) {
      expect(text.slice(row.quoteStart,row.quoteEnd)).toBe(row.quote)
    }
  })
  it('keeps conflicting requirements open and protects confirmed details in a local reply',()=>{
    const wording='Build a single-page website with separate pages for every service. Use only black and white, but make it colourful.'
    const conflict=fallbackAnalyzer(wording)
    expect(conflict.conflicts).toHaveLength(2)
    expect(readiness({analysis:conflict}).ready).toBe(false)
    const before=fallbackAnalyzer('Create a five-page website. Deliver by December 20, 2027.')
    const changes=fallbackReply(before,'Deliver by December 22, 2027.').changes
    expect(changes[0]).toMatchObject({requiresReview:true,next:{quote:'Deliver by December 22, 2027',verified:true,quoteSource:'reply'}})
  })
  it('compares tracked edits without treating silence as cancellation',()=>{
    const before={id:'1',analysis:{requirements:[{...item,id:'r1'},{...item,id:'r2',title:'Gallery'}]}}
    const after={id:'1',analysis:{requirements:[{...item,id:'r1',description:'Create an accessible website'}]}}
    expect(diffBriefs(before,after).map(row=>row.type)).toEqual(['Modified','Absent in selected version'])
  })
  it('stages an explicit local cancellation without treating an omission as cancellation',()=>{
    const analysis=fallbackAnalyzer('Create a website. Include a contact form.')
    const explicit=fallbackReply(analysis,'Remove the contact form from scope.',true)
    expect(explicit.changes).toEqual([expect.objectContaining({operation:'remove',requiresReview:true,next:expect.objectContaining({verified:true})})])
    expect(fallbackReply(analysis,'Please review the website.',true).changes).toEqual([])
  })
})
