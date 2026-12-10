.PHONY: bench test

bench:
	node bench/bench.mjs

test:
	cd backend && npm test && npm run typecheck
	cd app && npx tsc --noEmit
