# tourgen

A React package that guides users through your app step by step with interactive walkthroughs ("flows"). You add it with one line:

```tsx
<TourGen flows={flows} />
```

A small panel appears in a corner of the screen. Pick a flow and press **"İcra et"**. The screen darkens and only the next element stays lit, with a hint tooltip and a `2/6` counter. When the user performs the correct action (click, typing, select, file upload, page change), the flow moves to the next step on its own. Clicks on the dark area are blocked.

- Visible by default only when `NODE_ENV === 'development'`. In production it renders nothing, and the runtime chunk is not even loaded (lazy).
- Styles live in Shadow DOM, so your app's CSS can't affect it and its CSS can't leak into yours. No CSS-in-JS.
- Flow state is kept in `sessionStorage`, so a flow continues across page navigation and reloads.
- Works with React ≥ 18 and the Next.js App Router (`'use client'`). The package ships ESM and CJS with `.d.ts` types.

## Installation

```bash
npm i tourgen
```

`react` and `react-dom` (>=18) are peer dependencies.

## Usage

### Plain React

```tsx
import { TourGen } from 'tourgen';
import flows from './flows';

export function App() {
  return (
    <>
      <Routes />
      <TourGen flows={flows} />
    </>
  );
}
```

### Next.js (App Router)

To avoid reloading the page on navigation, pass Next's router:

```tsx
// components/Guide.tsx
'use client';
import { useRouter } from 'next/navigation';
import { TourGen } from 'tourgen';
import { flows } from '../flows';

export function Guide() {
  const router = useRouter();
  return <TourGen flows={flows} router={router} />;
}
```

```tsx
// app/layout.tsx
<body>
  {children}
  <Guide />
</body>
```

## Props

| Prop        | Type                                                           | Default                                  | Description |
|-------------|----------------------------------------------------------------|------------------------------------------|-------------|
| `flows`     | `readonly unknown[]`                                           | —                                        | Flow objects. Validated at runtime; invalid flows are dropped and an error is printed to the console. |
| `enabled`   | `boolean`                                                      | `NODE_ENV === 'development'`             | Turns it on outside development, e.g. on staging: `enabled={process.env.NEXT_PUBLIC_TOURGEN === '1'}`. |
| `zIndex`    | `number`                                                       | `10000`                                  | z-index of the overlay, tooltip and panel. |
| `timeoutMs` | `number`                                                       | `5000`                                   | How long to wait for an element. After that it shows "Element tapılmadı" with a "Keç" button. |
| `texts`     | `Partial<TourGenTexts>`                                        | Azerbaijani                              | UI texts (`defaultTexts` is exported). |
| `router`    | `{ push(path): void; getPathname?(): string }`                 | `window.location`                        | Used for redirects. Next: `useRouter()`. |
| `position`  | `'bottom-right' \| 'bottom-left' \| 'top-right' \| 'top-left'` | `'bottom-right'`                         | Starting corner of the panel. You can drag the panel by its header; double-click resets it. |

## Flow format

```json
{
  "id": "cancel-auction",
  "name": "Cancel an auction",
  "description": "Cancel from the row menu and upload the court decision",
  "startPage": "/auctions",
  "steps": [
    { "target": "[data-tour='row-menu']", "action": "click", "text": "Open the row menu", "nth": 0 },
    { "target": "[data-tour='menu-cancel']", "action": "click", "text": "Choose \"Cancel\"" },
    { "target": "[data-tour='cancel-reason']", "action": "input", "text": "Enter the reason and press Təsdiqlə" },
    { "target": "[data-tour='cancel-court']", "action": "select", "text": "Choose the court" },
    { "target": "[data-tour='court-file']", "action": "upload", "text": "Upload the decision file" },
    { "target": "[data-tour='help-link']", "action": "click", "text": "Optional hint", "optional": true },
    { "page": "/auctions/[id]", "action": "navigate", "text": "The auction page opens" },
    { "action": "info", "text": "Done! The auction has been cancelled." }
  ]
}
```

### Flow fields

| Field         | Required | Description |
|---------------|----------|-------------|
| `id`          | yes      | Unique; only `A-Z a-z 0-9 . _ -`. |
| `name`        | yes      | Shown in the panel. |
| `description` | no       | Shown under the selected flow. |
| `startPage`   | no       | If the user starts the flow on another page, they are taken here first. Must be a static path (no `[id]`). |
| `steps`       | yes      | At least 1 step. |

### Actions

