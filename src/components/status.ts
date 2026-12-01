import { colors } from '@/theme';

export function claimStatus(c: { docstatus: number; approval_status: string; status: string }) {
  if (c.docstatus === 2) return { text: 'Cancelled', color: colors.muted };
  if (c.approval_status === 'Rejected') return { text: 'Rejected', color: colors.danger };
  if (c.docstatus === 0) return { text: 'Awaiting approval', color: colors.warning };
  if (c.status === 'Paid') return { text: 'Paid', color: colors.success };
  return { text: 'Approved', color: colors.info };
}
