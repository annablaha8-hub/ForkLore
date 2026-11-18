import { useEffect, useState } from 'react'
import { PreferencesContext } from './context'

const STORAGE_KEY_PREFIX = 'forklore.preferences.v1'

const DEFAULT_PREFERENCES = {
  editorFontSize: 'medium',
  editorWidth: 'medium',
  reduceMotion: null,
  largerInterfaceText: false,
}

function getSystemReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function readPreferences(storageKey) {
  try {
    if (typeof window === 'undefined') {
      return { preferences: DEFAULT_PREFERENCES, error: '' }
    }
    const stored = window.localStorage.getItem(storageKey)
    if (!stored) {
      return { preferences: DEFAULT_PREFERENCES, error: '' }
    }

    const parsed = JSON.parse(stored)
    return {
      preferences: {
        editorFontSize: ['small', 'medium', 'large'].includes(parsed.editorFontSize)
          ? parsed.editorFontSize
          : DEFAULT_PREFERENCES.editorFontSize,
        editorWidth: ['narrow', 'medium', 'wide'].includes(parsed.editorWidth)
          ? parsed.editorWidth
          : DEFAULT_PREFERENCES.editorWidth,
        reduceMotion: typeof parsed.reduceMotion === 'boolean' || parsed.reduceMotion === null
          ? parsed.reduceMotion
          : DEFAULT_PREFERENCES.reduceMotion,
        largerInterfaceText: typeof parsed.largerInterfaceText === 'boolean'
          ? parsed.largerInterfaceText
          : DEFAULT_PREFERENCES.largerInterfaceText,
      },
      error: '',
    }
  } catch {
    return {
      preferences: DEFAULT_PREFERENCES,
      error: 'Unable to load saved preferences. Defaults are being used.',
    }
  }
}

export function PreferencesProvider({ children, userId }) {
  const storageKey = `${STORAGE_KEY_PREFIX}.${userId}`
  const [storedState] = useState(() => readPreferences(storageKey))
  const [preferences, setPreferences] = useState(storedState.preferences)
  const [storageError, setStorageError] = useState(storedState.error)
  const [systemReducedMotion, setSystemReducedMotion] = useState(getSystemReducedMotion)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      return undefined
    }
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handleChange = (event) => setSystemReducedMotion(event.matches)
    mediaQuery.addEventListener?.('change', handleChange)
    return () => mediaQuery.removeEventListener?.('change', handleChange)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.editorFontSize = preferences.editorFontSize
    root.dataset.editorWidth = preferences.editorWidth
    root.dataset.reduceMotion = String(preferences.reduceMotion ?? systemReducedMotion)
    root.dataset.interfaceText = preferences.largerInterfaceText ? 'large' : 'normal'
  }, [preferences, systemReducedMotion])

  const updatePreference = (key, value) => {
    const updated = { ...preferences, [key]: value }
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(updated))
      setPreferences(updated)
      setStorageError('')
    } catch {
      setStorageError('Unable to save preferences in this browser.')
    }
  }

  return (
    <PreferencesContext.Provider
      value={{ preferences, updatePreference, storageError, systemReducedMotion }}
    >
      {children}
    </PreferencesContext.Provider>
  )
}
