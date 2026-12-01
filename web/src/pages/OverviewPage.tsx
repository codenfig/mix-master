import { ArrowRight, AudioLines, FileAudio, FolderOpen, Headphones, ListMusic, Sparkles } from 'lucide-react'
const tools=[
  {name:'Music Mix',description:'Arrange full tracks by energy and export seamless blends.',href:'#/music-mix',icon:ListMusic},
  {name:'Audio Mastering',description:'Control loudness, equalization, width and dynamics.',href:'#/audio-mastering',icon:Sparkles},
  {name:'Stem Splitter',description:'Isolate instruments and other song components.',href:'#/stem-splitter',icon:FileAudio},
  {name:'Vocal Remover',description:'Extract an instrumental backing from an audio recording.',href:'#/vocal-remover',icon:AudioLines},
  {name:'AI Voice Studio',description:'Run supported voice conversion and processing workflows.',href:'#/voice-studio',icon:Headphones},
  {name:'Processed Files',description:'Browse saved outputs from your audio tools.',href:'#/generated-files',icon:FolderOpen},
]
export default function OverviewPage(){
  return <div className="overview-page">
    <div className="mix-overview-grid">{tools.map(tool=>{const Icon=tool.icon;return <a key={tool.href} className="mix-overview-card" href={tool.href}><span className="overview-tool-icon"><Icon size={96} strokeWidth={1.5} aria-hidden="true"/></span><strong>{tool.name}</strong><p>{tool.description}</p><ArrowRight size={18} aria-hidden="true"/></a>})}</div>
  </div>
}
