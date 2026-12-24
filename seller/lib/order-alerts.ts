/** The new-order sound is a setting of this device (the till tablet rings, the owner's laptop need not). On by default. */
const KEY = "ciuna.seller.orderSound"

export function alertsOn(): boolean {
  try { return localStorage.getItem(KEY) !== "off" } catch { return true }
}
export function setAlertsOn(on: boolean) {
  try { localStorage.setItem(KEY, on ? "on" : "off") } catch {}
}

let audio: AudioContext | null = null
export function unlockSound() {
  try {
    audio = audio ?? new AudioContext()
    if (audio.state === "suspended") void audio.resume()
  } catch {}
}

/** Two rising notes, generated here so there is no sound file to load. */
export function chime() {
  if (!audio || audio.state !== "running") return
  const start = audio.currentTime
  ;[880, 1320].forEach((freq, i) => {
    const osc = audio!.createOscillator()
    const gain = audio!.createGain()
    const at = start + i * 0.18
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.4, at + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.35)
    osc.connect(gain).connect(audio!.destination)
    osc.start(at)
    osc.stop(at + 0.4)
  })
}
