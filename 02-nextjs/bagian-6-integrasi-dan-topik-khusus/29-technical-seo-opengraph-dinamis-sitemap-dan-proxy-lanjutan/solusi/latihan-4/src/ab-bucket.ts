// File: src/ab-bucket.ts

export function assignAbBucketHeader(visitorId: string): 'A' | 'B' {
  let sum = 0;
  for (let i = 0; i < visitorId.length; i += 1) {
    sum += visitorId.charCodeAt(i);
  }
  return sum % 2 === 0 ? 'A' : 'B';
}