| `action`   | Required fields | Moves to the next step when… |
|------------|-----------------|------------------------------|
| `click`    | `target`        | The element (or something inside it) is clicked. |
| `input`    | `target`        | The field is filled **and** "Təsdiqlə" is pressed (or Enter; in a `textarea`, Ctrl+Enter). Enter does not submit the form. |
| `select`   | `target`        | A value is chosen: native `<select>` `change`, or an option click in an antd/MUI/ARIA dropdown. The dropdown is also lit. |
| `upload`   | `target`        | A file is chosen through the file input or dropped on the area. `target` can be the button; the hidden `input[type=file]` is found nearby. |
| `navigate` | `page`          | The URL matches `page`. With `target` (for example a menu link), that element is lit. Without `target` there is no overlay; the tooltip has a "Keçid et" button (only for static paths). |
| `info`     | —               | The "Növbəti" button is pressed. With `target` the element is lit; without it the tooltip sits in the center of the screen. |

Fields shared by every step: `text` (required), `title?`, `optional?`, `timeoutMs?` (overrides the global value for this step). Click/input/select/upload steps (and also navigate/info) take `nth?`, the 0-based index among **visible** matches when the selector matches several elements.

`optional: true` means the step is skipped automatically if its element doesn't appear within the timeout.

### `page` patterns

| Pattern        | Matches |
|----------------|---------|
| `/auctions`    | That page only (a trailing `/` is ignored). |
| `/auctions/[id]` or `/auctions/:id` | One segment: `/auctions/201`. |
| `/docs/[...slug]` | One or more segments. |
| `/docs/[[...slug]]` | Zero or more segments. |
| `/admin/*`     | Any continuation. |

> **basePath:** `page` and `startPage` are compared with `location.pathname`. If Next uses `basePath: '/app'`, write the paths with the prefix: `"/app/auctions"`.

### Validation

Flows are checked with zod. Every error goes to the console with a clear path:

```
[tourgen] flows[0] ("a") steps[0].action: "action" bunlardan biri olmalıdır: click | input | select | upload | navigate | info
[tourgen] flows[1] ("x") steps[0]: Unrecognized key: "targt"
```

Duplicate `id`s and broken CSS selectors are caught too. Invalid flows don't show up in the panel; the others keep working. To validate in CI or on the server, use the separate entry point (not `'use client'`):

```ts
import { validateFlows, formatFlowError } from 'tourgen/schema';

const { errors } = validateFlows(flows);
if (errors.length > 0) {
  for (const e of errors) console.error(formatFlowError(e));
  process.exit(1);
}
```

## Tips

- **Use `data-tour` attributes.** Selectors that depend on classes or the DOM structure break easily: `[data-tour='create-submit']`.
- **antd / MUI components:** put `data-tour` on the wrapper element of the component, or on a `<span>` you wrap it in. Select and dropdown popups render in a portal; tourgen finds them by `aria-controls`/`aria-owns` and by known class names (`.ant-select-dropdown`, `.MuiPopover-root`, …).
- **Modals:** the element is lit after the opening animation finishes, because tourgen waits until the position is stable.
- **Table rows:** `nth` picks one of several elements matched by the same selector.
- **The UI language** changes through `texts`:

  ```tsx
  <TourGen flows={flows} texts={{ run: 'Run', skip: 'Skip', stop: 'Stop', prev: 'Back', next: 'Next', confirm: 'Confirm' }} />
  ```

## Panel

- **Əvvəlki**: goes back one step (on a page-change step it doesn't navigate the user; it only moves the counter back).
- **Keç**: skips the step whatever its state, including when the element was not found.
- **Dayandır**: ends the flow and clears `sessionStorage`.
- **Gizlət/Aç**: collapses the panel. The panel's position and the selected flow are stored in `localStorage`.

When the last step finishes, it shows "Flow tamamlandı" and closes on its own after 4 seconds.

## Development

```bash
npm install
npm run check      # typecheck + lint + test + build
npm test           # vitest only
npm run build      # dist/ (ESM + CJS + d.ts)
```

### Playground (quickest way to try it)

```bash
npm install
npm run play                     # http://localhost:5180
```

[examples/playground](examples/playground) is a single Vite + React page with a button, input, select, file upload, modal, a table (for `nth`) and a second page. It has ready flows for every action type and a JSON editor: edit the flows, press "Tətbiq et", and they update in the panel immediately (validation errors are shown below the editor). It imports tourgen straight from `src/`, so no build is needed and changes to the package show up at once.

### Example app

[examples/next-app](examples/next-app) is a Next 14 + antd app with a modal, form, table, Select, Upload and a two-page flow.

```bash
npm run build                    # build the package (once)
cd examples/next-app
npm run dev                      # http://localhost:3000
# if 3000 is busy:
npx next dev -p 3100
```

The flows are in [examples/next-app/flows](examples/next-app/flows): `cancel-result` (9 steps, modal + Select + Upload + page change), `create-auction` (form), `open-auctions` (menu navigation).

## License

MIT
