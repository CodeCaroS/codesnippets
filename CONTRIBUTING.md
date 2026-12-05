# Contributing

Thanks for helping. This project is small, so the rules are few but strict: behavior is specified first and every change is proven.

## Set up

Requires Node.js 22.22 or newer (26 LTS recommended).

```bash
npm ci
npx playwright install chromium   # once, for npm run spec
npm run dev                       # http://localhost:5173
```

## Make a change

1. **Specify.** Describe new or changed behavior as a Gherkin scenario in [`docs/spec`](docs/spec/README.md). If a decision changes, add the next [ADR](docs/adr/README.md); never rewrite an accepted one.
2. **See it fail.** Make the scenario executable in [`e2e/`](e2e) and confirm it fails without your change.
3. **Implement.** Keep the layers from the [architecture overview](README.md#architecture): routes call use cases, use cases talk to domain ports, adapters live in `infrastructure/`.
4. **Verify.** Run `npm run check` while working and `npm run verify` before opening a pull request.

| Command | When |
| --- | --- |
| `npm test` | Fast feedback, includes all API scenarios |
| `npm run check` | Before every commit: build, lint, tests with coverage limits |
| `npm run spec` | Every scenario against the built app (Chromium, Docker for `@docker`) |
| `npm run test:mutation` | Test strength, limit 96 percent |
| `npm run verify` | Everything above plus the dependency audit |

## Commits and pull requests

- Use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`.
- One topic per pull request. Fill in the pull request template.
- New dependencies need a reason in the pull request. Install scripts are disabled (see [ADR 0010](docs/adr/0010-dependency-and-supply-chain-policy.md)).
- New GitHub Actions are pinned to a commit hash.

## Security

Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md), not in issues.
