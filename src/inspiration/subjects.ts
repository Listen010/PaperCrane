// A manuscript never doubles as a query. The browser can select these
// subjects; the server constructs its own requests from the same vocabulary.
export const sections = ['职场', '生活', '教育', '科技', '医疗', '出行'] as const
export type Field = (typeof sections)[number] | '自定义'
export type Subject = {
  key: string
  field: Field
  label: string
  terms: string[]
  query: string
  category: string
  focus: string[]
  medical?: string
}
export const subjects: Subject[] = []
function field(group: Field, lines: string) {
  for (const line of lines.trim().split('\n')) {
    const [key, tags, query, category, focus, medical] = line.trim().split('|')
    const terms = tags.split(' ')
    subjects.push({
      key,
      field: group,
      label: terms[0],
      terms,
      query,
      category,
      focus: (focus || query).split(','),
      medical,
    })
  }
}

field(
  '职场',
  `
meeting|会议室 开会 会议 团队会议 周会 例会 晨会 董事会 研讨会 会议桌 讨论会 视频会议 远程会议 会议效率 沟通技巧 组会 部门会议 工作会议 跨部门沟通 项目复盘 团队协作 开会效率|conference room|Meeting rooms|meeting room,conference room,conference table,boardroom
desk|办公桌 工位 办公桌面 书桌 桌面办公 工作台 居家办公 在家办公 远程办公 个人办公 桌面收纳|desk|Office desks|desk,workspace,workstation
office|办公室 办公 职场 办公环境 上班族 上班 同事 工作日 职场人 跳槽 绩效考核 办公区 加班 管理者|office|Office interiors|office space,office interior,office room,open office,office desk,office building,workplace,workspace,coworking,office furniture
hire|招聘 面试 简历 求职 求职者 新人入职 招聘会 校招 春招 秋招 招聘岗位 招聘启事 职位 应聘 薪资待遇 人力资源 招人|conference room|Conference rooms|meeting room,conference room,conference table,boardroom,interview room
notes|笔记本 记事本 笔记 手账 计划表 会议纪要 便签 待办 日程表 效率工具 读书笔记|notebook|Notebooks|notebook,journal,notepad,planner
money|财务 预算 发票 报销 会计 经济 省钱 存钱 收入 理财 现金 工资 记账 账单 养老金 储蓄 成本控制 个人所得税|calculator|Calculators|calculator,accounting,spreadsheet
report|财报 报表 图表 数据分析 季报 增长率 营收 季度报告 年报 统计数据 销售额 业绩 可视化 增长趋势|chart|Statistical charts|chart,spreadsheet,bar graph,statistic
cowork|共享办公 创业 创业者 创业公司 初创企业 联合办公 孵化器 工作室|coworking|Coworking spaces|co-working,coworking,shared office
tower|写字楼 商务区 办公楼 总部 城市天际线 写字楼租赁 园区 高新园区 产业园 金融中心 企业发展|office building|Office buildings|office tower,office building,skyscraper,office block
shop|零售 门店 店铺 实体店 小店 商店 开业 连锁店 超市 新零售 便利店|storefront|Shop windows|storefront,shopfront,retail store,shop window
parcel|快递 物流 包裹 电商 电商平台 订单 购物节 网购 纸箱 打包 发货 快递员 双十一|boxes|Cardboard boxes|cardboard box,parcel,shipping box,packaging box,delivery box
warehouse|仓库 仓储 仓储物流 库存 仓库管理 分拣 货架 物流园 物流中心|warehouse|Interiors of warehouses|warehouse,storage rack,storage shelves
sound|播客 麦克风 话筒 音频 录音 直播 直播间 声音设计 主播 访谈 录音棚 语音识别 视频直播|microphone|Microphones|microphone
studio|演讲 发布会 会场 峰会 分享会 报告厅 讲座 论坛 路演 培训会 沙龙 年会 圆桌论坛 舞台|auditorium|Auditoriums|auditorium,conference hall,lecture hall,conference stage
factory|工厂 工业 制造业 智能制造 工业制造 机械设备 生产线 工业生产 车间 流水线 工厂自动化|factory|Interiors of factories|factory,industrial machine,manufacturing,assembly line,machinery
`,
)
field(
  '职场',
  `
sign|签约 合作 签字 合同 甲方 乙方 盖章 商务合作 业务合作 框架协议 合作协议 劳动合同 劳动关系 协议书|fountain pen|Fountain pens|fountain pen,pen and paper,pen on paper,signing
clock|时间管理 效率提升 工作效率 日程 日程管理 准时 时钟 闹钟 加班费 迟到 打卡 截止时间 拖延症 专注力 番茄钟|clock|Alarm clocks|clock face,alarm clock,desk clock,wall clock
calendar|日历 节假日 调休 放假安排 假期安排 放假通知 开工时间 倒计时 排班表 排期 开学时间 春节放假|calendar|Calendars|calendar
printer|打印 办公用品 复印机 打印机 打印纸 打印文件 文件管理 纸张 文档 资料整理 档案管理|printer|Computer printers|printer,photocopier,printing machine
build|工地 施工 施工现场 建筑工人 建筑工程 项目建设 工程建设 施工安全 安全生产 安全帽 建筑行业 建设项目|construction site|Construction sites|construction site,construction crane,building construction,hard hat
truck|货车 运输 货物运输 物流运输 供应链 货运 卡车 干线运输 公路货运 冷链运输 货运物流|truck|Delivery trucks|delivery truck,semi truck,cargo truck,freight truck,trailer truck
`,
)

