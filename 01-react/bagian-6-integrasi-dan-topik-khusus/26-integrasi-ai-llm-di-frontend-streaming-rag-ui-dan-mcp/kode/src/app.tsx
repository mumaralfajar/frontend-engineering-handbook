// File: src/app.tsx
import { useRef, useState } from 'react';
import { renderSafeLlmMarkdown } from './ai/safe-markdown.ts';
import { consumeNdjsonStream, type RagCitation } from './ai/stream-client.ts';
import type { AiToolProposal } from './ai/tool-call-schema.ts';

function createDemoStream(): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const lines = [
    JSON.stringify({ type: 'token', text: 'Slot **Poli Umum** tersedia pukul `09.30 WIB`. ' }),
    JSON.stringify({
      type: 'citation',
      docId: 'SOP-ANTRE-04',
      title: 'SOP Jam Operasional Klinik Sehat',
    }),
    JSON.stringify({
      type: 'tool_proposal',
      payload: {
        tool: 'propose_booking',
        tenantSlug: 'klinik-sehat.antrerapi.test',
        slotId: 'SLOT-0930',
        serviceName: 'Poli Umum',
      },
    }),
  ];

  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const line of lines) {
        controller.enqueue(encoder.encode(`${line}\n`));
      }
      controller.close();
    },
  });
}

export function App({
  streamFactory = createDemoStream,
}: {
  streamFactory?: () => ReadableStream<Uint8Array>;
}) {
  const [outputText, setOutputText] = useState<string>('');
  const [citations, setCitations] = useState<readonly RagCitation[]>([]);
  const [proposal, setProposal] = useState<AiToolProposal | null>(null);
  const [confirmedMsg, setConfirmedMsg] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const abortRef = useRef<AbortController | null>(null);

  async function handleStartStream() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setOutputText('');
    setCitations([]);
    setProposal(null);
    setConfirmedMsg('');
    setIsStreaming(true);

    try {
      await consumeNdjsonStream({
        stream: streamFactory(),
        signal: controller.signal,
        onEvent: (evt) => {
          if (evt.type === 'token') {
            setOutputText((prev) => prev + evt.text);
          } else if (evt.type === 'citation') {
            setCitations((prev) => [...prev, evt.citation]);
          } else if (evt.type === 'tool_proposal') {
            setProposal(evt.proposal);
          }
        },
      });
    } finally {
      setIsStreaming(false);
    }
  }

  function handleStop() {
    abortRef.current?.abort();
    setIsStreaming(false);
  }

  const safeHtml = renderSafeLlmMarkdown(outputText);

  return (
    <main className="shell">
      <section className="panel">
        <h1>Asisten Jadwal AI AntreRapi (Streaming, RAG &amp; MCP)</h1>
        <div className="row">
          <button type="button" onClick={() => void handleStartStream()}>
            Tanya Asisten AI
          </button>
          <button type="button" className="danger" onClick={handleStop} disabled={!isStreaming}>
            Hentikan Stream
          </button>
        </div>
      </section>

      <section className="panel">
        <h2>Respons Streaming</h2>
        <div
          data-testid="ai-output"
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />

        {citations.length > 0 && (
          <div data-testid="rag-citations">
            {citations.map((c) => (
              <span className="badge" key={c.docId}>
                [{c.docId}] {c.title}
              </span>
            ))}
          </div>
        )}

        {proposal && (
          <div className="tool-card" data-testid="tool-preview">
            <strong>Preview Tool Call ({proposal.tool})</strong>
            <p>
              Tenant: {proposal.tenantSlug}
              {proposal.tool === 'propose_booking' ? ` · Slot: ${proposal.slotId}` : ''}
            </p>
            <button
              type="button"
              onClick={() => setConfirmedMsg(`Usulan ${proposal.tool} disetujui pengguna.`)}
            >
              Setujui Tool Call
            </button>
          </div>
        )}

        {confirmedMsg && <p data-testid="tool-confirmed">{confirmedMsg}</p>}
      </section>
    </main>
  );
}
