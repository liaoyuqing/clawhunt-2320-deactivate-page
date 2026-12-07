import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const app = JSON.parse(readFileSync(resolve(ROOT, 'miniprogram/app.json'), 'utf8'));

const pageJson = JSON.parse(
  readFileSync(resolve(ROOT, 'miniprogram/pages/me/deactivate/deactivate.json'), 'utf8')
);
const pageWxml = readFileSync(resolve(ROOT, 'miniprogram/pages/me/deactivate/deactivate.wxml'), 'utf8');
const pageTs = readFileSync(resolve(ROOT, 'miniprogram/pages/me/deactivate/deactivate.ts'), 'utf8');
const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'));

/** 页面装配契约：入口页注册、组件挂载、三步与状态视图互斥（AC1–AC5 的承载面） */
describe('页面装配契约', () => {
  it('entry 页 pages/me/deactivate/deactivate 已在 app.json 注册且排第一', () => {
    expect(app.pages[0]).toBe('pages/me/deactivate/deactivate');
  });

  it('三步组件与状态视图都挂到页面上', () => {
    const components = pageJson.usingComponents as Record<string, string>;
    expect(components['step-notice']).toBe('/components/step-notice/step-notice');
    expect(components['step-precheck']).toBe('/components/step-precheck/step-precheck');
    expect(components['step-confirm']).toBe('/components/step-confirm/step-confirm');
    expect(components['status-view']).toBe('/components/status-view/status-view');
  });

  it('每个挂载的本地组件目录里 4 件套齐全', () => {
    for (const name of ['step-notice', 'step-precheck', 'step-confirm', 'status-view']) {
      for (const ext of ['ts', 'json', 'wxml', 'wxss']) {
        const file = resolve(ROOT, 'miniprogram/components', name, name + '.' + ext);
        expect(existsSync(file)).toBe(true);
      }
    }
  });

  it('页面按 step 切三步、按 mode 切状态视图，二者互斥', () => {
    expect(pageWxml).toContain("wx:if=\"{{mode === 'form'}}\"");
    expect(pageWxml).toContain("wx:if=\"{{step === 'notice'}}\"");
    expect(pageWxml).toContain("wx:elif=\"{{step === 'precheck'}}\"");
    expect(pageWxml).toContain('<status-view');
    expect(pageTs).toContain('canProceedNotice');
    expect(pageTs).toContain('canEnterConfirm');
    expect(pageTs).toContain('confirmGateView');
    expect(pageTs).toContain('wxLogin()');
    expect(pageTs).toContain('requestDeactivateSubscribe()');
  });
});

// 编译期守卫：配置提供者必须存在（TDesign 依赖），避免误删 npm 构建产物
describe('npm 组件映射', () => {
  it('TDesign 组件路径在页面 json 里以 tdesign-miniprogram/ 前缀声明', () => {
    const viaNpm = Object.values(pageJson.usingComponents as Record<string, string>).filter((p) =>
      p.startsWith('tdesign-miniprogram/')
    );
    expect(viaNpm.length).toBeGreaterThan(0);
  });

  it('tdesign-miniprogram 依赖已声明，npm 构建后即可解析', () => {
    expect(pkg.dependencies['tdesign-miniprogram']).toBeTruthy();
  });
});
