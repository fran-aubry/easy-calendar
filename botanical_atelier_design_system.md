---
name: "Botanical Atelier"
description: "Bookish, organic print-shop design system pairing deep sage-pine and terracotta with editorial serif typography."
---

## Overview

Botanical Atelier feels like a bespoke neighborhood letterpress and photo-book studio. Soft sage-tinted cream surfaces (`#F8FAF6`) let outdoor, travel, and family photographs breathe, while **Fraunces** serif headings and crisp `8px` corners give each month card the warmth of a printed keepsake.

## Colors

Deep forest pine (`#04442C`) anchors primary actions and active month indicators, paired with warm terracotta (`#994626`) for secondary controls and archival sage-white surfaces.

```yaml
colors:
  light:
    primary: "#04442C"
    on-primary: "#FFFFFF"
    primary-container: "#245C42"
    on-primary-container: "#98D2B1"
    secondary: "#994626"
    on-secondary: "#FFFFFF"
    secondary-container: "#FF956E"
    on-secondary-container: "#762C0D"
    tertiary: "#5F2B2D"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#7B4143"
    on-tertiary-container: "#FFB1B2"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F8FAF6"
    on-background: "#191C1A"
    surface: "#F8FAF6"
    surface-dim: "#D9DBD6"
    surface-bright: "#F8FAF6"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F2F4F0"
    surface-container: "#EDEEEA"
    surface-container-high: "#E7E9E5"
    surface-container-highest: "#E1E3DF"
    on-surface: "#191C1A"
    surface-variant: "#DCE5DD"
    on-surface-variant: "#404943"
    outline: "#707972"
    outline-variant: "#C0C9C1"
    inverse-surface: "#2E312F"
    inverse-on-surface: "#EFF1ED"
    inverse-primary: "#99D3B2"
  dark:
    primary: "#99D3B2"
    on-primary: "#003823"
    primary-container: "#245C42"
    on-primary-container: "#98D2B1"
    secondary: "#FFB59B"
    on-secondary: "#5C1A00"
    secondary-container: "#7E3113"
    on-secondary-container: "#FFA07F"
    tertiary: "#FFB3B4"
    on-tertiary: "#522123"
    tertiary-container: "#7B4143"
    on-tertiary-container: "#FFB1B2"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#111412"
    on-background: "#E1E3DF"
    surface: "#111412"
    surface-dim: "#111412"
    surface-bright: "#373A37"
    surface-container-lowest: "#0C0F0D"
    surface-container-low: "#191C1A"
    surface-container: "#1D201E"
    surface-container-high: "#282B28"
    surface-container-highest: "#323533"
    on-surface: "#E1E3DF"
    surface-variant: "#404943"
    on-surface-variant: "#C0C9C1"
    outline: "#8A938C"
    outline-variant: "#404943"
    inverse-surface: "#E1E3DF"
    inverse-on-surface: "#2E312F"
    inverse-primary: "#31694E"
```

## Typography

**Fraunces** brings organic editorial warmth to calendar titles and month headings, paired with **Plus Jakarta Sans** for clean UI controls and **JetBrains Mono** for print specs.

```yaml
typography:
  display-lg:
    fontFamily: "Fraunces"
    fontSize: 40px
    fontWeight: 600
    lineHeight: 46px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Fraunces"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Fraunces"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Fraunces"
    fontSize: 22px
    fontWeight: 500
    lineHeight: 28px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Fraunces"
    fontSize: 17px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.15px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.4px
```

## Layout & Spacing

A 1280px max-width studio canvas with a 4-column month grid and generous `24px` gutters.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 32px
```

## Elevation & Depth

Uses **Low-Contrast Outlines** (`outline-variant`) paired with crisp white card surfaces (`#FFFFFF`) over sage-cream ground (`#F8FAF6`), avoiding heavy drop shadows.

## Shapes

Crisp print-shop geometry: `8px` corners on photo cards and buttons, `4px` on inner photo mats, and `9999px` only on status badges.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 8px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Gentle, unhurried transitions (`180ms`) that evoke placing prints onto textured cotton paper.

```yaml
motion:
  state-change:
    duration: 180ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 260ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Warm, tactile, and unhurried. Uses print-shop vocabulary ("cotton paper", "month spread", "keepsake") with sentence-case labels.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
