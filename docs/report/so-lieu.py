"""Gom số liệu cho báo cáo Word và slide từ đầu ra của engine trong bench/<ứng dụng>/ket-qua/.

Chạy từ gốc kho: python docs/report/so-lieu.py  -> docs/report/so-lieu.json
Riêng RQ6 (chấm theo câu trích, không do engine tính) chép từ đầu ra `rq6.mjs tinh` và phiếu chấm.
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]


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


# Danh sách phiên đo, theo thứ tự cột trong mọi biểu đồ. Thêm một phiên (kể cả của ứng dụng khác) ở đây
# cùng các khóa tương ứng trong defects_delegated_claude, rq6_delegated_claude: biểu đồ tự thêm cột.
# base: bản đo; variant: bản đối chiếu; kết quả engine nằm ở bench/<app viết thường>/ket-qua/<key>/.
def session(key, app, pbi, plugin, base, variant):
    return {"key": key, "app": app, "pbi": pbi, "plugin": plugin, "base": base, "variant": variant,
            "dir": f"bench/{app.lower()}/ket-qua/{key}"}


SESSIONS = [
    session("qckit-001", "Vikunja", "001", True, "2.7.0", "2.8.0"),
    session("qckit-002", "Vikunja", "002", True, "2.7.0", "2.8.0"),
    session("qckit-004", "Gitea", "004", True, "1.27.0", "1.27.3"),
    session("qckit-005", "InvenTree", "005", True, "1.7.0", "1.7.5"),
    session("b0-001", "Vikunja", "001", False, "2.7.0", "2.8.0"),
]


def plan_counts(folder, declared):
    """Cơ cấu plan đếm từ plan.json; generated là số test trong bản đóng băng."""
    cases = load(folder / "plan.json")["cases"]
    n = lambda field, value: sum(c[field] == value for c in cases)
    return {"cases": len(cases), "api": n("layer", "api"), "ui": n("layer", "ui"), "happy": n("type", "happy"),
            "negative": n("type", "negative"), "boundary": n("type", "boundary"),
            "business_rule": n("type", "business-rule"), "state": n("type", "state"),
            "assumption": sum(bool(c.get("assumption")) for c in cases), "generated": declared}


runs = {}
plan = {}
for ses in SESSIONS:
    key, folder = ses["key"], ROOT / ses["dir"]
    run = load(folder / "run.json")
    score = load(folder / "score.json")
    assert score["variant"] == ses["variant"], (key, score["variant"])
    last = run["iterations"][-1]
    runs[key] = {
        "runId": run["runId"],
        "repairRounds": len(run["iterations"]) - 1,
        "changedBodies": last.get("rates") and last["layers"]["api"].get("changedBodies", 0) + last["layers"]["ui"].get("changedBodies", 0),
        "before": with_layers(run["beforeRepair"]),
        "after": with_layers(last),
        "score": {
            "scoreId": score["scoreId"],
            "original": suite(score["suites"]["original"]),
            "final": suite(score["suites"].get("final") or score["suites"]["original"]),
        },
    }
    if ses["plugin"]:
        plan[ses["pbi"]] = plan_counts(folder, run["beforeRepair"]["totals"]["declared"])

# đối chiếu với số đã chép tay từ phiếu và báo cáo
assert [plan[p]["cases"] for p in ("001", "002", "004", "005")] == [56, 45, 45, 64]
assert [plan[p]["generated"] for p in ("001", "002", "004", "005")] == [56, 43, 38, 64]
assert [plan[p]["assumption"] for p in ("001", "002", "004", "005")] == [5, 5, 11, 17]
assert plan["001"] == {"cases": 56, "api": 45, "ui": 11, "happy": 12, "negative": 15, "boundary": 6, "business_rule": 15,
                       "state": 8, "assumption": 5, "generated": 56}

data = {
    "sessions": SESSIONS,
    "runs": runs,
    "plan": plan,
    "defects_delegated_claude": {
        "qckit-001": {"records": 5, "confirmed": 0, "rejected": 1, "undecided": 4},
        "qckit-002": {"records": 4, "confirmed": 1, "rejected": 0, "undecided": 3},
        "qckit-004": {"records": 3, "confirmed": 2, "rejected": 0, "undecided": 1},
        # 005: 7 bản ghi engine đếm + 2 bản ghi chỉ đến từ test chập chờn (engine liệt kê riêng), cả 2 chưa quyết
        "qckit-005": {"records": 9, "confirmed": 3, "rejected": 1, "undecided": 5, "flakyOnly": 2},
        "b0-001": {"records": 5, "confirmed": 0, "rejected": 1, "undecided": 4},
    },
    "rq6_delegated_claude": {
        "unit": "10 quy tắc [Tài liệu] mỗi PBI",
        "qckit-001": {"all": {"correct": 10, "contradict": 0, "unchecked": 0}, "runnable": {"correct": 10, "contradict": 0, "unchecked": 0}},
        "qckit-002": {"all": {"correct": 10, "contradict": 0, "unchecked": 0}, "runnable": {"correct": 9, "contradict": 0, "unchecked": 1}},
        "qckit-004": {"all": {"correct": 8, "contradict": 0, "unchecked": 2}, "runnable": {"correct": 8, "contradict": 0, "unchecked": 2}},
        # 005: "runnable" suy ra từ phiếu chấm sau khi bỏ 3 ca không chạy được; "strict" là cách đọc chặt theo câu trích mà người chấm ghi thêm
        "qckit-005": {"all": {"correct": 10, "contradict": 0, "unchecked": 0}, "runnable": {"correct": 10, "contradict": 0, "unchecked": 0},
                      "strict": {"correct": 6, "contradict": 3, "unchecked": 1}},
        "b0-001": {"all": {"correct": 9, "contradict": 1, "unchecked": 0}, "runnable": {"correct": 9, "contradict": 1, "unchecked": 0}},
    },
}
out = ROOT / "docs" / "report" / "so-lieu.json"
out.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
for key, r in runs.items():
    b, a, s = r["before"]["all"], r["after"]["all"], r["score"]["final"]["all"]
    print(key, "chạy được", b["executable"], "->", a["executable"], "| pass", b["pass"], "->", a["pass"],
          "| vòng", r["repairRounds"], "đổi thân", r["changedBodies"], "| (a)", s["candidate"], "(c)", s["failBoth"])
