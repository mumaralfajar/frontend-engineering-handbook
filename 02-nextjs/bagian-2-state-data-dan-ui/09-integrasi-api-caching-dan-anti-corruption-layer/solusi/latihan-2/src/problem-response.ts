// File: src/problem-response.ts
export function buildProblemResponse(
  status: number,
  title: string,
  detail: string,
  instance: string,
): Response {
  const payload = {
    type: `https://nusamarket.test/problems/http-${status}`,
    title,
    status,
    detail,
    instance,
  };
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  });
}
