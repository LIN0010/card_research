import { formatDrawTime } from '../../lib/drawTime'
import { useState } from 'react'
import type { DataSet } from '../../lib/types'
import type { Mutate } from '../../lib/useCommands'
import { SequenceGaps } from './SequenceGaps'
import { SessionHistory } from './SessionHistory'
import { MachineOptions } from '../../components/MachineOptions'
import { LegacyCleanup } from './LegacyCleanup'
import { machineLabel } from '../../lib/storeLabels'

export function History({ data, mutate, busy }: { data: DataSet; mutate: Mutate; busy: boolean }) {
  const [machine, setMachine] = useState('')
  const [segment, setSegment] = useState('')
  const [game, setGame] = useState('')
  const [query, setQuery] = useState('')
  const activeDraws = data.draws.filter(d => !d.deleted_at)
  const populatedSegmentIds = new Set(activeDraws.map(d => d.segment_id))
  const allSessions = data.observation_segments.filter(s => !machine || s.machine_id === machine)
    .sort((a, b) => b.started_at.localeCompare(a.started_at))
  const segments = allSessions.filter(s => !s.ended_at || populatedSegmentIds.has(s.id))
  // A refresh after deleting the last card can remove the selected closed session.
  const selectedSegment = segments.some(s => s.id === segment) ? segment : ''
  const selectedGame = selectedSegment && data.games.some(g => g.segment_id === selectedSegment && g.id === game) ? game : ''
  const visibleSegments = segments.filter(s => !selectedSegment || s.id === selectedSegment)
  const segmentIds = new Set(visibleSegments.map(s => s.id))
  const draws = activeDraws.filter(d => segmentIds.has(d.segment_id) && (!selectedGame || d.game_id === selectedGame) && (d.card_number_unknown ? '卡號未知' : d.card_number ?? '').toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => a.segment_id.localeCompare(b.segment_id) || a.draw_index - b.draw_index)
  function sessionList(items: typeof segments) {
    const matching = new Set(draws.map(d => d.segment_id))
    return items.filter(item => !query || matching.has(item.id)).map(item => <SessionHistory key={item.id} data={data} segment={item} matches={draws}
      selectedGame={selectedGame} searching={!!query} busy={busy} mutate={mutate} />)
  }
  const emptySessions = allSessions.filter(s => !populatedSegmentIds.has(s.id))
  return <section className="panel"><h2>歷史紀錄</h2>
    {activeDraws.length ? <>
    <div className="grid gap-3 sm:grid-cols-2">
      <label>機台篩選<select value={machine} onChange={e => { setMachine(e.target.value); setSegment(''); setGame('') }}><option value="">全部機台（各場次分開）</option><MachineOptions machines={data.machines} stores={data.stores} /></select></label>
      <label>抽卡場次篩選<select value={selectedSegment} onChange={e => { setSegment(e.target.value); setGame('') }}><option value="">全部抽卡場次</option>{segments.map(s => {
        const linkedMachine = data.machines.find(m => m.id === s.machine_id)
        const context = linkedMachine ? machineLabel({ ...linkedMachine, game_version: s.game_version }, data.stores.find(store => store.id === linkedMachine.store_id)) : '未知機台'
        return <option key={s.id} value={s.id}>{context}／{s.label} · {formatDrawTime(s.started_at)}</option>
      })}</select></label>
      {selectedSegment && <label>遊戲局數篩選<select value={selectedGame} onChange={e => setGame(e.target.value)}><option value="">全部局數</option>{data.games.filter(g => g.segment_id === selectedSegment).sort((a, b) => a.game_index - b.game_index).map(g => <option key={g.id} value={g.id}>第 {g.game_index} 局</option>)}</select></label>}
      <label>搜尋卡號<input value={query} onChange={e => setQuery(e.target.value)} placeholder="保留前綴或以部分卡號搜尋" /></label>
    </div>
    <p className="muted mb-3">符合 {draws.length} 筆；每筆序號只屬於自己的抽卡場次，不跨機台串接。</p>
    <LegacyCleanup data={data} mutate={mutate} busy={busy} />
    {sessionList(visibleSegments.filter(s => populatedSegmentIds.has(s.id) || selectedSegment === s.id))}
    {!draws.length && query && <>
      <p className="empty">尚無符合的紀錄。</p>
      {visibleSegments.filter(s => populatedSegmentIds.has(s.id)).map(s => <SequenceGaps key={s.id} data={data} segmentId={s.id} />)}
    </>}
    </> : <div className="empty"><p>尚無抽卡紀錄</p></div>}
    {!selectedSegment && !query && emptySessions.length > 0 && <details>
      <summary>無有效卡片的場次（{emptySessions.length}）</summary>
      {sessionList(emptySessions)}
    </details>}
  </section>
}
