/** Bu servis tamamen yereldir; gerçek bir PLC'ye ağ isteği göndermez. */
export const PLC_IP = "192.168.1.166";
export const CONNECTION_DELAY_MS = 800;

export function validateIp(value: string): string | null {
  if (!value) return "Lütfen bir PLC IP adresi girin.";
  const octets = value.split(".");
  if (
    octets.length !== 4 ||
    octets.some(
      (part) => !/^(0|[1-9]\d{0,2})$/.test(part) || Number(part) > 255,
    )
  )
    return "Geçerli bir IPv4 adresi girin. Örnek: 192.168.1.166";
  return null;
}

export async function connectToPlc(
  ip: string,
  signal: AbortSignal,
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timeout);
      reject(new DOMException("Bağlantı iptal edildi.", "AbortError"));
    };
    const timeout = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, CONNECTION_DELAY_MS);
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
  });
  if (ip !== PLC_IP)
    throw new Error(`Bağlantı başarısız: ${ip} yanıt vermiyor.`);
}
