import React from 'react'
import {ArrowDown,ArrowRight} from 'lucide-react'
import {HomeSections} from './HomeSections.jsx'

function SignalArtwork() {
  return <svg className="signal-art" viewBox="0 0 1150 560" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="signal-stroke" x1="160" y1="440" x2="968" y2="126" gradientUnits="userSpaceOnUse">
        <stop stopColor="#353bb9" stopOpacity=".08"/><stop offset=".42" stopColor="#5675ff" stopOpacity=".85"/>
        <stop offset=".68" stopColor="#ac93ff"/><stop offset="1" stopColor="#6265ea" stopOpacity=".12"/>
      </linearGradient>
      <linearGradient id="signal-fold" x1="491" y1="191" x2="775" y2="464" gradientUnits="userSpaceOnUse">
        <stop stopColor="#6973df" stopOpacity=".09"/><stop offset="1" stopColor="#807aff" stopOpacity=".32"/>
      </linearGradient>
      <radialGradient id="signal-node">
        <stop stopColor="#e9e9ff"/><stop offset=".35" stopColor="#969aff"/><stop offset="1" stopColor="#6972ff" stopOpacity="0"/>
      </radialGradient>
      <pattern id="signal-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M0 32V0H32" stroke="#7385f0" strokeOpacity=".21"/></pattern>
      <radialGradient id="grid-fade"><stop stopColor="white"/><stop offset="1" stopColor="black"/></radialGradient>
      <mask id="signal-grid-mask"><ellipse cx="575" cy="350" rx="565" ry="212" fill="url(#grid-fade)"/></mask>
    </defs>
    <path d="M0 142H1150V560H0z" fill="url(#signal-grid)" mask="url(#signal-grid-mask)"/>
    <g transform="rotate(-11 575 336)" stroke="url(#signal-stroke)">
      <ellipse cx="575" cy="336" rx="480" ry="143" opacity=".42"/>
      <ellipse cx="575" cy="336" rx="427" ry="119" opacity=".46"/>
      <ellipse cx="575" cy="336" rx="370" ry="94" opacity=".32"/>
      <ellipse cx="575" cy="336" rx="508" ry="164" strokeDasharray="2 10" opacity=".6"/>
      <path d="M120 372h107l46-45h100m369 28h110l39-39h112" opacity=".7"/>
      <circle cx="273" cy="327" r="13" fill="url(#signal-node)" stroke="none"/><circle cx="891" cy="316" r="13" fill="url(#signal-node)" stroke="none"/>
    </g>
    <g className="signal-folds" stroke="url(#signal-stroke)">
      <path d="m373 352 174-120 237 19-160 127z" fill="url(#signal-fold)"/>
      <path d="m373 376 174-120 237 19-160 127z" fill="url(#signal-fold)"/>
      <path d="m373 400 174-120 237 19-160 127z" fill="url(#signal-fold)"/>
      <path d="m502 357 50-35 102 7m-124 45 54-37 85 6m-93 47 53-36 64 5" stroke="#a7b0ff" strokeOpacity=".7" strokeWidth="2"/>
      <path d="m529 374 54-37 40 3" stroke="#a9f2e4" strokeWidth="3" strokeLinecap="round"/>
    </g>
    <g fill="#98a4ff"><circle cx="176" cy="304" r="1.5"/><circle cx="308" cy="436" r="2"/><circle cx="810" cy="205" r="2"/><circle cx="970" cy="362" r="1.5"/><circle cx="691" cy="473" r="1.5"/></g>
  </svg>
}

export function CinematicHome({start,tryExample}) {
  function track(event) {
    if(event.pointerType==='touch'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
    const rect=event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--light-x',((event.clientX-rect.left)/rect.width*100)+'%')
    event.currentTarget.style.setProperty('--light-y',((event.clientY-rect.top)/rect.height*100)+'%')
  }
  return <main className="cinematic-home">
    <section className="cinematic-hero" onPointerMove={track}>
      <SignalArtwork/>
      <div className="cinematic-copy">
        <h1>Clarity before<br/>you <em>build.</em></h1>
        <p>Transform unclear client requests into structured, evidence-backed project briefs. Understand requirements, resolve uncertainty and start projects with confidence.</p>
        <div className="cinematic-actions"><button className="primary" onClick={start}>Start Reviewing <ArrowRight size={17}/></button>
          <a className="explore-link" href="#workflow">See How It Works <ArrowDown size={16}/></a></div>
      </div>
    </section>
    <HomeSections start={start} tryExample={tryExample}/>
  </main>
}
