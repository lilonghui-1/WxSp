const { query, update } = require('../db/dao');
const { logger } = require('../utils/logger');
const { ErrorCodes, AppError } = require('../utils/response');
const { generateToken } = require('../middleware/auth');
const config = require('../config');

/**
 * 用户绑定服务
 * 管理微信openid与手机号的绑定关系
 */
class UserBindingService {
  /**
   * 根据openid查询绑定信息
   * @param {string} openid
   * @returns {object|null} 绑定信息
   */
  async getByOpenid(openid) {
    const rows = await query(
      `SELECT id, openid, unionid, phone_number, erp_user_id, nickname, avatar_url,
              bind_time, last_login, status
         FROM wx_user_binding
        WHERE openid = :openid AND status = '1'`,
      { openid }
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  /**
   * 根据手机号查询绑定信息
   * @param {string} phone
   * @returns {object|null}
   */
  async getByPhone(phone) {
    const rows = await query(
      `SELECT id, openid, unionid, phone_number, erp_user_id, nickname, avatar_url,
              bind_time, last_login, status
         FROM wx_user_binding
        WHERE phone_number = :phone AND status = '1'`,
      { phone }
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  /**
   * 查询ERP员工信息（通过手机号匹配）
   * @param {string} phone - 手机号
   * @returns {object|null} ERP用户信息
   */
  async getErpUserByPhone(phone) {
    // 根据实际ERP表结构调整此查询
    const rows = await query(
      `SELECT e.user_id, e.user_name, e.phone, e.dept_id, d.dept_name,
              e.role_type, e.position
         FROM ${config.erp.userTable} e
         LEFT JOIN ${config.erp.deptTable} d ON e.dept_id = d.dept_id
        WHERE e.phone = :phone AND e.status = '1'`,
      { phone }
    );
    return rows && rows.length > 0 ? rows[0] : null;
  }

  /**
   * 绑定手机号
   * @param {object} params
   * @param {string} params.openid - 微信openid
   * @param {string} params.unionid - 微信unionid（可选）
   * @param {string} params.phone - 手机号
   * @param {string} params.nickname - 微信昵称（可选）
   * @param {string} params.avatarUrl - 微信头像（可选）
   * @returns {object} 绑定结果和JWT Token
   */
  async bindPhone({ openid, unionid, phone, nickname, avatarUrl }) {
    // 1. 检查该openid是否已绑定其他手机号
    const existingByOpenid = await this.getByOpenid(openid);
    if (existingByOpenid && existingByOpenid.PHONE_NUMBER !== phone) {
      throw new AppError(ErrorCodes.PHONE_ALREADY_BOUND);
    }

    // 2. 检查该手机号是否已绑定其他微信
    const existingByPhone = await this.getByPhone(phone);
    if (existingByPhone && existingByPhone.OPENID !== openid) {
      throw new AppError(ErrorCodes.PHONE_ALREADY_BOUND);
    }

    // 3. 查询ERP员工信息
    const erpUser = await this.getErpUserByPhone(phone);
    if (!erpUser) {
      throw new AppError(ErrorCodes.PHONE_NOT_REGISTERED);
    }

    // 4. 确定用户角色
    const role = this._determineRole(erpUser);

    // 5. 写入或更新绑定关系
    if (existingByOpenid) {
      // 更新已有绑定
      await update(
        `UPDATE wx_user_binding
           SET phone_number = :phone,
               erp_user_id = :erpUserId,
               nickname = :nickname,
               avatar_url = :avatarUrl,
               last_login = SYSDATE
         WHERE openid = :openid`,
        {
          openid,
          phone,
          erpUserId: erpUser.USER_ID,
          nickname: nickname || erpUser.USER_NAME,
          avatarUrl: avatarUrl,
        }
      );
    } else {
      // 新建绑定
      await update(
        `INSERT INTO wx_user_binding
           (openid, unionid, phone_number, erp_user_id, nickname, avatar_url, bind_time, last_login, status)
         VALUES
           (:openid, :unionid, :phone, :erpUserId, :nickname, :avatarUrl, SYSDATE, SYSDATE, '1')`,
        {
          openid,
          unionid: unionid || null,
          phone,
          erpUserId: erpUser.USER_ID,
          nickname: nickname || erpUser.USER_NAME,
          avatarUrl: avatarUrl,
        }
      );
    }

    // 6. 生成JWT Token
    const token = generateToken({
      openid,
      phone,
      erpUserId: erpUser.USER_ID,
      role,
      nickname: nickname || erpUser.USER_NAME,
    });

    logger.info(`用户绑定成功: ${phone.substring(0, 3)}****${phone.substring(7)} -> ${erpUser.USER_ID}`);

    return {
      token,
      erpUserId: erpUser.USER_ID,
      nickname: nickname || erpUser.USER_NAME,
      department: erpUser.DEPT_NAME,
      position: erpUser.POSITION,
      role,
    };
  }

  /**
   * 更新最后登录时间
   */
  async updateLastLogin(openid) {
    await update(
      `UPDATE wx_user_binding SET last_login = SYSDATE WHERE openid = :openid`,
      { openid }
    );
  }

  /**
   * 根据ERP用户角色确定审批角色
   * @private
   */
  _determineRole(erpUser) {
    // 根据实际ERP角色字段调整逻辑
    const roleType = (erpUser.ROLE_TYPE || '').toUpperCase();
    if (roleType === 'APPROVER') return 'approver';
    if (roleType === 'REQUESTER') return 'requester';
    return 'both'; // 默认两者皆有
  }
}

module.exports = new UserBindingService();
