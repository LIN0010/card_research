import { useRef, type ReactNode } from 'react'
import { Icon } from '../../components/Icon'
import { MachineOptions } from '../../components/MachineOptions'
import { storeLocation } from '../../lib/storeLabels'
import type { DataSet, Game, Machine, Segment } from '../../lib/types'
import type { Mutate } from '../../lib/useCommands'
import { SequenceView } from '../history/DrawList'
import { DrawForm } from './DrawForm'
import { NewSegment, SegmentControls, SessionActions } from './SegmentControls'

export function RecordingPage({ data, machine, segment, game, segments, mutate, busy, dirty, feedback, loading, onDirty, onMachine, onSegment, onManage }: {
  data: DataSet; machine?: Machine; segment?: Segment; game?: Game; segments: Segment[]; mutate: Mutate; busy: boolean; dirty: boolean
  feedback: ReactNode; loading: boolean; onDirty: (dirty: boolean) => void; onMachine: (id: string) => void; onSegment: (id: string) => void; onManage: () => void
}) {
  const store = data.stores.find(s => s.id === machine?.store_id)
  const switcher = useRef<HTMLDetailsElement>(null)
  const count = data.draws.filter(d => d.segment_id === segment?.id && !d.deleted_at).length
  return <div className="recording-page">
    {!machine ? <section className="panel welcome-card">
      <h2>{loading ? '正在讀取紀錄…' : '先建立店家與機台'}</h2>
      {!loading && <><p className="muted">新增機台後，即可建立場次並記錄出卡。</p><button className="primary" onClick={onManage}>前往管理</button></>}
      {feedback}
    </section> : <>
      <section className="panel session-status" aria-label="目前抽卡狀態">
        <div className="section-heading"><h2>目前場次</h2><span className={`live-tag ${segment && !segment.ended_at ? 'active' : ''}`}>{segment ? segment.ended_at ? '已結束' : '抽卡中' : '尚未開始'}</span></div>
        <div className="session-top"><div className="machine-title"><div className="store-context"><span className="store-name"><Icon name="shop" size={15} /><span>{store?.name}</span></span><span className="store-location">{storeLocation(store?.location)}</span></div><h3>{machine.machine_name} <span className="machine-version">{segment?.game_version ?? machine.game_version}</span></h3></div>
          <div className="session-entry-actions"><details ref={switcher} className="session-switch" onKeyDown={event => { if (event.key === 'Escape' && switcher.current) switcher.current.open = false }}><summary><Icon name="swap" size={16} />切換<span className="desktop-only">機台／場次</span></summary><div className="switch-fields">
            <label>目前機台<select disabled={busy} value={machine.id} onChange={e => onMachine(e.target.value)}><MachineOptions machines={data.machines} stores={data.stores} /></select></label>
            <label>抽卡場次<select disabled={busy || !segments.length} value={segment?.id ?? ''} onChange={e => onSegment(e.target.value)}>{!segments.length && <option value="">尚無場次</option>}{segments.map(s => <option key={s.id} value={s.id}>{s.label} · {s.ended_at ? '已結束' : '抽卡中'} · {new Date(s.started_at).toLocaleDateString('zh-TW')}</option>)}</select></label>
            <button className="quiet-button" type="button" onClick={() => { if (switcher.current) switcher.current.open = false }}>完成切換</button>
          </div></details>
            <NewSegment key={machine.id} machineId={machine.id} mutate={mutate} busy={busy || dirty} onCreated={onSegment} feedback={feedback} />
          </div>
        </div>
        {segment && <>
          <div className="session-metrics">
            <strong>{segment.label}</strong>
            <span>{game ? `第 ${game.game_index} 局` : '—'}<span aria-hidden="true"> · </span>{count} 張</span>
          </div>
          <SegmentControls key={segment.id} segment={segment} data={data} mutate={mutate} busy={busy || dirty} />
          <div className="session-actions"><SessionActions segment={segment} mutate={mutate} busy={busy || dirty} /></div>
        </>}
      </section>
      {segment && game && !segment.ended_at ? <DrawForm key={`form-${segment.id}`} segmentId={segment.id} gameId={game.id} gameIndex={game.game_index} gameVersion={segment.game_version} mutate={mutate} busy={busy} onDirty={onDirty} feedback={feedback} /> : <section className="panel ready-card">
        <h2>{segment ? '本次紀錄已結束' : '尚無抽卡場次'}</h2>
        <p className="muted">選擇「開始抽卡」建立新場次。</p>{feedback}
      </section>}
      {segment && <SequenceView key={`sequence-${segment.id}`} segmentId={segment.id} data={data} mutate={mutate} busy={busy || dirty} />}
    </>}
  </div>
}
