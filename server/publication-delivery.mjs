import { createHash } from 'node:crypto';

export const deliveryError = (message, status = 400) => Object.assign(new Error(message), { status });
export const deliveryHash = value => createHash('sha256').update(value).digest('hex');
export const threadHash = part => deliveryHash(part.text + '\0' + part.scheduledAt);
export function findMaterial(main, id) {
  return (main?.topics || []).flatMap(topic => topic.contentItems || []).find(item => item.id === id);
}
