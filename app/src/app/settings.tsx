import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { fetchProxyHealth } from '@/features/pocketpulse/api'
import { DEFAULT_PROXY_BASE_URL } from '@/features/pocketpulse/config'
import { getProxyBaseUrl, setProxyBaseUrl } from '@/features/pocketpulse/storage'
import { CoinGeckoAttribution } from '@/features/pocketpulse/ui/coingecko-attribution'
import { formatError } from '@/features/wallet/util/format-error'

export default function SettingsScreen() {
  const router = useRouter()
  const { cluster, clusters, setCluster } = useAppCluster()
  const [proxyInput, setProxyInput] = useState(DEFAULT_PROXY_BASE_URL)
  const [healthStatus, setHealthStatus] = useState<string>('Not tested yet')

  useEffect(() => {
    void getProxyBaseUrl().then((url) => setProxyInput(url))
  }, [])

  const handleSaveAndPing = async () => {
    await setProxyBaseUrl(proxyInput)
    setHealthStatus('Checking proxy health…')
    try {
      const h = await fetchProxyHealth()
      setHealthStatus(`OK (${h.mode}) · cache=${h.cacheEntries}`)
    } catch (err) {
      setHealthStatus(`Error: ${formatError(err)}`)
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#070B14' }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <Pressable
            onPress={() => router.back()}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: '#111827',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="arrow-back" size={18} color="#F8FAFC" />
          </Pressable>
          <Text style={{ color: '#F8FAFC', fontSize: 20, fontWeight: '800' }}>Settings</Text>
        </View>

        {/* Zero API Keys in APK Security Proof */}
        <View
          style={{
            backgroundColor: '#0B2E23',
            borderRadius: 16,
            borderWidth: 1,
            borderColor: '#10B981',
            padding: 14,
            marginBottom: 14,
          }}
        >
          <Text style={{ color: '#14F195', fontSize: 13, fontWeight: '800' }}>
            Zero API Keys in APK Architecture
          </Text>
          <Text style={{ color: '#D1FAE5', fontSize: 12, marginTop: 4 }}>
            All CoinGecko Analyst & on-chain calls route through the stateless PocketPulse HTTPS
            proxy. No CoinGecko API key is bundled in this APK.
          </Text>
        </View>

        {/* Cluster Switcher */}
        <View
          style={{
            backgroundColor: '#0D1524',
            borderRadius: 16,
            borderWidth: 1,
            borderColor: '#1E293B',
            padding: 14,
            marginBottom: 14,
          }}
        >
          <Text style={{ color: '#F8FAFC', fontSize: 14, fontWeight: '800', marginBottom: 8 }}>
            Solana Network (MWA Cluster)
          </Text>
          <View style={{ gap: 8 }}>
            {clusters
              .filter((c) => c.isEnabled)
              .map((c) => {
                const active = cluster.id === c.id
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setCluster(c.id)}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      backgroundColor: active ? '#112A24' : '#070B14',
                      borderColor: active ? '#14F195' : '#1E293B',
                      borderWidth: 1,
                      borderRadius: 12,
                      padding: 12,
                    }}
                  >
                    <View>
                      <Text style={{ color: '#F8FAFC', fontSize: 13, fontWeight: '700' }}>
                        {c.label}
                      </Text>
                      <Text style={{ color: '#64748B', fontSize: 11 }}>{c.url}</Text>
                    </View>
                    {active && <Ionicons name="checkmark-circle" size={18} color="#14F195" />}
                  </Pressable>
                )
              })}
          </View>
        </View>

        {/* Backend Proxy URL */}
        <View
          style={{
            backgroundColor: '#0D1524',
            borderRadius: 16,
            borderWidth: 1,
            borderColor: '#1E293B',
            padding: 14,
            marginBottom: 14,
          }}
        >
          <Text style={{ color: '#F8FAFC', fontSize: 14, fontWeight: '800', marginBottom: 6 }}>
            CoinGecko Proxy Base URL
          </Text>
          <TextInput
            value={proxyInput}
            onChangeText={setProxyInput}
            autoCapitalize="none"
            autoCorrect={false}
            style={{
              backgroundColor: '#070B14',
              borderWidth: 1,
              borderColor: '#1E293B',
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 10,
              color: '#F8FAFC',
              fontSize: 12,
              marginBottom: 10,
            }}
          />
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
            <Pressable
              onPress={() => setProxyInput(DEFAULT_PROXY_BASE_URL)}
              style={{
                backgroundColor: '#162235',
                borderRadius: 8,
                paddingHorizontal: 10,
                paddingVertical: 6,
              }}
            >
              <Text style={{ color: '#93C5FD', fontSize: 11, fontWeight: '700' }}>
                Use Production HTTPS
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setProxyInput('http://127.0.0.1:8799')}
              style={{
                backgroundColor: '#162235',
                borderRadius: 8,
                paddingHorizontal: 10,
                paddingVertical: 6,
              }}
            >
              <Text style={{ color: '#CBD5E1', fontSize: 11, fontWeight: '700' }}>
                Use Local ADB (8799)
              </Text>
            </Pressable>
          </View>
          <Pressable
            onPress={() => void handleSaveAndPing()}
            style={{
              backgroundColor: '#14F195',
              borderRadius: 10,
              paddingVertical: 10,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: '#04120B', fontSize: 12, fontWeight: '800' }}>
              Save & Test Proxy Health
            </Text>
          </Pressable>
          <Text style={{ color: '#94A3B8', fontSize: 11, marginTop: 8 }}>
            Status: {healthStatus}
          </Text>
        </View>

        <CoinGeckoAttribution />
      </ScrollView>
    </SafeAreaView>
  )
}
