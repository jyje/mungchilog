# Mungchilog UI theme

Mungchilog uses the generated shadcn primitives in `apps/web/src/components/ui/` without product-specific edits. Product contracts that combine primitives live in `apps/web/src/components/system/`.

The component gallery is the executable reference. A product control must use the same primitive, variant, size, state treatment, and theme tokens as its gallery example.

## Theme foundations

- `background` and `foreground`: the default application canvas and text.
- `card` and `card-foreground`: contained information surfaces.
- `primary` and `primary-foreground`: the highest-emphasis action in a region.
- `secondary` and `secondary-foreground`: a selected or quietly emphasised state.
- `muted` and `muted-foreground`: supporting surfaces and copy.
- `border`: decorative separators and card edges. It is deliberately faint, so nothing may depend on seeing it.
- `input`: form-control boundaries. Holds 3:1 against the page and card surfaces.
- `ring`: the keyboard focus treatment.
- `destructive`: irreversible actions and their confirmation state.
- `radius`: the single source for the shadcn radius scale.

- `route-selected` and `warning`: the selected route and schedule warnings, both dark enough to be read as text.

Text tokens hold 4.5:1 and non-text tokens 3:1 against the surfaces they appear on, in both themes. `apps/web/tests/themeContrast.test.ts` checks the values in `index.css`, so change a colour there and run it. `muted` is a surface: supporting copy uses `muted-foreground` (`--text-muted`).

Light and dark themes override the same semantic tokens. Components must not introduce screen-specific foreground/background pairs when a semantic token already describes the role.

## Primitive and variant rules

| Intent | Primitive | Treatment |
| --- | --- | --- |
| Primary action | `Button` | `default`, one highest-emphasis action per region |
| Regular action | `Button` | `outline` |
| Quiet or icon action | `Button` | `ghost` |
| Current or selected action | `Button` | `secondary` plus `aria-current` or `aria-pressed` |
| Irreversible action | `Button` | `destructive`, confirmed in a `Dialog` |
| Related independent actions | `ButtonGroup` | Each button keeps its action variant |
| One-of-many state | `ToggleGroup` | `type="single"`, `variant="outline"` |
| Content view navigation | `Tabs` | `TabsList`, `TabsTrigger`, and `TabsContent` |
| Compact contextual edit | `Popover` | Triggered by a standard `Button` |
| Overflow / "더보기" actions | `DropdownMenu` | See "더보기 메뉴 템플릿" below — do not improvise a shape per screen |
| Supplemental mobile workflow | `Sheet` | Bottom sheet on narrow screens |
| Destructive confirmation | `Dialog` | Clear cancel and destructive actions |
| Text, date, time, number, or file input | `Input` | Labelled and paired with errors or descriptions |
| Long text | `Textarea` | Labelled, resizable where appropriate |
| Native mobile-friendly choice | `NativeSelect` | Prefer for long time-zone and compact system lists |
| Boolean preference | `Checkbox` or `Switch` | Checkbox for a form decision, switch for an immediate setting |

`ButtonGroup` is for grouped actions. `ToggleGroup` is for state. `Tabs` is for switching content panels. These primitives are not interchangeable.

## 더보기 메뉴 템플릿

