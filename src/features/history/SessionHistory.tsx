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
  const [middle, setMiddle] = useState<Game | null>(null)
  const machine = data.machines.find(m => m.id === segment.machine_id)
  const store = data.stores.find(s => s.id === machine?.store_id)
  const games = data.games.filter(g => g.segment_id === segment.id).sort((a, b) => a.game_index - b.game_index)
  const cards = data.draws.filter(d => d.segment_id === segment.id)
  const count = cards.filter(d => !d.deleted_at).length
  const title = machine ? machineLabel({ ...machine, game_version: segment.game_version }, store) : '未知機台'
  const total = `${games.length} 局 · ${count} 張`

  function remove(game?: Game, mode?: 'last' | 'clear' | 'shift') {
    const whole = !game || games.length === 1
    const scope = cards.filter(d => whole || d.game_id === game.id)
    const legacy = scope.filter(d => d.deleted_at).length
    const name = game ? `第 ${game.game_index} 局（${scope.length - legacy} 張）` : total
    const effect = whole ? '將刪除整個場次、全部局數與卡匣批次。'
      : mode === 'clear' ? '將保留空白局並標示手動清空。'
      : mode === 'shift' ? '後續局號將往前補位，原始卡序保留。' : '將回到上一局。'
    const warning = legacy ? `另有 ${legacy} 張舊撤銷紀錄也將永久刪除。` : ''
    if (!window.confirm(`${title}／${segment.label}\n${name}\n${effect}${warning}\n範圍內所有卡片與操作歷史將永久刪除，無法復原。確定繼續？`)) return
    if (whole && !window.confirm(`最後確認：永久刪除「${segment.label}」整個場次（${total}）？無法復原。`)) return
    setMiddle(null)
    void mutate(game ? 'delete_game' : 'delete_segment', {
      segment_id: segment.id, game_id: game?.id, mode, confirmed: true, confirm_segment: whole,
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
      const size = cards.filter(d => d.game_id === game.id && !d.deleted_at).length
      return <section className="history-game" key={game.id}>
        <div className="actions justify-between">
          <h3>第 {game.game_index} 局 · {size} 張</h3>
          <button disabled={busy} onClick={() => game.id === games.at(-1)?.id ? remove(game, 'last') : setMiddle(game)}>刪除本局</button>
        </div>
        {game.original_game_index && <small>原第 {game.original_game_index} 局</small>}
        {game.cleared_at && <p className="hint">使用者曾手動清空本局</p>}
        {visible.length > 0 && <DrawList draws={visible} data={data} mutate={mutate} busy={busy} context />}
      </section>
    })}
    {searching && <p className="muted">刪除範圍包含未顯示的卡片。</p>}
    <button className="mt-3" disabled={busy} onClick={() => remove()}>刪除整個場次</button>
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
