# 全品牌投放数据看板

直接用浏览器打开 `dashboard/index.html`；同目录需要保留 `data.js`、`industry_estimates.js`、`industry_profiles.js`、`industry_dimensions.js`、`industry_estimates_ui.js`。

## 在线版

公开只读链接：https://xunjiankeji-dot.github.io/bairuimei-ad-dashboard/

- 公开仓库：https://github.com/xunjiankeji-dot/bairuimei-ad-dashboard
- 只上传看板运行文件，不上传 raw 原始接口数据和采集备份
- 页面为公开访问，仓库为公开仓库；robots.txt 已禁止搜索引擎抓取
- 首屏只加载品牌元数据、PRAMY 日汇总、T-3 31天全量品牌窗口和画像数据；完整 2025-2026 品牌数据在进入行业洞察时加载，素材明细在滚动到素材明细区域时按需加载
- 更新看板数据后执行 `./publish_github_pages.sh` 同步到线上

## 页面结构

### 1. 投放数据（全量）

- 品牌：1,710 个行业品牌使用 PRAMY 单品牌模型估算；PRAMY 保留真实值，共 1,711 个品牌条目
- 时间周期：最新日、近7日、近15日、近30日、自定义时间
- 品牌筛选：全量品牌多选、可搜索；下拉中只展示品牌名称，取消“真实值/模型估算”标签
- 投放数据页底部口径说明已取消
- 人群筛选：年龄、性别、行业特色人群、八大人群
- KPI：当前筛选消耗、当前筛选含券成交、当前筛选ROI（ROI 保留 2 位小数）
- 品牌总览：20 条/页，可分页并选择 10/20/50/100 条/页；字段为品牌、投放消耗、含券成交、含券ROI、曝光量、CTR、CVR、PVR、3S完播率、完播率、年龄画像、TOP2八大人群画像、美妆心智人群画像
- 品牌总览的“年龄画像”只展示 TOP2 年龄文本，已取消年龄柱状条和颜色图例
- 品牌总览和素材明细统一对齐：文本/画像列表头及内容左对齐，数字指标列及内容右对齐
- 比率字段按当前时间窗口曝光加权；年龄/八大人群/美妆心智画像按曝光加权
- 素材明细：日期、品牌、素材ID、视频标题、消耗、含券成交、ROI、曝光量、年龄、性别、行业特色人群、八大人群
- 素材明细支持导出 CSV：按当前时间、品牌、人群和搜索条件导出全部匹配素材，不只当前页；导出字段含日期、品牌、品牌ID、素材ID、视频标题、视频链接、消耗、含券成交、ROI、曝光量、年龄、性别、行业特色人群、八大人群
- 品牌总览的画像覆盖全量有内容品牌；素材明细、年龄/性别/行业/八大人群筛选只覆盖 PRAMY 真实素材
- 选择年龄/性别/行业/八大人群筛选后，只显示 PRAMY 中符合条件的品牌；清空筛选后恢复全量品牌
- 品牌总览已取消“状态”和“样本”列；素材明细已取消“状态”列
- KPI 已取消 PRAMY 真实值卡、模型估算卡，以及品牌数、样本量
- KPI 下方已取消“全量品牌”说明标签；ROI 卡保留“含券成交 / 消耗”口径

金额口径：

- PRAMY：真实消耗、真实含券成交
- 其他品牌：PRAMY 单品牌模型估算
- 行业品牌清单本身不含 PRAMY；T-3 保留 PRAMY 真实值后共 1,711 个品牌条目
- 素材明细只覆盖 PRAMY 真实素材，不再更新 8 个核心竞品的素材级明细

### 2. 行业洞察

基于 1,710 个行业品牌、2025-01-01 至 2026-12-13 的日级数据，不再展示行业整体消耗 KPI 或行业整体月度趋势，改为维度分析：

- 自定义周期：日期起止可选，提供近30天 / 2026年 / 2025年 / 全周期快捷切换
- 分品（三级类目）：粉底液、气垫、遮瑕、定妆喷雾、口红、眼影、精华、面霜等 30 个细类，另有父类/其他兜底
- 内容类型：测评、教程、开箱、对比、剧情、促销、种草、其他
- 分品牌：按消耗排序的 TOP30 品牌表
- 分人群：年龄、性别、八大人群、美妆心智人群
- 维度下钻趋势：分品选品类、内容类型选类型、分品牌选品牌、分人群先选年龄/性别/八大人群/美妆心智再选具体人群；均支持搜索、展示消耗/含券/ROI/份额及按日或按月趋势（周期≤92天按日，否则按月）
- 分品牌维度可选全部 1,710 个行业品牌，品牌支持搜索
- TOP50素材明细：按所选品牌和周期展示估算消耗 TOP50 素材，支持品牌/内容类型/年龄段/八大人群/美妆心智人群搜索筛选；素材金额按品牌日估算金额×素材曝光占比分摊，素材先按月度取 TOP50 候选再按所选周期聚合，自定义周期按覆盖月份估算
- TOP50素材支持每页 10/20/50/100 条分页；内容类型/人群筛选在品牌月度 TOP50 候选内生效
- 维度表包含消耗、份额、含券成交、ROI、CTR、CVR、PVR、3S完播率、完播率

分品和内容类型是基于素材标题关键词的探索归类，不是官方三级类目/内容标签；未明确到三级类目的归入父类或其他。当前默认 2026 口径中，分品“其他”约 27.9%，内容类型“其他”约 48.4%，使用时需注意标题规则识别的覆盖率。

