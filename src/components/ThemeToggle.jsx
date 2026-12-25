import { useTheme } from '../contexts/ThemeContext'

export const ThemeToggle = () => {
  const { theme, toggleTheme } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'

  return (
    <button
      onClick={toggleTheme}
      aria-label={`Switch to ${next} mode`}
      className="h-12 w-12 rounded-lg border border-black/15 dark:border-white/20 cursor-pointer"
    >
      {theme === 'dark' ? '☀️' : '🌙'}
    </button>
  )
}
