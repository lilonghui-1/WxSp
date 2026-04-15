const express = require('express');
const router = express.Router();
const oauthService = require('../services/wechat/oauth');
const jsSdkService = require('../services/wechat/jsSdk');
const userBindingService = require('../services/userBinding');
const smsService = require('../services/sms');
const notificationService = require('../services/notification');
const { generateToken } = require('../middleware/auth');
const { success, error, ErrorCodes, AppError } = require('../utils/response');
const { logger } = require('../utils/logger');

/**
 * GET /api/v1/wechat/auth
 * 发起微信授权
 */
router.get('/auth', (req, res) => {
  const { scope, state } = req.query;
  const authUrl = oauthService.getAuthUrl(scope || 'snsapi_base', state || 'approval');
  res.json({ code: 0, data: { authUrl } });
});

/**
 * GET /api/v1/wechat/callback
 * 微信授权回调
 */
router.get('/callback', async (req, res) => {
  try {
    const { code, state } = req.query;

    if (!code) {
      return res.redirect(`${process.env.SERVER_URL}/?error=no_code`);
    }

    // 用code换取access_token和openid
    const oauthResult = await oauthService.getAccessTokenByCode(code);

    // 查询是否已绑定手机号
    const binding = await userBindingService.getByOpenid(oauthResult.openid);

    if (binding) {
      // 已绑定，直接生成Token并重定向到首页
      const token = generateToken({
        openid: binding.OPENID,
        phone: binding.PHONE_NUMBER,
        erpUserId: binding.ERP_USER_ID,
        role: 'both', // 从binding表获取实际角色
        nickname: binding.NICKNAME,
      });

      // 更新最后登录时间
      await userBindingService.updateLastLogin(binding.OPENID);

      // 设置Cookie并重定向
      res.cookie('wx_token', token, {
        httpOnly: true,
        maxAge: 2 * 60 * 60 * 1000, // 2小时
        sameSite: 'Lax',
      });

      return res.redirect(`${process.env.SERVER_URL}/?token=${token}`);
    }

    // 未绑定，需要获取用户信息后跳转绑定页
    let userInfo = null;
    if (oauthResult.scope === 'snsapi_userinfo') {
      userInfo = await oauthService.getUserInfo(oauthResult.accessToken, oauthResult.openid);
    }

    // 重定向到绑定页面，携带openid
    const bindParams = new URLSearchParams({
      openid: oauthResult.openid,
      unionid: oauthResult.unionid || '',
      nickname: userInfo ? encodeURIComponent(userInfo.nickname) : '',
      avatar: userInfo ? encodeURIComponent(userInfo.headimgurl) : '',
    });

    res.redirect(`${process.env.SERVER_URL}/bind?${bindParams.toString()}`);
  } catch (err) {
    logger.error('微信授权回调处理失败:', err);
    res.redirect(`${process.env.SERVER_URL}/?error=auth_failed`);
  }
});

/**
 * GET /api/v1/wechat/js-sdk-config
 * 获取JS-SDK签名参数
 */
router.get('/js-sdk-config', async (req, res) => {
  try {
    const { url } = req.query;
    if (!url) {
      return error(res, ErrorCodes.PARAM_INVALID.code, '缺少url参数');
    }
    const config = await jsSdkService.getConfigParams(url);
    return success(res, config);
  } catch (err) {
    return error(res, ErrorCodes.WECHAT_TOKEN_FAILED.code, err.message);
  }
});

/**
 * POST /api/v1/wechat/subscribe-callback
 * 订阅通知回调
 */
router.post('/subscribe-callback', async (req, res) => {
  try {
    const { openid, template_id, action, scene } = req.body;
    if (!openid || !template_id) {
      return error(res, ErrorCodes.PARAM_INVALID.code, '缺少必要参数');
    }
    await notificationService.recordSubscribe(openid, template_id, action, scene);
    return success(res, null, '订阅记录已保存');
  } catch (err) {
    logger.error('订阅回调处理失败:', err);
    return error(res, ErrorCodes.SERVER_ERROR.code, '处理订阅回调失败');
  }
});

module.exports = router;
