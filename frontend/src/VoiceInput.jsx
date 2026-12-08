import React,{useEffect,useRef,useState} from 'react'
import {Mic,MicOff} from 'lucide-react'
export function VoiceInput({append,disabled}) {
  const [recording,setRecording]=useState(false)
  const [message,setMessage]=useState('')
  const ref=useRef(null)
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
  useEffect(()=>()=>{if(ref.current){ref.current.onend=null;ref.current.onerror=null;ref.current.onresult=null;ref.current.abort()}},[])
  if(!Recognition)return <small>Voice input is unavailable in this browser.</small>
  function start() {
    if(recording){ref.current?.stop();return}
    if(!confirm('Your browser may send audio to its speech provider. Start dictation?'))return
    const recognition=new Recognition()
    ref.current=recognition
    recognition.lang=navigator.language
    recognition.onresult=event=>append(Array.from(event.results).filter(row=>row.isFinal).map(row=>row[0].transcript).join(' '))
    recognition.onerror=event=>{setMessage(event.error==='not-allowed'?'Microphone permission was denied.':'Dictation failed. Try again or type your request.');setRecording(false)}
    recognition.onend=()=>setRecording(false)
    try {recognition.start();setRecording(true);setMessage('Listening…')} catch {setMessage('Could not start dictation.')}
  }
  return <><button disabled={disabled} onClick={start}>{recording?<MicOff size={16}/>:<Mic size={16}/>} {recording?'Stop recording':'Dictate'}</button>{(recording||message&&message!=='Listening…')&&<small role="status">{message}</small>}</>
}
