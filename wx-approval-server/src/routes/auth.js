const express = require('express');
const router = express.Router();
const userBindingService = require('../services/userBinding');
const smsService = require('../services/sms');
const { generateToken } = require('../middleware/auth');
const { success, error, ErrorCodes } = require('../utils/response');
const { smsLimiter } = require('../middleware/rateLimit');

/**
 * POST /api/v1/auth/send-sms
 * 发送短信验证码
 */
router.post('/send-sms', smsLimiter, async (req, res) => {
  try {
    const { phone } = req.body;
    if (!phone || !/^1\d{10}$/.test(phone)) {
      return error(res, ErrorCodes.PARAM_INVALID.code, '手机号格式不正确');
    }
    await smsService.sendVerifyCode(phone);
    return success(res, null, '验证码已发送');
  } catch (err) {
    if (err.code && err.statusCode) {
      return error(res, err.code, err.message, err.statusCode);
    }
    return error(res, ErrorCodes.SMS_SEND_FAILED.code, '短信发送失败');
  }
});

/**
 * POST /api/v1/auth/bind-phone
 * 绑定手机号
 */
router.post('/bind-phone', async (req, res) => {
  try {
    const { phone, code, openid, unionid, nickname, avatarUrl } = req.body;

    if (!phone || !code || !openid) {
      return error(res, ErrorCodes.PARAM_INVALID.code, '缺少必要参数');
    }

    // 验证短信验证码
    await smsService.verifyCode(phone, code);

    // 绑定手机号
    const result = await userBindingService.bindPhone({
      openid,
      unionid: unionid || null,
      phone,
      nickname: nickname || '',
      avatarUrl: avatarUrl || '',
    });

    // 设置Cookie
    res.cookie('wx_token', result.token, {
      httpOnly: true,
      maxAge: 2 * 60 * 60 * 1000,
      sameSite: 'Lax',
    });

    return success(res, {
      erpUserId: result.erpUserId,
      nickname: result.nickname,
      department: result.department,
      position: result.position,
      role: result.role,
    }, '绑定成功');
  } catch (err) {
    if (err.code && err.statusCode) {
      return error(res, err.code, err.message, err.statusCode);
    }
    return error(res, ErrorCodes.SERVER_ERROR.code, '绑定失败');
  }
});

/**
 * GET /api/v1/auth/user-info
 * 获取当前登录用户信息
 */
router.get('/user-info', async (req, res) => {
  try {
    // 此接口需要鉴权，由auth中间件处理
    const { user } = req;
    if (!user) {
      return error(res, ErrorCodes.UNAUTHORIZED.code, ErrorCodes.UNAUTHORIZED.message, 401);
    }

    const binding = await userBindingService.getByOpenid(user.openid);
    if (!binding) {
      return error(res, ErrorCodes.UNAUTHORIZED.code, '用户绑定信息不存在', 401);
    }

    return success(res, {
      openid: user.openid,
      phone: user.phone ? user.phone.substring(0, 3) + '****' + user.phone.substring(7) : '',
      erpUserId: user.erpUserId,
      nickname: user.nickname,
      role: user.role,
      department: binding.DEPT_NAME || '',
      bindTime: binding.BIND_TIME,
      lastLogin: binding.LAST_LOGIN,
    });
  } catch (err) {
    return error(res, ErrorCodes.SERVER_ERROR.code, '获取用户信息失败');
  }
});

module.exports = router;
