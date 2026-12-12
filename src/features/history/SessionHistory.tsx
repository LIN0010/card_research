import { formatDrawTime } from '../../lib/drawTime'
import { useState } from 'react'
import { Dialog } from '../../components/Dialog'
import { machineLabel } from '../../lib/storeLabels'
import type { DataSet, Draw, Game, Segment } from '../../lib/types'
import type { Mutate } from '../../lib/useCommands'
import { DrawList } from './DrawList'
import { SequenceGaps } from './SequenceGaps'

interface Props {
  data: DataSet
  segment: Segment
  matches: Draw[]
  selectedGame: string
  searching: boolean
  busy: boolean
  mutate: Mutate
}

export function SessionHistory({ data, segment, matches, selectedGame, searching, busy, mutate }: Props) {
  const [choosingTail, setChoosingTail] = useState(false)
  const [middle, setMiddle] = useState<Game | null>(null)
  const machine = data.machines.find(m => m.id === segment.machine_id)
  const store = data.stores.find(s => s.id === machine?.store_id)
  const games = data.games.filter(g => g.segment_id === segment.id).sort((a, b) => a.game_index - b.game_index)
  const cards = data.draws.filter(d => d.segment_id === segment.id)
  const count = cards.filter(d => !d.deleted_at).length
  const title = machine ? machineLabel({ ...machine, game_version: segment.game_version }, store) : '未知機台'
  const total = `${games.length} 局 · ${count} 張`

  const last = games.at(-1)
  let start = games.length - 1
  while (start > 0 && games[start - 1].cleared_at) start--
  const tail = games.slice(start)
  const clearedBefore = tail.slice(0, -1)
  const keepNotice = segment.ended_at ? '保留已清空局，場次維持結束。' : '保留已清空局，繼續記錄前須開始新的一局。'
  const sizeOf = (game: Game) => cards.filter(d => d.game_id === game.id && !d.deleted_at).length
  const describe = (game: Game) => `第 ${game.game_index} 局（${sizeOf(game)} 張）`

  function remove(game?: Game, mode?: 'last' | 'last_with_cleared' | 'clear' | 'shift') {
    const targets = !game ? games : mode === 'last_with_cleared' ? tail : [game]
    const ids = new Set(targets.map(g => g.id))
    const whole = !game || targets.length === games.length
    const scope = cards.filter(d => ids.has(d.game_id))
    const legacy = scope.filter(d => d.deleted_at).length
    const name = game ? targets.map(describe).join('、') : total
    const effect = whole ? '將刪除整個場次、全部局數與卡匣批次。'
      : mode === 'clear' ? '將保留空白局並標示手動清空。'
      : mode === 'shift' ? '後續局號將往前補位，原始卡序保留。'
      : mode === 'last' && clearedBefore.length ? keepNotice
      : `第 ${games[games.length - targets.length - 1].game_index} 局將成為最後一局。`
    const warning = legacy ? `另有 ${legacy} 張舊撤銷紀錄也將永久刪除。` : ''
    if (!window.confirm(`${title}／${segment.label}\n${name}\n${effect}${warning}\n範圍內所有卡片與操作歷史將永久刪除，無法復原。確定繼續？`)) return
    if (whole && !window.confirm(`最後確認：永久刪除「${segment.label}」整個場次（${total}）？無法復原。`)) return
    setChoosingTail(false)
    setMiddle(null)
    void mutate(game ? 'delete_game' : 'delete_segment', {
      segment_id: segment.id, game_id: game?.id, mode, confirmed: true, confirm_segment: whole,
      cleared_before: mode === 'last' || mode === 'last_with_cleared' ? clearedBefore.map(g => g.id) : undefined,
      closed: !!segment.ended_at, games: games.map(g => g.id),
      draws: Object.fromEntries(scope.map(d => [d.id, d.revision])),
      batches: Object.fromEntries(data.cartridges.filter(c => c.segment_id === segment.id).map(c => [c.id, c.batch_index])),
    }).catch(() => {})
  }

  return <details className="history-session" open>
    <summary>{segment.label} · {total}
      <small>{title} · {formatDrawTime(segment.started_at)} · {segment.ended_at ? '已結束' : '抽卡中'}</small>
    </summary>
    {count > 0 && <SequenceGaps data={data} segmentId={segment.id} />}
    {games.map(game => {
      if (selectedGame && selectedGame !== game.id) return null
      const visible = matches.filter(d => d.game_id === game.id)
      if (searching && !visible.length) return null
      return <section className="history-game" key={game.id}>
        <div className="actions justify-between">
          <h3>第 {game.game_index} 局 · {sizeOf(game)} 張</h3>
          <button disabled={busy} onClick={() => {
            if (game !== last) setMiddle(game)
            else if (clearedBefore.length) setChoosingTail(true)
            else remove(game, 'last')
          }}>刪除本局</button>
        </div>
        {game.original_game_index && <small>原第 {game.original_game_index} 局</small>}
        {game.cleared_at && <p className="hint">使用者曾手動清空本局</p>}
        {visible.length > 0 && <DrawList draws={visible} data={data} mutate={mutate} busy={busy} context />}
      </section>
    })}
    {searching && <p className="muted">刪除範圍包含未顯示的卡片。</p>}
    <button className="mt-3" disabled={busy} onClick={() => remove()}>刪除整個場次</button>
    {choosingTail && last && <Dialog title="刪除最後一局" onClose={() => setChoosingTail(false)}>
      <p>{segment.label} · 前面有 {clearedBefore.length} 局曾手動清空。請選擇刪除範圍，永久刪除後無法復原。</p>
      <div className="grid gap-3">
        <button disabled={busy} onClick={() => remove(last, 'last')}>
          只刪除最後一局
          <small>{describe(last)}</small>
          <small>{keepNotice}</small>
        </button>
        <button disabled={busy} onClick={() => remove(last, 'last_with_cleared')}>
          連同前面已清空局一起刪除
          <small>{tail.map(describe).join('、')}</small>
          <small>{start === 0 ? '將一併刪除整個場次，須再次確認。' : `第 ${games[start - 1].game_index} 局將成為最後一局。`}</small>
        </button>
        <button onClick={() => setChoosingTail(false)}>取消</button>
      </div>
    </Dialog>}
    {middle && <Dialog title={`刪除第 ${middle.game_index} 局`} onClose={() => setMiddle(null)}>
      <p>本局所有卡片與操作歷史將永久刪除，無法復原。剩餘卡片保留原始序號。</p>
      <div className="grid gap-3">
        <button disabled={busy} onClick={() => remove(middle, 'clear')}>保留空白局，標示手動清空</button>
        <button disabled={busy} onClick={() => remove(middle, 'shift')}>刪除本局，後續局數往前補位</button>
        <button onClick={() => setMiddle(null)}>取消</button>
      </div>
    </Dialog>}
  </details>
}
