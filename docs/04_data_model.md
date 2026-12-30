# 数据模型

> MVP 核心领域模型与表设计草案。实现以 Drizzle schema 为准，本文保持同步更新。

## 通用约定

- 表名单数 snake_case（如 `member`、`fee_order`）。
- 主键统一为 `id`（ULID，字符串，可排序），业务编号单独成列（如 `order_no`、`member_no`）。
- 时间统一 `timestamptz`，应用层按 `Asia/Shanghai` 展示；`created_at` / `updated_at` 每表必备。
- 金额统一以**分**为单位的整数存储，禁止浮点。
- 状态字段使用受控枚举：统一用 `text` + `CHECK` 约束（或 lookup 表），不使用 PostgreSQL 原生 enum，便于新增状态值时保持向后兼容（见 `11_upgrade_compatibility_and_extensibility.md`）；状态流转只允许通过领域服务完成。
- 不物理删除核心业务数据：会员使用状态字段；订单、支付流水永久保留。
- 可扩展表单内容（入会申请、活动报名）使用 JSONB 存快照，同时把高频查询字段提升为独立列。

## 领域关系总览

```text
user (better-auth 管理)
 ├─< member                    会员档案（一人一份，关联唯一 user）
 │    ├─ member_type            会员类型（资费标准）
 │    ├─< fee_order             会费订单
 │    │     └─< payment         支付流水 / 线下核销记录
 │    └─ membership_application 入会申请（审核通过后生成 member）
 ├─< activity_registration      活动报名 ──> activity
 ├─< user_role                 角色授权（RBAC）
 ├─< post                      文章 / 公告（author）
 └─< audit_log                  审计日志（actor）
```

## 认证相关表（better-auth 托管）

`user`、`session`、`account`、`verification` 由 better-auth 按自身 schema 创建与管理，应用不直接改动其结构：

- `user`：身份主体，含唯一邮箱、可选唯一用户名、姓名与头像等基础字段；邮箱用于通知与找回，用户名用于用户名/密码登录。
- `account`：第三方登录绑定（微信、QQ 等 OAuth）与凭证信息。
- `session`：登录会话。

业务表统一通过 `user_id` 引用 `user.id`。不在 `user` 表存放会员业务状态。

## 业务表

### user_role 角色授权

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | text PK | |
| user_id | text FK → user.id | 管理员账号 |
| role | 受控枚举 | `super_admin` / `secretary` / `finance` / `editor` |
| created_by | text FK → user.id | 授权操作人 |
| created_at | timestamptz | |

约束：`(user_id, role)` 唯一；角色权限矩阵见 `05_auth_and_permissions.md`。

### member_type 会员类型

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | text PK | ULID |
| name | text | 普通会员 / 学生会员 / 高级会员 / 单位会员 |
| code | text unique | 稳定标识，用于迁移与表单配置 |
| fee_amount | integer | 会费金额（分） |
| duration_months | integer | 有效期（月） |
| requires_approval | boolean | 是否需秘书处审核 |
| eligibility_note | text | 入会条件说明（章程依据） |
| form_schema | jsonb | 该类型入会申请额外字段定义 |
| is_active | boolean | 是否可申请 |
| sort_order | integer | 展示排序 |

### membership_application 入会申请

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | text PK | |
| user_id | text FK → user.id | 申请人 |
| member_type_id | text FK → member_type.id | |
| form_data | jsonb | 申请表单提交内容快照 |
| status | 受控枚举 | `submitted` / `approved` / `rejected` / `withdrawn` |
| reviewer_id | text FK → user.id | 审核人 |
| reviewed_at | timestamptz | |
| review_comment | text | 驳回原因 / 审核备注 |
| created_at | timestamptz | |

约束：同一 `user_id` 同一 `member_type_id` 同时只允许一条 `submitted` 状态申请。

### member 会员档案

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | text PK | |
| user_id | text unique FK → user.id，可空 | 一个账号对应一份会员档案；批量导入的存量会员在注册账号前为空，可在会员档案页绑定 |
| member_no | text unique | 会员编号，审核通过时分配 |
| member_type_id | text FK → member_type.id | 当前会员类型 |
| name | text | 姓名 |
| organization | text | 工作单位 |
| title | text | 职称 / 职务 |
| research_field | text | 研究方向 |
| email | text | 联系邮箱 |
| phone | text | 联系电话 |
| status | 受控枚举 | `active` / `expired` / `suspended` / `resigned` |
| valid_from | date | 当前有效期起 |
| valid_until | date | 当前有效期止 |
| joined_at | date | 首次入会日期 |
| remark | text | 秘书处备注 |
| created_at / updated_at | timestamptz | |

