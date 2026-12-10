import { maxSeverity, severityRank } from '../../src/common/severity';

describe('severity', () => {
  it('orders danger > suspicious > no_sign', () => {
    expect(severityRank('danger')).toBeGreaterThan(severityRank('suspicious'));
    expect(severityRank('suspicious')).toBeGreaterThan(severityRank('no_sign'));
  });

  it.each([
    [['no_sign', 'danger'], 'danger'],
    [['danger', 'no_sign'], 'danger'],
    [['no_sign', 'suspicious'], 'suspicious'],
    [['suspicious', 'danger', 'no_sign'], 'danger'],
    [['no_sign'], 'no_sign'],
  ] as const)('maxSeverity(%j) = %s', (levels, expected) => {
    expect(maxSeverity(...levels)).toBe(expected);
  });

  it('ignores undefined and never invents no_sign', () => {
    expect(maxSeverity(undefined, 'suspicious')).toBe('suspicious');
    expect(maxSeverity()).toBeUndefined();
    expect(maxSeverity(undefined, undefined)).toBeUndefined();
  });
});
