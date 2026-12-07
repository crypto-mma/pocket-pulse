import React from 'react'
import {
  requestWidgetUpdate,
  type WidgetTaskHandlerProps,
} from 'react-native-android-widget'
import { fetchWalletPulseWithCache } from '../api'
import { shortAddr } from '../config'
import {
  loadAlertRules,
  loadLensAddress,
  loadWidgetSnapshot,
  saveWidgetSnapshot,
} from '../storage'
import type { WalletPulseResponse, WidgetSnapshot } from '../types'
import { PocketPulseWidget } from './PocketPulseWidget'

export function buildWidgetSnapshot(
  pulse: WalletPulseResponse,
  activeRulesCount: number,
  labelOverride?: string,
): WidgetSnapshot {
  return {
    walletLabel:
      labelOverride ||
      pulse.primarySkrDomain ||
      pulse.resolvedFromDomain ||
      shortAddr(pulse.address, 4),
    walletAddress: pulse.address,
    totalValueUsd: pulse.totalValueUsd,
    unrealizedPnlUsd: pulse.unrealizedPnlUsd,
    realizedPnlUsd: pulse.realizedPnlUsd,
    change24hPct: pulse.change24hPct,
    topMoverSymbol: pulse.topMover?.symbol ?? 'SOL',
    topMoverChangePct: pulse.topMover?.change24hPct ?? null,
    skrPriceUsd: pulse.skr.priceUsd,
    skrChange24hPct: pulse.skr.change24hPct,
    activeRulesCount,
    readOnlyLabel: pulse.readOnlyLabel,
    updatedAt: pulse.fetchedAt,
  }
}

export async function syncPocketPulseWidget(snapshot: WidgetSnapshot): Promise<void> {
  await saveWidgetSnapshot(snapshot)
  try {
    await requestWidgetUpdate({
      widgetName: 'PocketPulseWidget',
      renderWidget: () => <PocketPulseWidget snapshot={snapshot} />,
      widgetNotFound: () => {
        // Widget not pinned to home screen yet — snapshot is still saved for when added
      },
    })
  } catch {
    // Ignore on non-Android platforms or when widget host unavailable
  }
}

async function refreshSnapshotFromProxy(): Promise<WidgetSnapshot | null> {
  try {
    const [lensAddr, rules] = await Promise.all([loadLensAddress(), loadAlertRules()])
    const { data } = await fetchWalletPulseWithCache(lensAddr)
    const activeCount = rules.filter((r) => r.enabled).length
    const snap = buildWidgetSnapshot(data, activeCount)
    await saveWidgetSnapshot(snap)
    return snap
  } catch {
    return loadWidgetSnapshot()
  }
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      const cached = await loadWidgetSnapshot()
      if (cached) {
        props.renderWidget(<PocketPulseWidget snapshot={cached} />)
      }
      const fresh = await refreshSnapshotFromProxy()
      props.renderWidget(<PocketPulseWidget snapshot={fresh ?? cached} />)
      break
    }
    case 'WIDGET_CLICK': {
      if (props.clickAction === 'REFRESH') {
        const fresh = await refreshSnapshotFromProxy()
        props.renderWidget(<PocketPulseWidget snapshot={fresh} />)
      }
      break
    }
    case 'WIDGET_DELETED':
    default:
      break
  }
}
