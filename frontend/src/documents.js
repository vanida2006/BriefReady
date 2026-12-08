const maxFile=8*1024*1024

function checkWord(bytes) {
  const view=new DataView(bytes)
  let end=view.byteLength-22
  const floor=Math.max(0,end-65535)
  while(end>=floor && view.getUint32(end,true)!==0x06054b50)end--
  if(end<floor || view.getUint32(0,true)!==0x04034b50) throw new Error('The DOCX file is damaged.')
  const count=view.getUint16(end+10,true)
  let offset=view.getUint32(end+16,true)
  let expanded=0
  if(count>1000) throw new Error('The DOCX contains too many document entries.')
  for(let entry=0;entry<count;entry++){
    if(offset+46>end || view.getUint32(offset,true)!==0x02014b50) throw new Error('The DOCX file is damaged.')
    expanded+=view.getUint32(offset+24,true)
    if(expanded>32*1024*1024) throw new Error('The expanded DOCX exceeds the document size limit.')
    offset+=46+view.getUint16(offset+28,true)+view.getUint16(offset+30,true)+view.getUint16(offset+32,true)
  }
}
export async function extractDocument(file) {
  const extension=file.name.split('.').at(-1)?.toLowerCase()
  if(!['txt','md','pdf','docx'].includes(extension)) throw new Error('Choose a TXT, Markdown, PDF or DOCX file.')
  if(!file.size||file.size>maxFile) throw new Error('Choose a document under 8 MB.')
  const bytes=await file.arrayBuffer()
  let text
  if(extension==='docx'){
    checkWord(bytes)
    const {extractRawText}=await import('mammoth')
    text=(await extractRawText({arrayBuffer:bytes})).value
  }else if(extension==='pdf'){
    const [pdf,worker]=await Promise.all([import('pdfjs-dist'),import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
    pdf.GlobalWorkerOptions.workerSrc=worker.default
    const task=pdf.getDocument({data:bytes,isEvalSupported:false,stopAtErrors:true})
    try {
      const doc=await task.promise
      if(doc.numPages>60) throw new Error('Choose a PDF with 60 pages or fewer.')
      const pages=[]
      for(let i=1;i<=doc.numPages;i++){
        const page=await doc.getPage(i)
        const content=await page.getTextContent()
        pages.push(content.items.map(item=>item.str?(item.str+(item.hasEOL?'\n':' ')):'').join(''))
        if(pages.reduce((size,page)=>size+page.length,0)>80000)throw new Error('The PDF has too much text. Upload a shorter extract.')
      }
      text=pages.join('\n\n')
      if(!text.trim())throw new Error('This PDF has no extractable text. Use a text-based PDF or paste the text after OCR.')
    } finally {await task.destroy()}
  } else {
    text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
  }
  if(!text.trim()||text.includes('\0'))throw new Error('The document contains no readable text.')
  if(text.length>80000)throw new Error('The document has too much text. Upload a shorter extract.')
  return text
}
