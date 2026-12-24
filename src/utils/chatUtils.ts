export function makeDirectConversationId(uidA: string, uidB: string): string {
  const pair = [uidA.trim(), uidB.trim()].sort();
  const safeA = pair[0].replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 56);
  const safeB = pair[1].replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 56);
  return `direct_${safeA}_${safeB}`;
}

export function sanitizeIdSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export function mergeMessagesById<T extends { id: string; createdAtMs: number }>(
  existing: T[],
  incoming: T[],
): T[] {
  const byId = new Map<string, T>();
  for (const item of existing) byId.set(item.id, item);
  for (const item of incoming) byId.set(item.id, item);
  return Array.from(byId.values()).sort((a, b) => a.createdAtMs - b.createdAtMs);
}

export function formatShortTime(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
