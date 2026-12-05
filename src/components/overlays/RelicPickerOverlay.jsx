import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useUi } from '../../contexts/UiContext'
import { listen } from '@tauri-apps/api/event'
import { invoke } from '@tauri-apps/api/core'

export default function RelicPickerOverlay() {
  const { t } = useUi()
  const [relics, setRelics] = useState(null)
  const [windowVisible, setWindowVisible] = useState(false)
  const windowVisibleRef = useRef(false)

  const showWindow = useCallback(async (fromRust = false) => {
    if (windowVisibleRef.current) return
    windowVisibleRef.current = true
    setWindowVisible(true)
    if (!fromRust) {
      await invoke('show_overlay_window', { label: 'overlay-relic-picker' }).catch(console.error)
    }
  }, [])

  const hideWindow = useCallback(async () => {
    if (!windowVisibleRef.current) return
    windowVisibleRef.current = false
    setWindowVisible(false)
    setRelics(null)
    await invoke('hide_overlay_window', { label: 'overlay-relic-picker' }).catch(console.error)
  }, [])

  useEffect(() => {
    const subs = []

    subs.push(listen('relic-picker-data', (e) => {
      const data = e.payload
      if (data?.intact || data?.radiant) {
        setRelics(data)
        showWindow(true)
      }
    }))

    subs.push(listen('relic-picker-closed', () => {
      hideWindow()
    }))

    subs.push(listen('fissure-reward-closed', () => {
      hideWindow()
    }))

    return () => { subs.forEach(p => p.then(f => f())) }
  }, [])

  if (!relics) return null

  const eraSuffix = relics.era ? ` (${relics.era})` : ''

  // Short relic names: "Meso D8 Relic" -> "Meso D8"
  const shortName = (name) => (name || '').replace(/\s+Relic$/i, '')

  // One group per refinement, all for one player, side by side
  const sections = [
    { key: 'intact', label: t('relics.refinement_intact') },
    { key: 'radiant', label: t('relics.refinement_radiant') }
  ]

  return (
    <div className="w-full h-full bg-zinc-900 flex flex-col">
      <div className="flex-1 flex items-center gap-3 p-2">
        {sections.map(({ key, label }) => {
          const cols = relics[key]
          if (!cols) return null
          return (
            <div key={key} className="flex-1 min-w-0">
              <div className="text-[10px] font-black uppercase tracking-widest text-kronos-dim mb-1">
                {label}{eraSuffix}
              </div>
              <div className="flex gap-1">
                <Column items={cols.ducat_top} title="Ducat EV" accent="text-amber-400" name={shortName} value={(item) => `${item.evDucats}`} />
                <Column items={cols.plat_top} title="Plat EV" accent="text-blue-400" name={shortName} value={(item) => `${item.evPlat}p`} />
                <Column items={cols.missing_top} title={t('relics.missing_short')} accent="text-green-400" name={shortName} value={(item) => formatChance(item.needChance)} />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// One decimal below 10% (2.0%), whole numbers from 10% (25%, 100%), to save space
function formatChance(percent) {
  return percent >= 10 ? `${Math.round(percent)}%` : `${percent.toFixed(1)}%`
}

function Column({ items, title, accent, name, value }) {
  return (
    <div className="flex-1 min-w-0">
      <div className={`text-[10px] font-black uppercase tracking-widest text-center mb-1.5 truncate ${accent}`}>
        {title}
      </div>
      <div className="flex flex-col gap-1">
        {!items?.length && (
          <div className="px-1.5 py-1.5 text-center text-[12px] font-bold text-kronos-dim">–</div>
        )}
        {items?.map((item, i) => (
          <div
            key={item.name}
            className="flex items-center justify-between px-1.5 py-1.5 rounded bg-black/40 border border-white/5"
          >
            <div className="flex items-center gap-1 min-w-0 flex-1">
              <span className="text-[9px] font-black text-kronos-dim w-2.5 flex-shrink-0">{i + 1}.</span>
              <span className="text-[11.5px] font-bold text-white truncate">{name(item.name)}</span>
              {/* Vaulted: a short marker outside the truncated name, so it stays visible */}
              {item.vaulted && <span className="text-[9px] font-black text-amber-500/80 flex-shrink-0">V</span>}
            </div>
            <span className={`text-[10px] font-black flex-shrink-0 ml-0.5 ${accent}`}>
              {value(item)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
