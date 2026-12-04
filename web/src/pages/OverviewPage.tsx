import { ArrowRight, AudioLines, FileAudio, Headphones, ListMusic, SlidersHorizontal } from 'lucide-react'

const tools = [
  { name:'Music Mix', description:'Create seamless audio transitions.', href:'#/music-mix', icon:ListMusic, theme:'mint' },
  { name:'Audio Mastering', description:'Refine loudness and dynamics.', href:'#/audio-mastering', icon:SlidersHorizontal, theme:'lavender' },
  { name:'Stem Splitter', description:'Isolate individual song components.', href:'#/stem-splitter', icon:FileAudio, theme:'blue' },
  { name:'Vocal Remover', description:'Extract clean instrumental tracks.', href:'#/vocal-remover', icon:AudioLines, theme:'amber' },
  { name:'AI Voice Studio', description:'Transform and enhance vocal recordings.', href:'#/voice-studio', icon:Headphones, theme:'purple' },
]

export default function OverviewPage(){
  return <div className="overview-page">
    <section className="mm-welcome" aria-labelledby="mm-welcome-heading">
      <div className="mm-welcome-copy">
        <div className="mm-welcome-eyebrow">YOUR PROFESSIONAL AUDIO STUDIO</div>
        <h1 id="mm-welcome-heading">Make every track count.</h1>
        <p>Mix, refine and master your sound with precision.</p>
        <a className="mm-welcome-cta" href="#/music-mix">Start mixing <ArrowRight size={17} aria-hidden="true"/></a>
      </div>
      <div className="mm-welcome-wave" aria-hidden="true">{Array.from({length:40},(_,i)=><span key={i} style={{height:`${12+Math.round(83*Math.abs(Math.sin(i*.48)*Math.cos(i*.19)))}%`}}/>)}</div>
    </section>
    <section className="mm-tools-section" aria-labelledby="mm-tools-heading">
      <div className="mm-tools-heading"><div><h2 id="mm-tools-heading">Studio tools</h2><p>Choose a tool to begin your audio production workflow.</p></div></div>
      <div className="mix-overview-grid">{tools.map(tool=>{
        const Icon=tool.icon
        return <a key={tool.href} className={`mix-overview-card mm-tone-${tool.theme}`} href={tool.href}>
          <span className="overview-tool-icon"><Icon size={29} strokeWidth={1.8} aria-hidden="true"/></span>
          <ArrowRight className="mm-card-arrow" size={19} aria-hidden="true"/>
          <strong>{tool.name}</strong>
          <p>{tool.description}</p>
        </a>
      })}</div>
    </section>
    <div className="mm-overview-footer"><span>MIXMASTER AI</span><span>Professional Audio Workspace</span></div>
  </div>
}