该模块替代原“行业估算”品牌表；全量品牌明细已放到“投放数据（全量）”页签。

## 数据来源

- `../training_data/pramy_only_full_estimates_20261218/`：1,710 品牌全量品牌日估算
- `industry_estimates.js`：供页面使用的全量品牌日数据，约 13MB
- `industry_profiles.js`：T-3 时间窗口的 CTR/CVR/PVR/3S/完播与年龄/八大人群/美妆心智画像，约 4.3MB
- `industry_dimensions.js`：全量日级分品/内容类型/人群维度数据，约 4.5MB
- `material_index/`：1,710 个品牌的月度 TOP50 素材估算文件，约 150MB；页面按选中品牌动态加载
- `data.js` / `material/`：PRAMY 的逐日真实素材级数据

## 每日更新

系统有一个每日 14:00（Asia/Shanghai）的定时任务，执行 `run_daily.sh`，链路已合并为 **PRAMY T-3 真实数据 + 全量 1,710 行业模型**：

1. 只采集 PRAMY 的 T-3 真实数据（新版 GetContentMaterial），按 T-3 日期回退规则确定日期；
2. 重建 PRAMY 素材数据和 `data.js`、`index.html`；
3. 用同一个 T-3 日期检查全量 1,710 行业数据，已对齐则跳过，落后则刷新 cookie、采集全量内容、增量估算并重建全量估算/画像/维度/TOP50 素材索引；
4. 校验 T-3 日期与全量行业估算日期一致；
5. 重建首屏拆分文件并自动发布 GitHub Pages。

不再每日采集 8 个核心竞品，也不再运行 8 竞品日级预测模型；所有行业品牌统一使用 PRAMY 单品牌全量模型估算，PRAMY 自身保留真实值。

T-3 页面覆盖 1,711 个品牌：PRAMY 真实值 + 1,710 个行业品牌模型估算。行业洞察的 1,710 个行业品牌全部为全量模型估算，不含 PRAMY。当前全量数据已更新至 2026-12-14。

全量品牌数据已接入每日自动更新，也会在手动更新时执行：

```bash
cd dashboard
python3 build_industry_estimates_js.py
```

首屏优化文件由 `build_lazy_assets.py` 生成；发布脚本会先重生成再上传。相关文件：`data_meta.js`（品牌/标签/日期）、`core_daily.js`（PRAMY 日汇总）、`industry_estimates_t3.js`（T-3 31天窗口）、`data_records.js`（完整素材明细，惰性加载）；`industry_estimates.js` 为行业洞察完整数据，进入洞察时加载。

行业洞察维度数据（分品/内容类型/人群）更新时执行：

```bash
cd dashboard
python3 build_industry_dimensions_js.py
```

行业洞察 TOP50 素材索引更新时执行：

```bash
cd dashboard
python3 build_material_index_js.py
```

## 文件

- `index.html`：当前页面
- `template.html`：页面生成模板
- `data.js`：PRAMY 逐日真实素材数据
- `industry_estimates.js`：1,710 个行业品牌日级估算
- `industry_estimates_ui.js`：行业洞察渲染与页签交互
- `industry_profiles.js`：T-3 品牌画像与内容率数据
- `build_industry_profiles_js.py`：画像数据生成脚本
- `industry_dimensions.js`：行业洞察分品/内容类型/人群日数据
- `build_industry_dimensions_js.py`：行业洞察维度数据生成脚本
- `build_material_index_js.py`：品牌月度 TOP50 素材索引生成脚本
- `build_dashboard_v2.py`：每日看板生成
- `build_industry_estimates_js.py`：全量估算数据生成
- `run_daily.sh`：每日 14:00 更新入口（T-3 + 全量行业 + 线上发布）
- `run_full_industry_update.sh`：全量行业采集、增量推理与洞察重建脚本
- `../training_data/update_full_estimates_date.py`：单个新增日期的增量估算与汇总更新脚本
- `build_lazy_assets.py`：首屏拆分文件生成脚本
- `preview_t3_business.png`：投放数据（全量）桌面截图
- `preview_t3_business_mobile.png`：投放数据移动端截图
- `preview_industry_insights.png`：行业洞察默认分品页截图
- `preview_industry_insights_mobile.png`：行业洞察移动端截图
- `preview_industry_dims_custom.png`：近30天品牌趋势截图
- `preview_insights_top50.png`：行业洞察 TOP50 素材明细截图
- `preview_brand_profiles.png`：品牌总览新字段截图
- `preview_brand_table_right.png`：品牌总览右侧字段对齐截图
- `preview_material_detail.png`：素材明细表头对齐截图
- `preview_material_export.png`：素材明细导出筛选截图

## 重要口径

- 全量品牌金额是 PRAMY 单品牌模型估算，不是实际金额
- 仅使用 PRAMY 真实标签训练，模型不使用品牌身份特征
- 外部验证：达肤妍/恋火/Mistine 三品牌合并品牌日 WAPE 消耗10.75%、含券20.63%；PRAMY自身4.62%/2.81%；1,710个行业品牌无真实标签
- 每日每品牌曝光 TOP1000 内容样本；金额是样本口径，不代表品牌全量投放
- 品牌画像与内容率来自素材级行业内容；PRAMY 使用 PRAMY 素材数据与真实 T-3 指标
- 空白品牌日不补 0
- 年龄和人群是素材标签，不是真实买家画像
