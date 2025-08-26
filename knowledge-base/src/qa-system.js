const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const bodyParser = require('body-parser');
const winston = require('winston');
const NodeCache = require('node-cache');
const Fuse = require('fuse.js');
const MarkdownIt = require('markdown-it');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

class AuthorizationQASystem {
    constructor() {
        this.app = express();
        this.port = process.env.PORT || 3000;
        this.cache = new NodeCache({ stdTTL: 600 }); // 10分钟缓存
        this.md = new MarkdownIt();
        
        // 设置日志
        this.logger = winston.createLogger({
            level: 'info',
            format: winston.format.combine(
                winston.format.timestamp(),
                winston.format.json()
            ),
            transports: [
                new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
                new winston.transports.File({ filename: 'logs/combined.log' }),
                new winston.transports.Console({
                    format: winston.format.simple()
                })
            ]
        });

        this.initializeMiddleware();
        this.loadKnowledgeBase();
        this.setupRoutes();
    }

    initializeMiddleware() {
        // 配置Helmet以允许内联脚本和事件处理器
        this.app.use(helmet({
            contentSecurityPolicy: {
                directives: {
                    defaultSrc: ["'self'"],
                    scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-hashes'"],
                    scriptSrcAttr: ["'unsafe-inline'"],
                    styleSrc: ["'self'", "'unsafe-inline'"],
                    imgSrc: ["'self'", "data:", "https:"],
                },
            },
        }));
        this.app.use(compression());
        
        // 更详细的CORS配置
        this.app.use(cors({
            origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
            credentials: true
        }));
        
        this.app.use(bodyParser.json({ limit: '10mb' }));
        this.app.use(bodyParser.urlencoded({ extended: true }));
        
        // 请求日志中间件
        this.app.use((req, res, next) => {
            this.logger.info(`${req.method} ${req.path}`, { 
                ip: req.ip, 
                userAgent: req.get('User-Agent'),
                body: req.method === 'POST' ? req.body : undefined
            });
            next();
        });
        
        // 静态文件服务
        this.app.use('/static', express.static('public'));
        this.app.use(express.static('public'));
    }

    loadKnowledgeBase() {
        try {
            const knowledgeBasePath = path.join(__dirname, '../authorization-knowledge-base.md');
            const knowledgeBaseContent = fs.readFileSync(knowledgeBasePath, 'utf8');
            
            // 解析知识库内容
            this.knowledgeBase = this.parseKnowledgeBase(knowledgeBaseContent);
            
            // 设置模糊搜索
            this.setupFuzzySearch();
            
            this.logger.info('Knowledge base loaded successfully');
        } catch (error) {
            this.logger.error('Failed to load knowledge base:', error);
            this.knowledgeBase = {};
        }
    }

