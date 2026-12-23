import { VisuallyHidden } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import React from 'react';
import type { OrbState } from './states';

export type OrbLabels = Partial<Record<OrbState, string>>;

/** A state that lasts less than this is not worth interrupting a screen reader for, in ms. */
const SETTLE = 500;

/** Says the state to a screen reader once it has settled; a state without a label says nothing. */
export function OrbStatus({ state, labels }: { state: OrbState; labels: OrbLabels }) {
  const [said] = useDebouncedValue(labels[state] ?? '', SETTLE);
  return <VisuallyHidden role="status">{said}</VisuallyHidden>;
}