field(
  '生活',
  `
kitchen|厨房 做饭 烹饪 下厨 厨具 一日三餐 做菜 灶台 餐厨 家庭烹饪 厨房收纳|kitchen|Kitchen interiors|kitchen,cooking stove
meal|家常菜 晚餐 午餐 家常饭 家常美食 聚餐 菜谱 食谱 饭菜 一桌菜 中餐 快手菜 炒菜 晚饭 便当 工作餐 吃饭|meal|Meals|meal,dinner,lunch,plate of food
breakfast|早餐 早饭 早午餐 早点 一日之计 清晨早餐 营养早餐|breakfast|Breakfast dishes|breakfast,brunch
coffee|咖啡 咖啡时间 咖啡馆 咖啡店 拿铁 手冲咖啡 卡布奇诺 咖啡杯 咖啡豆 手冲 美式咖啡 咖啡师|coffee|Cups of coffee|cup of coffee,latte,coffee cup,cappuccino,espresso,coffee mug,coffee beans
tea|喝茶 茶道 茶壶 饮茶 茶文化 泡茶 茶杯 一杯茶 绿茶 红茶 品茶 茶馆 茶艺 茶具|teapot|Teapots|teapot,tea pot,tea set,tea cup,cup of tea
bake|烘焙 面包 烘培 面包房 吐司 烤箱 麦包 面包店 烤面包|bread|Loaves of bread|bread,bakery
cake|蛋糕 生日蛋糕 甜品 甜点 下午茶 糕点 甜食 生日会|cake|Cakes|cake,dessert,pastry
salad|蔬菜 青菜 沙拉 果蔬 新鲜蔬菜 素食 营养搭配 健康饮食 减脂餐 轻食 蔬果 番茄 西红柿|vegetables|Vegetables in markets|vegetables,vegetable salad,fresh produce
fruit|水果 水果店 水果拼盘 水果沙拉 季节水果 果盘 果汁 新鲜水果|fruit|Fruits in markets|fresh fruit,fruit market,basket of fruit,fruit salad,assorted fruits,fruit basket,fruit platter,bowl of fruit,plate of fruit,cut fruit,sliced fruit,fruit wedges,fruit slices
market|菜市场 集市 买菜 摆摊 市集 农贸市场 市场买菜 赶集 菜价 夜市|vegetable market|Vegetable markets|vegetable market,street market,market stall,vegetable stall
dining|餐厅 饭店 餐桌 餐饮 餐馆 食堂 聚会 西餐 餐饮业 围坐|restaurant interior|Restaurant interiors|restaurant interior,dining room,dining table,restaurant with,restaurant seating
home|客厅 新家 家居 生活空间 沙发 装修 客厅改造 装饰设计 家庭生活 居家 软装 租房 室内设计 小户型|living room|Living rooms|living room,sofa,couch
bed|卧室 睡眠 睡眠质量 床铺 睡觉 失眠 入睡 熬夜 睡前 寝具 床头灯|bedroom|Bedrooms|bedroom,bed with,bedside table
plant|绿植 盆栽 花盆 植物养护 室内植物 园艺 养花 阳台种菜 多肉 阳台 花草 换盆 浇水|potted plant|Houseplants|potted plant,houseplant,indoor plant,plant in a pot,potted succulent
cat|猫咪 小猫 宠物猫 喵星人 养猫 流浪猫 橘猫 猫粮 铲屎官|cat|Domestic cats|cat,kitten
dog|狗狗 小狗 宠物狗 汪星人 遛狗 养狗 幼犬 狗粮 养宠 宠物|dog|Dogs|dog,puppy
run|跑步 慢跑 跑者 夜跑 晨跑 越野跑 马拉松 跑团 半马 全马 开跑 跑步机|running track|Running tracks|running track,athletic track,running shoes
fitness|健身 健身房 锻炼 运动健身 减脂 体能训练 健身器材 力量训练 减肥 瑜伽 普拉提 体育锻炼|gym equipment|Fitness equipment|gym equipment,gymnasium,treadmill,fitness equipment,weights
bike|骑行 自行车 骑车 骑单车 单车 骑手 共享单车 骑游 公路车|bicycle|Bicycles|bicycle,bike
camp|露营 帐篷 野餐 营地 露营地 户外露营 野营|tent|Camping tents|tent,camping
relax|冥想 正念 放松 解压 减压 焦虑 压力 心理健康 心理调节 自我关怀 情绪管理 治愈 放空|sunrise lake|Sunrises over lakes|lake,calm water
music|音乐 乐器 钢琴 音乐会 钢琴课 弹琴 琴键 学琴 音乐教室|piano|Pianos|piano
craft|手工 手作 针线 编织 缝纫 刺绣 织毛衣 手工课|sewing|Sewing machines|sewing,yarn,needlework
`,
)
field(
  '生活',
  `
wash|家务 洗衣机 洗衣 洗涤 晾衣服 衣物护理 家政 衣服清洗 洗衣液|washing machine|Washing machines|washing machine,laundry machine,laundry room
water|喝水 饮水 水杯 保温杯 多喝水 补水 补充水分 饮用水 喝热水 白开水 净水器|glass of water|Drinking glasses with water|glass of water,drinking water,water glass,water bottle
noodle|面条 拉面 汤面 吃面 意大利面 重庆小面 牛肉面 拌面 方便面 炸酱面 过桥米线 米线|noodles|Noodle dishes|bowl of noodles,noodle soup,noodles,ramen
dumpling|饺子 水饺 包饺子 冬至饺子 饺子皮 春节美食 蒸饺 煎饺 馄饨|dumplings|Chinese dumplings|dumpling,dumplings,jiaozi,wonton
flowers|鲜花 送花 插花 花店 花束 花艺 母亲节 鲜花速递 花瓶 鲜切花|bouquet|Flower bouquets|flower bouquet,bouquet of flowers,bouquet of roses,flowers in a vase
shoes|运动鞋 球鞋 跑鞋 鞋子 慢跑鞋 鞋带 运动装备 运动服饰|sneakers|Sneakers|sneakers,running shoes,sports shoes,athletic shoes
chess|国际象棋 西洋棋 棋类游戏 国际象棋比赛|chess|Chessboards|chess board,chessboard,chess pieces
`,
)
field(
  '教育',
  `
class|教室 课堂 课堂教学 上课 学生上课 讲台 课桌 教学 教师 老师 班主任 公开课 课程 开学 开学季 课后服务 教育 教研 培训班 家长会 返校 中小学|classroom|Classrooms|class room,classroom,lecture room,school desks
board|黑板 粉笔 板书 黑板报 课代表 板擦 白板 数学课 数学题 解题 讲题 数学|blackboard|Blackboards|blackboard,chalkboard,chalk board
library|图书馆 书架 书店 自习室 自习 阅览室 馆藏图书 借书 还书 借阅 学习空间 图书借阅|library|Library interiors|library interior,library with,library books,bookshelves,bookshelf,bookcase,library hall,inside a library
books|读书 阅读 读书会 书本 书籍 图书 看书 阅读习惯 亲子阅读 书单 童书 绘本 读书节 课外书 课本 教材 旧书 书香 书评|bookshelf|Bookshelves|stack of books,bookshelf,bookshelves,open book,pile of books
study|学习 作业 文具 铅笔 彩笔 水彩笔 彩铅 铅笔盒 橡皮 文具盒 文具袋 考试 备考 高考 考研 自习课 复习 自学 做题 中考 期末考 试卷 答题 做笔记 学习计划 备课|pencils|Pencils|pencils,pencil case,stationery,school supplies
campus|校园 大学 高校 招生 录取 大学生 入学 新生 大学校园 操场 校园生活 学校 小学 中学 校园开放日 校园招聘 教学楼|campus|University campuses|campus,university building,school building,university grounds
degree|毕业 学位 毕业典礼 毕业季 学位证书 学士 学士帽 毕业生 毕业照|graduation|Academic caps|graduation,academic cap,graduation cap,diploma
kid|亲子 儿童 家长 早教 幼儿园 幼儿 亲子游戏 亲子活动 玩具 积木 育儿 孩子 宝宝 家庭教育 幼儿教育 学前教育 蒙氏教育|toys|Wooden toys|toys,toy blocks,building blocks,wooden toy
painting|绘画 美术 画画 画笔 水彩 画室 美术课 艺术课 美术教育 颜料 写生 美育 素描 油画 画布|paint brushes|Paintbrushes|paintbrush,paint brush,artist brushes,paint palette
distance|在线教育 线上学习 网课 在线课程 数字教学 线上教学 远程教学 在线学习 直播课|laptop|Laptops|laptop,notebook computer
science|实验室 科学实验 科学课 实验器材 试管 研究室 化学实验 科研 科普实验 试剂 实验教学 研发实验室|laboratory|Laboratory equipment|laboratory,lab equipment,test tubes,lab glassware
ball|篮球 篮球场 体育课 篮球赛 篮球队 篮球训练|basketball court|Basketball courts|basketball court,basketball hoop
`,
)

