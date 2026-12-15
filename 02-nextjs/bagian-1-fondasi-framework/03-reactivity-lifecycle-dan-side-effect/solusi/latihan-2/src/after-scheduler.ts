// File: src/after-scheduler.ts
export function runAfterResponse(
  tasks: Array<() => void>,
  task: () => void,
): void {
  tasks.push(task);
}
