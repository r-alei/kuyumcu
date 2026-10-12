export function telefonSertifikasi(ip: string): Promise<{ cert: string; key: string; ca: Uint8Array; fingerprint: string }>;
