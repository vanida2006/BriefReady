import {download} from './storage.js'

const safeName=name=>name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')||'project'
const csvCell=value=>'"'+String(value ?? '').replace(/"/g,'""')+'"'
export function reportSections(review,kind) {
  if (kind==='Complete brief') return Object.entries(review.brief)
  if (kind==='Project summary') return [['Overview',review.analysis.summary]]
  if (kind==='Client questions') return review.questions.map(row=>[row.priority,row.text])
  if (kind==='Checklist') return review.checklist.map(row=>[row.done?'Complete':'Open',row.text])
  if (kind==='Contradictions') return review.analysis.conflicts.map(row=>[row.resolved?'Resolved':'Open',[row.first.quote,row.second.quote,row.explanation,row.question].join('\n')])
  if (kind==='Scope changes') return review.changeHistory.filter(row=>row.scope).map(row=>[row.state,[row.before+' → '+row.after,row.quote,row.note].filter(Boolean).join('\n')])
  const status=kind.split(' ')[0].toLowerCase()
  return review.analysis.requirements.filter(row=>row.status===status).map(row=>[row.title,[row.description,row.verified?row.quote:''].filter(Boolean).join('\n')])
}

export async function exportReport(review,kind,format) {
  const title='BriefReady · '+review.name+' · '+kind
  const date=new Date().toLocaleDateString()
  const sections=reportSections(review,kind)
  const file=safeName(review.name)+'-'+safeName(kind)
  if(format==='PDF'){
    const {buildPdf}=await import('./pdfReport.js')
    return download(file+'.pdf',await buildPdf(title,date,sections),'application/pdf')
  }
  if (format==='JSON') return download(file+'.json',JSON.stringify({title,date,sections},null,2),'application/json')
  if (format==='CSV') {
    const sanitize=value=>/^[=+@\-\t\r]/.test(value)?"'"+value:value
    const rows=[['Project','Report','Export date','Section','Details'],...sections.map(([name,body])=>[review.name,kind,date,name,body])]
    return download(file+'.csv',rows.map(row=>row.map(value=>csvCell(sanitize(value))).join(',')).join('\r\n'),'text/csv')
  }
  if (format==='DOCX') {
    const {Document,HeadingLevel,Packer,Paragraph}=await import('docx')
    const doc=new Document({sections:[{children:[
      new Paragraph({text:title,heading:HeadingLevel.TITLE}),new Paragraph(date),
      ...sections.flatMap(([name,body])=>[new Paragraph({text:name,heading:HeadingLevel.HEADING_1}),
        ...body.split('\n').map(line=>new Paragraph(line))]),
    ]}]})
    const blob=await Packer.toBlob(doc)
    return download(file+'.docx',blob,blob.type)
  }
  const markdown=format==='Markdown'
  const lines=[(markdown?'# ':'')+title,date,...sections.map(([name,body])=>(markdown?'## ':'')+name+'\n'+body)]
  download(file+(markdown?'.md':'.txt'),lines.join('\n\n'))
}
