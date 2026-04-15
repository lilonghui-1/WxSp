const { query, queryOne, queryPage, withTransaction, executeInTransaction } = require('../../db/dao');
const { logger } = require('../../utils/logger');
const { ErrorCodes, AppError } = require('../../utils/response');
const config = require('../../config');

/**
 * 采购审批处理器
 * 处理采购订单的审批流程
 *
 * 注意：以下SQL中的表名和字段名需要根据实际ERP数据库结构调整
 */
class PurchaseApprovalHandler {
  constructor() {
    this.name = '采购审批';
    this.type = 'purchase';
  }

  /**
   * 获取待审批列表
   * @param {string} approverId - 审批人ERP用户ID
   * @param {number} page
   * @param {number} size
   * @param {object} filters - { keyword, urgency }
   */
  async getPendingList(approverId, page = 1, size = 10, filters = {}) {
    let sql = `
      SELECT po.order_id, po.order_no, po.order_type,
             po.total_amount, po.currency,
             po.requester_id, po.requester_name, po.dept_name,
             po.request_date, po.description, po.urgency, po.status
        FROM purchase_orders po
       WHERE po.approver_id = :approverId
         AND po.status = 'PENDING'
    `;

    const binds = { approverId };

    // 关键字搜索
    if (filters.keyword) {
      sql += ` AND (po.order_no LIKE '%' || :keyword || '%'
                OR po.description LIKE '%' || :keyword || '%'
                OR po.requester_name LIKE '%' || :keyword || '%')`;
      binds.keyword = filters.keyword;
    }

    // 紧急程度筛选
    if (filters.urgency) {
      sql += ` AND po.urgency = :urgency`;
      binds.urgency = filters.urgency;
    }

    sql += ` ORDER BY po.request_date DESC`;

    const result = await queryPage(sql, binds, page, size);

    // 格式化返回数据
    return {
      ...result,
      list: (result.list || []).map((item) => this._formatListItem(item)),
    };
  }

  /**
   * 获取审批详情
   * @param {string} approverId - 审批人ERP用户ID
   * @param {string} orderId - 订单ID
   */
  async getDetail(approverId, orderId) {
    // 查询订单主表
    const order = await queryOne(
      `SELECT po.order_id, po.order_no, po.order_type,
              po.total_amount, po.currency,
              po.requester_id, po.requester_name, po.dept_name,
              po.request_date, po.description, po.urgency, po.status,
              po.approver_id, po.approve_date, po.approve_comment,
              po.remark
         FROM purchase_orders po
        WHERE po.order_id = :orderId
          AND po.approver_id = :approverId`,
      { orderId, approverId }
    );

    if (!order) {
      throw new AppError(ErrorCodes.APPROVAL_NOT_FOUND);
    }

    // 查询订单明细
    const details = await query(
      `SELECT pd.detail_id, pd.item_code, pd.item_name,
              pd.specification, pd.unit, pd.quantity,
              pd.unit_price, pd.total_amount, pd.remark
         FROM purchase_order_details pd
        WHERE pd.order_id = :orderId
        ORDER BY pd.detail_id`,
      { orderId }
    );

    // 查询审批历史
    const history = await query(
      `SELECT al.action, al.comment, al.create_time,
              ub.nickname, ub.phone_number
         FROM wx_approval_log al
         LEFT JOIN wx_user_binding ub ON al.openid = ub.openid
        WHERE al.order_id = :orderId
        ORDER BY al.create_time DESC`,
      { orderId }
    );

    return {
      ...this._formatListItem(order),
      details: (details || []).map((d) => ({
        detailId: d.DETAIL_ID,
        itemCode: d.ITEM_CODE,
        itemName: d.ITEM_NAME,
        specification: d.SPECIFICATION,
        unit: d.UNIT,
        quantity: d.QUANTITY,
        unitPrice: Number(d.UNIT_PRICE),
        totalAmount: Number(d.TOTAL_AMOUNT),
        remark: d.REMARK,
      })),
      history: (history || []).map((h) => ({
        action: h.ACTION,
        comment: h.COMMENT,
        operatorName: h.NICKNAME || '系统',
        operatorPhone: h.PHONE_NUMBER ? h.PHONE_NUMBER.substring(0, 3) + '****' + h.PHONE_NUMBER.substring(7) : '',
        time: h.CREATE_TIME,
      })),
    };
  }

