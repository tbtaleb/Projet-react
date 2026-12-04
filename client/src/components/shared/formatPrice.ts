const dinars = new Intl.NumberFormat('en', { maximumFractionDigits: 3 })

export function formatPrice(millimes: number) {
  return `${dinars.format(millimes / 1000)} DT`
}
