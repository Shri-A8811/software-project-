export function formatINR(amount: number, maxDecimals: number = 0): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatINNumber(value: number, maxDecimals: number = 1): string {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: maxDecimals,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatQuintals(kg: number): string {
  return `${formatINNumber(kg / 100, 1)} qtl`;
}

export function formatINDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' });
}

export function formatINTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}
