const express = require('express');
const router = express.Router();
const engine = require('../services/approval/engine');
const notificationService = require('../services/notification');
const userBindingService = require('../services/userBinding');
const { authMiddleware, approverMiddleware } = require('../middleware/auth');
const { approvalLimiter } = require('../middleware/rateLimit');
const { success, error, ErrorCodes, AppError } = require('../utils/response');
const { logger } = require('../utils/logger');

// 注册审批处理器
const purchaseHandler = require('../services/approval/handlers/purchase');
engine.registerHandler('purchase', purchaseHandler);

// 允许的审批类型白名单
const ALLOWED_TYPES = ['purchase'];

// 参数校验辅助
function validatePagination(page, size) {
  const p = Math.max(1, Number(page) || 1);
  const s = Math.min(100, Math.max(1, Number(size) || 10));
  return { page: p, size: s };
}

function validateType(type) {
  if (!type || !ALLOWED_TYPES.includes(type)) {
    throw new AppError(ErrorCodes.PARAM_INVALID);
  }
  return type;
}

// 所有审批接口都需要鉴权
router.use(authMiddleware);

/**
 * GET /api/v1/approval/types
 * 获取支持的审批类型列表
 */
router.get('/types', (req, res) => {
  const types = engine.getRegisteredTypes();
  return success(res, types);
});

/**
 * GET /api/v1/approval/pending
 * 获取待审批列表（需要审批权限）
 */
router.get('/pending', approverMiddleware, async (req, res) => {
  try {
    const { page, size } = validatePagination(req.query.page, req.query.size);
    const type = validateType(req.query.type);
    const { keyword, urgency } = req.query;

    const result = await engine.getPendingList(
      type,
      req.user.erpUserId,
      page,
      size,
      { keyword, urgency }
    );
    return success(res, result);
  } catch (err) {
    if (err instanceof AppError) {
      return error(res, err.code, err.message, err.statusCode);
    }
    return error(res, ErrorCodes.SERVER_ERROR.code, '获取待审批列表失败');
  }
});

/**
 * GET /api/v1/approval/detail/:id
 * 获取审批详情
 */
router.get('/detail/:id', async (req, res) => {
  try {
    const type = validateType(req.query.type);
    const detail = await engine.getDetail(type, req.user.erpUserId, req.params.id);
    return success(res, detail);
  } catch (err) {
    if (err instanceof AppError) {
      return error(res, err.code, err.message, err.statusCode);
    }
    return error(res, ErrorCodes.SERVER_ERROR.code, '获取审批详情失败');
  }
});

/**
 * POST /api/v1/approval/process
 * 提交审批操作（需要审批权限）
 */
router.post('/process', approvalLimiter, approverMiddleware, async (req, res) => {
  try {
    const { orderId, action, comment, signatureImage } = req.body;
    const type = validateType(req.body.type);

    if (!orderId || !action || !['approve', 'reject'].includes(action)) {
      return error(res, ErrorCodes.PARAM_INVALID.code, '参数无效');
    }

    // 驳回时强制要求填写原因
    if (action === 'reject' && !(comment && comment.trim())) {
      return error(res, ErrorCodes.PARAM_INVALID.code, '驳回时请填写驳回原因');
    }

    const result = await engine.process(
      type,
      req.user.erpUserId,
      orderId,
      action,
      comment,
      {
        signatureImage,
        openid: req.user.openid,
        ipAddress: req.ip,
      }
    );

    // 异步发送审批结果通知给申请人（不阻塞响应）
    setImmediate(async () => {
      try {
        if (result.requesterPhone) {
          const applicantBinding = await userBindingService.getByPhone(result.requesterPhone);
          if (applicantBinding) {
            await notificationService.sendApprovalNotify({
              openid: applicantBinding.OPENID,
              orderNo: result.orderNo,
              orderType: '采购审批',
              description: result.description,
              amount: String(result.amount),
              requesterName: result.requesterName || req.user.nickname,
              notifyType: 'approval_result',
              result: result.newStatus,
            });
          }
        }
      } catch (notifyErr) {
        logger.warn('发送审批结果通知失败:', notifyErr.message);
      }
    });

    return success(res, result, action === 'approve' ? '审批通过' : '已驳回');
  } catch (err) {
    if (err instanceof AppError) {
      return error(res, err.code, err.message, err.statusCode);
    }
    return error(res, ErrorCodes.SERVER_ERROR.code, '审批操作失败');
  }
});

/**
 * GET /api/v1/approval/history
 * 获取已审批历史
 */
router.get('/history', async (req, res) => {
  try {
    const { page, size } = validatePagination(req.query.page, req.query.size);
    const type = validateType(req.query.type);
    const result = await engine.getHistory(type, req.user.erpUserId, page, size);
    return success(res, result);
  } catch (err) {
    if (err instanceof AppError) {
      return error(res, err.code, err.message, err.statusCode);
    }
    return error(res, ErrorCodes.SERVER_ERROR.code, '获取审批历史失败');
  }
});

/**
 * GET /api/v1/approval/mine
 * 获取我提交的申请
 */
router.get('/mine', async (req, res) => {
  try {
    const { page, size } = validatePagination(req.query.page, req.query.size);
    const type = validateType(req.query.type);
    const result = await engine.getMyApplications(type, req.user.erpUserId, page, size);
    return success(res, result);
  } catch (err) {
    if (err instanceof AppError) {
      return error(res, err.code, err.message, err.statusCode);
    }
    return error(res, ErrorCodes.SERVER_ERROR.code, '获取我的申请失败');
  }
});

module.exports = router;
