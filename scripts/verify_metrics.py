"""Recompute the published 387-image metrics with Python's standard library."""
import csv
import hashlib
import json
import math
import statistics
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "docs" / "评估387图"
GROUPS = {"metal_nut": "螺母", "screw": "螺丝", "grid": "网格", "all": "合计"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read_rows(folder):
    raw = (folder / "protocol.json").read_bytes().replace(b"\r\n", b"\n")
    frozen = json.loads((folder / "frozen.json").read_text(encoding="utf-8"))
    # The original Windows freeze used CRLF. GitHub checkouts can contain LF.
    require(hashlib.sha256(raw.replace(b"\n", b"\r\n")).hexdigest() == frozen["protocol_sha256"], "划分清单与冻结记录不一致")
    samples = json.loads(raw)["samples"]
    expected = {s["pixel_hash"]: s for s in samples if s["role"] == "test"}
    require(len({s["pixel_hash"] for s in samples}) == len(samples) == 1157, "存在缺失或跨分区重复样本")
    require(len(expected) == 387, "留出样本数量异常")
    with (folder / "per_image.csv").open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    for row in rows:
        sample = expected.pop(row["pixel_hash"], None)
        require(sample and all(str(v) == row[k] for k, v in sample.items()), "重复、错标或非留出样本 " + row["path"])
        require(row["prediction"] in ("0", "1"), "预测不是二分类结果")
        require(math.isfinite(float(row["score"])) and 0 < float(row["seconds"]) < math.inf, "分数或耗时无效")
    require(not expected, "缺少留出样本")
    return rows, frozen


def measure(rows):
    def count(truth, pred):
        return sum(r["truth"] == truth and r["prediction"] == pred for r in rows)

    tn, fp, fn, tp = (count(a, b) for a, b in ("00", "01", "10", "11"))
    n, normal, defect = len(rows), tn + fp, fn + tp
    require((normal, defect) == ((297, 90) if n == 387 else (99, 30)), "正常与缺陷样本数不符")
    fpr, recall = fp / normal, tp / defect
    z = statistics.NormalDist().inv_cdf(.975)
    center = recall + z*z/(2*defect)
    radius = z * math.sqrt((recall*(1-recall) + z*z/(4*defect))/defect)
    bounds = [(center + sign*radius)/(1 + z*z/defect) for sign in (-1, 1)]
    return dict(n=n, normal=normal, defect=defect, tn=tn, fp=fp, fn=fn, tp=tp,
                accuracy=(tp+tn)/n, false_positive_rate=fpr, recall=recall,
                recall_wilson_95=bounds, seconds_median=statistics.median(float(r["seconds"]) for r in rows),
                modes=sorted({r["mode"] for r in rows}),
                scenario_per_1000_at_one_percent=dict(false_alarms=990*fpr, missed_defects=10*(1-recall)))


def verify(folder=DATA):
    rows, frozen = read_rows(folder)
    report = json.loads((folder / "report.json").read_text(encoding="utf-8"))
    require(report["model_frozen_before_inference"] == frozen, "报告版本不符")
    print("工件   张数   准确率   误报率  缺陷召回率   Wilson 95% 区间   中位耗时   每千件误拦 / 漏检（假设缺陷率 1%）")
    for key, name in GROUPS.items():
        subset = rows if key == "all" else [r for r in rows if r["product"] == key]
        require(len(subset) == (387 if key == "all" else 129), f"{name} 样本数错误")
        result = measure(subset)
        require(result == report["groups"][key], f"{name} 复算与 report.json 不一致，复算值为 {result}")
        lo, hi = result["recall_wilson_95"]
        scenario = result["scenario_per_1000_at_one_percent"]
        print(f"{name}   {len(subset)}    {result['accuracy']:.2%}   {result['false_positive_rate']:6.2%}    "
              f"{result['recall']:.2%}      {lo:.2%}–{hi:.2%}     {result['seconds_median']:.3f} s    "
              f"{scenario['false_alarms']:.2f} / {scenario['missed_defects']:.2f}")
    print("387 张逐图记录与冻结划分及汇总一致。本次复算使用记录耗时，未重新推理。")


if __name__ == "__main__":
    verify()