field(
  '教育',
  `
bag|书包 上学 放学 上学路 开学准备 开学用品 入学准备 幼升小 一年级新生|school bag|Schoolbags|school bag,schoolbag,school backpack
map|地理 地理课 世界地图 地球仪 世界地理 地球 认识地球 地理知识|globe|Terrestrial globes|terrestrial globe,world globe,globe of the earth,globe on
write|练字 写作 书法 书写 作文 写字 投稿 文案写作 钢笔 写日记 语文课 作文课 语文作文|pen and paper|Handwriting|pen and paper,writing with a pen,handwriting,pen on paper,fountain pen
play|游乐场 滑梯 户外活动 亲子游乐 亲子出游 儿童乐园 儿童游乐场 秋千 课间活动 课间十分钟|playground|Playgrounds|playground,play area,swing set
astronomy|天文 天文学 观星 星空 天文望远镜 天文台 星座 星系 太空 宇宙 观测 行星|telescope|Astronomical telescopes|telescope,observatory
swim|游泳 游泳池 泳池 游泳课 水上运动 游泳馆 学游泳 防溺水|swimming pool|Swimming pools|swimming pool,indoor pool,poolside
`,
)

field(
  '科技',
  `
code|编程 写代码 代码 程序员 软件开发 软件工程 前端开发 后端开发 软件工程师 代码审查 开发者 开源项目 代码库 编译器 编程语言 开发工具 算法 计算机专业 学编程 网页开发 Python JavaScript GitHub|code|Source code|displaying code,code on the screen,code on screen,source code,programming,computer code,code editor,computer screen displaying code,lines of code,coding,software development
chip|芯片 半导体 集成电路 晶片 处理器 主板 电路板 硬件 电子元件 单片机 电路 微处理器 芯片设计 电子工程 嵌入式 硬件开发 CPU GPU PCB|circuit board|Printed circuit boards|circuit board,motherboard,integrated circuit,microprocessor,electronic components
ai|人工智能 机器学习 深度学习 大模型 生成式AI AI 智能体 算力 智算中心 数据模型 神经网络 智能算法 大语言模型 智能助手 生成式人工智能 ChatGPT DeepSeek 人工智能应用 AIGC AI助手 AI工具 智能算力|motherboard|Computer motherboards|motherboard,circuit board,graphics card,computer processor,microchip
keyboard|键盘 电脑键盘 机械键盘 电脑外设 电脑桌面 打字 键帽 输入法 鼠标|computer keyboard|Computer keyboards|computer keyboard,keyboard,laptop keys
laptop|笔记本电脑 电脑 计算机 电脑屏幕 显示器 工作站 台式机 电脑配置 电脑维修 电脑桌 信息技术 数字化 软件系统 数码设备|laptop|Laptop computers|laptop,notebook computer
phone|手机 智能手机 移动端 智能终端 手机应用 小程序 手机摄影 消息通知 手机屏幕 移动支付 手机系统 手机软件 移动互联网 APP|smartphone|Smartphones|smartphone,mobile phone,cell phone,smart phone
robot|机器人 机械臂 人形机器人 机器狗 机器人教育 机器人技术 具身智能 机器人比赛 智能机器人 机器人操作系统 自动化设备 机器人研发|robot|Robots|robot,robotic arm,robotic claw,humanoid
server|服务器 机房 数据中心 云服务 云计算 云存储 服务器机柜 机柜 计算中心 运维 服务器部署 数据库 服务器集群 容器部署 数据备份|server|Server racks|server rack,computer server,rack of servers,data center,data centre,network rack,server room,servers in a rack,servers in rack,server cabinet,rack mounted server,data processing centre
security|网络安全 数据安全 信息安全 隐私保护 加密 密码 隐私 安全漏洞 账号安全 防诈骗 诈骗 防骗 信息泄露 反诈|padlock|Padlocks|padlock,lock and key
wifi|网络 通信 网线 网络设备 互联网 无线网络 路由器 宽带 光纤 网络连接 物联网 通信技术 网络工程 WiFi 5G|network cable|Ethernet cables|network cable,ethernet,network switch,router,fiber optic
drone|无人机 航拍 低空经济 无人飞行器 飞行器|drone|Quadcopters|drone,quadcopter
solar|太阳能 光伏 光伏发电 光伏组件 绿色能源 清洁能源 可再生能源 绿色电力 光伏电站|solar panels|Photovoltaic systems|solar panel,photovoltaic
ev|充电桩 电动车 新能源汽车 电动汽车 充电站 动力电池 车联网 汽车充电|charging station|Charging stations for electric vehicles|charging station,electric car charger,electric vehicle charging,ev charger
wind|风电 风力发电 风能 风力发电机 海上风电 风电场|wind turbine|Wind turbines|wind farm,wind turbine
camera|摄影 拍照 相机 摄影师 拍摄 取景 镜头 影像 摄影课 摄影技巧 数码相机 微单|camera lens|Photographic lenses|camera lens,digital camera,camera body,dslr,photographic lens
ear|耳机 蓝牙耳机 降噪耳机 头戴耳机 听力保护|headphones|Headphones|headphones,earphones
printing|3D打印 三维打印 增材制造 3D打印机|3d printer|3D printers|3d printer,3d printing
`,
)
field(
  '科技',
  `
storage|硬盘 固态硬盘 存储 硬盘数据 硬盘容量 硬盘故障 移动硬盘 存储设备 数据恢复 SSD|hard drive|Hard disk drives|hard drive,hard disk,solid state drive
repair|维修工具 螺丝刀 拆机 维修服务 电子维修 机械维修 设备维修 焊接 电烙铁 维修工|screwdriver|Screwdrivers|screwdriver,tool kit,soldering iron
vr|虚拟现实 VR眼镜 VR 头戴显示器 沉浸式体验 元宇宙 增强现实 头显|virtual reality|Virtual reality headsets|virtual reality headset,vr headset,vr goggles
game|电子游戏 电脑游戏 游戏机 游戏手柄 游戏开发 电竞 网络游戏 手游 游戏行业 电子竞技|game controller|Game controllers|gamepad,game controller,joystick,video game controller
space|航天 火箭发射 火箭 航天器 运载火箭 航天发射 宇航员 航天科技|rocket|Space launch vehicles|space rocket,rocket launch,space shuttle
`,
)
field(
  '医疗',
  `
clinic|医院 门诊 住院 住院部 病房 医疗 医护 医疗服务 护理 护士 就医 医疗机构 挂号 医院管理 诊室 诊所 医院病房 就诊 医疗设备 医生 医疗器械 社区卫生 医疗健康 体检 健康检查 健康体检 体检报告 筛查 癌症筛查 复诊 住院手续 看病 医疗检查|medical|Hospital beds|hospital bed,hospital ward,medical room,examination room,hospital corridor,clinic room,hospital room,patient room,hospital equipment|hospital
scope|听诊器 听诊 心肺听诊 问诊 医患沟通 全科医生 家庭医生 心内科 呼吸科 内科医生 医师节 门诊医生|stethoscope|Stethoscopes|stethoscope|stethoscope
pressure|血压计 血压 高血压 低血压 血压监测 测血压 家庭血压 血压测量 手臂式血压计 降压|blood pressure|Sphygmomanometers|sphygmomanometer,blood pressure monitor,blood pressure meter,blood pressure cuff,blood pressure measurement|blood pressure
meds|药品 药物 药片 用药 药盒 胶囊 药师 药店 药房 服药 药物管理 处方药 合理用药 药物安全 抗生素 处方|medicine|Pharmaceutical tablets|pill,pills,medicine bottle,medicine tablets,pill box,medication,pharmaceutical tablets,tablet blister,capsules|pills
microscope|显微镜 微生物 病理 检验科 标本 细胞实验 生物实验 观察细胞 医学检验 微观世界 微生物学|microscope|Light microscopes|microscope|microscope
dental|牙科 口腔 牙齿 刷牙 牙刷 牙医 口腔健康 牙周炎 正畸 蛀牙 龋齿 口腔护理 洗牙|toothbrush|Toothbrushes|toothbrush,dental floss,toothpaste|tooth
eyes|眼科 视力 验光 眼镜 近视 青少年近视 护眼 眼健康 视力保护 眼睛 近视防控|eyeglasses|Eyeglasses|eyeglasses,spectacles,reading glasses,optical glasses,eye testing|eye
temp|体温计 体温 体温测量 测体温 发烧 发热 退烧 温度计 电子体温计 感冒|thermometer|Medical thermometers|thermometer,temperature probe|thermometer
mask|口罩 防疫 医用口罩 流感 预防流感 呼吸道感染 传染病 呼吸防护 防护用品|face mask|Surgical masks|surgical mask,face mask,medical mask,respirator|surgical mask
hygiene|洗手 卫生习惯 个人卫生 手卫生 手部卫生 消毒 洗手液 七步洗手法 肥皂|soap|Hand washing|bar of soap,handwashing,washing hands,hand sanitizer,soap dispenser|hand washing
heart|心脏 心脏病 心电图 心血管 心率 心肺复苏 冠心病 心血管病 心肌梗死 心律|electrocardiogram|Electrocardiography|electrocardiogram,electrocardiograph,cardiac monitor,heart monitor,ecg machine|heart
sugar|血糖 血糖仪 测血糖 糖尿病 空腹血糖 监测血糖 降糖 胰岛素|glucose|Glucose meters|glucose meter,glucometer,blood sugar meter,blood glucose test|glucose meter
firstaid|急救箱 医药箱 应急救护 急救 应急包 急救包 家庭药箱 创可贴 初级救护|first aid|First aid kits|first aid kit,first-aid kit,first aid box,medical kit|first aid kit
syringe|疫苗 注射器 接种 疫苗接种 预防接种 免疫接种 打疫苗 预防针|syringe|Syringes|syringe,vaccine vial,vaccination equipment|syringe
wheel|轮椅 康复 复健 康复训练 康复科 养老护理 辅具 无障碍设施|wheelchair|Wheelchairs|wheelchair|wheelchair
nutrition|营养 饮食 均衡膳食 膳食 膳食纤维 营养健康 膳食指南 控糖 体重管理 科学饮食|salad|Salads|salad,fresh vegetables
ambulance|救护车 急救车 急诊 院前急救 急救中心 应急救援|ambulance|Ambulances|ambulance|ambulance
`,
)
field(
  '医疗',
  `
scan|医学影像 影像科 磁共振 影像检查 放射科 CT检查 核磁共振 磁共振检查 MRI|MRI scanner|Magnetic resonance imaging machines|mri machine,mri scanner,magnetic resonance scanner,magnetic resonance imaging machine|MRI
bloodtest|抽血 验血 采血 体检抽血 血常规 化验单 血液检查 血液检验 献血 无偿献血 血液样本 标本采集|test tubes|Test tubes|blood sample,blood test tube,blood collection tube,test tubes|blood sample
respiration|呼吸健康 呼吸系统 肺部 肺炎 呼吸道 肺功能 哮喘 肺部健康 肺病 气管炎|spirometer|Spirometers|spirometer,spirometry equipment|lungs
mobility|拐杖 助行器 老年人防跌倒 防跌倒 骨折康复 老年康复 行动不便|crutches|Crutches|crutches,walking aid,walking frame|crutches
`,
)
field(
  '出行',
  `
train|高铁 铁路 火车 车站 乘车 高铁站 火车站 春运 列车 站台 返乡|train station|Train stations|train station,railway station,railroad station,railway platform
metro|地铁 通勤 早高峰 地铁站 地铁列车 地铁线路 公共交通 轨道交通|subway|Metro stations|subway station,metro station,metro train
plane|飞机 航班 航空 机票 出差 机场 候机 航站楼 国际航班 登机 飞机旅行|airport|Airport terminals|airport,airplane,airport terminal
trip|旅行 旅游 旅行箱 行李箱 出游 假期 休假 旅途 行李 旅行攻略|suitcase|Suitcases|suitcase,luggage,travel bags
park|公园 踏青 赏花 绿道 郊游 城市漫步 周末出游 周末散步 散步|park bench|Benches in parks|park bench,bench in a park,garden bench
mountain|山峰 山野 山林 山谷 山里 群山 山间 山顶 半山腰 山脉 高山 徒步 登山 登顶 远足 旅行摄影 爬山 徒步路线 登山步道|mountain|Mountains|mountain,hiking trail
city|城市风光 城市夜景 城市更新 天际线 都市 城市建设 城市规划 夜景 城市生活|skyline|Skylines|city skyline,cityscape,urban skyline
sea|海边 沙滩 海滩 海岸 赶海 海滨 大海 沿海 海岛|beach|Beaches|beach,seashore,seaside
`,
)
export const subjectIndex = new Map(subjects.map((t) => [t.key, t]))
// Additional scenes are explicitly named by an editor. Only a short English
// noun phrase can be sent to an image directory. A saved picture is what
// makes the correspondence reusable; there is no separate personal word log.
export function personalScene(label: unknown, phrase: unknown): Subject | undefined {
  if (typeof label !== 'string' || typeof phrase !== 'string' || !/^[\p{Script=Han}]{2,12}$/u.test(label))
    return
  const query = phrase.trim().toLowerCase().replace(/ +/g, ' ')
  if (query.length > 45 || !/^[a-z]{2,22}(?: [a-z]{2,22}){0,3}$/.test(query)) return
  const key = 'my-' + query.replaceAll(' ', '-')
  const category = query[0].toUpperCase() + query.slice(1)
  return { key, label, field: '自定义', terms: [label], query, category, focus: [query] }
}
export function storedSubject(key: unknown, label: unknown) {
  if (typeof key !== 'string') return
  const fixed = subjectIndex.get(key)
  if (fixed) return fixed
  if (!key.startsWith('my-') || key.length > 48) return
  const topic = personalScene(label, key.slice(3).replaceAll('-', ' '))
  return topic && topic.key === key ? topic : undefined
}
export const subjectFor = (key: string, extra: Subject[] = []) =>
  subjectIndex.get(key) ?? extra.find((t) => t.key === key)

