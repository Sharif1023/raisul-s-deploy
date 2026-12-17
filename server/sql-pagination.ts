// Safe pagination for both MySQL and TiDB.
export function bindPagination<T>(query: string, params: T[]) {
  const match = /\bLIMIT\s+(\?|\d+)(?:\s+OFFSET\s+(\?|\d+))?\s*;?\s*$/i.exec(query);

  if (!match) return { query, params };

  const count = Number(match[1] === '?') + Number(match[2] === '?');

  if (!count) return { query, params };

  if (params.length < count) {
    throw new Error('Missing pagination parameters.');
  }

  const values = params.slice(-count);

  if (values.some(value =>
      typeof value !== 'number' ||
      !Number.isSafeInteger(value) ||
      value < 0)) {
    throw new Error('Invalid SQL pagination parameter.');
  }

  let index = 0;

  return {
    query: query.slice(0, match.index) +
      match[0].replace(/\?/g, () => String(values[index++])),
    params: params.slice(0, -count),
  };
}
