import { describe, expect, it } from 'vitest';
import { jsonForScript, safeHttpUrl } from '../src/lib/safe';

describe('safeHttpUrl', () => {
  it('keeps absolute http(s) URLs', () => {
    expect(safeHttpUrl('https://shop.example.com/p/1?x=2')).toBe('https://shop.example.com/p/1?x=2');
    expect(safeHttpUrl('http://shop.example.com/')).toBe('http://shop.example.com/');
  });

  it('drops other schemes, relative and malformed values', () => {
    for (const v of ['javascript:alert(1)', ' JavaScript:void(0)', 'data:text/html,x', 'vbscript:x', '/relative', 'not a url', '', null, undefined]) {
      expect(safeHttpUrl(v)).toBeNull();
    }
  });
});

describe('jsonForScript', () => {
  it('cannot close the script element', () => {
    const out = jsonForScript({ name: '</script><script>x()</script>', note: 'a & b <!--' });
    expect(out).not.toMatch(/[<>&]/);
    expect(JSON.parse(out)).toEqual({ name: '</script><script>x()</script>', note: 'a & b <!--' });
  });

  it('escapes line separators', () => {
    expect(jsonForScript('a\u2028b\u2029c')).toBe('"a\\u2028b\\u2029c"');
  });
});
