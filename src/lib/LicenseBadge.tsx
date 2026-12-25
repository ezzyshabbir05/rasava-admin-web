import { Token } from '@astryxdesign/core/Token';
import type { LicenseStatus } from './types.ts';
import { licenseStatusLabel } from './format.ts';

type TokenColor = 'default' | 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'cyan' | 'blue' | 'purple' | 'pink' | 'gray';

function statusToColor(status: LicenseStatus): TokenColor {
  switch (status) {
    case 'ACTIVE':
      return 'green';
    case 'PENDING_ACTIVATION':
      return 'blue';
    case 'GRACE_PERIOD':
      return 'yellow';
    case 'EXPIRED':
      return 'red';
    case 'SUSPENDED':
      return 'purple';
    case 'CANCELLED':
      return 'gray';
  }
}

export function LicenseBadge({ status }: { status: LicenseStatus }) {
  return <Token label={licenseStatusLabel(status)} color={statusToColor(status)} size="sm" />;
}
