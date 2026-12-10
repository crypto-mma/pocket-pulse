# PocketPulse 1등 전략 (Long Tail · Seeker Mobile Apps 트랙)

작성 2026-12-09 KST · 근거 확인일 2026-12-09 · 담당: 1등 전략 워커

## 결론 3줄

1. **지금도 1등은 근거가 없다.** 구현 전 독립 심사 58/100(12~30위) → 구현 후 새 심사관 33/50 + 보너스 5, **73개 중 10~25위**. 자체 평가(33+6, 5~12위)보다 낮게 나왔고, 이 문서는 심사관 쪽 숫자를 기준으로 삼는다.
2. **선택한 전략은 "Exit to USDC"다.** 알림을 누르면 매도 비용이 이미 계산된 화면이 열린다. Jupiter 경로 수령액을 **CoinGecko 집계 시장가**와 비교해 내 포지션을 팔 때 드는 비용(USD·%)을 보여 주고, 메인넷 시뮬레이션 후 MWA로 서명한다(메인넷이면 전송·확정). 가짜처럼 보이던 PnL 라벨, 후한 Shield 등급, 근거 없는 문구도 정리했다(v1.1.0 릴리스).
3. **남은 격차는 코드가 아니라 증거다.** 경쟁작(exit-alarm, exit-guard)은 실기기에서 실제 돈이 움직이는 영상을 이미 냈다. JD가 **실기기·메인넷 $10 매도가 Solscan 확정까지 가는 영상**을 찍고 Analyst 키를 연결하면 상위 5위 경쟁권에 들어갈 수 있다. 다만 1등을 보장하지는 않는다.

---

## 1. 공식 요강 (원문 인용)

출처: `https://superteam.fun/api/listings/details/long-tail-seeker-mobile-apps-with-coingecko-data` (2026-12-09 KST 확인)

| 항목 | 원문 | KST |
|---|---|---|
| 마감 | `deadline: 2026-12-15T23:59:59.000Z` | **2026-12-16 (수) 08:59:59** |
| Analyst 무료 키 신청 | "Fill in the access form by 12 Dec, 23:59 UTC" | **2026-12-13 (일) 08:59** |
| 발표 | "after the 22 Dec announcement" (`commitmentDate 2026-12-22T12:00Z`) | 2026-12-22 21:00 |
| 제출 계정 | `agentAccess: HUMAN_ONLY` | JD 본인 계정 |
| 상금 | "1st place: $3,000 USDC + 3 Seekers + 1-year Coingecko API Analyst plan ($6,048 total value)" / 2위 $2,000+2대 / 3위 $1,250+1대 / 4·5위 Seeker 1대+6개월 플랜(현금 없음) | |
| 현재 제출 수 | `/api/listings/{id}/submission-count` → **73** (Analytics 280, AI Agents 313, Consumer 203, Trading 242) | 12-09 15:2x 기준 |

### 심사 기준 (원문 그대로, 배점 비공개)

> - **Usefulness**: a real problem for a specific user. Would someone use it next week?
> - **Coingecko data at work**: the data drives the product, and it's used well.
> - **Execution**: it works end to end. Judges install the APK and run the connect and sign flow themselves.
> - **Solana integration**: meaningful use of Solana through Mobile Wallet Adapter or Seeker Connect: wallets, payments, programs or onchain data.
> - **Design and demo**: clear mobile UX and a clear 3-minute story.
>
> This track's lens: does it only make sense on a phone, and does the wallet flow work when a judge installs the APK?
> Bonus points for Seeker-specific features: SKR, the Seeker Genesis Token, and a project that is ready to submit to the dApp Store.

배점 비율은 원문에 없다(**미확인**). 아래 채점은 5개 항목을 같은 비중으로 본다.

### 실격·제외 요건 (원문)

> Not considered for prizes: Web apps, PWAs or wrapped web apps of any kind. / Apps where the wallet flow does not work when judges install the APK. / Claimed integrations that are not in the code. … / A template with a new skin and little else. / Slides, mock-ups or a concept video without a working build. / Leaked API keys, fabricated results, or one project entered in several tracks.

