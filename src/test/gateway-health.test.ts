import { describe, expect, it } from 'vitest';
import {
  formatSignalAge,
  gatewayStatusLabel,
  gatewayStatusVariant,
  gatewaysNeedingAttention,
  telemetryStatusMessage,
  totalGateways,
} from '../lib/gatewayHealth';

describe('gateway health presentation', () => {
  it('never renders Unknown as healthy', () => {
    expect(gatewayStatusLabel('UNKNOWN')).toBe('Unknown');
    expect(gatewayStatusVariant('UNKNOWN')).toBe('muted');
    expect(telemetryStatusMessage('UNKNOWN')).toContain('No verified gateway telemetry');
  });

  it('labels each verified status with its own tone', () => {
    expect(gatewayStatusVariant('HEALTHY')).toBe('default');
    expect(gatewayStatusVariant('DELAYED')).toBe('warning');
    expect(gatewayStatusVariant('OFFLINE')).toBe('destructive');
    expect(gatewayStatusLabel('HEALTHY')).toBe('Healthy');
    expect(gatewayStatusLabel('DELAYED')).toBe('Delayed');
    expect(gatewayStatusLabel('OFFLINE')).toBe('Offline');
  });

  it('describes a missing signal as no verified signal instead of an age', () => {
    expect(formatSignalAge(null)).toBe('No verified signal yet');
    expect(formatSignalAge(undefined)).toBe('No verified signal yet');
    expect(formatSignalAge(Number.NaN)).toBe('No verified signal yet');
  });

  it('formats elapsed ages without inventing timestamps', () => {
    expect(formatSignalAge(0)).toBe('0s ago');
    expect(formatSignalAge(42)).toBe('42s ago');
    expect(formatSignalAge(90)).toBe('1m ago');
    expect(formatSignalAge(60 * 60 * 3)).toBe('3h ago');
    expect(formatSignalAge(60 * 60 * 24 * 3)).toBe('3d ago');
  });

  it('counts all gateways but only delayed and offline need attention', () => {
    const summary = { HEALTHY: 4, DELAYED: 2, OFFLINE: 1, UNKNOWN: 3 };
    expect(totalGateways(summary)).toBe(10);
    expect(gatewaysNeedingAttention(summary)).toBe(3);
  });
});