  /**
   * 处理审批操作
   * @param {string} approverId - 审批人ERP用户ID
   * @param {string} orderId - 订单ID
   * @param {string} action - approve / reject
   * @param {string} comment - 审批意见
   * @param {object} extra - { signatureImage, openid }
   */
  async process(approverId, orderId, action, comment, extra = {}) {
    // 校验审批意见长度
    const trimmedComment = (comment || '').trim().substring(0, 500);

    // 使用事务保证状态更新和日志写入的原子性
    return withTransaction(async (connection) => {
      // 1. 查询并锁定订单（FOR UPDATE 防止并发审批）
      const orderResult = await executeInTransaction(
        connection,
        `SELECT order_id, order_no, status, requester_id, requester_name, requester_phone
           FROM purchase_orders
          WHERE order_id = :orderId AND approver_id = :approverId
            FOR UPDATE`,
        { orderId, approverId }
      );

      const order = orderResult.rows && orderResult.rows[0];
      if (!order) {
        throw new AppError(ErrorCodes.APPROVAL_NOT_FOUND);
      }

      if (order.STATUS !== 'PENDING') {
        throw new AppError(ErrorCodes.APPROVAL_ALREADY_PROCESSED);
      }

      // 2. 更新审批状态
      const newStatus = action === 'approve' ? 'APPROVED' : 'REJECTED';
      const updateResult = await executeInTransaction(
        connection,
        `UPDATE purchase_orders
           SET status = :status,
               approve_date = SYSDATE,
               approve_comment = :comment
         WHERE order_id = :orderId
           AND status = 'PENDING'`,
        { orderId, status: newStatus, comment: trimmedComment }
      );

      if (updateResult.rowsAffected === 0) {
        throw new AppError(ErrorCodes.APPROVAL_ALREADY_PROCESSED);
      }

      // 3. 记录操作日志
      await executeInTransaction(
        connection,
        `INSERT INTO wx_approval_log (order_id, openid, erp_user_id, action, comment, ip_address, create_time)
         VALUES (:orderId, :openid, :erpUserId, :action, :comment, :ipAddress, SYSDATE)`,
        {
          orderId,
          openid: extra.openid || '',
          erpUserId: approverId,
          action,
          comment: trimmedComment,
          ipAddress: extra.ipAddress || '',
        }
      );

      logger.info(`审批操作完成: ${orderId} -> ${action}, 审批人: ${approverId}`);

      return {
        orderId,
        orderNo: order.ORDER_NO,
        newStatus,
        action,
        processTime: new Date().toISOString(),
        requesterPhone: order.REQUESTER_PHONE || '',
        requesterName: order.REQUESTER_NAME || '',
        description: order.DESCRIPTION || '',
        amount: order.TOTAL_AMOUNT || 0,
      };
    });
  }

  /**
   * 获取已审批历史
   */
  async getHistory(approverId, page = 1, size = 10) {
    const sql = `
      SELECT po.order_id, po.order_no, po.order_type,
             po.total_amount, po.currency,
             po.requester_name, po.dept_name,
             po.request_date, po.description, po.status,
             po.approve_date, po.approve_comment
        FROM purchase_orders po
       WHERE po.approver_id = :approverId
         AND po.status IN ('APPROVED', 'REJECTED')
       ORDER BY po.approve_date DESC
    `;

    const result = await queryPage(sql, { approverId }, page, size);
    return {
      ...result,
      list: (result.list || []).map((item) => this._formatListItem(item)),
    };
  }

  /**
   * 获取我提交的申请
   */
  async getMyApplications(requesterId, page = 1, size = 10) {
    const sql = `
      SELECT po.order_id, po.order_no, po.order_type,
             po.total_amount, po.currency,
             po.approver_name, po.dept_name,
             po.request_date, po.description, po.status,
             po.approve_date, po.approve_comment
        FROM purchase_orders po
       WHERE po.requester_id = :requesterId
       ORDER BY po.request_date DESC
    `;

    const result = await queryPage(sql, { requesterId }, page, size);
    return {
      ...result,
      list: (result.list || []).map((item) => this._formatListItem(item)),
    };
  }

  /**
   * 格式化列表项
   * @private
   */
  _formatListItem(item) {
    return {
      orderId: item.ORDER_ID,
      orderNo: item.ORDER_NO,
      orderType: item.ORDER_TYPE,
      typeName: this._getTypeName(item.ORDER_TYPE),
      amount: Number(item.TOTAL_AMOUNT || 0),
      currency: item.CURRENCY || 'CNY',
      requesterName: item.REQUESTER_NAME,
      requesterDept: item.DEPT_NAME,
      requestDate: item.REQUEST_DATE,
      description: item.DESCRIPTION,
      urgency: item.URGENCY || 'normal',
      status: item.STATUS,
      statusName: this._getStatusName(item.STATUS),
      approveDate: item.APPROVE_DATE,
      approveComment: item.APPROVE_COMMENT,
    };
  }

  /**
   * @private
   */
  _getTypeName(type) {
    const map = {
      'STANDARD': '标准采购',
      'URGENT': '紧急采购',
      'CONTRACT': '合同采购',
    };
    return map[type] || type || '采购申请';
  }

  /**
   * @private
   */
  _getStatusName(status) {
    const map = {
      'PENDING': '待审批',
      'APPROVED': '已通过',
      'REJECTED': '已驳回',
      'CANCELLED': '已取消',
    };
    return map[status] || status || '未知';
  }
}

module.exports = new PurchaseApprovalHandler();
