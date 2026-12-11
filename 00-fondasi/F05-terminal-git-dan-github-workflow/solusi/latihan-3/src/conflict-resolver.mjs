// File: src/conflict-resolver.mjs
export function resolveConflicts(content, strategy = 'theirs') {
  if (!['ours', 'theirs', 'both'].includes(strategy)) {
    throw new RangeError(`Strategi tidak valid: ${strategy}`);
  }

  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const output = [];
  let state = 'normal';
  let oursLines = [];
  let theirsLines = [];
  let resolvedCount = 0;

  for (const line of lines) {
    if (state === 'normal') {
      if (line.startsWith('<<<<<<<')) {
        state = 'ours';
        oursLines = [];
        theirsLines = [];
      } else if (
        line.startsWith('|||||||') ||
        line.startsWith('=======') ||
        line.startsWith('>>>>>>>')
      ) {
        throw new SyntaxError('Ditemukan marker konflik Git yatim tanpa pembuka <<<<<<<.');
      } else {
        output.push(line);
      }
    } else if (state === 'ours') {
      if (line.startsWith('|||||||')) {
        state = 'base';
      } else if (line.startsWith('=======')) {
        state = 'theirs';
      } else {
        oursLines.push(line);
      }
    } else if (state === 'base') {
      if (line.startsWith('=======')) {
        state = 'theirs';
      }
    } else if (state === 'theirs') {
      if (line.startsWith('>>>>>>>')) {
        if (strategy === 'ours') output.push(...oursLines);
        else if (strategy === 'theirs') output.push(...theirsLines);
        else output.push(...oursLines, ...theirsLines);
        resolvedCount += 1;
        state = 'normal';
      } else {
        theirsLines.push(line);
      }
    }
  }

  if (state !== 'normal') {
    throw new SyntaxError('Penanda konflik Git tidak lengkap atau tidak tertutup.');
  }

  return { resolvedCount, content: output.join('\n') };
}
