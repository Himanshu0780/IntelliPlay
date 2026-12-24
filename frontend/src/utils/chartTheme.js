// Chart.js renders to canvas, so it can't pick up Tailwind classes or
// CSS variables directly — these are the same values defined in
// index.css's :root/.dark blocks, converted to hex/rgba for direct use
// in chart configs. Kept in sync manually since there are only two
// palettes.
const PALETTES = {
  dark: {
    primary: '#818CF8',
    secondary: '#22D3EE',
    success: '#4ADE80',
    danger: '#F87171',
    warning: '#FBBF24',
    text: '#F1F5F9',
    textMuted: '#94A3B8',
    grid: 'rgba(148, 163, 184, 0.12)',
  },
  light: {
    primary: '#6366F1',
    secondary: '#0891B2',
    success: '#16A34A',
    danger: '#DC2626',
    warning: '#D97706',
    text: '#0F172A',
    textMuted: '#64748B',
    grid: 'rgba(100, 116, 139, 0.12)',
  },
}

export function getChartColors(theme) {
  return PALETTES[theme] ?? PALETTES.dark
}

export function baseChartFont() {
  return { family: 'Inter, ui-sans-serif, system-ui, sans-serif', size: 12 }
}