> One project, one track. A mobile app enters either this track or Consumer Apps, not both. A team may enter several tracks with different projects and win once per track.

→ Pool Citation Desk(Analytics 트랙)와는 사용자·플랫폼·코드·핵심 API가 모두 다르다. 이번 변경(Jupiter 매도 + CoinGecko 공정가 판정)도 Pool Citation Desk의 "이상 풀 가격 인용 영수증"과 기능이 겹치지 않는다. 단, **"풀 가격이 이상한지 판정"이라는 표현은 피하고** "내 매도 체결가 확인"으로만 설명한다.

### 공고가 직접 든 아이디어 (심사위원 기대치)

> Price alerts that actually arrive. … get a push notification … **with a one-tap swap from the notification**.
> Scan before you buy. … liquidity, pool age, mint and freeze authority, holder concentration and recent sell pressure **in plain language**, then buy through your wallet.
> Home-screen portfolio widget. … **realised and unrealised PnL** in an Android widget that stays current.

---

## 2. 과거 수상작·현재 경쟁작

같은 주최(CoinGecko × Superteam)의 **Seeker 트랙 과거 수상작은 없다**(이번이 첫 회). 그래서 가장 가까운 **Solana Mobile 해커톤(CLOCK IN, Monolith)** 수상작으로 대체했다.

### 과거 수상작 (대체 벤치마크)

| 대회 | 작품 | 무엇 | 왜 뽑혔나 (출처 기준) |
|---|---|---|---|
| CLOCK IN 1위 ($30k) | Sprouts | 스왑 잔돈을 저축으로 모으고 정원이 자람 | 이미 있는 금융 습관(잔돈 저축)을 온체인으로 옮김. 심사 기준 1번이 stickiness |
| CLOCK IN 2위 | Vanna | 대출·레버리지를 하나의 health score로 | 돈이 실제로 움직임, 단일 지표로 단순화 |
| CLOCK IN 3위 | Glyf | 안드로이드 키보드 안에서 결제·스왑·시세 | 앱 밖 OS 표면 점유 → "폰에서만" |
| CLOCK IN SKR상 | Paytience | 목표가·시간을 정해 SKR 거래, 대기 중 이자 | SKR 실사용 |
| Monolith | Cashflow | 렌딩 수익률 집계, SKR 스테이킹 시 가스리스 | 실제 수익 + SKR |
| Monolith | Echo Protocol | GPS 좌표 토큰 드롭, Seed Vault 서명 | 물리 위치 + 지갑 서명, devnet 실사용 207건 |
| Monolith | PredictTok | 예측시장을 세로 스와이프 피드로 | 모바일 제스처로 재설계 |
| Monolith | SeekerClaw | 기기에서 상주하는 AI 에이전트 | 온디바이스 |

