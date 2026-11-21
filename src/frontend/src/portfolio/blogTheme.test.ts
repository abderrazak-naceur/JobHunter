import { describe, expect, it } from 'vitest';
import { defaultBlogSettings, homepagePalette, upgradeLegacyPalette } from '../services/blogApi';
import { blogThemeStyle, readableOn } from './blogTheme';

describe('blogTheme', () => {
  it('picks readable text for light and dark backgrounds', () => {
    expect(readableOn('#ffffff')).toBe('#081355');
    expect(readableOn('#eceefc')).toBe('#081355');
    expect(readableOn('#030a33')).toBe('#ffffff');
    expect(readableOn('#fff')).toBe('#081355');
    expect(readableOn('rgb(0,0,0)')).toBe('#081355'); // unreadable value: keep the default
  });

  it('exposes the readable header, hero and footer text colors as CSS variables', () => {
    const style = blogThemeStyle({ ...defaultBlogSettings, headerBackgroundColor: '#050d22' }) as Record<string, string>;
    expect(style['--blog-header-fg']).toBe('#ffffff');
    expect(style['--blog-hero-fg']).toBe('#081355');
    expect(style['--blog-footer-fg']).toBe('#ffffff');
  });
});

describe('upgradeLegacyPalette', () => {
  const legacy = {
    ...defaultBlogSettings, primaryColor: '#2563eb', accentColor: '#8b5cf6', backgroundColor: '#eef1ff', textColor: '#172554',
    mutedTextColor: '#64748b', headerBackgroundColor: '#050d22', heroBackgroundColor: '#050d22', footerBackgroundColor: '#050d22', borderColor: '#dbeafe'
  };

  it('moves the old dark defaults to the homepage palette', () => {
    const upgraded = upgradeLegacyPalette(legacy);
    expect(upgraded.headerBackgroundColor).toBe(homepagePalette.headerBackgroundColor);
    expect(upgraded.primaryColor).toBe(homepagePalette.primaryColor);
    expect(upgraded.footerBackgroundColor).toBe('#030a33');
  });

  it('keeps colors the owner customized, and other templates untouched', () => {
    expect(upgradeLegacyPalette({ ...legacy, headerBackgroundColor: '#123456' }).headerBackgroundColor).toBe('#123456');
    const dark = { ...legacy, template: 'developer-dark' as const };
    expect(upgradeLegacyPalette(dark)).toBe(dark);
  });
});
