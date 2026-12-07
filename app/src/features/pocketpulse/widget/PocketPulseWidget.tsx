'use no memo'

import React from 'react'
import { FlexWidget, TextWidget } from 'react-native-android-widget'
import { formatPct, formatSignedUsd, formatUsd } from '../config'
import type { WidgetSnapshot } from '../types'

export function PocketPulseWidget({ snapshot }: { snapshot: WidgetSnapshot | null }) {
  const walletLabel = snapshot?.walletLabel ?? 'Tap to Sync Wallet'
  const totalUsd = snapshot ? formatUsd(snapshot.totalValueUsd) : '$—'
  const pnlVal = snapshot?.unrealizedPnlUsd ?? 0
  const pnlPositive = pnlVal >= 0
  const pnlText = snapshot
    ? `24h ${formatSignedUsd(snapshot.unrealizedPnlUsd)} (${formatPct(snapshot.change24hPct)})`
    : 'Live CoinGecko PnL'
  const skrText = snapshot
    ? `$SKR ${formatUsd(snapshot.skrPriceUsd)} (${formatPct(snapshot.skrChange24hPct)})`
    : '$SKR Live'
  const moverText = snapshot?.topMoverSymbol
    ? `Top: ${snapshot.topMoverSymbol} ${formatPct(snapshot.topMoverChangePct)}`
    : 'Shield: Ready'
  const rulesText = `${snapshot?.activeRulesCount ?? 2} Guardrails`
  const updatedTime = snapshot?.updatedAt
    ? new Date(snapshot.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'Sync'

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'pocketpulse://pulse' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#0B1220',
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#1E3A34',
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      {/* Row 1: Header + Wallet + Refresh */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TextWidget
            text="PocketPulse"
            style={{
              fontSize: 14,
              fontWeight: 'bold',
              color: '#14F195',
            }}
          />
          <TextWidget
            text={` · ${walletLabel}`}
            maxLines={1}
            style={{
              fontSize: 12,
              color: '#94A3B8',
            }}
          />
        </FlexWidget>
        <FlexWidget
          clickAction="REFRESH"
          style={{
            backgroundColor: '#162235',
            borderRadius: 8,
            paddingHorizontal: 8,
            paddingVertical: 3,
          }}
        >
          <TextWidget
            text={`↻ ${updatedTime}`}
            style={{
              fontSize: 10,
              fontWeight: 'bold',
              color: '#CBD5E1',
            }}
          />
        </FlexWidget>
      </FlexWidget>

      {/* Row 2: Total Portfolio USD + PnL Pill */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 4,
        }}
      >
        <TextWidget
          text={totalUsd}
          style={{
            fontSize: 22,
            fontWeight: 'bold',
            color: '#F8FAFC',
          }}
        />
        <FlexWidget
          style={{
            backgroundColor: pnlPositive ? '#0D3B2E' : '#3F1422',
            borderRadius: 10,
            paddingHorizontal: 8,
            paddingVertical: 4,
          }}
        >
          <TextWidget
            text={pnlText}
            maxLines={1}
            style={{
              fontSize: 11,
              fontWeight: 'bold',
              color: pnlPositive ? '#34D399' : '#FB7185',
            }}
          />
        </FlexWidget>
      </FlexWidget>

      {/* Row 3: Top Mover + $SKR + Guardrails */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: '#111B2E',
          borderRadius: 10,
          paddingHorizontal: 10,
          paddingVertical: 6,
          marginTop: 4,
        }}
      >
        <TextWidget
          text={skrText}
          maxLines={1}
          style={{
            fontSize: 11,
            fontWeight: 'bold',
            color: '#C084FC',
          }}
        />
        <TextWidget
          text={`${moverText} · ${rulesText}`}
          maxLines={1}
          style={{
            fontSize: 10,
            color: '#CBD5E1',
          }}
        />
      </FlexWidget>

      {/* Row 4: Required CoinGecko Attribution */}
      <FlexWidget
        style={{
          width: 'match_parent',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 4,
        }}
      >
        <TextWidget
          text="Data by CoinGecko API"
          style={{
            fontSize: 10,
            fontWeight: 'bold',
            color: '#A3E635',
          }}
        />
        <TextWidget
          text={snapshot?.readOnlyLabel ?? 'Solana Mobile'}
          style={{
            fontSize: 9,
            color: '#64748B',
          }}
        />
      </FlexWidget>
    </FlexWidget>
  )
}
