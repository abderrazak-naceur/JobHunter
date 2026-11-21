import type { CSSProperties } from 'react';
import type { BlogSettings } from '../services/blogApi';

const DARK_TEXT = '#081355';
const LIGHT_TEXT = '#ffffff';

/** Relative luminance (0 dark … 1 light) of a #rgb or #rrggbb color, or null when it cannot be read. */
function luminance(color: string): number | null {
  const hex = color.trim().replace('#', '');
  const full = hex.length === 3 ? hex.split('').map(char => char + char).join('') : hex;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  const channel = (offset: number) => {
    const value = parseInt(full.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

/** Dark text on light backgrounds and white text on dark ones, whatever color the owner picked in the admin. */
export function readableOn(background: string): string {
  const value = luminance(background);
  return value !== null && value < 0.4 ? LIGHT_TEXT : DARK_TEXT;
}

const SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/** A font name from the admin as a full stack, so a missing font falls back to a similar one and not to the browser's serif. */
export function fontStack(name: string): string {
  switch (name) {
    case 'Inter': return `Inter, ${SANS}`;
    case 'system': return SANS;
    case 'Arial': return 'Arial, Helvetica, sans-serif';
    case 'Georgia': return 'Georgia, "Times New Roman", serif';
    case 'Roboto': return `Roboto, ${SANS}`;
    case 'monospace': return 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    default: return name ? `${name}, ${SANS}` : SANS;
  }
}

/** The CSS variables and base styles shared by every public blog page. */
export function blogThemeStyle(settings: BlogSettings): CSSProperties {
  const width = settings.contentWidth === 'narrow' ? '58rem' : settings.contentWidth === 'standard' ? '72rem' : settings.contentWidth === 'full' ? '100%' : '112rem';
  return {
    backgroundColor: settings.backgroundColor,
    fontFamily: fontStack(settings.fontFamily),
    fontSize: settings.baseFontSize,
    '--blog-heading-font': settings.headingFontFamily === 'inherit' ? 'inherit' : fontStack(settings.headingFontFamily),
    '--blog-primary': settings.primaryColor,
    '--blog-accent': settings.accentColor,
    '--blog-text': settings.textColor,
    '--blog-muted': settings.mutedTextColor,
    '--blog-surface': settings.surfaceColor,
    '--blog-header': settings.headerBackgroundColor,
    '--blog-hero': settings.heroBackgroundColor,
    '--blog-card': settings.cardBackgroundColor,
    '--blog-footer': settings.footerBackgroundColor,
    '--blog-border': settings.borderColor,
    '--blog-button-text': settings.buttonTextColor,
    '--blog-header-fg': readableOn(settings.headerBackgroundColor),
    '--blog-hero-fg': readableOn(settings.heroBackgroundColor),
    '--blog-footer-fg': readableOn(settings.footerBackgroundColor),
    '--blog-content-width': width,
    '--blog-grid-columns': settings.gridColumns
  } as CSSProperties;
}
