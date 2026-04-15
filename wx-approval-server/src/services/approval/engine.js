const { logger } = require('../../utils/logger');

/**
 * 审批引擎 - 可扩展的审批流程框架
 * 通过注册不同的Handler支持多种审批类型
 */
class ApprovalEngine {
  constructor() {
    this.handlers = new Map();
  }

  /**
   * 注册审批类型处理器
   * @param {string} type - 审批类型标识（如 'purchase', 'expense', 'leave'）
   * @param {object} handler - 处理器实例，需实现 getPendingList, getDetail, process 方法
   */
  registerHandler(type, handler) {
    if (!handler.getPendingList || !handler.getDetail || !handler.process) {
      throw new Error(`审批处理器 ${type} 必须实现 getPendingList, getDetail, process 方法`);
    }
    this.handlers.set(type, handler);
    logger.info(`审批处理器已注册: ${type}`);
  }

  /**
   * 获取已注册的审批类型列表
   * @returns {Array}
   */
  getRegisteredTypes() {
    return Array.from(this.handlers.keys()).map((type) => ({
      type,
      name: this.handlers.get(type).name || type,
    }));
  }

  /**
   * 获取待审批列表
   * @param {string} type - 审批类型
   * @param {string} userId - ERP用户ID
   * @param {number} page - 页码
   * @param {number} size - 每页数量
   * @param {object} filters - 筛选条件
   */
  async getPendingList(type, userId, page = 1, size = 10, filters = {}) {
    const handler = this._getHandler(type);
    return handler.getPendingList(userId, page, size, filters);
  }

  /**
   * 获取审批详情
   * @param {string} type - 审批类型
   * @param {string} userId - ERP用户ID
   * @param {string} orderId - 审批单号
   */
  async getDetail(type, userId, orderId) {
    const handler = this._getHandler(type);
    return handler.getDetail(userId, orderId);
  }

  /**
   * 处理审批操作
   * @param {string} type - 审批类型
   * @param {string} userId - ERP用户ID
   * @param {string} orderId - 审批单号
   * @param {string} action - 操作类型: approve / reject
   * @param {string} comment - 审批意见
   * @param {object} extra - 额外参数（如签名图片）
   */
  async process(type, userId, orderId, action, comment, extra = {}) {
    const handler = this._getHandler(type);
    const result = await handler.process(userId, orderId, action, comment, extra);
    return result;
  }

  /**
   * 获取已审批历史
   */
  async getHistory(type, userId, page = 1, size = 10) {
    const handler = this._getHandler(type);
    return handler.getHistory ? handler.getHistory(userId, page, size) : [];
  }

  /**
   * 获取我提交的申请
   */
  async getMyApplications(type, userId, page = 1, size = 10) {
    const handler = this._getHandler(type);
    return handler.getMyApplications ? handler.getMyApplications(userId, page, size) : [];
  }

  /**
   * 获取处理器
   * @private
   */
  _getHandler(type) {
    const handler = this.handlers.get(type);
    if (!handler) {
      const err = new Error(`不支持的审批类型: ${type}，已注册类型: ${Array.from(this.handlers.keys()).join(', ')}`);
      err.code = 6003;
      throw err;
    }
    return handler;
  }
}

// 创建引擎实例
const engine = new ApprovalEngine();

module.exports = engine;
