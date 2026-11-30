import { describe, expect, it } from 'vitest';
import { MODULES, getModuleBySlug } from '../src/lib/modules';

describe('module catalog', () => {
  it('exposes the five requested modules in order', () => {
    expect(MODULES.map((module) => module.slug)).toEqual([
      'inventory',
      'production',
      'sales',
      'wages',
      'sampling',
    ]);
    expect(MODULES.map((module) => module.title)).toEqual([
      'Inventory',
      'Production',
      'Sales',
      'Wages',
      'Sampling',
    ]);
  });

  it('gives every module a description, icon, route and nested items', () => {
    for (const entry of MODULES) {
      expect(entry.description.length).toBeGreaterThan(20);
      expect(entry.icon).toBeTruthy();
      expect(entry.href).toBe(`/${entry.slug}`);
      expect(entry.navItems.length).toBeGreaterThanOrEqual(2);
      expect(entry.navItems[0].href).toBe(entry.href);
    }
  });

  it('keeps module routes unique', () => {
    const hrefs = MODULES.map((entry) => entry.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it('resolves a module by slug and rejects unknown slugs', () => {
    expect(getModuleBySlug('wages')?.title).toBe('Wages');
    expect(getModuleBySlug('unknown')).toBeUndefined();
  });
});