    parseKnowledgeBase(content) {
        const sections = {};
        const lines = content.split('\n');
        let currentSection = '';
        let currentContent = [];

        for (const line of lines) {
            if (line.startsWith('##')) {
                if (currentSection && currentContent.length > 0) {
                    sections[currentSection] = currentContent.join('\n');
                }
                currentSection = line.replace(/^##\s*/, '').trim();
                currentContent = [];
            } else if (line.startsWith('#')) {
                if (currentSection && currentContent.length > 0) {
                    sections[currentSection] = currentContent.join('\n');
                }
                currentSection = line.replace(/^#\s*/, '').trim();
                currentContent = [];
            } else {
                currentContent.push(line);
            }
        }

        if (currentSection && currentContent.length > 0) {
            sections[currentSection] = currentContent.join('\n');
        }

        return sections;
    }

    setupFuzzySearch() {
        // 创建搜索数据
        this.searchData = Object.entries(this.knowledgeBase).map(([title, content]) => ({
            title,
            content,
            searchText: `${title} ${content}`.toLowerCase()
        }));

        // 配置Fuse.js
        const fuseOptions = {
            keys: ['title', 'content', 'searchText'],
            threshold: 0.6, // 降低阈值，允许更宽松的匹配 (0.6 = 40%相似度)
            distance: 1000,
            minMatchCharLength: 2,
            includeScore: true,
            ignoreLocation: true // 忽略匹配位置，提高命中率
        };

        this.fuse = new Fuse(this.searchData, fuseOptions);
    }

    setupRoutes() {
        // 健康检查
        this.app.get('/health', (req, res) => {
            res.json({ 
                status: 'healthy', 
                timestamp: new Date().toISOString(),
                knowledgeBaseSections: Object.keys(this.knowledgeBase).length 
            });
        });

        // 主页 - 提供HTML界面
        this.app.get('/', (req, res) => {
            res.sendFile(path.join(__dirname, '../public/index.html'));
        });

        // API信息页面
        this.app.get('/api', (req, res) => {
            res.json({
                name: 'Ford Authorization Q&A System',
                version: '1.0.0',
                description: 'Ford China Authorization System Knowledge Base Q&A System',
                endpoints: {
                    '/ask': 'POST - Ask a question',
                    '/search': 'GET - Search knowledge base',
                    '/knowledge': 'GET - Get all knowledge sections',
                    '/health': 'GET - Health check'
                }
            });
        });

        // 问答接口
        this.app.post('/ask', async (req, res) => {
            try {
                const { question, context } = req.body;
                
                if (!question) {
                    return res.status(400).json({ error: 'Question is required' });
                }

                // 检查缓存
                const cacheKey = `qa:${question}`;
                const cachedAnswer = this.cache.get(cacheKey);
                
                if (cachedAnswer) {
                    this.logger.info(`Cache hit for question: ${question}`);
                    return res.json({ 
                        question, 
                        answer: cachedAnswer, 
                        source: 'cache',
                        timestamp: new Date().toISOString()
                    });
                }

                // 搜索相关知识
                const relevantKnowledge = this.searchRelevantKnowledge(question);
                
                // 生成答案
                const answer = this.generateAnswer(question, relevantKnowledge, context);
                
                // 缓存答案
                this.cache.set(cacheKey, answer);

                this.logger.info(`Question answered: ${question}`);
                
                res.json({
                    question,
                    answer,
                    relevantSections: relevantKnowledge.map(k => k.title),
                    source: 'generated',
                    timestamp: new Date().toISOString()
                });

            } catch (error) {
                this.logger.error('Error in /ask endpoint:', error);
                res.status(500).json({ error: 'Internal server error' });
            }
        });

        // 搜索接口
        this.app.get('/search', (req, res) => {
            try {
                const { q: query, limit = 10 } = req.query;
                
                if (!query) {
                    return res.status(400).json({ error: 'Query parameter "q" is required' });
                }

                const results = this.fuse.search(query, { limit: parseInt(limit) });
                
                res.json({
                    query,
                    results: results.map(result => ({
                        title: result.item.title,
                        content: result.item.content.substring(0, 500) + '...',
                        score: result.score
                    })),
                    timestamp: new Date().toISOString()
                });

            } catch (error) {
                this.logger.error('Error in /search endpoint:', error);
                res.status(500).json({ error: 'Internal server error' });
            }
        });

        // 获取知识库
        this.app.get('/knowledge', (req, res) => {
            try {
                const { section } = req.query;
                
                if (section) {
                    if (this.knowledgeBase[section]) {
                        res.json({
                            section,
                            content: this.knowledgeBase[section],
                            markdown: true
                        });
                    } else {
                        res.status(404).json({ error: 'Section not found' });
                    }
                } else {
                    res.json({
                        sections: Object.keys(this.knowledgeBase),
                        totalSections: Object.keys(this.knowledgeBase).length
                    });
                }
            } catch (error) {
                this.logger.error('Error in /knowledge endpoint:', error);
                res.status(500).json({ error: 'Internal server error' });
            }
        });

        // 错误处理
        this.app.use((err, req, res, next) => {
            this.logger.error('Unhandled error:', err);
            res.status(500).json({ error: 'Something went wrong!' });
        });
    }

    searchRelevantKnowledge(question) {
        const questionLower = question.toLowerCase();
        
        // 对于定义类型问题，优化搜索策略
        if (questionLower.includes('是什么') || questionLower.includes('什么是') || 
            questionLower.includes('作用') || questionLower.includes('功能')) {
            
            // 提取关键词
            let keyword = questionLower
                .replace(/是什么.*?/, '')
                .replace(/什么是/, '')
                .replace(/的作用.*?/, '')
                .replace(/作用.*?/, '')
                .replace(/功能.*?/, '')
                .replace(/[？?]/, '')
                .trim();
                
            // 先在搜索数据中查找包含精确定义的内容
            const definitionResults = this.searchData.filter(item => {
                const content = item.content;
                const lines = content.split('\n');
                
                // 查找术语定义列表
                const hasDefinition = lines.some(line => {
                    const lineLower = line.toLowerCase();
                    return (
                        (lineLower.includes(`**${keyword}**`) || 
                         lineLower.includes(`- **${keyword}**`) ||
                         lineLower.includes(`* **${keyword}**`)) &&
                        (line.includes('(') && line.includes(')') || 
                         (line.includes('-') && !lineLower.includes('step') && 
                          !lineLower.includes('显示') && !lineLower.includes('另一个')))
                    );
                });
                
                return hasDefinition;
            });
            
            // 如果找到定义，优先返回定义相关内容
            if (definitionResults.length > 0) {
                return definitionResults.map(item => ({
                    title: item.title,
                    content: item.content,
                    score: 0.1 // 给定义结果更高优先级 (更低分数)
                }));
            }
        }
        
        // 使用标准Fuse搜索
        const results = this.fuse.search(question, { limit: 5 });
        return results.map(result => ({
            title: result.item.title,
            content: result.item.content,
            score: result.score
        }));
    }

    generateAnswer(question, relevantKnowledge, context) {
        // 基于关键词的简单匹配和回答生成
        const questionLower = question.toLowerCase();
        
        // 授权冲突问题
        if (questionLower.includes('另一个auth') || questionLower.includes('正在进行')) {
            return this.getSecondAuthConflictAnswer();
        }
        
        // 第二用户授权问题 - 优先于定义问题处理
        if (questionLower.includes('第二') && questionLower.includes('授权')) {
            return this.getSecondAuthAnswer();
        }
        
        // 第一用户授权问题 - 优先于定义问题处理  
        if (questionLower.includes('第一') && questionLower.includes('授权')) {
            return this.getFirstAuthAnswer();
        }
        
        // "是什么"、"作用"、"功能"类型的定义问题
        if (questionLower.includes('是什么') || questionLower.includes('什么是') || 
            questionLower.includes('作用') || questionLower.includes('功能')) {
            return this.getDefinitionAnswer(question, relevantKnowledge);
        }
        
        // CVAS相关问题
        if (questionLower.includes('cvas') || questionLower.includes('互联功能')) {
            return this.getCVASAnswer(questionLower);
        }
        
        // 监控相关问题
        if (questionLower.includes('监控') || questionLower.includes('alert') || 
            questionLower.includes('monitor') || questionLower.includes('警报')) {
            return this.getMonitoringAnswer();
        }
        
        // Triage Portal使用和排查问题
        if ((questionLower.includes('triage') && questionLower.includes('portal')) ||
            (questionLower.includes('排查') && questionLower.includes('授权')) ||
            questionLower.includes('如何使用triage') ||
            (questionLower.includes('triage') && (questionLower.includes('使用') || questionLower.includes('如何')))) {
            return this.getTriagePortalAnswer();
        }
        
        // 缓存相关问题
        if (questionLower.includes('缓存') || questionLower.includes('cache')) {
            return this.getCacheAnswer();
        }

        // 默认基于相关知识生成答案
        if (relevantKnowledge.length > 0) {
            const topResult = relevantKnowledge[0];
            return `根据${topResult.title}的相关信息：\n\n${topResult.content.substring(0, 1000)}...`;
        }

        return '抱歉，我无法找到相关的信息来回答您的问题。请尝试重新表述问题或查看完整的知识库文档。';
    }

    getSecondAuthConflictAnswer() {
        return `根据Second User Authorization文档，当显示"有另一个授权正在进行中"时，可能的原因包括：

**主要原因：**
1. **并发授权冲突** - 多个第二用户同时申请同一VIN的授权
2. **Approval Request未完成** - 已授权用户的响应(同意/拒绝)仍在处理中  
3. **状态码311未清理** - 前一次授权的status 311状态未正确清除
4. **MCM处理延迟** - Step 3.1或Step 4的消息处理出现延迟
5. **时间间隔问题** - 已授权用户长时间未响应，系统仍认为授权流程活跃

**排查建议：**
• 使用CV_Second User Authorization_TriagePortal输入VIN查看所有Step状态
• 检查Step 5的All traces是否有未完成的approval请求
• 确认Step 6的Approval Message发送状态  
• 分析授权请求的时间窗口，避免并发冲突
• 检查VSDN与CVAS状态是否同步

**解决方案：**
等待当前Second User Authorization流程超时或手动清理VSDN中未完成的第二用户授权状态记录。`;
    }

    getCVASAnswer(questionLower) {
        if (questionLower.includes('失败') || questionLower.includes('错误')) {
            return `CVAS GetAuthStatus失败会产生以下影响：

**功能影响：**
• **CC Feature**: 使用默认设置，用户特定功能无法显示
• **LBS Token Exchange**: 显示"无法获取地址信息"，地图不显示车辆位置
• **CV Feature**: 远程控制、RCC、侧窗状态、车辆定位器等功能不可用

**APP表现：**
• 显示"车辆互联功能信息加载失败，如需帮助请联系福特大使"
• 可能出现"系统异常"提示
• 车辆页面可能显示空白

**缓存兜底机制：**
• APP会尝试使用有效缓存来兜底
• CV Feature使用永久制缓存
• Vehicle Info使用15天有效期缓存

**排查工具：**
• CV_CVAS_Monitor_V2 Dashboard
• CV_CVAS_TriagePortal_V2.0  
• 检查CVAS API成功率是否低于90%`;
        }
        
        return `CVAS (China Vehicle Authorization Service) 是福特中国车辆授权服务系统：

**主要API接口：**
1. \`/v2/getAuthorizationStatus/{vin}\` - 获取授权状态
2. \`/v2/getAuthorizedUsersByVin/{Vin}\` - 获取授权用户列表  
3. \`/v1/getStatusWithEventDetails/{Vin}\` - 获取状态和事件详情

**Application ID**: E1235619-EEF8-4E8F-8A3D-D521F9AFC879

**监控Dashboard：**
• CV_CVAS_Monitor_V2: 实时监控
• CV_CVAS_TriagePortal_V2.0: 故障排查`;
    }

    getSecondAuthAnswer() {
        return `第二用户授权 (Second User Authorization) 完整流程：

**Step 1: Second user auth-XAPI**
• Mobile APP点击去激活，XAPI处理请求
• Status 311表示已有用户授权过

**Step 2: Access request-XAPI**  
• 用户在APP点击申请授权
• XAPI处理访问请求并转发给VSDN

**Step 3: VSDN处理Access Request**
• VSDN处理请求并向MCM发送Message
• 每个已注册用户会产生对应消息记录

**Step 4-5: 消息传递和Approval**
• XAPI从MCM获取消息
• 已授权用户在APP点击同意/拒绝

**Step 6-7: 状态更新**
• VSDN发送Approval Message
• 发送授权状态变更事件到service bus

**Step 8: CVAS处理**
• VSDN发送auth event给CVAS
• CVAS处理并更新授权状态

**关键注意事项：**
• VSDN与CVAS的traceid不关联，需时间戳匹配
• 已授权用户响应时间间隔不确定`;
    }

    getFirstAuthAnswer() {
        return `第一用户授权 (First User Authorization) 流程：

**1. InitialAuthorize-XAPI**
• 成功请求(200)和错误请求处理
• Mobile APP点击激活后的响应

**2. InitialAuth Process** 
• FinalAuthorization命令生成
• **SMS wakeup机制触发** - 激活车辆TCU准备接收命令
• IoT Hub命令发送

**3. TCU Command处理**
• 检查"Packet PUBCOMP received"确认TCU获取命令
• 监控Command Response状态：sent/in progress/failure/success

**4. 用户操作处理**
• 用户在IVI上点击Allowed/Denied
• 触发AuthStatusChange命令

**5. 消息和SMS通知流程**
• **命令发送阶段**：
  - VSDN生成FinalAuthorization命令
  - **SMS Gateway发送唤醒短信**到车辆SIM卡
  - SMS状态确认：发送成功/失败状态返回
  - TCU被唤醒后从IoT Hub拉取命令
• **结果通知阶段**：
  - VSDN发送Message到MCM系统
  - MCM处理消息并生成通知
  - **SMS结果确认**：向用户发送授权结果短信

**6. 状态查询**
• XAPI GetAuthorizationStatus API调用
• VSDN返回最终授权状态

**SMS在命令发送中的关键作用：**
• **Wake-up SMS**: 激活处于休眠状态的TCU
• **状态确认**: 确保SMS成功发送到车辆
• **结果通知**: 向用户确认授权操作结果

**常见错误：**
• "User information was incomplete": newOwnerUserId为空
• SMS发送失败会导致TCU无法及时接收命令
• 可通过DataExplorer查询Command payload详情

**排查工具：**
• **First Auth Triage Portal**: https://splunkcn.ford.com.cn:8000/en-US/app/search/CV_First%20User%20Authorization_TriagePortal
• **DataExplorer**: https://www.dataexplorer.ec.ford.com.cn/`;
    }

    getMonitoringAnswer() {
        return `Authorization监控系统包含6个关键警报：

**Alert 1: Authorization主要问题**
• 监控间隔: 30分钟  
• 监控时间: 7AM-10PM
• 监控VSDN授权流程主要故障

**Alert 2: Commands "Sent"状态失败**
• 监控发送状态为"Sent"但无响应的命令

**Alert 3: GetAuthorizationStatus服务**
• 阈值: 成功率 < 90%
• 监控授权状态查询服务可用性

**Alert 4: SecondUserAuthorization失败**  
• 阈值: > 5个受影响VIN
• 监控第二用户授权大规模失败

**Alert 5-6: XAPI APIs监控**
• vehicle-user-auth API成功率 < 90%
• auth-status API成功率 < 90%

**完整Dashboard链接：**
• **主监控**: https://splunkcn.ford.com.cn:8000/en-US/app/search/CV_Authorization_Monitor_V1.2
• **First Auth Triage**: https://splunkcn.ford.com.cn:8000/en-US/app/search/CV_First%20User%20Authorization_TriagePortal
• **Second Auth Triage**: https://splunkcn.ford.com.cn:8000/en-US/app/search/CV_Second%20User%20Authorization_TriagePortal
• **CVAS监控**: https://splunkcn.ford.com.cn:8000/en-US/app/search/CV_CVAS_Monitor_V2
• **CVAS Triage**: https://splunkcn.ford.com.cn:8000/en-US/app/search/CV_CVAS_TriagePortal_V2.0

**其他工具链接：**
• **DataExplorer**: https://www.dataexplorer.ec.ford.com.cn/
• **Splunk基础**: https://splunkcn.ford.com.cn:8000/

**负责人**: Charles Liang (cliang20)`;
    }

    getCacheAnswer() {
        return `APP缓存机制详解：

**CV Feature缓存:**
• **类型**: 永久制缓存，与APP版本绑定
• **失败处理**: 显示"车辆互联功能信息加载失败"
• **强制刷新场景**: APP启动版本不一致、切车、下拉刷新、编辑卡片等

**Vehicle Info缓存:**
• **类型**: 15天有效期，与APP版本绑定  
• **失败处理**: 显示"车辆基础信息加载失败"
• **强制刷新场景**: 预约充电、充电位置选择、联系经销商等

**XAPI Vehicle Info逻辑:**
• **缓存时间**: 180小时(7.5天)
• **数据源**: VIN前三位LJW/LXW优先TIMA，否则MSL
• **补偿机制**: VINLookupWindowSticker=false时触发数据补偿

**缓存策略:**
• **load cache only**: 仅使用缓存，不请求网络
• **load no cache**: 忽略缓存，强制网络请求
• **兜底机制**: 网络请求失败时使用有效缓存`;
    }

    getTriagePortalAnswer() {
        return `如何使用Triage Portal排查授权问题：

**📖 Wiki文档链接:**
• **Triage Portal使用指南**: https://ford.atlassian.net/wiki/spaces/FORDCN/pages/Authorization+Triage+Portal+Usage+Guide

**🔧 Triage Portal工具链接:**

**1. First User Authorization Triage**
• **链接**: https://splunkcn.ford.com.cn:8000/en-US/app/search/CV_First%20User%20Authorization_TriagePortal
• **用途**: 排查第一用户授权问题
• **输入**: VIN号
• **查看内容**: InitialAuthorize-XAPI状态、FinalAuthorization命令、TCU响应、SMS状态

**2. Second User Authorization Triage**  
• **链接**: https://splunkcn.ford.com.cn:8000/en-US/app/search/CV_Second%20User%20Authorization_TriagePortal
• **用途**: 排查第二用户授权问题
• **输入**: VIN号
• **查看内容**: 所有Step状态、Approval Request、消息流转

**3. CVAS Triage Portal**
• **链接**: https://splunkcn.ford.com.cn:8000/en-US/app/search/CV_CVAS_TriagePortal_V2.0
• **用途**: 排查CVAS授权状态查询问题
• **查看内容**: GetAuthorizationStatus API调用日志、成功率统计

**🔍 排查步骤:**

**Step 1: 确定问题类型**
• 第一用户授权问题 → 使用First Auth Triage
• 第二用户授权问题 → 使用Second Auth Triage  
• 授权状态查询问题 → 使用CVAS Triage

**Step 2: 输入VIN进行查询**
• 在相应的Triage Portal中输入问题VIN
• 查看时间范围内的所有相关日志

**Step 3: 分析关键步骤状态**
• **First Auth**: 检查XAPI请求→命令生成→SMS发送→TCU响应→状态变更
• **Second Auth**: 检查各Step状态→Approval流程→消息处理→最终状态
• **CVAS**: 检查API调用成功率→错误代码→响应时间

**Step 4: 定位故障点**
• 根据失败的步骤确定问题根因
• 查看详细的错误日志和状态码
• 分析时间序列找出异常

**💡 常用排查场景:**

**"另一个auth正在进行中"**
1. 使用Second Auth Triage输入VIN
2. 查看Step 5的All traces
3. 检查未完成的approval请求
4. 确认Step 6的Approval Message状态

**"车辆互联功能信息加载失败"**  
1. 使用CVAS Triage输入VIN
2. 检查GetAuthorizationStatus API成功率
3. 查看具体的错误响应代码
4. 分析CVAS处理日志

**SMS唤醒失败**
1. 使用First Auth Triage输入VIN  
2. 查看SMS Gateway发送状态
3. 检查TCU的PUBCOMP确认
4. 分析命令传输时间线`;
    }

    getDefinitionAnswer(question, relevantKnowledge) {
        const questionLower = question.toLowerCase();
        
        // 提取问题中的关键词 (去除"是什么"、"的作用"等词汇)
        let keyword = questionLower
            .replace(/是什么.*?/, '')
            .replace(/什么是/, '')
            .replace(/的作用.*?/, '')
            .replace(/作用.*?/, '')
            .replace(/功能.*?/, '')
            .replace(/[？?]/, '')
            .trim();
        
        // 如果有相关知识，优先查找定义
        if (relevantKnowledge.length > 0) {
            
            // 首先查找明确的定义格式 - 在所有结果中查找
            for (const result of relevantKnowledge) {
                const content = result.content;
                const lines = content.split('\n');
                
                // 查找明确的定义行 - 通常在文档开头的术语列表中
                const exactDefinitionLines = lines.filter(line => {
                    const lineLower = line.toLowerCase();
                    return (
                        // 精确匹配关键词并包含定义格式
                        lineLower.includes(`**${keyword}**`) ||
                        lineLower.includes(`- **${keyword}**`) ||
                        lineLower.includes(`* **${keyword}**`)
                    ) && (
                        line.includes('(') && line.includes(')') || // 括号解释
                        line.includes('-') && line.split('-').length > 1 // 破折号解释
                    );
                });
                
                if (exactDefinitionLines.length > 0) {
                    // 找到精确定义
                    const definition = exactDefinitionLines[0].replace(/^[-*]\s*/, '').trim();
                    
                    // 查找相关功能描述
                    const functionLines = lines.filter(line => {
                        const lineLower = line.toLowerCase();
                        return lineLower.includes(keyword) && 
                               (lineLower.includes('功能') || 
                                lineLower.includes('作用') || 
                                lineLower.includes('处理') ||
                                lineLower.includes('管理') ||
                                lineLower.includes('接收') ||
                                lineLower.includes('发送')) &&
                               !lineLower.includes('step') && // 排除步骤
                               !lineLower.includes('错误') && // 排除错误处理
                               line.length < 150; // 避免过长描述
                    }).slice(0, 3);
                    
                    let response = `**${keyword.toUpperCase()}的定义：**\n\n${definition}`;
                    
                    if (functionLines.length > 0) {
                        response += `\n\n**主要功能：**\n${functionLines.join('\n')}`;
                    }
                    
                    return response;
                }
            }
            
            // 如果没找到明确定义，查找包含关键词的描述性内容
            for (const result of relevantKnowledge) {
                const content = result.content;
                const lines = content.split('\n');
                
                // 查找功能或作用描述行
                const functionalLines = lines.filter(line => {
                    const lineLower = line.toLowerCase();
                    return lineLower.includes(keyword) && 
                           (lineLower.includes('作用') ||
                            lineLower.includes('功能') ||
                            lineLower.includes('负责') ||
                            lineLower.includes('管理') ||
                            lineLower.includes('处理')) &&
                           !lineLower.includes('step') && // 排除步骤描述
                           !lineLower.includes('错误') && // 排除错误处理
                           !lineLower.includes('问题') && // 排除问题描述
                           line.length < 200;
                });
                
                if (functionalLines.length > 0) {
                    return `**关于${keyword.toUpperCase()}的功能：**\n\n${functionalLines.slice(0, 4).join('\n')}\n\n**这些是${keyword}在授权系统中的主要作用。**`;
                }
            }
            
            // 最后尝试从第一个结果中提取相关信息，但过滤掉流程步骤
            const topResult = relevantKnowledge[0];
            const content = topResult.content;
            const lines = content.split('\n');
            
            // 过滤掉明显的流程步骤和错误信息
            const relevantLines = lines.filter(line => {
                const lineLower = line.toLowerCase();
                return lineLower.includes(keyword) && 
                       !lineLower.includes('step') &&
                       !lineLower.includes('显示') &&
                       !lineLower.includes('另一个') &&
                       !lineLower.includes('正在进行') &&
                       !lineLower.includes('错误') &&
                       !lineLower.includes('问题') &&
                       line.length > 10 && line.length < 200;
            }).slice(0, 4);
            
            if (relevantLines.length > 0) {
                return `**关于${keyword.toUpperCase()}：**\n\n${relevantLines.join('\n')}\n\n**更多详细信息请参考相关文档章节。**`;
            }
            
            return `**关于${keyword.toUpperCase()}：**\n\n${content.substring(0, 300)}...\n\n**如需完整信息请查看授权系统完整文档。**`;
        }
        
        return `抱歉，我在知识库中没有找到关于"${keyword}"的详细定义或功能描述。请尝试使用更具体的关键词或查看完整的知识库文档。`;
    }

    start() {
        // 确保logs目录存在
        const logsDir = path.join(__dirname, '../logs');
        if (!fs.existsSync(logsDir)) {
            fs.mkdirSync(logsDir, { recursive: true });
        }

        this.app.listen(this.port, () => {
            this.logger.info(`Ford Authorization Q&A System running on port ${this.port}`);
            console.log(`🚀 Server started at http://localhost:${this.port}`);
            console.log(`📚 Knowledge Base loaded with ${Object.keys(this.knowledgeBase).length} sections`);
            console.log(`🔍 Ready to answer questions about Ford Authorization System`);
        });
    }
}

// 启动服务器
if (require.main === module) {
    const qaSystem = new AuthorizationQASystem();
    qaSystem.start();
}

module.exports = AuthorizationQASystem;
