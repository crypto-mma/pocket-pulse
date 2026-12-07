import { getPrimarySkrDomain } from '@solana-mobile/skr-domain'
import type { Address } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'

import { mainnetRpc } from '@/features/wallet/data-access/mainnet-rpc'

export function useGetPrimarySkrDomain(address: Address | null | undefined) {
  return useQuery({
    enabled: Boolean(address),
    queryFn: () => getPrimarySkrDomain(mainnetRpc, address!),
    queryKey: ['get-primary-skr-domain', address ?? 'disconnected'],
    staleTime: 60 * 60 * 1000,
  })
}