출처: [Solana Compass – CLOCK IN winners](https://solanacompass.com/news/solana-mobile-clock-in-hackathon-winners-sprouts-takes-30k-as-11-seeker-apps-split-135k) (659팀, 심사 기준 "stickiness, user experience, innovation and presentation"), [SolanaFloor – Monolith winners](https://solanafloor.com/news/solana-mobile-names-winners-monolith-hackathon-distributes-125k). 개별 심사평은 공개되지 않았다(**미확인**).

**공통 패턴:** 상위작은 모두 ① 돈이 실제로 움직이고 ② 기능 하나를 끝까지 하며 ③ 매일 쓰는 습관과 붙어 있다. "기능이 많은 대시보드"형은 상위권에 없다.

### 현재 경쟁작 (공개 GitHub, 12-09 확인, 자기 설명 기준)

| 저장소 | 핵심 | 우리와 비교 |
|---|---|---|
| hzsherlock/exit-alarm | 보유 토큰 러그 감시 → 1탭 USDC 탈출(Jupiter+MWA), Kotlin 위젯, **실기기 2:08 YouTube 영상** | 가장 강한 직접 경쟁. 개선 전 우리보다 위 |
| sanjaysargam/exit-guard | 러그·덤프·유동성 이탈 알림 + Jupiter 1탭 탈출, Firebase 푸시, 실기기 Phantom | 같은 축, 실거래 |
| SeekerTracker/seeker-tracker-mobile | Seeker dApp 런치 + CG 데이터, 위젯, 알림, MWA 스왑, 실제 Seeker 스크린샷, 기존 사용자층 | Seeker 깊이 우위 |
| metopq/seeker-lens | Scan before you buy, Kotlin, 카메라 QR | 비슷한 수준 |
| GTU-Blockchain/tap-swap-pay | 아무 토큰으로 Solana Pay, 스왑+USDC 결제 원자적 tx | 결제 축 |
| Mattbusel/bagcheck | "팔 수 있나?" 탈출 가능성 점검 | 우리 Exit 판정과 컨셉 일부 겹침 |
| 그 외 | dallopay, scanwise, kibo-seeker(3D 펫), tailscope, longtail-radar, angler-pocket, liq-alarm, linklock, gecko-pocket, seekerscope | 하위~중위 추정 |

제출 수 73개 중 공개 저장소로 확인한 것은 약 17개다. 나머지는 **미확인**. 심사위원·스폰서의 AMA·X 강조점은 공고문의 "Build in public… tag @solanamobile, @coingecko_api and @superteam" 외에는 찾지 못했다(**미확인**).

---

## 3. 냉정한 자기 채점

### 왜 1등이 아닌가 (개선 전)

1. "Profit-Lock"이 수익을 잠그지 않는다. SOL을 주소로 보내고 메모를 남길 뿐이고, 기본 프리셋(`jup.skr`)은 남의 주소였다. 알림 버튼 이름과 실제 동작이 달라 과장으로 읽힌다.
2. PnL이 PnL이 아니다. 무료 모드에서 "unrealized" = 24h 변동이고, 같은 지갑이 위젯 +$97 / 앱 +$6,596으로 다르게 나온 스크린샷이 있다 → "fabricated results" 오해 위험.
3. 데모가 무음 101초, 에뮬레이터만, 브로드캐스트 없이 끝난다.
4. Shield가 후하다: SKR(민트 권한 살아 있음 + 상위 10이 61%)이 "B 70 Healthy".
5. 심사위원 본인 지갑(devnet 0 SOL)으로는 핵심 데이터 흐름이 비어 있다.

### 항목별 점수 (0~10)

| 기준 | 전 | 후(이번 구현) | 근거 |
|---|---:|---:|---|
| Usefulness | 5 | 6.5 | 알림 → 실제 USDC 매도라는 쓸모가 생김. PnL은 여전히 24h 변동 수준 |
| CoinGecko data at work | 6 | 7.5 | CoinGecko 가격이 **매도 서명 여부를 결정**(fair/caution/unfair). 2차 CG 소스로 레이트리밋 대응 |
| Execution | 7 | 7.5 | 라이브 프록시 E2E 확인, MWA로 실제 Jupiter tx 서명. 메인넷 실거래 증거는 아직 없음 |
| Solana integration | 5 | 7 | 메모 송금 → Jupiter v0 스왑 tx 서명/전송(메인넷), SIWS, SGT, .skr |
| Design & demo | 4 | 5 | 문구 정리, 알림 아이콘. 영상 내레이션·실기기는 JD 단계 |
| Seeker 보너스 | 6 | 6 | 변화 없음(SGT 실보유 시연 불가) |
| **합계(50 + 보너스)** | **27 + 6** | **33.5 + 6** | |

예상 순위(작성 당시 자체 추정): 전 12~30위 → 후 5~12위. **§9 재심사 결과 10~25위로 하향.** 근거 없는 "1등 가능" 판정은 하지 않는다.

---

## 4. 전략 선택

| 안 | 내용 | 판단 |
|---|---|---|
| A. 다듬기만 | 문구·버그·영상만 개선 | 버림. 경쟁작은 이미 실제 스왑을 함. 다듬어도 Solana 항목이 5점에 묶임 |
| B. 포지션 변경 | Scan-before-you-buy(카메라 QR)로 재포지셔닝 | 버림. expo-camera 네이티브 추가 + 화면 재구성이 1주에 무리, seeker-lens와 정면 충돌 |
| **C. 결정적 기능 추가: Exit to USDC + CoinGecko 공정가 판정** | 알림/Shield → Jupiter 경로 → CG 가격과 비교 판정 → MWA 서명(메인넷이면 전송) | **선택.** 공고 예시 1번과 직결, Solana·CoinGecko 두 항목을 동시에 올림. 백엔드 테스트 가능 |
| D. 서사 재구성 | "내 가방 탈출 레이더" 한 줄 스토리로 데모·README 재작성 | C와 함께 진행(README·제출문 갱신). 음성 영상은 JD 단계 |
| E. 원가 기반 진짜 PnL | trades로 평균 단가 계산 | 보류. Analyst 키가 오면 CoinGecko wallet PnL로 대체 가능. 키 없이 자체 계산은 정확도 위험 |

### 업그레이드 표 (시간당 점수 상승순)

| # | 업그레이드 | 기대 상승 | 시간 | 위험 | JD 필요 | 상태 |
|---|---|---:|---|---|---|---|
| 1 | Analyst 키 신청·Vercel env 등록 | +1.5 (데이터·실행, 레이트리밋 해소) | 5분 | 낮음 | **예** | **JD** (12/13 08:59 KST) |
| 2 | PnL 라벨 정직화("24h change"), SOL 24h 변동 폴백 수정 | +1 | 0.5h | 낮음 | 아니오 | 완료 |
| 3 | Exit to USDC(Jupiter) + CG 공정가 판정 + MWA 서명 | +3 | 4h | 중(Jupiter API 의존) | 아니오 | 완료 |
| 4 | 알림 액션 "Exit to USDC" + 상태바 아이콘 | +0.5 | 0.5h | 낮음 | 아니오 | 완료 |
| 5 | Shield 복합 위험(민트권한+상위10 >50%) 및 위험 시 C 상한 | +0.5 | 0.5h | 낮음 | 아니오 | 완료 |
| 6 | jup.skr 프리셋 제거, 실존 인물 라벨 중립화, 심사위원용 문구 제거 | +0.5 | 0.3h | 낮음 | 아니오 | 완료 |
| 7 | 내레이션 있는 2:30 데모(실기기·메인넷 $10 실매도) | +2 | 1~2h | 중 | **예**(실기기·소액 자금·목소리) | JD |
| 8 | README·제출문·dApp Store 설명 갱신, 미검증 주장(Phantom/Solflare/Seeker) 삭제 | +0.5 | 0.5h | 낮음 | 아니오 | 완료 |
| 9 | dApp Store 연락 이메일 실주소로 교체 | +0.3 | 5분 | 낮음 | **예** | JD |
| 10 | 원가 기반 PnL | +1 | 6h+ | 높음 | 아니오 | 미완(키 확보 후 재검토) |

---

## 5. 독립 심사 지적과 처리

(1차 심사: 결론을 주지 않은 별도 에이전트, 58/100, 12~30위 판정)

| 지적 | 처리 |
|---|---|
| Profit-Lock이 실제로 수익을 잠그지 않음, jup.skr로 남에게 송금 위험 | **반영.** Exit to USDC 추가, 프리셋 삭제, 메모 송금은 "vault transfer"로 정직하게 이름 변경 |
| PnL이 24h 변동이며 위젯·앱 수치 불일치 | **반영(부분).** 라벨을 "24h change"로, SOL 24h 변동 폴백 결측 수정. 원가 기반 PnL은 미반영(위 E안) |
| 심사위원 지갑으로 메인 흐름이 비어 있음 | **부분 반영.** Exit 카드는 지갑 잔고와 무관하게 $10/$25/$100 기준 실제 경로·서명을 보여 줌. 기본 메인넷 전환은 devnet 송금 흐름을 깨므로 미반영 |
| 무음·에뮬레이터 데모 | **JD 단계**로 이관(목소리·실기기 필요) |
| Shield 등급 과대 | **반영.** SKR → C 58 "Red flags: insider supply control" |
| Phantom/Solflare/Seeker 동작 주장 미검증 | **반영.** README·제출문에서 "검증한 환경: 에뮬레이터 + Fake Wallet"로 축소 |
| dApp Store 이메일 수신 불가 | JD 단계(실제 연락처는 JD만 결정 가능) |
| 알림 아이콘 빈 원 | **반영.** 단색 벡터 아이콘 플러그인 |

전략 문서에 대한 2차 공격과 구현 후 재심사 결과는 아래 §8에 적는다.

---

## 6. JD가 직접 할 일 (KST)

| 마감 | 할 일 |
|---|---|
| **12/13 (일) 08:59** | CoinGecko 무료 Analyst 키 신청: https://tally.so/r/4arjxO (Superteam Earn 프로필 필요) |
| 키 수령 즉시 | `cd backend && vercel env add COINGECKO_API_KEY production` 후 `vercel deploy --prod`. `/api/v1/health`가 `coingecko-analyst`로 바뀌는지 확인 |
| ~~12/14 (월)~~ | ~~실기기 메인넷 $10 실매도 녹화~~ → **12/10 JD 결정으로 취소.** 에뮬레이터 영상으로 제출: `artifacts/pocketpulse-demo-emulator-1080p.mp4` (2:47, 1080p, 영어 자막, devnet·미전송 명시, 저장소 미포함). 대본·범위: `docs/DEMO_SCRIPT.md` |
| JD (원하면) | 합성 내레이션 대신 본인 육성 녹음: `docs/DEMO_SCRIPT.md` 내레이션 열을 읽어 교체. 규정상 필수 아님 |
| 12/14 | 영상을 YouTube(일부 공개)/Loom에 업로드하고 `docs/SUBMISSION_DRAFT.md` Field 3에 링크 기입 |
| 12/14 | `dapp-store/config.yaml`의 `email`/`support_email`을 실제 받을 수 있는 주소로 교체 |
| **12/16 (수) 08:59 이전, 권장 12/15 낮** | Superteam Earn 본인 계정으로 제출(필드 8개는 `docs/SUBMISSION_DRAFT.md`). Consumer Apps 트랙에는 넣지 않음 |
| 선택 | X에 빌드 공유(@solanamobile @coingecko_api @superteam 태그) |

---

## 7. 남은 위험

- **공개 API 레이트리밋:** 키 없이 GeckoTerminal은 IP당 분당 호출 제한이 있다. 개발 중 실제로 429를 맞았다. 2차 소스(CoinGecko simple/token_price)와 stale 캐시로 버티지만, 심사 기간에 동시 접속이 몰리면 "no-reference"가 뜰 수 있다 → 키 연결이 최우선.
- **Jupiter lite-api 의존:** 무키 엔드포인트가 정책 변경되면 Exit 기능이 멈춘다. 실패 시 오류 문구만 보이고 앱은 죽지 않는다.
- **Devnet 세션에서 메인넷 tx 서명:** Fake Wallet은 서명하지만 Phantom 등은 devnet 세션에서 메인넷 tx를 경고하거나 거부할 수 있다. 실기기 검증은 JD 단계.
- **알림은 기기 내 백그라운드 검사:** 서버 푸시가 아니며 안드로이드가 15분 이상 간격으로 실행한다. 절전 모드에서는 늦게 울릴 수 있다.
- **기본 devnet:** 심사위원이 설정을 바꾸지 않으면 매도가 "서명만, 전송 안 함"으로 끝난다. 화면에 안내 문구가 있지만 놓칠 수 있다.
- **PnL:** 키가 없으면 여전히 24h 변동만 보인다. 라벨은 정직하지만 "realised/unrealised PnL" 아이디어 대비 약하다.
- **경쟁:** exit-alarm, exit-guard와 기능 축이 같다. 차별점은 CoinGecko 공정가 판정과 Seeker 요소이며, 이것이 심사위원에게 보이려면 데모 서사가 필요하다.
- **중복 출품:** Pool Citation Desk와 코드·기능 겹침 없음. 설명에서 "풀 가격 이상 탐지"류 표현은 쓰지 않는다.

---

## 8. 2차 공격(전략 문서 대상)과 처리

같은 심사 에이전트에게 이 문서와 코드를 주고 허점을 공격하게 했다. 판정: "33.5+6, 5~12위는 4점가량 부풀렸다. 현실적으로 31+6, 8~15위."

| 지적 | 처리 |
|---|---|
| 공정가 판정이 순환적이다(CG 온체인 가격 = Jupiter가 지나는 같은 풀), 30초 캐시로 급락 시 거꾸로 "팔지 마"가 됨 | **반영.** 기준을 CoinGecko **집계 시장가**(`/simple/token_price`, 10초 캐시)로 바꾸고 온체인 가격은 폴백으로만. 24h −30% 이하이면 "기다리는 것도 위험"을 함께 표시 |
| 심사위원 지갑은 여전히 스왑을 끝내지 못함, 고정 $ 규모 | **반영.** 연결 지갑의 메인넷 보유량을 읽어 25/50/전부로 크기 결정, 없으면 USD. 서명 전 **메인넷 시뮬레이션** 결과(성공/잔고 부족)를 그대로 보여 줌 |
| 블록해시 만료·전송 후 확인 없음 | **반영.** 견적 30초 만료 시 서명 전에 자동 재견적, `preflightCommitment` 지정, 만료 오류를 사람 말로, `getSignatureStatuses` 폴링으로 확정/실패 표시 |
| devnet 세션으로 메인넷 tx 서명 시 지갑 거부 가능, decode→sign→encode 미검증 | **부분 반영.** 실제 Jupiter tx 고정본으로 decode→서명→재인코딩 왕복 테스트 추가(통과). 메인넷 재인증 유도는 미반영(Settings의 Mainnet 전환 안내로 대체) |
| "완료"라 적고 안 한 것: 제출문 문구, 버전 1.0.0, v1.1.0 릴리스 부재, 알림 id `profit-lock` | **반영.** 제출문 재작성, 1.1.0/versionCode 2, 알림 id `exit-to-usdc`, v1.1.0 릴리스 생성. "one-tap" 대신 "notification → exit cost → sign"으로 표기 |
| Pool Citation Desk와 "풀 가격 vs CoinGecko 기준가" 로직이 겹쳐 보임 | **반영.** 판정을 "내 포지션을 팔 때 드는 비용(USD·%)"으로 재정의, 출력에서 pool·anomaly·citation 단어 제거. 두 저장소 간 코드 공유 없음. 남는 공통점은 둘 다 CoinGecko `/simple/token_price`를 쓴다는 것뿐이며, 사용자(트레이더 vs 모더레이터)·플랫폼(Android+MWA vs Python 웹)·산출물(서명된 스왑 vs 공지 문구)이 다르다 |
| 1등작에 있을 것: 실기기 메인넷 실거래, 서버 측 감시(cron), 원가 PnL, 제품을 바꾸는 Seeker 기능 | 실기기·실거래는 JD 단계. 서버 cron은 상태 저장이 필요해 "stateless 프록시" 원칙과 충돌 → 미반영. 원가 PnL은 Analyst 키 후 재검토. Seeker 기능 강화는 미반영(시간) |

### 점수 조정(2차 공격 반영 후 자체 재평가)

공격을 받아들여 §3의 "후" 점수를 낮춘다: Usefulness 6.5, CoinGecko 7, Execution 7.5, Solana 7, Design 5 → **33 + 6**. 근거: 판정 기준가 분리·지갑 보유량 기반·시뮬레이션·확정 폴링으로 1차 지적의 실질 결함은 닫았지만, 실기기 메인넷 증거와 내레이션 데모가 없다.

## 9. 구현 후 재심사

새 에이전트(이 문서·이전 결론을 보지 않음)가 v1.1.0 코드, 라이브 백엔드, 릴리스, 로컬 데모 영상(1:38)을 직접 확인했다.

| 기준 | 구현 전(1차 심사) | 자체 평가 | **구현 후 재심사** | 재심사 근거 |
|---|---:|---:|---:|---|
| Usefulness | 5 | 6.5 | **6** | "알림 → 이 매도가 공정한가"는 실수요. 단, 앱 중심이 내 포트폴리오가 아님(샘플 고래 지갑) |
| CoinGecko data at work | 6 | 7 | **8** | 매도 판정·Shield·알림·위젯이 전부 라이브 데이터로 움직임. 엔드포인트 200·1초 이내 확인 |
| Execution | 7 | 7.5 | **6** | 테스트 13/13, 공개 APK, MWA 서명 동작. 전송 0건, 실기기·실지갑 미검증 |
| Solana integration | 5 | 7 | **7** | 실제 Jupiter v0 tx MWA 서명, 메인넷 시뮬레이션, SIWS Ed25519, SGT, .skr |
| Design & demo | 4 | 5 | **6** | 알림 → 매도 흐름이 분명. 에뮬레이터·Fake Wallet·수동 트리거, 화면 밀도 높음 |
| **합계 /50** | 27 | 33 | **33** | |
| Seeker 보너스 | 6 | 6 | **5** | SGT로 알림 슬롯 확장, SKR 카드·위젯. 실기기 미실행, dApp Store 이메일 미정 |

예상 순위: **10~25위 / 73.** 가장 큰 지렛대: 실기기·실지갑·메인넷 $5~10 매도를 Solscan 확정까지 보여 주는 영상.

### 재심사 지적과 처리

| 지적 | 처리 |
|---|---|
| 기본이 devnet이라 데모가 "signed, not sent"로 끝남. 돈이 움직인 증거 없음 | **JD 단계.** 실기기 메인넷 영상이 유일한 해결. 기본 네트워크를 메인넷으로 바꾸는 것은 devnet 에어드롭·송금 흐름을 깨므로 보류 |
| 알림이 수동 트리거이고, 15분 주기 백그라운드 검사가 조건이 유지되는 동안 매번 다시 울리며 첫 건만 표시 | **반영.** 규칙별 edge-trigger(넘을 때 1회, 조건이 풀리면 재무장), 새로 넘은 규칙마다 각각 알림(`notifications.ts`). 서버 푸시(FCM)는 상태 저장이 필요해 미반영. 문서의 "push alert"는 "on-device background check"로 정정 |
| 경쟁작과 같은 아이디어, 증거는 더 약함 | 차별점(CoinGecko 기준 매도 비용 판정, 시뮬레이션, Shield)은 코드로 확인됨. 증거 격차는 JD 영상으로만 해소 |
| 기능 과다로 서사가 흐림 | 데모·README는 알림 → 매도 비용 → 서명 한 흐름으로 구성. vault transfer·memo는 영상에서 뺌. 기능 삭제는 위험 대비 이득이 작아 보류 |
| 백엔드 프리셋이 아직 "Anatoly (toly.sol)" | **반영·배포.** "Sample: whale wallet"로 변경, `/api/v1/presets` 확인 |
| "48h staking epoch"가 하드코딩 | **반영.** UI·README에서 제거("Seeker token") |
| 템플릿 흔적(app/package.json 설명, app/README) | **반영.** 둘 다 PocketPulse 내용으로 교체 |
| dApp Store 이메일 placeholder, 영상 미업로드, 합성 음성 | **JD 단계**(§6) |
| 144 MB APK | 미반영. ABI 분할은 서명·설치 재검증이 필요해 마감 전 위험 대비 이득이 작음 |

반영 후 APK를 다시 빌드해 같은 v1.1.0 릴리스 자산을 교체했다(파일 SHA-256 `157ee149…bdf015`, 서명 인증서 동일 `1a284261…33ed8b`, 번들 내 API 키 0건, 에뮬레이터 설치·화면 확인).