说明：`valid_from` / `valid_until` 是由已支付订单计算出的现状冗余字段，可由 `fee_order` 重建，便于查询与权限判断。

### fee_order 会费订单

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | text PK | |
| order_no | text unique | 对外展示的订单号（带日期前缀） |
| member_id | text FK → member.id | 可为空：入会申请审核通过但档案尚未生效时的预订单 |
| user_id | text FK → user.id | 缴费人 |
| member_type_id | text FK → member_type.id | 下单时类型快照 |
| purpose | 受控枚举 | `admission`（入会）/ `renewal`（续费）/ `event`（活动，P1） |
| period_start | date | 本单覆盖的有效期起 |
| period_end | date | 本单覆盖的有效期止 |
| amount | integer | 应付金额（分） |
| currency | text | 固定 `CNY` |
| status | 受控枚举 | `pending` / `paid` / `closed` / `cancelled` / `refunded` |
| expires_at | timestamptz | 过期关单时间 |
| paid_at | timestamptz | |
| remark | text | |
| created_by | text FK → user.id | 下单人 / 操作人 |
| created_at / updated_at | timestamptz | |

约束与规则：

- 状态机：`pending → paid`（仅由支付服务或财务核销触发）、`pending → closed`（超时）、`pending → cancelled`（主动取消）、`paid → refunded`（P1）。
- 下单时对 `member_type_id`、金额、期限做快照，后续修改会员类型资费不影响历史订单。
- 未支付订单不改变会员有效期。

### payment 支付流水 / 核销记录

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | text PK | |
| order_id | text FK → fee_order.id | |
| channel | 受控枚举 | `wechat` / `alipay` / `bank_transfer` / `manual` |
| channel_trade_no | text | 渠道交易号；线下核销为人工填写或系统生成 |
| amount | integer | 实收金额（分），必须等于订单金额（退款场景另表） |
| status | 受控枚举 | `created` / `paid` / `failed` / `closed` / `refunded` |
| payer_note | text | 转账人备注、付款户名等 |
| proof_media_id | text FK → media.id | 线下转账凭证附件（可空） |
| raw_payload | jsonb | 渠道回调原文或核销记录，仅供排查与对账 |
| operator_id | text FK → user.id | 线下核销操作人（线上支付为空） |
| paid_at | timestamptz | |
| created_at | timestamptz | |

约束：唯一索引 `(channel, channel_trade_no)` 保证回调幂等；一笔订单最多一条 `paid` 状态的支付成功记录。

### activity 活动

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | text PK | |
| slug | text unique | 对外链接标识 |
| title | text | |
| cover_media_id | text FK → media.id | 封面 |
| summary | text | 列表摘要 |
| content | text | 详情（富文本或 Markdown） |
| mode | 受控枚举 | `offline` / `online` / `hybrid` |
| location | text | 地点或线上链接说明 |
| start_at / end_at | timestamptz | 活动起止 |
| registration_start_at / registration_end_at | timestamptz | 报名起止（空表示不限） |
| capacity | integer | 人数上限，空表示不限 |
| waitlist_enabled | boolean | 满额是否开启候补 |
| member_only | boolean | 是否仅限有效会员报名 |
| form_schema | jsonb | 报名表单字段定义（字段标识、显示名、类型、必填、下拉选项）；旧活动为空时回退默认姓名/电话/单位/备注 |
| fee_amount | integer | 报名费（分），MVP 默认 0，P1 接入订单 |
| status | 受控枚举 | `draft` / `published` / `registration_closed` / `finished` / `cancelled` |
| created_by | text FK → user.id | |
| created_at / updated_at | timestamptz | |

### activity_registration 活动报名

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | text PK | |
| activity_id | text FK → activity.id | |
| user_id | text FK → user.id | 报名账号（P0 要求登录） |
| form_data | jsonb | 按活动 `form_schema` 校验后的报名表单快照 |
| status | 受控枚举 | `confirmed` / `waitlisted` / `cancelled` / `attended` |
| checked_in_at | timestamptz | 签到时间（P1） |
| created_at / updated_at | timestamptz | |

