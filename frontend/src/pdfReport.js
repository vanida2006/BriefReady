export async function buildPdf(title,date,sections) {
  const {jsPDF}=await import('jspdf')
  const doc=new jsPDF({unit:'pt',format:'a4',compress:true})
  const width=doc.internal.pageSize.getWidth()
  const bottom=doc.internal.pageSize.getHeight()-60
  const margin=48
  const lineWidth=width-margin*2
  let y=48
  function ensure(distance) {
    if(y+distance>bottom){doc.addPage();y=48}
  }
  function draw(text,size,bold=false) {
    doc.setFont('helvetica',bold?'bold':'normal')
    doc.setFontSize(size)
    doc.setTextColor(20,40,75)
    for(const paragraph of String(text).split('\n')){
      if(!/[^\x00-\xff–—‘’“”•→]/u.test(paragraph)){
        const lines=doc.splitTextToSize(paragraph || ' ',lineWidth)
        for(const line of lines){ensure(size+6);doc.text(line,margin,y+size);y+=size+6}
        continue
      }
      // Let the browser shape scripts that the PDF core fonts do not support.
      const canvas=document.createElement('canvas')
      const scale=2
      canvas.width=lineWidth*scale
      canvas.height=(size+8)*scale
      const context=canvas.getContext('2d')
      const font=(bold?'700 ':'400 ')+(size*scale)+'px system-ui, sans-serif'
      context.font=font
      let line=''
      const lines=[]
      const graphemes=new Intl.Segmenter().segment(paragraph)
      for(const {segment} of graphemes){
        if(line&&context.measureText(line+segment).width>canvas.width){lines.push(line);line=''}
        line+=segment
      }
      lines.push(line)
      for(const part of lines){
        ensure(size+8)
        context.clearRect(0,0,canvas.width,canvas.height)
        context.font=font;context.fillStyle='#14284b';context.textBaseline='middle'
        context.fillText(part,0,canvas.height/2)
        doc.addImage(canvas.toDataURL('image/png'),'PNG',margin,y,lineWidth,size+8)
        y+=size+8
      }
    }
  }
  draw('BRIEFREADY',12,true)
  draw(title,22,true)
  draw(date,10)
  y+=14
  for(const [heading,text] of sections){ensure(46);draw(heading,14,true);draw(text || '—',11);y+=12}
  const total=doc.getNumberOfPages()
  for(let page=1;page<=total;page++){
    doc.setPage(page);doc.setFontSize(9);doc.setTextColor(91,102,120)
    doc.text('BriefReady  |  '+page+' / '+total,margin,bottom+25)
  }
  return doc.output('blob')
}
