export function buildPortalUrl(codigo: string, base?: string) {
  const origin = base ?? (typeof window !== 'undefined' ? window.location.origin : '');
  return `${origin.replace(/\/$/, '')}/portal?codigo=${encodeURIComponent(codigo.trim())}`;
}

export function buildQrImageUrl(text: string, size = 190) {
  return `https://quickchart.io/qr?text=${encodeURIComponent(text)}&size=${size}&margin=1&ecLevel=M`;
}
