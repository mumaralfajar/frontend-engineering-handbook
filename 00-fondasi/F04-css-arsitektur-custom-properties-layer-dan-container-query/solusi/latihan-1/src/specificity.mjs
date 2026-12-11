// File: src/specificity.mjs
function splitCommaTopLevel(str) {
  const out = [];
  let depthParen = 0;
  let depthBracket = 0;
  let quote = null;
  let acc = '';
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    if (quote) {
      acc += ch;
      if (ch === quote && str[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      acc += ch;
      continue;
    }
    if (ch === '(') depthParen += 1;
    else if (ch === ')') depthParen = Math.max(0, depthParen - 1);
    else if (ch === '[') depthBracket += 1;
    else if (ch === ']') depthBracket = Math.max(0, depthBracket - 1);

    if (ch === ',' && depthParen === 0 && depthBracket === 0) {
      out.push(acc.trim());
      acc = '';
    } else {
      acc += ch;
    }
  }
  if (acc.trim()) out.push(acc.trim());
  return out;
}

function readBalancedParen(str, openIdx) {
  let depth = 0;
  let quote = null;
  for (let i = openIdx; i < str.length; i += 1) {
    const ch = str[i];
    if (quote) {
      if (ch === quote && str[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth === 0) return { inner: str.slice(openIdx + 1, i), endIdx: i };
    }
  }
  throw new SyntaxError(`Kurung tidak seimbang pada selector: ${str}`);
}

export function compareSpec(a, b) {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
  }
  return 0;
}

function maxBranchSpec(argList) {
  return splitCommaTopLevel(argList).reduce(
    (best, item) => {
      const clean = item.replace(/^[>+~]\s*/, '').trim();
      const candidate = clean ? specificityOf(clean) : [0, 0, 0];
      return compareSpec(candidate, best) > 0 ? candidate : best;
    },
    [0, 0, 0],
  );
}

export function specificityOf(selector) {
  const s = selector.trim();
  if (!s) return [0, 0, 0];
  const branches = splitCommaTopLevel(s);
  if (branches.length > 1) {
    return maxBranchSpec(s);
  }

  let ids = 0;
  let classes = 0;
  let types = 0;
  let i = 0;
  while (i < s.length) {
    if (/[\s>+~*]/.test(s[i])) {
      i += 1;
    } else if (s[i] === '#') {
      ids += 1;
      i += 1;
      while (i < s.length && /[A-Za-z0-9_-]/.test(s[i])) i += 1;
    } else if (s[i] === '.') {
      classes += 1;
      i += 1;
      while (i < s.length && /[A-Za-z0-9_-]/.test(s[i])) i += 1;
    } else if (s[i] === '[') {
      classes += 1;
      let q = null;
      i += 1;
      while (i < s.length) {
        if (q) {
          if (s[i] === q && s[i - 1] !== '\\') q = null;
        } else if (s[i] === '"' || s[i] === "'") {
          q = s[i];
        } else if (s[i] === ']') {
          i += 1;
          break;
        }
        i += 1;
      }
    } else if (s[i] === ':') {
      if (s[i + 1] === ':') {
        types += 1;
        i += 2;
        while (i < s.length && /[A-Za-z0-9_-]/.test(s[i])) i += 1;
      } else {
        i += 1;
        let name = '';
        while (i < s.length && /[A-Za-z0-9_-]/.test(s[i])) {
          name += s[i];
          i += 1;
        }
        if (s[i] === '(') {
          const { inner, endIdx } = readBalancedParen(s, i);
          i = endIdx + 1;
          const lower = name.toLowerCase();
          if (lower === 'where') continue;
          if (lower === 'is' || lower === 'not' || lower === 'has') {
            const sub = maxBranchSpec(inner);
            ids += sub[0];
            classes += sub[1];
            types += sub[2];
          } else {
            classes += 1;
          }
        } else if (/^(before|after|first-line|first-letter)$/i.test(name)) {
          types += 1;
        } else {
          classes += 1;
        }
      }
    } else if (/[A-Za-z_-]/.test(s[i])) {
      types += 1;
      while (i < s.length && /[A-Za-z0-9_-]/.test(s[i])) i += 1;
    } else {
      i += 1;
    }
  }
  return [ids, classes, types];
}
