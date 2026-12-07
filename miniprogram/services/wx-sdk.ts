/**
 * wx 全局能力的最小封装。所有调用都从 globalThis 取，
 * 单元测试用 vi.stubGlobal('wx', {...}) 注入 mock 即可覆盖（AC4）。
 */

const TMPL = '注销进度';

export type SubscribeState = 'accept' | 'reject' | 'skipped' | 'error';

interface WxLoginSuccess {
  code: string;
}

export interface WxLike {
  login?: (options: { success?: (res: WxLoginSuccess) => void; fail?: (err: unknown) => void }) => void;
  requestSubscribeMessage?: (options: {
    tmplIds: string[];
    success?: (res: Record<string, string>) => void;
    fail?: (err: unknown) => void;
  }) => void;
}

/**
 * 订阅消息模板 id；由「订阅消息」工单下发。
 * 真实环境通过 configureSubscribeTmplIds 注入；未注入时视为尚未配置，返回 skipped 而不报错。
 */
export const DEACTIVATE_TMPL_IDS: string[] = [];

/** 注入「注销进度」模板 id（mock 与真实配置共用同一入口） */
export function configureSubscribeTmplIds(ids: string[]): void {
  DEACTIVATE_TMPL_IDS.length = 0;
  DEACTIVATE_TMPL_IDS.push(...ids);
}

function resolveWx(): WxLike {
  const candidate = (globalThis as { wx?: WxLike }).wx;
  if (!candidate) {
    throw new Error('wx 运行时不可用');
  }
  return candidate;
}

/** wx.login：取一次性 code，服务端用它换 openid 校验账号归属 */
export function wxLogin(): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const api = resolveWx();
    if (typeof api.login !== 'function') {
      reject(new Error('当前基础库不支持 wx.login'));
      return;
    }
    api.login({
      success: (res) => {
        const code = (res && res.code) || '';
        if (!code) {
          reject(new Error('wx.login 未返回 code'));
          return;
        }
        resolve(code);
      },
      fail: () => reject(new Error('获取登录凭证失败，请重试')),
    });
  });
}

/** 请求「注销进度」订阅消息授权；模板未配置时返回 skipped，不阻断提交 */
export function requestDeactivateSubscribe(): Promise<SubscribeState> {
  if (DEACTIVATE_TMPL_IDS.length === 0) {
    return Promise.resolve('skipped');
  }
  return new Promise<SubscribeState>((resolve) => {
    let api: WxLike;
    try {
      api = resolveWx();
    } catch {
      resolve('error');
      return;
    }
    if (typeof api.requestSubscribeMessage !== 'function') {
      resolve('skipped');
      return;
    }
    api.requestSubscribeMessage({
      tmplIds: DEACTIVATE_TMPL_IDS,
      success: (res) => {
        const accepted = DEACTIVATE_TMPL_IDS.some((id) => res && res[id] === 'accept');
        resolve(accepted ? 'accept' : 'reject');
      },
      fail: () => resolve('error'),
    });
  });
}

export const SUBSCRIBE_LABEL = TMPL;
