# BizPilot UI design reference

The owner supplied a dashboard mockup (an "Invento" inventory screen) as the required visual design. BizPilot follows its layout and styling under its own name and logo.

## Layout

- Fixed left sidebar (about 230px) on a very light lavender-grey background. Logo and collapse button at the top, navigation in the middle, user card with role at the bottom.
- Active menu item: white pill with a soft border.
- Top bar: greeting ("Hey {name} 👋, welcome back!"), product/SKU search, notification bell with badge, avatar.
- Dashboard rows:
  1. Four stat cards: label, large number, small green or red percentage badge.
  2. Cash Flow bar chart (about two thirds) with Expenses/Income legend and a period selector, next to an Inventory Alerts donut (one third) with three totals underneath.
  3. Product Inventory table with Filter and See All buttons.

## Tokens

| Token | Light value |
|---|---|
| Primary (violet) | `#7C6CF2` |
| Primary soft (chart bar) | `#B9B0FA` |
| Page background | `#F7F7FB` |
| Card background | `#FFFFFF` |
| Border | `#ECECF3` |
| Text | `#1F2233` |
| Muted text | `#8A8FA3` |
| Success | `#6CC58A` on `#EAF8EF` |
| Danger | `#F58B87` on `#FDEDEC` |
| Warning | `#F0A24A` on `#FFF5E9` |
| Inactive bar | `#D9D8E2` |

Colours are estimated by eye from the screenshot. Cards use a 12px radius, 1px border and almost no shadow. Table status is a small tinted tag (In Stock, Low Stock, Out of stock). Font: Inter, with Noto Nastaliq/Naskh Arabic for Urdu.

## Adaptations

- Desktop first: design and test for 1280px and wider. Small screens only need to stay usable (sidebar becomes a drawer).
- Dark mode and Urdu right-to-left are not shown in the mockup and follow the same tokens.
- Metrics without data yet show an empty state, never sample numbers.

## Windows 11 style (current)

The owner asked for the Windows (WinUI 3) look. The layout above stays; surfaces follow Fluent:
Mica-like grey window, content on a sheet with a rounded corner, 36px navigation items with an
accent bar, 4px controls with a darker bottom edge, 8px cards without shadows, neutral greys. The
violet accent is kept. This is styling in the existing app, not the native WinUI 3 framework, so it
looks the same on macOS and Windows.

