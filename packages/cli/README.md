# @slotwire/cli

Build-time HTML slot scanner, contract validator, and CI/CD quality gate for **SlotWire**.

## Installation

```bash
npm install -D @slotwire/cli
```

## Usage

### Scan Built HTML for Missing Required Slots

```bash
npx slotwire scan ./dist --strict
```

Exits with code `1` if any required `<SlotWire>` slot is unpopulated or fails schema validation.

### Generate D1 SQL Views from `slotwire.config.ts`

```bash
npx slotwire d1:sync --config ./slotwire.config.ts --output ./migrations/views.sql
```

## Documentation

See the full repository documentation at [github.com/brainendeavor/slotwire](https://github.com/brainendeavor/slotwire#readme).