const lexicon = new Map<string, Subject[]>()
for (const topic of subjects) {
  for (const raw of topic.terms) {
    const term = raw.normalize('NFKC').toLowerCase()
    if (!lexicon.has(term)) lexicon.set(term, [])
    if (!lexicon.get(term)!.includes(topic)) lexicon.get(term)!.push(topic)
  }
}
const subjectPattern = new RegExp(
  [...lexicon.keys()]
    .sort((a, b) => b.length - a.length)
    .map((w) => {
      const safe = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      return /^[a-z0-9]+$/.test(w) ? '(?<![a-z0-9])' + safe + '(?![a-z0-9])' : safe
    })
    .join('|'),
  'gu',
)
export type SubjectHint = { topic: Subject; words: string[]; score: number }

const personalPatterns = new WeakMap<Subject[], { terms: Map<string, Subject>; pattern: RegExp }>()
function personalPattern(list: Subject[]) {
  let stored = personalPatterns.get(list)
  if (!stored) {
    const terms = new Map(list.map((t) => [t.label, t]))
    const pattern = new RegExp(
      [...terms.keys()]
        .filter((k) => /^[\p{Script=Han}]{2,12}$/u.test(k))
        .sort((a, b) => b.length - a.length)
        .join('|') || '(?!)',
      'gu',
    )
    stored = { terms, pattern }
    personalPatterns.set(list, stored)
  }
  return stored
}
// People and broad fields tell us who will read the piece. They are poor
// proxies for an object to illustrate if the piece names concrete scenes.
const broadHint = new Set(
  '孩子 儿童 家长 同学 教师 同事 医疗 医护 医生 护士 教育 职场 科技 科普 生活 学习 工作 职场人 上班族'.split(
    ' ',
  ),
)
export const broadVisualHint = (word: string) => broadHint.has(word)
export function suggestSubjects(
  title: string,
  sections: { heading: string; text: string }[],
  limit = 3,
  extra: Subject[] = [],
) {
  const scores = new Map<string, SubjectHint>()
  const headings = new Set<string>()
  const anchored = new Set<string>()
  const scan = (raw: string, weight: number, heading = false) => {
    const text = raw
      .slice(0, 8000)
      .normalize('NFKC')
      .toLowerCase()
      .replace(
        /(?:https?:\/\/|www\.)\S+|[\w.-]+@[\w.-]+|阅读原文|阅读量|阅读人数|扫描二维码|公众号后台|黑眼圈|熊猫|手机号码?|联系电话|新媒体运营/g,
        ' ',
      )
    const count = new Map<string, number>()
    if (extra.length) {
      const { terms, pattern } = personalPattern(extra)
      const used = new Set<string>()
      for (const [word] of text.matchAll(pattern)) {
        if (used.has(word)) continue
        used.add(word)
        const topic = terms.get(word)!
        const hit = scores.get(topic.key) ?? { topic, words: [word], score: 0 }
        if (heading) headings.add(topic.key)
        if (weight > 2) anchored.add(topic.key)
        hit.score += weight * 1.45
        scores.set(topic.key, hit)
      }
    }
    for (const [word] of text.matchAll(subjectPattern)) {
      if ((count.get(word) ?? 0) >= 2) continue
      count.set(word, (count.get(word) ?? 0) + 1)
      for (const topic of lexicon.get(word) ?? []) {
        if (topic.key === 'fruit' && /苹果公司|苹果手机|iphone|macbook|苹果电脑/.test(text)) continue
        if (topic.key === 'cat' && /熊猫|猫眼电影|天猫|猫山王/.test(text)) continue
        if (topic.key === 'run' && /代码|算法/.test(text) && !/跑步|晨跑|田径/.test(text)) continue
        if (topic.key === 'notes' && word === '笔记本' && /电脑|主板|键盘/.test(text)) continue
        if (topic.key === 'home' && /智能家居/.test(text) && word === '家庭') continue
        const hit = scores.get(topic.key) ?? { topic, words: [], score: 0 }
        if (!hit.words.includes(word)) hit.words.push(word)
        const specific = word.length >= 4 ? 1.38 : word.length === 3 ? 1.18 : 1
        if (heading) headings.add(topic.key)
        if (weight > 2) anchored.add(topic.key)
        hit.score += weight * specific * (count.get(word) === 1 ? 1 : 0.28)
        scores.set(topic.key, hit)
      }
    }
  }
  scan(title, 7)
  for (const section of sections.slice(0, 50)) {
    scan(section.heading, 5, true)
    scan(section.text, 2)
  }
  // A repeated object in the body remains a weak cue when the heading
  // names a more specific subject and there are no other words about it.
  for (const [key, hint] of scores) {
    if (headings.size && !headings.has(key) && hint.words.every(broadVisualHint)) {
      scores.delete(key)
      continue
    }
    if (anchored.has(key)) continue
    if (anchored.size && hint.words.length === 1 && hint.score <= 4) scores.delete(key)
  }
  // At equal strength, prefer an explicit section to incidental language
  // in the headline, e.g. “同事” in a story about meetings and keyboards.
  const ranked = [...scores.values()].sort(
    (a, b) => b.score - a.score || Number(headings.has(b.topic.key)) - Number(headings.has(a.topic.key)),
  )
  // For a single incidental mention keep it available for manual searching
  // without turning a passing detail into a network request.
  return ranked.filter((v, i) => i === 0 || v.score >= Math.min(4, ranked[0].score * 0.47)).slice(0, limit)
}
// These are useful manual search hints. An article format in a headline
// should not trigger a network request or turn into a tag on every notebook.
const lookupHints: Record<string, string[]> = {
  notes: ['复盘', '工作计划', '年度总结', '周报', '工作总结'],
  office: ['入职指南', '办公室周报'],
  report: ['业绩复盘', '运营月报', '财务分析'],
}
export function subjectChoices(search: string, extra: Subject[] = []) {
  const all = extra.length ? [...extra, ...subjects] : subjects
  const word = search.trim().normalize('NFKC').toLowerCase()
  if (!word) return all
  const groups = all.map((t) => ({
    topic: t,
    tags: [...t.terms, t.query, t.field, t.category, ...t.focus, ...(lookupHints[t.key] ?? [])].map((w) =>
      w.toLowerCase(),
    ),
  }))
  const hits = groups
    .filter((g) => g.tags.some((w) => w.includes(word)))
    .sort((a, b) => Number(b.tags.includes(word)) - Number(a.tags.includes(word)))
    .map((v) => v.topic)
  return hits.length ? hits : suggestSubjects(word, [], 6, extra).map((h) => h.topic)
}
