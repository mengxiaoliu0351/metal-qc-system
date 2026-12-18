# MetalQC · 金属表面缺陷智能质检

MetalQC 是面向**多品种、小批量金属零件**的图像质检系统。操作人员上传螺母、螺丝或网格的照片后，系统判断是否存在缺陷、用热图标出可疑区域，并将结果归档或交给人工复核。每条记录保留原判、复核结论和模型版本，便于追溯与校准。

[结题报告（PDF）](docs/final/MetalQC-report.pdf) · [答辩 PPT](docs/final/MetalQC-defense.pptx) · [项目文档](docs/README.md) · [在线演示（按需开启）](https://metalqc.online/)

![MetalQC 首页，展示金属网格与检测工作台入口](docs/assets/metalqc-home.webp)

山东大学人工智能学院《人工智能应用实践》课程项目。团队成员为刘孟霄、李丰润、侯亚琳。

## 系统如何工作

```mermaid
flowchart LR
    A["选择工件 · 单张或批量上传"] --> B["本地检测 · 整图评分与异常热图"]
    B --> C{"风险分流"}
    C -->|低风险或高风险| D["本地判断"]
    C -->|灰区| E["视觉模型与知识检索"]
    D --> F{"证据、适用性与版本权限"}
    E --> F
    F -->|满足条件| G["正常归档或疑似缺陷隔离"]
    F -->|不确定或超出适用范围| H["人工复核"]
    G -->|周期抽查| H
    H --> I["记录原判与人工结论"]
    I -->|批准样本用途| J["候选评估 · 应用或回退"]
```

- **本地快速筛查。** 冻结的 CLIP 主干提取图像特征，正常参考库提供局部异常热图，整图分类器判断正常或缺陷。螺母、螺丝和网格使用各自的配置。螺丝统一从一个入口送检，由系统匹配适用视图。
- **灰区补充分析。** 双阈值把风险分成低、灰、高三段。灰区按需调用 Qwen3-VL，并检索项目知识卡辅助判断。明确且满足处置规则的判断可以自动归档，其余进入人工队列。
- **检验结果可追溯。** 单件与可恢复的批次检验共用检测流程。工作台提供原图与热图对照、AI 助手、人工复核、历史检索、单件 PDF 和批次 CSV。软件隔离将疑似缺陷记录分流，实物处置仍按现场流程执行。
- **复核结果可用于改进。** 自动记录按周期抽查，和不确定件一起复核。经人工确认、用途审批、去重与测试封存检查后，样本可用于候选训练或阈值校准。候选评估、人工应用和回退各自留痕。

## 代码结构

| 路径 | 职责 | 建议从这里读起 |
| --- | --- | --- |
| [`src/web/`](src/web) | FastAPI 服务、工件检验接口和浏览器工作台 | [接口入口](src/web/server.py) · [网页入口](src/web/static/index.html) · [工作台](src/web/static/app.js) |
| [`src/perception/`](src/perception) | CLIP 特征提取、正常参考匹配、整图分类、热图和螺丝视图分流 | [检测流程](src/perception/detector.py) · [特征后端](src/perception/feature_backends.py) · [视图路由](src/perception/family_router.py) |
| [`src/gating/`](src/gating) | 双阈值风险分流 | [路由规则](src/gating/router.py) |
| [`src/cognition/`](src/cognition) | VLM 调用、知识检索和图像输入 | [VLM 接口](src/cognition/vlm_api.py) · [RAG](src/cognition/rag.py) |
| [`src/products/`](src/products) | 产品目录、产品族配置和接入资格 | [产品目录](src/products/catalog.py) · [产品族](src/products/families.py) |
| [`src/review/`](src/review) | 批次调度、自动处置、抽查、复核与候选发布 | [处置规则](src/review/disposition.py) · [复核与迭代](src/review/workflow.py) |
| [`src/experiments/`](src/experiments) | 建库、校准、对照实验与离线复现 | [387 图重建评估](src/experiments/run_mvtec_industrial.py) |
| [`tests/`](tests) · [`deploy/`](deploy) · [`docs/`](docs) | 后端与前端检查、部署配置、实验依据及结题材料 | [部署手册](deploy/README.md) · [文档索引](docs/README.md) |

运行配置集中在 [`src/config.py`](src/config.py)。[`src/interface/`](src/interface) 保留早期 Streamlit 原型和可复用的报告逻辑，当前工作台从 `src/web/` 启动。

## 评估结果

MVTec AD 重划留出评估中，每类使用 99 张正常图与 30 张缺陷图。其余样本用于建库、训练和校准，冻结版本后再统一测试。

| 工件 | 准确率 | 正常件误报率 | 缺陷召回率 | 本地单张中位耗时 |
| --- | ---: | ---: | ---: | ---: |
| 螺母 | 96.12% | 0.00% | 83.33% | 0.259 秒 |
| 螺丝 | 81.40% | 20.20% | 86.67% | 0.340 秒 |
| 网格 | 96.12% | 2.02% | 90.00% | 0.371 秒 |
| **三类合计** | **91.21%（353/387）** | **7.41%（22/297）** | **86.67%（78/90）** | **0.330 秒** |

这组耗时为本地 CPU 的读图、推理与热图生成时间。缺陷召回率的 95% 置信区间为 78.13%–92.21%。螺丝占 22 张误报中的 20 张，是当前优先改善的对象。可复算的逐图结果、区间与重建命令均已公开。 [387 图评估与复现](docs/评估387图/README.md)

另有两组网站流程回放。140 张后端历史图中，124 张给出有效初判、114 张初判正确、17 张调用 VLM。353 张公网历史回放均完成并保存档案，63 张调用 VLM。两组回放用于核验流程与调用行为，模型版本和统计范围各有记录。 [140 图汇总](docs/评估387图/网站回放140图汇总.json) · [公网回放依据](docs/结题全项目主线与界面优化_20261108.md)

## 本地启动

建议使用 Python 3.11。应用可用 CPU 运行。在项目根目录执行以下 PowerShell 命令。

```powershell
python -m pip install -r requirements.txt
python -m uvicorn web.server:app --app-dir src --host 127.0.0.1 --port 8000
```

打开 [本地工作台](http://127.0.0.1:8000)。完整检测需要自备 CLIP ViT-B/16 权重并放入 `weights/CLIP-ViT-B-16-open_clip_model.safetensors`，再为选定产品建库、训练或校准。仓库中的 [产品配置](results/perception/banks/products.json) 是元数据示例。需要使用云端视觉分析或 AI 助手时，在启动前设置 `DASHSCOPE_API_KEY` 环境变量。

```powershell
python -m pip install -r requirements-dev.txt -r requirements-body-research.txt
python -m unittest discover -s tests -p "test_*.py"
npm ci
npm test
```

前端检查使用 Node.js 20+。当前项目的检测证据来自公开数据上的图像级评估和历史流程回放，实际产线的节拍、跨批次稳定性与复核后质量需结合现场数据验证。演示样本的来源和许可见 [第三方素材说明](THIRD_PARTY_ASSETS.md)。
