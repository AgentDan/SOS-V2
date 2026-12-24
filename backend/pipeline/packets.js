export const PACKET_TYPES = ['text', 'answer', 'open'];

export function createPacket({ type, clientId, turn, payload }) {
  if (!PACKET_TYPES.includes(type)) {
    throw new Error(`Unknown packet type: ${type}`);
  }
  return { type, clientId, turn, payload };
}
