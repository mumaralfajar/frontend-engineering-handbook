// File: src/client-messages.ts

export function pickClientMessages(
  fullMessages: Record<string, string>,
  allowedKeys: string[]
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const key of allowedKeys) {
    if (Object.hasOwn(fullMessages, key)) {
      result[key] = fullMessages[key]!;
    }
  }
  return result;
}
