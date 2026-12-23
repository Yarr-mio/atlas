import {
  QaBugLinkKind,
  type QaBugDetail,
  type QaBugLink,
} from '@polaris/schema';

export function tcLinkOf(
  item: QaBugDetail,
): Extract<QaBugLink, { kind: 'tc' }> | null {
  const link = item.links.find(
    (itemLink) => itemLink.kind === QaBugLinkKind.enum.tc,
  );
  return link && link.kind === QaBugLinkKind.enum.tc ? link : null;
}

export function qaCaseChipLabel(item: QaBugDetail): string | null {
  if (!item.qaCaseKey) {
    return null;
  }
  const tc = tcLinkOf(item);
  return tc ? `${item.qaCaseKey} · ${tc.tcNumber}` : item.qaCaseKey;
}
