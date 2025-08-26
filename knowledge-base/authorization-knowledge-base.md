# Ford China Authorization System Knowledge Base

## 系统概述

Ford中国授权系统是一个复杂的车辆用户授权管理体系，主要包含以下核心组件：

- **VSDN** (Vehicle Security Device Network) - 车辆安全设备网络
- **XAPI** - 外部API网关  
- **MCM** (Message Center Manager) - 消息中心管理器
- **CVAS** (China Vehicle Authorization Service) - 中国车辆授权服务
- **TIMA** - 中国特定的授权管理系统
- **IoT Hub** - 物联网中心
- **SMS Gateway** - 短信网关

## 监控系统

### Authorization Monitor Dashboard
- **Dashboard名称**: CV_Authorization_Monitor_V1.2
- **负责人**: Charles Liang (cliang20)
- **Splunk链接**: https://splunkcn.ford.com.cn:8000/

#### 6个关键监控警报系统:

1. **Alert 1: Authorization主要问题**
   - 监控间隔: 30分钟
   - 监控时间: 7AM-10PM
   - 监控范围: VSDN授权流程中的主要故障

2. **Alert 2: Commands in "Sent" 状态失败**
   - 监控发送状态为"Sent"但未得到正确响应的命令

3. **Alert 3: GetAuthorizationStatus服务**
   - 阈值: 成功率 < 90%
   - 监控授权状态查询服务的可用性

4. **Alert 4: SecondUserAuthorization失败**
   - 阈值: > 5个受影响VIN
   - 监控第二用户授权的大规模失败

5. **Alert 5-6: XAPI APIs监控**
   - vehicle-user-auth API成功率 < 90%
   - auth-status API成功率 < 90%

## 授权流程

### 第一用户授权 (First User Authorization)

#### Dashboard: CV_First User Authorization_TriagePortal

**授权流程步骤:**

1. **InitialAuthorize-XAPI**
   - 1.1.1 XAPI 200 requests: Mobile APP点击激活后的成功请求
   - 1.1.2 XAPI Error requests: 非200响应的错误请求

2. **InitialAuth Process**
   - Final Authorization命令生成和发送到IoT Hub
   - SMS wakeup机制触发
   - 状态码检查：StatusCode != 200时需要查看详细错误

3. **TCU Command处理**
   - IoT Hub的"Packet PUBCOMP received"表示TCU成功获取命令
   - Command Response状态：sent/in progress/failure response/success response

4. **AuthStatusChange Command**
   - 用户在IVI上点击Allowed/Denied后触发
   - VSDN根据后台状态决定是否生成AuthStatusChange命令

5. **消息和SMS处理**
   - VSDN发送Message到MCM
   - MCM接收并处理消息
   - SMS发送和结果确认

6. **状态查询**
   - XAPI GetAuthorizationStatus API调用
   - VSDN返回最终授权状态

**常见错误处理:**
- "User information was incomplete": 导致FinalAuthorization命令payload中newOwnerUserId的elementValue为空
- 通过DataExplorer查询FinalAuthorization Command的payload详情

### 第二用户授权 (Second User Authorization)

#### Dashboard: CV_Second User Authorization_TriagePortal

**授权流程步骤:**

1. **Step 1: Second user auth-XAPI**
   - Mobile APP点击去激活后XAPI返回
   - Initial Auth request返回status 311表示已有用户授权过

2. **Step 2: Access request-XAPI** 
   - 用户在Mobile APP点击申请授权
   - XAPI处理访问请求

3. **Step 3: VSDN处理Access Request**
   - VSDN处理后向MCM发送Message
   - 每个已注册用户会产生对应的消息记录

4. **Step 3.1: MCM接收Message**
   - MCM接收VSDN发送的消息
   - 点击traceid可查看MCM日志详情

5. **Step 4: XAPI获取MCM Message**
   - XAPI从MCM获取消息通知

6. **Step 5: Approval request-XAPI**
   - 已授权用户在Mobile APP点击同意或拒绝
   - 可查看All traces找到approval请求
   - 时间间隔不确定，需要手动匹配

7. **Step 6: VSDN发送Approval Message**
   - 向请求授权用户和同意授权用户分别发送消息

8. **Step 6.1: MCM接收Approval Message**
   - MCM处理approval相关消息

9. **Step 7: Auth status change event**
   - VSDN发送授权状态变更事件到service bus

10. **Step 8: CVAS处理**
    - VSDN发送auth event给CVAS
    - CVAS接收并处理授权事件
    - 需要通过时间戳手动匹配VSDN与CVAS的日志

**重要注意事项:**
- VSDN与CVAS的log traceid不关联，需要按时间戳手动匹配
- 已授权用户的响应时间间隔不确定
- 可通过CVAS triage portal查看更详细的CVAS处理日志

