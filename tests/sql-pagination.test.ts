import assert from 'node:assert/strict';
import test from 'node:test';
import { bindPagination } from '../server/sql-pagination';

test('pagination uses safe integer literals and preserves prepared filters', () => {
  assert.deepEqual(
    bindPagination('SELECT * FROM t WHERE status=? LIMIT 30 OFFSET ?', ['new', 0]),
    {
      query: 'SELECT * FROM t WHERE status=? LIMIT 30 OFFSET 0',
      params: ['new'],
    }
  );

  assert.deepEqual(
    bindPagination('SELECT * FROM t LIMIT ? OFFSET ?', [51, 50]),
    {
      query: 'SELECT * FROM t LIMIT 51 OFFSET 50',
      params: [],
    }
  );

  assert.deepEqual(
    bindPagination('SELECT * FROM t WHERE id=? LIMIT 1 FOR UPDATE', ['id']),
    {
      query: 'SELECT * FROM t WHERE id=? LIMIT 1 FOR UPDATE',
      params: ['id'],
    }
  );

  for (const bad of [-1, 1.5, NaN, Infinity, '0; DROP TABLE t']) {
    assert.throws(() =>
      bindPagination('SELECT * FROM t LIMIT 30 OFFSET ?', [bad])
    );
  }

  assert.throws(() =>
    bindPagination('SELECT * FROM t LIMIT ? OFFSET ?', [1])
  );
});
