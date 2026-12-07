import * as Linking from 'expo-linking'
import { Pressable, Text, View } from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { COINGECKO_ATTRIBUTION_TEXT, COINGECKO_ATTRIBUTION_URL } from '../config'

export function CoinGeckoAttribution({ compact = false }: { compact?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        void Linking.openURL(COINGECKO_ATTRIBUTION_URL)
      }}
      accessibilityRole="link"
      accessibilityLabel="Powered by CoinGecko API"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: compact ? 8 : 12,
        paddingHorizontal: 14,
        borderRadius: 12,
        backgroundColor: '#0F1A26',
        borderWidth: 1,
        borderColor: '#1E3A2F',
        marginTop: compact ? 8 : 16,
        marginBottom: compact ? 4 : 12,
      }}
    >
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={11} fill="#8DC63F" />
        <Circle cx={15.2} cy={9.2} r={2.2} fill="#FFFFFF" />
        <Circle cx={15.7} cy={9.2} r={1.1} fill="#0F172A" />
        <Path
          d="M6.5 14.2C7.8 16.4 10.6 17.4 13.6 16.8C15.5 16.4 17.1 15.3 18.1 14"
          stroke="#0F172A"
          strokeWidth={1.6}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Text style={{ color: '#A3E635', fontSize: 12, fontWeight: '700' }}>
          {COINGECKO_ATTRIBUTION_TEXT}
        </Text>
        <Text style={{ color: '#64748B', fontSize: 11 }}>coingecko.com/en/api ↗</Text>
      </View>
    </Pressable>
  )
}
