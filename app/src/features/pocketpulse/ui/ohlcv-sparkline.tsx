import { Text, View } from 'react-native'
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg'
import { formatUsd } from '../config'
import type { OhlcvCandle } from '../types'

export function OhlcvSparkline({
  candles,
  height = 132,
}: {
  candles: OhlcvCandle[]
  height?: number
}) {
  if (!candles || candles.length < 2) {
    return (
      <View
        style={{
          height,
          borderRadius: 14,
          backgroundColor: '#0D1524',
          borderWidth: 1,
          borderColor: '#1E293B',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
        }}
      >
        <Text style={{ color: '#64748B', fontSize: 12 }}>
          24h hourly OHLCV candles unavailable for this pool.
        </Text>
      </View>
    )
  }

  const closes = candles.map((c) => c.close)
  const minVal = Math.min(...closes)
  const maxVal = Math.max(...closes)
  const range = maxVal - minVal || maxVal * 0.01 || 1
  const isUp = closes[closes.length - 1] >= closes[0]
  const strokeColor = isUp ? '#14F195' : '#FB7185'

  const width = 320
  const padX = 8
  const padY = 14
  const plotW = width - padX * 2
  const plotH = height - padY * 2

  const points = closes.map((val, idx) => {
    const x = padX + (idx / (closes.length - 1)) * plotW
    const y = padY + (1 - (val - minVal) / range) * plotH
    return { x, y }
  })

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ')

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`
  const last = points[points.length - 1]

  return (
    <View
      style={{
        borderRadius: 14,
        backgroundColor: '#0D1524',
        borderWidth: 1,
        borderColor: '#1E293B',
        padding: 12,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          marginBottom: 6,
        }}
      >
        <Text style={{ color: '#94A3B8', fontSize: 11, fontWeight: '600' }}>
          24H HOURLY OHLCV ({candles.length} CANDLES)
        </Text>
        <Text style={{ color: strokeColor, fontSize: 11, fontWeight: '700' }}>
          H: {formatUsd(maxVal)} · L: {formatUsd(minVal)}
        </Text>
      </View>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <LinearGradient id="ohlcvGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={strokeColor} stopOpacity={0.32} />
            <Stop offset="100%" stopColor={strokeColor} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>
        <Path d={areaPath} fill="url(#ohlcvGrad)" />
        <Path d={linePath} stroke={strokeColor} strokeWidth={2.5} fill="none" />
        <Circle cx={last.x} cy={last.y} r={4.5} fill={strokeColor} />
      </Svg>
    </View>
  )
}
