export const colors = {
  bg: '#10140F',
  raised: '#1A211C',
  inset: '#121814',
  line: '#2C382F',
  text: '#F6F3EC',
  muted: '#A7B0A4',
  faint: '#6E786C',
  saffron: '#F0A202',
  saffronInk: '#1C1403',
  mint: '#8EE0A2',
  coral: '#FF6B4A',
  amber: '#F5C16C',
  info: '#B7C7FF',
}

export function verdictColor(verdict: string) {
  if (verdict === 'watch') return colors.mint
  if (verdict === 'look') return colors.amber
  if (verdict === 'thin') return colors.saffron
  return colors.coral
}
