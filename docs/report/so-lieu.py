"""Gom số liệu cho báo cáo Word và slide từ đầu ra của engine trong bench/vikunja/ket-qua/.

Chạy từ gốc kho: python docs/report/so-lieu.py  -> docs/report/so-lieu.json
Riêng RQ6 (chấm theo câu trích, không do engine tính) chép từ đầu ra `rq6.mjs tinh` và phiếu chấm.
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
KQ = ROOT / "bench" / "vikunja" / "ket-qua"


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def rates(block):
    return {
        "totals": block["totals"],
        **{k: [v["count"], v["of"]] for k, v in block["rates"].items()},
    }


def with_layers(block):
    return {"all": rates(block), **{name: rates(layer) for name, layer in block["layers"].items()}}


def counts(block):
    return {
        "declared": block["declared"],
        "candidate": block["candidate"]["count"],
        "failBoth": block["failBoth"]["count"],
        **{k: block[k] for k in ("passBoth", "passBaseFailVariant", "flaky", "notRunnable", "variantExecutable")},
    }


def suite(block):
    return {"all": counts(block["counts"]), **{n: counts(c) for n, c in block["layers"].items()}}


runs = {}
for key in ("qckit-001", "qckit-002", "b0-001"):
    run = load(KQ / key / "run.json")
    score = load(KQ / key / "score.json")
    last = run["iterations"][-1]
    runs[key] = {
        "runId": run["runId"],
        "repairRounds": len(run["iterations"]) - 1,
        "changedBodies": last.get("rates") and last["layers"]["api"].get("changedBodies", 0) + last["layers"]["ui"].get("changedBodies", 0),
        "before": with_layers(run["beforeRepair"]),
        "after": with_layers(last),
        "score_2_8_0": {
            "scoreId": score["scoreId"],
            "original": suite(score["suites"]["original"]),
            "final": suite(score["suites"].get("final") or score["suites"]["original"]),
        },
    }

data = {
    "runs": runs,
    "plan": {
        "001": {"cases": 56, "api": 45, "ui": 11, "happy": 12, "negative": 15, "boundary": 6, "business_rule": 15, "state": 8, "assumption": 5, "generated": 56},
        "002": {"cases": 45, "api": 33, "ui": 12, "happy": 12, "negative": 9, "boundary": 5, "business_rule": 10, "state": 9, "assumption": 5, "generated": 43},
    },
    "defects_delegated_claude": {
        "qckit-001": {"records": 5, "confirmed": 0, "rejected": 1, "undecided": 4},
        "qckit-002": {"records": 4, "confirmed": 1, "rejected": 0, "undecided": 3},
        "b0-001": {"records": 5, "confirmed": 0, "rejected": 1, "undecided": 4},
    },
    "rq6_delegated_claude": {
        "unit": "10 quy tắc [Tài liệu] mỗi PBI",
        "qckit-001": {"all": {"correct": 10, "contradict": 0, "unchecked": 0}, "runnable": {"correct": 10, "contradict": 0, "unchecked": 0}},
        "qckit-002": {"all": {"correct": 10, "contradict": 0, "unchecked": 0}, "runnable": {"correct": 9, "contradict": 0, "unchecked": 1}},
        "b0-001": {"all": {"correct": 9, "contradict": 1, "unchecked": 0}, "runnable": {"correct": 9, "contradict": 1, "unchecked": 0}},
    },
}
out = ROOT / "docs" / "report" / "so-lieu.json"
out.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
for key, r in runs.items():
    b, a, s = r["before"]["all"], r["after"]["all"], r["score_2_8_0"]["final"]["all"]
    print(key, "chạy được", b["executable"], "->", a["executable"], "| pass", b["pass"], "->", a["pass"],
          "| vòng", r["repairRounds"], "đổi thân", r["changedBodies"], "| (a)", s["candidate"], "(c)", s["failBoth"])
