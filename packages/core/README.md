# @slotwire/core

Core schema builder, contract validator, CMS adapters (SlottD, Directus, WordPress, SonicJS, Strapi, Payload, Git), and slot transformers for **SlotWire**.

## Installation

```bash
npm install @slotwire/core @slotwire/astro
```

## Quick Start

```ts
import { defineContract, s } from '@slotwire/core';

export default defineContract({
  cms: {
    provider: 'slottd',
    apiUrl: 'https://cms.yourdomain.com',
  },
  slots: {
    hero: s.object({
      title: s.string().max(120),
      subtitle: s.string().max(300),
    }),
  },
});
```

## Documentation

See the full repository documentation at [github.com/brainendeavor/slotwire](https://github.com/brainendeavor/slotwire#readme).
