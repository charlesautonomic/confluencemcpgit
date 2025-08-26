# Authorization Knowledge Q&A System

基于Ford China Authorization系统文档构建的智能问答系统。

## 功能特性

- 📚 完整的授权系统知识库
- 🔍 智能问答和故障排查
- 📊 监控指标和Dashboard指导  
- 🛠️ 详细的操作流程说明
- 🔗 相关工具和链接集成

## 知识覆盖范围

### 核心系统
- VSDN (Vehicle Security Device Network)
- XAPI (外部API网关)
- MCM (Message Center Manager)  
- CVAS (China Vehicle Authorization Service)
- TIMA (中国特定授权管理)
- IoT Hub & SMS Gateway

### 监控系统
- Authorization Monitor (6个关键警报)
- First/Second User Auth Triage Portals
- CVAS Monitor & Triage Portal
- Splunk Dashboard操作指南

### 授权流程
- 第一用户授权 (10个详细步骤)
- 第二用户授权 (8个详细步骤)  
- APP缓存机制 (CV Feature & Vehicle Info)
- 错误处理和故障排查

## 支持的问答类型

### 🔧 故障排查
- "第二授权显示另一个auth正在进行中的原因？"
- "CVAS GetAuthStatus失败影响哪些功能？"
- "InitialAuthorize返回311状态码什么意思？"
- "SMS wakeup失败如何排查？"

### 📋 流程指导  
- "第二用户授权完整流程是什么？"
- "如何查看FinalAuthorization Command的payload？"
- "MCM Message处理失败如何排查？"
- "VSDN与CVAS状态不同步怎么处理？"

### 📊 监控运维
- "Authorization Monitor有哪些关键警报？"
- "如何使用Triage Portal排查授权问题？"  
- "CVAS API的消费者有哪些？"
- "APP缓存机制是如何工作的？"

### 🛠️ 工具使用
- "如何使用DataExplorer查询Command详情？"
- "Splunk Dashboard如何访问？"
- "API调试工具有哪些？"

## 快速开始

### 示例问答

**Q: 用户反映第二授权时显示"有另一个授权正在进行"，可能是什么原因？**

**A: 根据Second User Authorization文档，可能的原因包括：**

1. **并发授权冲突** - 多个第二用户同时申请同一VIN的授权
2. **Approval Request未完成** - 已授权用户的响应(同意/拒绝)仍在处理中
3. **状态码311未清理** - 前一次授权的状态311未正确清除
4. **MCM处理延迟** - Step 3.1或Step 4的消息处理出现延迟
5. **时间间隔问题** - 已授权用户长时间未响应，系统仍认为授权活跃

**排查建议：**
- 使用CV_Second User Authorization_TriagePortal输入VIN查看所有Step状态
- 检查Step 5的All traces是否有未完成的approval请求  
- 确认Step 6的Approval Message发送状态
- 分析授权请求的时间窗口，避免并发冲突

---

**Q: APP显示"车辆互联功能信息加载失败"是什么原因？**

**A: 这是CV Feature API调用失败的表现，根据CVAS系统文档：**

**影响功能：** 远程控制、RCC、侧窗状态、车辆定位器等功能不可用

**可能原因：**
1. CVAS API响应超时或返回非200状态
2. 网络连接问题导致API调用失败
3. CVAS服务端异常

**APP缓存兜底机制：**
- CV Feature使用永久制缓存，失败时会尝试使用缓存数据
- 如果无有效缓存，显示加载失败提示
- 用户可通过下拉刷新重新尝试获取数据

**排查方法：**
- 检查CV_CVAS_Monitor_V2 Dashboard
- 查看CVAS API成功率是否低于90% (Alert 5-6)
- 使用CVAS Triage Portal分析具体失败原因

## 数据来源

本知识库基于以下Ford Confluence文档构建：

- Authorization Monitor (页面ID: 607113742)
- Second auth triage portal (页面ID: 607110049)  
- Authorization triage portal (页面ID: 607053601)
- CVAS系统文档 (页面ID: 607109127)

## 更新维护

知识库会根据Confluence文档更新自动同步，确保信息的时效性和准确性。

---

*最后更新: 2025年8月26日*
*负责人: Charles Liang (cliang20)*
