// File: src/runtime-choice.ts

export function chooseNextRuntime(req: {
  needsTcpDb: boolean;
  needsNodeFs: boolean;
  statelessOnly: boolean;
}): 'nodejs' | 'edge' {
  if (req.needsTcpDb || req.needsNodeFs) return 'nodejs';
  return req.statelessOnly ? 'edge' : 'nodejs';
}
