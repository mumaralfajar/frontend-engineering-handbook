// File: src/rendering-timeline.ts
export interface SimulationCost {
  readonly networkRttMs: number;
  readonly shellRenderMs: number;
  readonly slowApiQueryMs: number;
  readonly jsDownloadAndParseMs: number;
  readonly clientFetchAfterJsMs: number;
  readonly hydrationWorkMs: number;
}

export interface TimelineComparison {
  readonly mode: 'CSR' | 'Blocking SSR' | 'Streaming SSR';
  readonly ttfbMs: number;
  readonly fcpMs: number;
  readonly lcpMs: number;
  readonly interactiveMs: number;
  readonly withinLcpBudget: boolean;
}

export function simulateRenderingTimelines(cost: SimulationCost): readonly TimelineComparison[] {
  const csrTtfb = cost.networkRttMs + cost.shellRenderMs;
  const csrFcp = csrTtfb + cost.jsDownloadAndParseMs;
  const csrLcp = csrFcp + cost.clientFetchAfterJsMs;
  const csrInteractive = csrLcp;

  const ssrTtfb = cost.networkRttMs + cost.shellRenderMs + cost.slowApiQueryMs;
  const ssrFcp = ssrTtfb;
  const ssrLcp = ssrFcp + 50;
  const ssrInteractive = ssrFcp + cost.jsDownloadAndParseMs + cost.hydrationWorkMs;

  const streamTtfb = cost.networkRttMs + cost.shellRenderMs;
  const streamFcp = streamTtfb;
  const streamLcp = Math.max(streamTtfb + cost.slowApiQueryMs, streamFcp + 50);
  const streamInteractive = Math.max(
    streamFcp + cost.jsDownloadAndParseMs + cost.hydrationWorkMs,
    streamLcp,
  );

  const buildEntry = (
    mode: TimelineComparison['mode'],
    ttfbMs: number,
    fcpMs: number,
    lcpMs: number,
    interactiveMs: number,
  ): TimelineComparison => ({
    mode,
    ttfbMs,
    fcpMs,
    lcpMs,
    interactiveMs,
    withinLcpBudget: lcpMs <= 2500,
  });

  return [
    buildEntry('CSR', csrTtfb, csrFcp, csrLcp, csrInteractive),
    buildEntry('Blocking SSR', ssrTtfb, ssrFcp, ssrLcp, ssrInteractive),
    buildEntry('Streaming SSR', streamTtfb, streamFcp, streamLcp, streamInteractive),
  ];
}
