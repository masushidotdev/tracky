import { describe, expect, it } from 'vitest';

import { parseBankConnectionSearch } from './bank-connection-search';

describe('parseBankConnectionSearch', () => {
  it.each(['completed', 'failed'] as const)('accepts the %s result and its state', (status) => {
    expect(
      parseBankConnectionSearch({
        bankConnectionStatus: status,
        bankConnectionState: 'acme-state-123',
      }),
    ).toEqual({
      bankConnectionStatus: status,
      bankConnectionState: 'acme-state-123',
    });
  });

  it.each([42, null, { value: 'completed' }, true, ['completed']])(
    'rejects a non-string state: %j',
    (state) => {
      expect(parseBankConnectionSearch({ bankConnectionState: state }).bankConnectionState).toBeUndefined();
    },
  );

  it.each(['pending', '', 42, null, { value: 'completed' }, true])(
    'rejects an unrecognized status: %j',
    (status) => {
      expect(parseBankConnectionSearch({ bankConnectionStatus: status }).bankConnectionStatus).toBeUndefined();
    },
  );

  it('handles empty input and ignores unrelated search parameters', () => {
    expect(parseBankConnectionSearch({})).toEqual({
      bankConnectionStatus: undefined,
      bankConnectionState: undefined,
    });
    expect(
      parseBankConnectionSearch({
        unrelated: 'value',
        bankConnectionStatus: 'completed',
      }),
    ).toEqual({
      bankConnectionStatus: 'completed',
      bankConnectionState: undefined,
    });
  });
});
