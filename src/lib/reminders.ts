const STORAGE_KEY = 'arnaud2026_reminders'

export function remindersEnabled(): boolean {
  return localStorage.getItem(STORAGE_KEY) === 'true'
}

export function setRemindersEnabled(enabled: boolean) {
  localStorage.setItem(STORAGE_KEY, String(enabled))
  if (enabled) {
    scheduleReminders()
  } else {
    clearReminders()
  }
}

export async function requestPermissionAndEnable(): Promise<boolean> {
  if (!('Notification' in window)) return false
  const result = await Notification.requestPermission()
  if (result === 'granted') {
    setRemindersEnabled(true)
    return true
  }
  return false
}

let weightInterval: ReturnType<typeof setInterval> | null = null
let photoInterval: ReturnType<typeof setInterval> | null = null

function scheduleReminders() {
  clearReminders()

  weightInterval = setInterval(() => {
    const now = new Date()
    if (now.getHours() === 7 && now.getMinutes() === 30) {
      new Notification('Pesée du matin', {
        body: 'À jeun, après les toilettes, sans vêtements',
        icon: '/icon-192.svg',
      })
    }
  }, 60_000)

  photoInterval = setInterval(() => {
    const now = new Date()
    if (now.getDate() === 1 && now.getHours() === 8 && now.getMinutes() === 0) {
      new Notification('Photos mensuelles', {
        body: 'Même heure, même lumière, même lieu',
        icon: '/icon-192.svg',
      })
    }
  }, 60_000)
}

function clearReminders() {
  if (weightInterval) clearInterval(weightInterval)
  if (photoInterval) clearInterval(photoInterval)
  weightInterval = null
  photoInterval = null
}

export function initReminders() {
  if (remindersEnabled() && Notification.permission === 'granted') {
    scheduleReminders()
  }
}
