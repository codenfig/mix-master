import { useEffect, useState } from 'react'
import { AudioLines, FileAudio, FolderOpen, Headphones, LayoutDashboard, ListMusic, Menu, Music2, Sparkles, X } from 'lucide-react'
import OverviewPage from './pages/OverviewPage'
import MusicMixPage from './MusicMixPage'
import GeneratedFilesPage from './pages/GeneratedFilesPage'
import VocalRemover from './VocalRemover'
import StemSplitter from './StemSplitter'
import AudioMastering from './AudioMastering'
import VoiceStudio from './VoiceStudio'

type Page = 'overview' | 'music-mix' | 'vocal-remover' | 'stem-splitter' | 'audio-mastering' | 'voice-studio' | 'generated-files'
const pages: {id: Page; label: string; icon: typeof Music2}[] = [
  {id:'overview',label:'Overview',icon:LayoutDashboard},
  {id:'music-mix',label:'Music Mix',icon:ListMusic},
  {id:'vocal-remover',label:'Vocal Remover',icon:AudioLines},
  {id:'stem-splitter',label:'Stem Splitter',icon:FileAudio},
  {id:'audio-mastering',label:'Audio Mastering',icon:Sparkles},
  {id:'voice-studio',label:'AI Voice Studio',icon:Headphones},
]
function readPage(): Page {
  const path=window.location.hash.replace(/^#\/?/, '')
  if(path==='generated-files') return 'generated-files'
  return pages.find(p=>p.id===path)?.id || 'overview'
}
export default function App(){
  const [page,setPage]=useState<Page>(readPage)
  const [menuOpen,setMenuOpen]=useState(false)
  useEffect(()=>{const handler=()=>{setPage(readPage());setMenuOpen(false)};window.addEventListener('hashchange',handler);return()=>window.removeEventListener('hashchange',handler)},[])
  const active=pages.find(p=>p.id===page) ?? {id:'generated-files' as const,label:'Processed Files',icon:FolderOpen}
  return <div className="app mix-app">
    <aside className={'sidebar mm-sidebar'+(menuOpen?' is-open':'')}>
      <a href="#/overview" className="brand mm-brand" aria-label="MixMaster AI home">
        <div className="brand-icon"><img src="/mixmaster-mark.svg" alt="" width={40} height={40}/></div>
        <div><strong>MixMaster <span>AI</span></strong><small>MIX · PROCESS · MASTER</small></div>
      </a>
      <div className="nav-label">WORKSPACE</div>
      <nav aria-label="Audio processing tools">{pages.map(entry=>{
        const Icon=entry.icon
        return <a key={entry.id} href={'#/'+entry.id} aria-current={page===entry.id?'page':undefined}
          className={'nav'+(page===entry.id?' active':'')} onClick={()=>{setPage(entry.id);setMenuOpen(false)}}>
          <Icon size={18}/><span>{entry.label}</span>
        </a>
      })}</nav>
      <div className="sidebar-bottom"><div className="mix-help"><Music2 size={19}/><strong>MIX · PROCESS · MASTER</strong><small>Your sound. Your control.</small><small>Only process audio you have permission to use.</small></div></div>
    </aside>
    <main className="main" aria-label={active.label}>
      <header className="topbar mm-topbar">
        <div className="mm-breadcrumb">
          <button type="button" className="mm-menu-toggle" aria-label={menuOpen?'Close menu':'Open menu'} aria-expanded={menuOpen} onClick={()=>setMenuOpen(value=>!value)}>{menuOpen?<X size={19}/>:<Menu size={19}/>}</button>
          <span>Workspace</span><span className="mm-breadcrumb-divider">/</span><strong>{active.label}</strong>
        </div>
        <span className="mm-top-status"><span className="online-dot"/> Audio Workspace</span>
      </header>
      {menuOpen&&<button type="button" className="mm-mobile-backdrop" aria-label="Close navigation" onClick={()=>setMenuOpen(false)}/>}
      <div className={'content content-'+page} key={page}>
        {page==='overview'&&<OverviewPage/>}
        {page==='music-mix'&&<MusicMixPage/>}
        {page==='vocal-remover'&&<VocalRemover/>}
        {page==='stem-splitter'&&<StemSplitter/>}
        {page==='audio-mastering'&&<AudioMastering/>}
        {page==='voice-studio'&&<VoiceStudio/>}
        {page==='generated-files'&&<GeneratedFilesPage/>}
      </div>
    </main>
  </div>
}
