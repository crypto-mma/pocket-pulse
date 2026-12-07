import * as Linking from 'expo-linking'
import { Image, Pressable, Text, View } from 'react-native'
import { COINGECKO_ATTRIBUTION_TEXT, COINGECKO_ATTRIBUTION_URL } from '../config'

const COINGECKO_MARK = require('../../../../assets/images/coingecko-mark.png')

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
        justifyContent: 'space-between',
        paddingVertical: compact ? 7 : 10,
        paddingHorizontal: compact ? 12 : 14,
        borderRadius: 12,
        backgroundColor: '#0F1A26',
        borderWidth: 1,
        borderColor: '#1E3A2F',
        marginTop: compact ? 0 : 14,
        marginBottom: compact ? 12 : 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Image
          source={COINGECKO_MARK}
          style={{ width: compact ? 18 : 22, height: compact ? 18 : 22, borderRadius: 11 }}
          resizeMode="contain"
        />
        <Text style={{ color: '#A3E635', fontSize: compact ? 11 : 12, fontWeight: '700' }}>
          {COINGECKO_ATTRIBUTION_TEXT}
        </Text>
      </View>
      <Text style={{ color: '#94A3B8', fontSize: 10, fontWeight: '600' }}>
        coingecko.com/en/api ↗
      </Text>
    </Pressable>
  )
}
