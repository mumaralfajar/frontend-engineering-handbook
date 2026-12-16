// File: src/sse-parser.ts
export interface ParsedSseFrame {
  readonly id?: string;
  readonly event: string;
  readonly data: string;
}

export function parseSseFrame(rawFrame: string): ParsedSseFrame {
  let id: string | undefined;
  let event = 'message';
  const dataLines: string[] = [];

  for (const line of rawFrame.split(/\r?\n/)) {
    if (line.startsWith('id:')) id = line.slice(3).trim();
    else if (line.startsWith('event:')) event = line.slice(6).trim();
    else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
  }

  return { id, event, data: dataLines.join('\n') };
}