约束：`(activity_id, user_id)` 唯一（取消后可重新报名，用状态而非删行）。

### category 栏目

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | text PK | |
| parent_id | text FK → category.id | 可空，支持二级栏目 |
| name | text | 公告 / 通知 / 学会动态 / 活动资讯等 |
| slug | text unique | 路由与 SEO 用 |
| description | text | |
| sort_order | integer | |
| is_visible | boolean | |

### post 文章 / 公告

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | text PK | |
| category_id | text FK → category.id | |
| title | text | |
| slug | text unique | |
| excerpt | text | 列表摘要 |
| content | text | 正文 |
| cover_media_id | text FK → media.id | |
| status | 受控枚举 | `draft` / `published` / `archived` |
| visibility | 受控枚举 | `public` / `member_only` |
| is_pinned | boolean | 置顶 |
| published_at | timestamptz | |
| author_id | text FK → user.id | |
| seo_title / seo_description | text | 可空，缺省回退标题 / 摘要 |
| view_count | integer | |
| created_at / updated_at | timestamptz | |

### page 单页

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | text PK | |
| slug | text unique | `about`、`charter`、`contact` 等 |
| title | text | |
| content | text | |
| status | 受控枚举 | `draft` / `published` |
| seo_title / seo_description | text | |
| updated_by | text FK → user.id | |
| created_at / updated_at | timestamptz | |

### media 媒体文件

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | text PK | |
| filename | text | 原始文件名 |
| mime_type | text | |
| size | integer | 字节 |
| storage_key | text | 本地卷路径或对象存储 key |
| width / height | integer | 图片可空 |
| uploaded_by | text FK → user.id | |
| created_at | timestamptz | |

### setting 系统设置

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| key | text PK | 如 `org.name`、`org.logo_media_id`、`seo.default_title` |
| value | jsonb | |
| updated_by | text FK → user.id | |
| updated_at | timestamptz | |

敏感配置（支付密钥、SMTP 密码等）不入库，使用环境变量或密钥文件，设置表只存非敏感项。

### audit_log 审计日志

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | text PK | |
| actor_id | text FK → user.id | 操作人，系统任务为空 |
| action | text | 如 `member.approve`、`payment.manual_confirm` |
| target_type | text | 对象类型 |
| target_id | text | 对象 ID |
| diff | jsonb | 变更前后差异（脱敏后） |
| ip | text | |
| created_at | timestamptz | |

仅追加写入，不提供应用层修改 / 删除接口。

## P1 预留表（随 P1 功能实现时定稿）

以下表对应 MVP 的 P1 功能，字段在实现时冻结：

### fee_refund 退费登记

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | text PK | |
| order_id | text FK → fee_order.id | 被退费的订单 |
| payment_id | text FK → payment.id | 对应支付流水 |
| amount | integer | 退款金额（分） |
| reason | text | 退款原因 |
| channel_note | text | 退款去向（原路退回 / 线下）与凭证说明 |
| proof_media_id | text FK → media.id | 凭证附件，可空 |
| operator_id | text FK → user.id | 操作人 |
| refunded_at | timestamptz | |
| created_at | timestamptz | |

### invoice_record 开票登记

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | text PK | |
| order_id | text FK → fee_order.id | |
| title | text | 票据抬头 |
| tax_no | text | 税号（可空，个人抬头） |
| status | 受控枚举 | `not_required` / `pending` / `issued` |
| invoice_no | text | 票据号码，可空 |
| issued_at | timestamptz | |
| remark | text | |
| operator_id | text FK → user.id | |
| created_at / updated_at | timestamptz | |

## 后置模型（占位，不在 MVP 建表）

- `device_token` 未来 App / 小程序的推送设备令牌（platform: ios / android / miniprogram）
- 小程序微信 openid / unionid 绑定关系后续存入 better-auth `account` 或独立身份表

> 已落地、不再属于占位的模型：`branch` 分支机构、`paper_submission` / `paper_review` 征文评审、`election` / `election_candidate` / `election_vote` 换届选举、`notification`（含已读状态）、`two_factor`（TOTP 两步验证），见 `packages/core/src/db/schema.ts`。

## 数据生命周期与合规

- 会员个人资料在退会后保留档案，仅隐藏展示；按组织要求支持匿名化。
- 报名信息随活动归档，活动结束 1 年后可批量清理。
- 备份文件包含个人信息，备份存储权限与保留期限需在组织运维规范中明确。