## CVAS系统详情

### API接口

1. **获取授权状态 API**
   ```
   GET /v2/getAuthorizationStatus/{vin}
   ```
   - 功能: 根据VIN和GUID获取授权状态
   - 消费者: XAPI, VCPS, SSP等

2. **获取授权用户 API**
   ```  
   GET /v2/getAuthorizedUsersByVin/{Vin}
   ```
   - 功能: 根据VIN获取所有授权用户
   - 消费者: Vehicle Profile Rules Processor, SSP等

3. **获取状态和事件详情 API**
   ```
   GET /v1/getStatusWithEventDetails/{Vin}
   ```
   - 功能: 获取授权状态和最后事件详情
   - 消费者: DataExplorer, CVBOP等

### 缓存机制

#### CV Feature缓存逻辑
- **缓存类型**: 永久制缓存，与APP版本绑定
- **失败处理**: 调用失败时显示"车辆互联功能信息加载失败"
- **强制刷新场景**:
  - APP启动版本不一致
  - 切车/加车到新车辆  
  - 下拉刷新
  - 长按昵称刷新
  - 编辑卡片/按钮
  - APP激活状态变更

#### Vehicle Info缓存逻辑  
- **缓存类型**: 15天有效期，与APP版本绑定
- **失败处理**: 调用失败时显示"车辆基础信息加载失败"
- **强制刷新场景**:
  - 进入预约充电页面
  - 点击充电位置列表项
  - 联系经销商功能调用
  - 缓存超过15天有效期
  - 访问VHA Alert详情
  - 获取延长质保详情
  - 切车/加车
  - Master reset提示
  - non-CV车辆

#### XAPI Vehicle Info逻辑
- **主数据缓存**: 180小时(7.5天)
- **数据源判断**: VIN前三位LJW/LXW优先调用TIMA，否则调用MSL
- **补偿机制**: VP返回VINLookupWindowSticker=false时触发数据补偿

## 故障排查指南

### 常见问题场景

#### Second Auth显示"另一个auth正在进行中"
**可能原因:**
1. 多个第二用户并发申请授权
2. 已授权用户的Approval Request未完成  
3. Status 311状态未正确清理
4. MCM Message处理延迟
5. Approval过程时间间隔过长
6. VSDN与CVAS状态不同步

**排查方法:**
1. 检查Second User Authorization TriagePortal所有Step状态
2. 查看Step 5的All traces是否有未完成的approval
3. 验证已授权用户Mobile APP中的通知状态
4. 检查Step 6的Approval Message发送状态
5. 分析并发授权的时间窗口

#### CVAS GetAuthStatus失败
**影响范围:**
- CC Feature: 使用默认设置，用户特定功能不可用
- LBS Token Exchange: 显示"无法获取地址信息"，地图不显示车辆位置  
- CV Feature: 远程控制、RCC、侧窗状态、车辆定位器不可用

**APP缓存兜底机制:**
- 强制刷新失败时会使用有效缓存
- 普通加载失败会报系统异常
- 缓存与APP版本不匹配时会清空缓存

### 监控工具

#### Splunk Dashboards
- **Authorization Monitor**: CV_Authorization_Monitor_V1.2
- **First Auth Triage**: CV_First User Authorization_TriagePortal  
- **Second Auth Triage**: CV_Second User Authorization_TriagePortal
- **CVAS Monitor**: CV_CVAS_Monitor_V2
- **CVAS Triage**: CV_CVAS_TriagePortal_V2.0

#### DataExplorer查询
- URL: https://www.dataexplorer.ec.ford.com.cn/
- 用于查询FinalAuthorization Command payload详情
- Command & Control Data分析

#### API调试
- CVAS API示例: https://cn.api.mps.ford.com.cn/api/vinauthorizationutility/v2/getAuthorizationStatus/{VIN}
- API Viewer: https://api-viewer.apiplatform.ford.com/viewer?apiId=35

## 联系信息

**主要负责人**: Charles Liang (cliang20)  
**CVAS Application ID**: E1235619-EEF8-4E8F-8A3D-D521F9AFC879
**EAMS查询**: https://www.eams.ford.com/apm/viewApplication.faces

## 附录：错误代码对照

### HTTP状态码
- **200**: 成功
- **311**: 已有用户授权过 (Second Auth特有)
- **401**: 未授权
- **404**: 资源未找到  
- **500**: 内部服务器错误
- **581**: 特定业务错误

### Command状态
- **Sent**: 命令已发送，等待响应
- **In Progress**: 命令处理中
- **Success Response**: 命令执行成功
- **Failure Response**: 命令执行失败

### 授权状态
- **Pending**: 等待处理
- **InitAuthStarted**: 初始授权已开始
- **Authed**: 已授权
- **Denied**: 已拒绝
