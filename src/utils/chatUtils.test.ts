import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { makeDirectConversationId, mergeMessagesById } from './chatUtils.ts';

describe('chatUtils', () => {
  it('generates identical direct conversation ID regardless of argument order', () => {
    const id1 = makeDirectConversationId('user_b', 'user_a');
    const id2 = makeDirectConversationId('user_a', 'user_b');
    assert.equal(id1, id2);
    assert.equal(id1, 'direct_user_a_user_b');
  });

  it('deduplicates and orders messages chronologically', () => {
    const merged = mergeMessagesById(
      [
        { id: 'm2', createdAtMs: 200 },
        { id: 'm1', createdAtMs: 100 },
      ],
      [
        { id: 'm2', createdAtMs: 200 },
        { id: 'm3', createdAtMs: 300 },
      ],
    );
    assert.deepEqual(
      merged.map((m) => m.id),
      ['m1', 'm2', 'm3'],
    );
  });
});
