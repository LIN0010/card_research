const timeZone = 'Asia/Taipei'

const taipeiInputClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

export function taipeiInputTime(now = new Date()): string {
  return taipeiInputClock.format(now).replace(' ', 'T')
}

const taipeiDisplayClock = new Intl.DateTimeFormat('zh-TW', {
  timeZone, dateStyle: 'medium', timeStyle: 'medium', hourCycle: 'h23',
})

export function formatDrawTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : taipeiDisplayClock.format(date)
}
