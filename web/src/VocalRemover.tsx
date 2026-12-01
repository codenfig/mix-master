import './styles/vocal-remover.css'
import { useEffect, useRef, useState } from 'react'
import { AudioLines, Download, FileAudio, LoaderCircle, MicOff, UploadCloud, X } from 'lucide-react'

const accepted = ['mp3','wav','flac','m4a','ogg','aac']
type Stem = 'instrumental' | 'vocals'
type Mode = Stem | 'both'
const stemNames: Record<Stem, string> = { instrumental: 'Instrumental', vocals: 'Vocals' }
export default function VocalRemover() {
  const [file, setFile] = useState<File | null>(null)
  const [mode,setMode] = useState<Mode>('instrumental')
  const [quality, setQuality] = useState('standard')
  const [preview, setPreview] = useState<Stem | 'original'>('original')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [output, setOutput] = useState<{ id: string; stems: Stem[] } | null>(null)
  const [original, setOriginal] = useState<string | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => {
    if (!file) { setOriginal(null); return }
    const url = URL.createObjectURL(file)
    setOriginal(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  useEffect(() => {
    if (!busy) return
    const started = Date.now()
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now()-started)/1000)), 1000)
    return () => window.clearInterval(timer)
  }, [busy])
  function select(next?: File) {
    if (!next) return
    if (!accepted.includes(next.name.split('.').pop()?.toLowerCase() || '') || next.size === 0 || next.size > 200*1024*1024) {
      setError('Choose a supported audio file between 1 byte and 200 MiB.')
      return
    }
    setOutput(null); setPreview('original'); setError(''); setFile(next)
  }
  async function extract() {
    if (!file || busy) return
    setBusy(true); setElapsed(0); setError(''); setOutput(null); setPreview('original')
    const abort = new AbortController()
    controller.current = abort
    try {
      const data = new FormData()
      data.append('song', file)
      data.append('mode', mode)
      data.append('quality', quality)
      const response = await fetch('/api/vocal-remover/jobs', { method: 'POST', body: data, signal: abort.signal })
      if (!response.ok) {
        let detail = 'Unable to start vocal removal (' + response.status + ').'
        try { const body = await response.json(); if (typeof body.detail === 'string') detail = body.detail } catch { /* not JSON */ }
        throw new Error(detail)
      }
      const created: { id: string } = await response.json()
      if (!/^[a-f0-9]{32}$/.test(created.id)) throw new Error('Invalid processing job ID.')
      const jobId = created.id
      while (!abort.signal.aborted) {
        await new Promise<void>((resolve, reject) => {
          const timer = window.setTimeout(resolve, 2500)
          abort.signal.addEventListener('abort', () => { clearTimeout(timer); reject(new Error('Canceled')) }, { once: true })
        })
        const statusResponse = await fetch('/api/vocal-remover/jobs/' + jobId, { signal: abort.signal })
        if (!statusResponse.ok) throw new Error('Unable to check extraction status.')
        const status: { status: string; error?: string; outputs?: Stem[] } = await statusResponse.json()
        if (status.status === 'failed') throw new Error(status.error || 'Vocal removal failed.')
        if (status.status === 'complete') {
          const stems = status.outputs ?? []
          if (!stems.length || stems.some(stem => !(stem in stemNames))) throw new Error('No supported audio outputs were returned.')
          setOutput({ id: jobId, stems })
          setPreview(stems[0])
          break
        }
      }
    } catch (err) {
      if (abort.signal.aborted) setError('Stopped checking progress. The server may continue processing.')
      else setError(err instanceof Error ? err.message : 'Unable to remove vocals.')
    } finally { setBusy(false); controller.current = null }
  }
  const download = (stem: Stem) => '/api/vocal-remover/jobs/' + output?.id + '/download?stem=' + stem
  const previewUrl = preview === 'original' ? original : output ? download(preview) : null
  return <div className="vocal-page">
    <div className="vocal-grid"><section className="vocal-panel"><div className="vocal-panel-title"><UploadCloud size={22}/><div><h3>Upload a song</h3></div></div>
      <input ref={input} type="file" accept=".mp3,.wav,.flac,.m4a,.ogg,.aac,audio/*" hidden disabled={busy} onChange={e=>{select(e.target.files?.[0]);e.target.value=''}}/>
      <div className="vocal-drop" role="button" tabIndex={0} onClick={()=>!busy&&input.current?.click()} onKeyDown={e=>{if((e.key==='Enter'||e.key===' ')&&!busy){e.preventDefault();input.current?.click()}}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)select(e.dataTransfer.files[0])}}><FileAudio size={38}/><strong>Drop your audio here</strong><span>or click to browse your files</span><span className="vocal-file-types">MP3 · WAV · FLAC · M4A · OGG · AAC · Up to 200 MiB</span></div>
      {file&&<div className="vocal-file"><FileAudio size={21}/><div><strong>{file.name}</strong><small>{(file.size/1048576).toFixed(1)} MiB · Ready for extraction</small></div><button type="button" disabled={busy} onClick={()=>{setFile(null);setOutput(null);setPreview('original');setError('')}} aria-label="Remove selected file"><X size={18}/></button></div>}
      <fieldset className="vocal-output-options"><legend>Output option</legend>
        {(['instrumental', 'vocals', 'both'] as const).map(value => <label key={value}>
          <input type="radio" name="vocal-output-mode" checked={mode === value} disabled={busy}
            onChange={() => { setMode(value); setOutput(null); setPreview('original') }}/>
          <span>{value === 'both' ? 'Vocals and instrumental' : stemNames[value]}</span>
        </label>)}
      </fieldset>
      <label className="vocal-quality">Separation quality
        <select value={quality} disabled={busy} onChange={e => setQuality(e.target.value)}>
          <option value="fast">Fast</option><option value="standard">Standard</option><option value="high">High quality · slower</option>
        </select>
      </label>
      <button className="vocal-action" type="button" disabled={!file||busy} onClick={extract}>{busy?<><LoaderCircle className="spin" size={19}/> Processing audio…</>:<><MicOff size={19}/> Separate audio</>}</button>
      {busy&&<div className="vocal-processing" role="status">Separating vocals and instrumental… {Math.floor(elapsed/60)}:{String(elapsed%60).padStart(2,'0')} elapsed. Processing may take several minutes. <button type="button" onClick={()=>controller.current?.abort()}>Stop waiting</button></div>}
      {error&&<p className="vocal-error" role="alert">{error}</p>}
    </section>
    <section className="vocal-panel">
      <div className="vocal-panel-title"><AudioLines size={22}/><h3>Preview and download</h3></div>
      {previewUrl ? <div className="vocal-preview">
        <div className="vocal-preview-options" aria-label="Preview source">
          <button type="button" aria-pressed={preview === 'original'} onClick={() => setPreview('original')}>Original</button>
          {output?.stems.map(stem => <button key={stem} type="button" aria-pressed={preview === stem}
            onClick={() => setPreview(stem)}>{stemNames[stem]}</button>)}
        </div>
        <audio key={previewUrl} controls src={previewUrl} aria-label={preview === 'original' ? 'Original audio' : stemNames[preview]}/>
        {output?.stems.map(stem => <a key={stem} className="vocal-action" href={download(stem)} download>
          <Download size={18}/> Download {stemNames[stem]} WAV
        </a>)}
      </div> : <div className="vocal-empty"><p>Choose an audio file to preview it here.</p></div>}
    </section></div><p className="vocal-note">AI separation is approximate: some vocal residue or instrumental artifacts may remain. Process audio you have permission to use.</p>
  </div>
}
