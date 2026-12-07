import { configureSubscribeTmplIds } from './services/wx-sdk';
import { MOCK_SUBSCRIBE_TMPL_ID } from './mock/deactivate-data';

App({
  globalData: {
    /** 会员空间平台小程序端版本号，写入注销请求体便于服务端排查 */
    clientVersion: '1.0.0',
  },
  onLaunch() {
    // 接口未接入前用 mock 模板 id 走通「注销进度」订阅授权链路；
    // 真实模板 id 由服务端「订阅消息」配置下发后替换这一行即可。
    configureSubscribeTmplIds([MOCK_SUBSCRIBE_TMPL_ID]);
  },
});