Every overflow menu in the app — trip-level (`TripActionsMenu`), per-spot (`SpotCard`'s `spot-context-menu`), or any new one — is the same `DropdownMenu` shape. Reference implementations: `apps/web/src/components/TripActionsMenu.tsx`, `apps/web/src/components/SpotCard.tsx`, and the gallery example in `apps/web/src/pages/gallery/ProductThemeGallery.tsx` (keep that example in sync — see AGENTS.md).

**Trigger**
- `Button` `variant="ghost"`, always `size="icon-lg"`. `secondary` means "selected" everywhere else in the app, so a menu trigger does not use it.
- Icon is `MoreVertical` from `lucide-react`, `aria-hidden="true"`.
- `aria-label` and `title` are both `"{대상 이름} 더보기"` (e.g. `"여행 더보기"`, `` `${spot.name} 더보기` ``) — never a bare "더보기" once the menu is scoped to a named item.

**Content**
- `DropdownMenuContent align="end"`. Add a menu-specific class only for width/layout, never to restyle items.
- Group related items under a `DropdownMenuLabel` when the menu has more than one logical group (e.g. "여행" / "화면"). A single-purpose menu (like `SpotCard`'s edit/delete) skips the label.
- Put a `DropdownMenuSeparator` **between** groups only, never inside one, and always before a trailing destructive group.
- Every `DropdownMenuItem` / `DropdownMenuCheckboxItem` pairs a leading `lucide-react` icon (`aria-hidden="true"`) with a short Korean noun/verb label — no icon-only items, no trailing punctuation.
- A toggleable state (edit mode, visibility, a checked setting) is a `DropdownMenuCheckboxItem`, never a plain `DropdownMenuItem` that manually renders "on/off" text.
- A destructive action (`variant="destructive"` on the item) sits in its own trailing group after a separator and opens a confirmation `Dialog` — it never fires immediately from the menu. A menu with only a destructive item needs no separator.
- A `Dialog` opened from a menu item takes its `onCloseAutoFocus` from `useDialogOpener`. Radix would otherwise return focus to the menu item, which no longer exists, and focus falls to `<body>`.
- A menu that needs deeper navigation (a submenu of settings) uses `DropdownMenuSub` / `DropdownMenuSubTrigger` / `DropdownMenuSubContent`, not a second top-level trigger.

## Product interaction rules

- Planner controls use a 44px minimum target on touch surfaces.
- Itinerary rows adapt to the width of the list, not the screen, through the `itinerary` container query in `index.css`: the same list sits in a phone sheet and in a narrow desktop panel. Limits are in `rem`, so enlarged text triggers them too.
- Editing must not take width from a place name. The drag handle sits under the time and secondary actions go into the 더보기 menu. At 19rem and below, the time and controls move to a row above the name.
- Korean text breaks between words (`word-break: keep-all`) with `overflow-wrap: anywhere` as the fallback. Prices and durations stay on one line.
- Connected controls retain shadcn radii and borders. Product CSS must not repaint primitive backgrounds, borders, or shadows.
- Selected state never relies on colour alone. Use a check, order label, visible inset treatment, or another persistent indicator together with the appropriate ARIA state.
- Icon-only controls have an accessible name and use `icon-lg` where they are primary mobile targets.
- Product icons come from `lucide-react`, `aria-hidden="true"`, beside a text label. Emoji are not used as icons: they ignore theme colour and are read aloud by name.
- Every field has a visible label. A placeholder is an example, never the only name. Place search is a combobox (`PlaceAutocompleteInput`): arrows move, Enter picks, Escape closes only the list, and keys are ignored while an IME is composing.
- Loading preserves the button label context and disables duplicate actions.
- Focus rings come from `ring`; product CSS must not remove them.
- Global selectors must not override elements carrying a shadcn `data-slot` attribute.

## Official references

- [Theming](https://ui.shadcn.com/docs/theming)
- [Button](https://ui.shadcn.com/docs/components/radix/button)
- [Button Group](https://ui.shadcn.com/docs/components/base/button-group)
- [Toggle Group](https://ui.shadcn.com/docs/components/base/toggle-group)
- [Tabs](https://ui.shadcn.com/docs/components/base/tabs)
- [Input](https://ui.shadcn.com/docs/components/radix/input)
- [Textarea](https://ui.shadcn.com/docs/components/base/textarea)
- [Native Select](https://ui.shadcn.com/docs/components/radix/native-select)
- [Checkbox](https://ui.shadcn.com/docs/components/radix/checkbox)
- [Popover](https://ui.shadcn.com/docs/components/base/popover)
- [Sheet](https://ui.shadcn.com/docs/components/base/sheet)

## Gallery organization

The gallery has five anchored entry points: Foundations, Components, Product
patterns, Map and routing, and Flows and states. Use English for documentation
and Korean for product examples. Keep each primitive example in one place;
product patterns may compose it with domain content.

Foundations display existing tokens rather than introducing another palette.
Accommodation uses `--stay`, `--stay-soft`, and `--stay-line` with an icon and
label. The native system font stack remains authoritative. Page gutters are
16px on phones, 32px on tablets, and 40px on desktop within a 1152px container.
Navigation wraps and stops being sticky below 640px.

Location sharing has independent, initially OFF and ON examples. Their labels
and ARIA state update together. These are local demonstrations and never request
geolocation or start a sharing session. Flight is a manual-input example, while
provider delay, unavailable routes, and offline copy are documented state samples.

### Preflight integration

This app intentionally omits Tailwind Preflight. Browser-default button padding
must therefore be reset for fixed-size Radix switches, checkboxes, and radio
items in the integration stylesheet. Otherwise the switch thumb extends outside
its track and the radio indicator's available width collapses. This reset lives
in a CSS layer, preserves primitive utilities, and does not edit generated
`components/ui/` files.

For the same reason native buttons kept their grey system background under
`ghost` and `outline` variants. The base layer resets `button` to a transparent
background and inherited colour; variant utilities still win over it.
Pseudo-elements stay `content-box`, so a border-drawn line needs `width: 0`.

Verify both switch endpoints have a 1px track inset and aligned vertical centers,
including at 320px, 390px, tablet, and desktop widths in light and dark themes.
Check keyboard operation, horizontal overflow, and page gutters in a real browser;
DOM unit tests do not prove geometric alignment.
