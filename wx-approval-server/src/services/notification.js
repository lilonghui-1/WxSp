const axios = require('axios');
const tokenService = require('./token');
const { query } = require('../../db/dao');
const { logger } = require('../../utils/logger');
const config = require('../../config');

const WECHAT_API = 'https://api.weixin.qq.com';

/**
 * 通知调度服务
 * 统一管理审批通知的发送策略
 */
class NotificationService {
  /**
   * 发送审批通知
   * 策略：订阅通知 > 客服消息 > 标记待推送
   * @param {object} params
   * @param {string} params.openid - 接收人openid
   * @param {string} params.orderNo - 审批单号
   * @param {string} params.orderType - 审批类型
   * @param {string} params.description - 审批描述
   * @param {string} params.amount - 金额
   * @param {string} params.requesterName - 申请人
   * @param {string} params.notifyType - 通知类型: new_approval / approval_result
   * @param {string} params.result - 审批结果（仅approval_result类型需要）
   */
  async sendApprovalNotify(params) {
    const { openid, notifyType } = params;

    try {
      // 策略1：尝试发送订阅通知
      const subscribeResult = await this._sendSubscribeNotify(params);
      if (subscribeResult) {
        logger.info(`订阅通知发送成功: ${openid} - ${params.orderNo}`);
        return { channel: 'subscribe', success: true };
      }

      // 策略2：尝试发送客服消息
      const csResult = await this._sendCustomerServiceMsg(params);
      if (csResult) {
        logger.info(`客服消息发送成功: ${openid} - ${params.orderNo}`);
        return { channel: 'customer_service', success: true };
      }

      // 策略3：标记待推送（下次用户打开H5时引导订阅）
      logger.warn(`通知发送失败，已标记待推送: ${openid} - ${params.orderNo}`);
      return { channel: 'none', success: false, needSubscribe: true };
    } catch (err) {
      logger.error(`发送审批通知异常: ${openid} - ${params.orderNo}`, err.message);
      return { channel: 'none', success: false };
    }
  }

  /**
   * 发送订阅通知
   * @private
   */
  async _sendSubscribeNotify(params) {
    try {
      const accessToken = await tokenService.getAccessToken();

      // 检查用户是否有有效的订阅记录
      const subscribes = await query(
        `SELECT template_id FROM wx_subscribe_record
          WHERE openid = :openid AND status = '0'
          ORDER BY subscribe_time DESC`,
        { openid: params.openid }
      );

      if (!subscribes || subscribes.length === 0) {
        return false;
      }

      // TODO: 根据实际申请的模板ID和数据格式调整
      const templateId = subscribes[0].TEMPLATE_ID;
      const page = `${config.server.serverUrl}/approval/detail?id=${params.orderNo}`;

      const data = {
        thing1: { value: params.description || '采购申请' },
        character_string2: { value: params.orderNo },
        time3: { value: new Date().toLocaleString('zh-CN') },
        thing4: { value: `${params.requesterName}提交了${params.orderType}，金额${params.amount}元` },
      };

      const { data: result } = await axios.post(
        `${WECHAT_API}/cgi-bin/message/subscribe/bizsend?access_token=${accessToken}`,
        { touser: params.openid, template_id: templateId, page, data }
      );

      if (result.errcode === 0) {
        // 标记订阅记录为已使用
        const { update } = require('../../db/dao');
        await update(
          `UPDATE wx_subscribe_record SET status = '1', used_time = SYSDATE WHERE template_id = :tid AND openid = :openid AND status = '0'`,
          { tid: templateId, openid: params.openid }
        );
        return true;
      }

      logger.warn('订阅通知发送失败:', result);
      return false;
    } catch (err) {
      logger.warn('发送订阅通知异常:', err.message);
      return false;
    }
  }

  /**
   * 发送客服消息
   * @private
   */
  async _sendCustomerServiceMsg(params) {
    try {
      const accessToken = await tokenService.getAccessToken();

      const title = params.notifyType === 'approval_result'
        ? `审批结果通知 - ${params.orderNo}`
        : `新的审批待办 - ${params.orderNo}`;

      const description = params.notifyType === 'approval_result'
        ? `${params.orderNo} 已${params.result === 'APPROVED' ? '通过' : '驳回'}`
        : `${params.requesterName}提交了${params.orderType}，金额${params.amount}元，请及时审批`;

      const url = `${config.server.serverUrl}/approval/detail?id=${params.orderNo}`;

      const { data: result } = await axios.post(
        `${WECHAT_API}/cgi-bin/message/custom/send?access_token=${accessToken}`,
        {
          touser: params.openid,
          msgtype: 'news',
          news: {
            articles: [{
              title,
              description,
              url,
              picurl: `${config.server.serverUrl}/static/approval-icon.png`,
            }],
          },
        }
      );

      return result.errcode === 0;
    } catch (err) {
      logger.warn('发送客服消息异常:', err.message);
      return false;
    }
  }

  /**
   * 记录订阅通知回调
   * @param {string} openid
   * @param {string} templateId
   * @param {string} action - confirm / cancel
   * @param {number} scene
   */
  async recordSubscribe(openid, templateId, action, scene) {
    const { update } = require('../../db/dao');
    await update(
      `INSERT INTO wx_subscribe_record (openid, template_id, scene, subscribe_time, status, action)
       VALUES (:openid, :templateId, :scene, SYSDATE, :status, :action)`,
      {
        openid,
        templateId,
        scene: scene || null,
        status: action === 'confirm' ? '0' : '2',
        action,
      }
    );
    logger.info(`订阅记录: ${openid} - ${templateId} - ${action}`);
  }
}

module.exports = new NotificationService();
