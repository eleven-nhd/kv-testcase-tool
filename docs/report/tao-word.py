"""Sinh docs/report/bao-cao-C2-v3.docx và các hình trong docs/report/hinh/.

Chạy từ gốc kho:  python docs/report/tao-word.py [--pdf <file.pdf>] [--no-word]

Nguồn nội dung: docs/report/bao-cao.md (đoạn văn và bảng được lấy nguyên bằng code),
docs/report/so-lieu.json (số trong biểu đồ và bảng kết quả; danh sách phiên đo `sessions`),
bench/<ứng dụng>/ket-qua/ (plan, bản test đóng băng; ví dụ chương 6 được đối chiếu với file thật), docs/team/nghi-loi-00x.md (bảng lý lẽ ở phụ lục,
viết gọn tay trong file này).

Cần: python-docx (docs/report/.pylib), matplotlib; Word và pywin32 để cập nhật mục lục, field.
"""
import argparse
import copy
import json
import re
import sys
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE / ".pylib"))

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Patch

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_COLOR_INDEX, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Cm, Pt, RGBColor

MD = (HERE / "bao-cao.md").read_text(encoding="utf-8")
LINES = MD.split("\n")
DATA = json.loads((HERE / "so-lieu.json").read_text(encoding="utf-8"))
RUNS = DATA["runs"]
FIG = HERE / "hinh"
OUT = HERE / "bao-cao-C2-v3.docx"
KQ = ROOT / "bench/vikunja/ket-qua"
FROZEN_TEST = ROOT / "bench/vikunja/ket-qua/qckit-002/test-goc/api/task-done-repeat.spec.ts"

TEXT_CM = 16.0
SESSIONS = DATA["sessions"]  # thứ tự cột trong biểu đồ; thêm phiên ở so-lieu.py
PLUGIN_SESSIONS = [s for s in SESSIONS if s["plugin"]]
MANY_APPS = len({s["app"] for s in SESSIONS}) > 1


def pbi_label(s):
    return f"{s['app']} {s['pbi']}" if MANY_APPS else f"PBI {s['pbi']}"


def session_label(s):
    return f"{'QC Kit' if s['plugin'] else 'B0'}, {pbi_label(s)}"


def chart_name(s):
    return ("QC Kit" if s["plugin"] else "B0 (không plugin)") + chr(10) + pbi_label(s)


CONFIGS = [(s["key"], session_label(s)) for s in SESSIONS]


def frac(pair):
    return f"{pair[0]}/{pair[1]}"


# ---------------------------------------------------------------- đọc bao-cao.md
def line(prefix):
    """Dòng duy nhất trong bao-cao.md bắt đầu bằng prefix (bỏ dấu đầu danh sách)."""
    hits = [x for x in LINES if re.sub(r"^(- |\d+\. |> )", "", x).startswith(prefix)]
    assert len(hits) == 1, (prefix, len(hits))
    return re.sub(r"^(- |\d+\. |> )", "", hits[0])


def table(header_start):
    """Bảng trong bao-cao.md có dòng tiêu đề bắt đầu bằng header_start."""
    starts = [i for i, x in enumerate(LINES) if x.startswith(header_start) and LINES[i + 1].startswith("|---")]
    assert len(starts) == 1, (header_start, len(starts))
    i = starts[0]
    rows = []
    while i < len(LINES) and LINES[i].startswith("|"):
        if not LINES[i].startswith("|---"):
            rows.append([c.strip() for c in LINES[i].strip().strip("|").split(" | ")])
        i += 1
    assert len({len(r) for r in rows}) == 1, (header_start, [len(r) for r in rows])
    return rows


def sub(text, *pairs):
    for old, new in pairs:
        assert old in text, (old, text[:80])
        text = text.replace(old, new)
    return text


def cites(text):
    """[8] -> [#8]; [4]–[7] -> [#4,5,6,7] (số cũ trong bao-cao.md, đánh số lại khi dựng)."""
    text = re.sub(r"\[(\d+)\]–\[(\d+)\]",
                  lambda m: "[#" + ",".join(map(str, range(int(m[1]), int(m[2]) + 1))) + "]", text)
    return re.sub(r"(?<![\w#])\[(\d+)\]", r"[#\1]", text)


# ---------------------------------------------------------------- hình
INK = "#1a1a1a"
DARK = "#1f4e79"
LIGHT = "#cfe0f1"
AMBER_FILL = "#fdf0d5"
SERIES = [(DARK, None), (LIGHT, "///"), ("#7fa8d1", "..."), ("#f2b35e", "\\\\\\")]  # thêm phiên: lấy kiểu kế


def setup_mpl():
    plt.rcParams.update({
        "font.family": "Times New Roman", "font.size": 11, "axes.edgecolor": "#555555",
        "axes.linewidth": 0.8, "hatch.linewidth": 0.7, "savefig.dpi": 300,
        "text.color": INK, "axes.labelcolor": INK, "xtick.color": INK, "ytick.color": INK,
    })


def clean_axes(ax):
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    ax.yaxis.grid(True, color="#dddddd", linewidth=0.6)
    ax.set_axisbelow(True)


def percent_axis(ax):
    ax.set_ylim(0, 112)
    ax.set_yticks(range(0, 101, 20))
    ax.set_yticklabels([f"{v}%" for v in range(0, 101, 20)])


def grouped_bars(ax, names, series, percent=True, size=10):
    """series: [(nhãn, [giá trị], màu, hatch)]; giá trị là (tử, mẫu) nếu percent, ngược lại là số đếm."""
    width = min(0.36, 0.8 / len(series))
    for k, (label, values, color, hatch) in enumerate(series):
        for i, value in enumerate(values):
            x = i + (k - (len(series) - 1) / 2) * (width + 0.03)
            height = 100 * value[0] / value[1] if percent else value
            ax.bar(x, height, width, color=color, hatch=hatch, edgecolor=INK, linewidth=0.8,
                   label=label if i == 0 else None)
            ax.annotate(f"{value[0]}/{value[1]}" if percent else str(value), (x, height), xytext=(0, 2),
                        textcoords="offset points", ha="center", va="bottom", fontsize=size)
    ax.set_xticks(range(len(names)))
    ax.set_xticklabels(names)


def legend_below(fig, ax, ncol=3):
    fig.legend(*ax.get_legend_handles_labels(), loc="lower center", ncol=ncol, frameon=False)


def fig_runnable():
    fig, axes = plt.subplots(2, 1, figsize=(6.3, 5.6), sharex=True)
    names = [chart_name(s) for s in SESSIONS]
    for ax, metric, title in zip(axes, ("executable", "pass"), ("(a) Tỉ lệ chạy được", "(b) Tỉ lệ pass")):
        grouped_bars(ax, names, [
            ("Trước sửa", [RUNS[k]["before"]["all"][metric] for k, _ in CONFIGS], LIGHT, "///"),
            ("Sau sửa", [RUNS[k]["after"]["all"][metric] for k, _ in CONFIGS], DARK, None),
        ])
        percent_axis(ax)
        clean_axes(ax)
        ax.set_title(title, fontsize=11, loc="left")
    legend_below(fig, axes[0], 2)
    fig.tight_layout(rect=(0, 0.05, 1, 1))
    fig.savefig(FIG / "hinh2-chay-duoc.png")
    plt.close(fig)


def fig_why():
    """Tỉ lệ chạy được theo hai mẫu số, mỗi phiên dùng plugin một cụm."""
    fig, ax = plt.subplots(figsize=(6.3, 3.6))
    runs = [RUNS[s["key"]] for s in PLUGIN_SESSIONS]
    cases = [DATA["plan"][s["pbi"]]["cases"] for s in PLUGIN_SESSIONS]
    grouped_bars(ax, [chart_name(s) for s in PLUGIN_SESSIONS], [
        ("Trước sửa, trên test đã sinh", [r["before"]["all"]["executable"] for r in runs], LIGHT, "///"),
        ("Sau sửa, trên test đã sinh", [r["after"]["all"]["executable"] for r in runs], DARK, None),
        ("Sau sửa, trên ca trong plan", [(r["after"]["all"]["executable"][0], n) for r, n in zip(runs, cases)],
         "#f2b35e", "\\\\\\"),
    ])
    percent_axis(ax)
    clean_axes(ax)
    ax.set_ylabel("Chạy được")
    legend_below(fig, ax, 2)
    fig.tight_layout(rect=(0, 0.14, 1, 1))
    fig.savefig(FIG / "hinh10-hai-mau-so.png")
    plt.close(fig)


def plan_cases(key):
    folder = next(s["dir"] for s in SESSIONS if s["key"] == key)
    return json.loads((ROOT / folder / "plan.json").read_text(encoding="utf-8"))["cases"]


PLAN_TYPES = [("happy", "happy\n(luồng đúng)"), ("negative", "negative\n(bị từ chối)"), ("boundary", "boundary\n(giá trị biên)"),
              ("business-rule", "business-rule\n(quy tắc)"), ("state", "state\n(trạng thái)")]


def fig_plan():
    fig, axes = plt.subplots(2, 1, figsize=(6.3, 5.7), gridspec_kw={"height_ratios": [1.15, 1]})
    by_type, by_layer = [], []
    for n, s in enumerate(PLUGIN_SESSIONS):
        cases = plan_cases(s["key"])
        info = DATA["plan"][s["pbi"]]
        types = [sum(c["type"] == t for c in cases) for t, _ in PLAN_TYPES]
        assert types == [info[t.replace("-", "_")] for t, _ in PLAN_TYPES] and len(cases) == info["cases"]
        layers = [sum(c["layer"] == x for c in cases) for x in ("api", "ui")]
        assert layers == [info["api"], info["ui"]]
        label = f"{session_label(s)} (plan {len(cases)} ca)"
        color, hatch = SERIES[n % len(SERIES)]
        by_type.append((label, types, color, hatch))
        by_layer.append((label, layers, color, hatch))
    grouped_bars(axes[0], [lb for _, lb in PLAN_TYPES], by_type, percent=False)
    axes[0].tick_params(axis="x", labelsize=9)
    axes[0].set_title("(a) Số ca trong plan theo loại", fontsize=11, loc="left")
    grouped_bars(axes[1], ["API", "Giao diện"], by_layer, percent=False)
    axes[1].set_title("(b) Số ca trong plan theo lớp", fontsize=11, loc="left")
    for ax in axes:
        clean_axes(ax)
        ax.set_ylabel("Số ca")
        ax.set_ylim(0, ax.get_ylim()[1] * 1.12)
    legend_below(fig, axes[0], 2)
    fig.tight_layout(rect=(0, 0.095, 1, 1))
    fig.savefig(FIG / "hinh7-plan.png")
    plt.close(fig)


FUNNEL = ["Ca trong plan", "Test sinh ra (mẫu số N)", "Chạy được, trước sửa", "Chạy được, sau sửa",
          "Test fail (assert, lệch phần tử)", "  trong đó ứng viên lỗi (a)", "Bản ghi nghi lỗi", "Lỗi được xác nhận"]


def funnel_values(s):
    run = RUNS[s["key"]]
    totals = run["after"]["all"]["totals"]
    rec = DATA["defects_delegated_claude"][s["key"]]
    return [DATA["plan"][s["pbi"]]["cases"], totals["declared"], run["before"]["all"]["executable"][0],
            run["after"]["all"]["executable"][0],
            totals.get("assertion_failure", 0) + totals.get("element_mismatch", 0),
            run["score"]["final"]["all"]["candidate"], rec["records"], rec["confirmed"]]


def fig_funnel():
    series = [(session_label(s), funnel_values(s)) for s in PLUGIN_SESSIONS]
    fig, ax = plt.subplots(figsize=(6.3, 7.0))
    height = 0.84 / len(series)
    top = max(max(v) for _, v in series)
    for n, (label, values) in enumerate(series):
        color, hatch = SERIES[n % len(SERIES)]
        for i, v in enumerate(values):
            y = i + (n - (len(series) - 1) / 2) * height
            ax.barh(y, v, height * 0.92, color=color, hatch=hatch, edgecolor=INK, linewidth=0.7,
                    label=label if i == 0 else None)
            ax.text(v + top * 0.012, y, str(v), va="center", fontsize=8.2)
    ax.set_yticks(range(len(FUNNEL)))
    ax.set_yticklabels(FUNNEL, fontsize=9.5)
    ax.invert_yaxis()
    ax.set_xlim(0, top * 1.12)
    ax.set_xlabel("Số lượng (hai dòng cuối đếm bản ghi nghi lỗi, các dòng trên đếm ca hoặc test)")
    ax.xaxis.label.set_size(9.5)
    ax.axhline(5.5, color="#555555", lw=0.8, ls=":")
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    ax.xaxis.grid(True, color="#dddddd", linewidth=0.6)
    ax.set_axisbelow(True)
    legend_below(fig, ax, 2)
    fig.tight_layout(rect=(0, 0.06, 1, 1))
    fig.savefig(FIG / "hinh8-pheu.png")
    plt.close(fig)


def control_pairs():
    """Cặp (phiên QC Kit, phiên không plugin) cùng ứng dụng và cùng PBI."""
    return [(a, b) for b in SESSIONS if not b["plugin"] for a in PLUGIN_SESSIONS
            if (a["app"], a["pbi"]) == (b["app"], b["pbi"])]


def fig_control():
    pairs = control_pairs()
    fig, axes = plt.subplots(2 * len(pairs), 1, figsize=(6.3, 5.6 * len(pairs)), squeeze=False)
    for n, (qc, b0) in enumerate(pairs):
        top, bottom = axes[2 * n][0], axes[2 * n + 1][0]

        def ratios(s):
            r = RUNS[s["key"]]
            rq = DATA["rq6_delegated_claude"][s["key"]]["all"]
            return [r["before"]["all"]["executable"], r["after"]["all"]["executable"], r["after"]["all"]["pass"],
                    (rq["correct"], sum(rq.values()))]

        def counts(s):
            r = RUNS[s["key"]]
            c = r["score"]["final"]["all"]
            d = DATA["defects_delegated_claude"][s["key"]]
            return [c["declared"], c["candidate"], c["failBoth"], d["records"], d["confirmed"]]

        names = (f"QC Kit, PBI {qc['pbi']}", f"B0 không plugin, PBI {b0['pbi']}")
        grouped_bars(top, ["Chạy được\ntrước sửa", "Chạy được\nsau sửa", "Pass\nsau sửa", "Quy tắc mẫu\nkiểm đúng"],
                     [(names[0], ratios(qc), DARK, None), (names[1], ratios(b0), "#f2b35e", "\\\\\\")])
        percent_axis(top)
        top.set_title("(a) Tỉ lệ (nhãn là tử/mẫu; hai bộ test có số test khác nhau)", fontsize=11, loc="left")
        grouped_bars(bottom, ["Test khai báo\nN", "Ứng viên\nlỗi (a)", "Fail cả\nhai (c)", "Bản ghi\nnghi lỗi", "Lỗi được\nxác nhận"],
                     [(names[0], counts(qc), DARK, None), (names[1], counts(b0), "#f2b35e", "\\\\\\")], percent=False)
        bottom.set_ylim(0, max(counts(qc) + counts(b0)) * 1.18)
        bottom.set_title("(b) Số đếm", fontsize=11, loc="left")
        clean_axes(top)
        clean_axes(bottom)
    legend_below(fig, axes[0][0], 2)
    fig.tight_layout(rect=(0, 0.05, 1, 1))
    fig.savefig(FIG / "hinh9-doi-chung.png")
    plt.close(fig)


def fig_score():
    cats = [
        ("candidate", "(a) Ứng viên lỗi", "#000000", None, "(a)"),
        ("failBoth", "(c) Fail cả hai", DARK, "///", "(c)"),
        ("passBaseFailVariant", "Pass cũ, fail mới", "#7fa8d1", "...", "pass cũ, fail mới"),
        ("flaky", "Chập chờn", "#ffffff", "xxx", "chập chờn"),
        ("notRunnable", "Không chạy được", "#f2b35e", "\\\\\\", "không chạy được"),
        ("passBoth", "Pass cả hai", "#e8e8e8", None, "pass cả hai"),
    ]
    count = len(CONFIGS)
    fig, ax = plt.subplots(figsize=(6.3, 1.3 + 0.86 * count))
    top = max(RUNS[k]["score"]["final"]["all"]["declared"] for k, _ in CONFIGS)
    for i, (key, _) in enumerate(CONFIGS):
        counts = RUNS[key]["score"]["final"]["all"]
        total = counts["declared"]
        assert sum(counts[c[0]] for c in cats) == total
        left, marks = 0, []
        for field, _, color, hatch, short in cats:
            value = counts[field]
            if value:
                ax.barh(i, value, 0.42, left=left, color=color, hatch=hatch, edgecolor=INK, linewidth=0.8)
            if value or field == "candidate":
                marks.append(f"{short} {value}")
            left += value
        ax.text(total + top * 0.012, i, f"N = {total}", va="center", fontsize=9.5, fontweight="bold")
        ax.text(0, i + 0.40, " · ".join(marks), va="center", fontsize=8.4)
    ax.set_yticks(range(count))
    ax.set_yticklabels([n.replace(", ", chr(10)) for _, n in CONFIGS], fontsize=9.5)
    ax.set_ylim(count - 0.35, -0.45)
    ax.set_xlim(0, top * 1.13)
    ax.set_xlabel("Số test (bộ sau sửa)")
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    handles = [Patch(facecolor=c, hatch=h, edgecolor=INK, label=lb) for _, lb, c, h, _ in cats]
    fig.legend(handles=handles, loc="lower center", ncol=3, frameon=False, fontsize=9.5)
    fig.tight_layout(rect=(0, 0.1, 1, 1))
    fig.savefig(FIG / "hinh3-so-phien-ban.png")
    plt.close(fig)


def fig_defects():
    cats = [("confirmed", "Xác nhận", "#000000", None), ("rejected", "Bác", "#7fa8d1", "xxx"),
            ("undecided", "Chưa xác định", "#e8e8e8", "///")]
    fig, ax = plt.subplots(figsize=(6.3, 1.2 + 0.6 * len(CONFIGS)))
    top = max(DATA["defects_delegated_claude"][k]["records"] for k, _ in CONFIGS)
    for i, (key, _) in enumerate(CONFIGS):
        rec = DATA["defects_delegated_claude"][key]
        total = rec["records"]
        assert sum(rec[c[0]] for c in cats) == total
        left = 0
        for field, _, color, hatch in cats:
            value = rec[field]
            if value:
                ax.barh(i, value, 0.55, left=left, color=color, hatch=hatch, edgecolor=INK, linewidth=0.8)
                ax.text(left + value / 2, i, f"{value}/{total}", ha="center", va="center", fontsize=10,
                        bbox=dict(boxstyle="square,pad=0.15", fc="white", ec="none"))
            left += value
        ax.text(left + 0.1, i, f"xác nhận {rec['confirmed']}/{total}", va="center", fontsize=10)
    ax.set_yticks(range(len(CONFIGS)))
    ax.set_yticklabels([n for _, n in CONFIGS])
    ax.invert_yaxis()
    ax.set_xlim(0, top + 1.8)
    ax.set_xticks(range(0, top + 1))
    ax.set_xlabel("Số bản ghi nghi lỗi của engine")
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    handles = [Patch(facecolor=c, hatch=h, edgecolor=INK, label=lb) for _, lb, c, h in cats]
    fig.legend(handles=handles, loc="lower center", ncol=3, frameon=False)
    fig.tight_layout(rect=(0, 0.1, 1, 1))
    fig.savefig(FIG / "hinh4-quyet-dinh.png")
    plt.close(fig)


def rq6_columns():
    """(nhãn, {phạm vi: (đúng, mẫu)}) theo thứ tự: từng phiên QC Kit, gộp QC Kit, từng phiên không plugin."""
    rq6 = DATA["rq6_delegated_claude"]

    def pair(key, scope):
        r = rq6[key][scope]
        return (r["correct"], r["correct"] + r["contradict"] + r["unchecked"])

    scopes = ("all", "runnable")
    out = [(f"QC Kit\n{pbi_label(s)}", {x: pair(s["key"], x) for x in scopes}) for s in PLUGIN_SESSIONS]
    merged = {x: tuple(map(sum, zip(*[pair(s["key"], x) for s in PLUGIN_SESSIONS]))) for x in scopes}
    out.append(("QC Kit\ngộp", merged))
    out += [(f"B0\n{pbi_label(s)}", {x: pair(s["key"], x) for x in scopes}) for s in SESSIONS if not s["plugin"]]
    return out


def rq6_pairs():
    columns = rq6_columns()
    return {scope: [c[1][scope] for c in columns] for scope in ("all", "runnable")}


def fig_rq6():
    pairs = rq6_pairs()
    fig, ax = plt.subplots(figsize=(6.3, 3.4))
    grouped_bars(ax, [name for name, _ in rq6_columns()], [
        ("Toàn bộ test gốc", pairs["all"], DARK, None),
        ("Chỉ test chạy được", pairs["runnable"], LIGHT, "///"),
    ], size=7.8)
    percent_axis(ax)
    clean_axes(ax)
    ax.set_ylabel("Được kiểm đúng (mẫu quy tắc)")
    strict = DATA["rq6_delegated_claude"]["qckit-005"]["strict"]
    at = [s["key"] for s in PLUGIN_SESSIONS].index("qckit-005")
    ax.annotate(f"005 đọc chặt:\n{strict['correct']}/{sum(strict.values())}", xy=(at, 100 * strict["correct"] / sum(strict.values())),
                ha="center", va="center", fontsize=8.8, bbox=dict(boxstyle="round,pad=0.25", fc="white", ec=INK, lw=0.8))
    ax.tick_params(axis="x", labelsize=8.4)
    legend_below(fig, ax, 2)
    fig.tight_layout(rect=(0, 0.09, 1, 1))
    fig.savefig(FIG / "hinh5-rq6.png")
    plt.close(fig)


# ---- sơ đồ, đơn vị cm, gốc ở góc trên trái
BOX_STYLES = {
    "claude": dict(fc=LIGHT, ec=INK, ls="-", lw=0.9),
    "engine": dict(fc="#ffffff", ec=INK, ls="-", lw=1.8),
    "plain": dict(fc="#ffffff", ec=INK, ls="-", lw=0.9),
    "group": dict(fc="#f4f4f4", ec="#888888", ls="-", lw=0.7),
    "replaced": dict(fc=AMBER_FILL, ec=INK, ls="--", lw=1.5),
}


class Canvas:
    def __init__(self, w, h):
        self.fig = plt.figure(figsize=(w / 2.54, h / 2.54))
        ax = self.ax = self.fig.add_axes([0, 0, 1, 1])
        ax.set_xlim(0, w)
        ax.set_ylim(h, 0)
        ax.axis("off")
        self.texts = []

    def text(self, x, y, s, size=8.8, bold=False, ha="center", family=None, inside=None):
        t = self.ax.text(x, y, s, ha=ha, va="center", fontsize=size, linespacing=1.3,
                         fontweight="bold" if bold else "normal", fontfamily=family)
        self.texts.append((t, inside))
        return t

    def box(self, x, y, w, h, title=None, body=None, kind="plain", size=8.8, title_size=9.5, mono=False):
        self.ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=0.15",
                                         **BOX_STYLES[kind]))
        rect = (x, y, w, h)
        if title and body:
            self.text(x + w / 2, y + 0.33, title, title_size, True, inside=rect)
            self.text(x + w / 2, y + 0.56 + (h - 0.56) / 2, body, size, family="Consolas" if mono else None, inside=rect)
        elif title:
            self.text(x + w / 2, y + h / 2, title, title_size, True, inside=rect)
        elif body:
            self.text(x + w / 2, y + h / 2, body, size, inside=rect)

    def arrow(self, p, q, both=False, dashed=False):
        self.ax.annotate("", xy=q, xytext=p, arrowprops=dict(
            arrowstyle="<|-|>" if both else "-|>", lw=0.9, color=INK, ls="--" if dashed else "-", shrinkA=0, shrinkB=0))

    def path(self, points):
        xs, ys = zip(*points[:-1])
        self.ax.plot(list(xs), list(ys), color=INK, lw=0.9)
        self.arrow(points[-2], points[-1])

    def save(self, name):
        """Kiểm bằng máy: chữ không tràn khỏi hộp chứa nó và hai khối chữ không đè nhau; rồi lưu."""
        self.fig.canvas.draw()
        renderer = self.fig.canvas.get_renderer()
        inverse = self.ax.transData.inverted()
        extents = []
        for t, rect in self.texts:
            bb = t.get_window_extent(renderer).transformed(inverse)
            x0, x1, y0, y1 = min(bb.x0, bb.x1), max(bb.x0, bb.x1), min(bb.y0, bb.y1), max(bb.y0, bb.y1)
            if rect:
                x, y, w, h = rect
                assert x0 >= x and x1 <= x + w and y0 >= y and y1 <= y + h, (name, t.get_text(), (x0, x1, y0, y1), rect)
            extents.append((x0, x1, y0, y1, t.get_text()))
        for i, a in enumerate(extents):
            for b in extents[i + 1:]:
                overlap = min(a[1], b[1]) - max(a[0], b[0]) > 0.03 and min(a[3], b[3]) - max(a[2], b[2]) > 0.03
                assert not overlap, (name, a[4], b[4])
        self.fig.savefig(FIG / name)
        plt.close(self.fig)


def fig_arch():
    c = Canvas(16.0, 12.3)
    c.box(0.2, 0.15, 15.6, 1.15, "Người dùng (người kiểm thử, lập trình viên)",
          "gõ lệnh, duyệt plan, xác nhận hoặc bác nghi lỗi", "replaced")
    c.box(0.2, 2.1, 9.4, 5.6, kind="group")
    c.text(4.9, 2.45, "Claude Code + plugin qc (dùng mô hình ngôn ngữ)", 9.5, True)
    for x, y, name, what in ((0.45, 2.85, "/qc:analyze", "đề xuất spec và plan"), (5.0, 2.85, "/qc:generate", "viết test Playwright"),
                             (0.45, 4.15, "/qc:run-test", "chạy, sửa lỗi kịch bản"), (5.0, 4.15, "/qc:update-result", "báo cáo theo từng AC")):
        c.box(x, y, 4.35, 1.15, name, what, "claude")
    c.text(4.9, 5.65, "3 subagent (chỉ đọc)", 9, True)
    for x, name, what in ((0.45, "pbi-analyst", "phân tích PBI"), (3.5, "spec-reviewer", "phản biện plan"),
                          (6.55, "result-evaluator", "đánh giá kết quả")):
        c.box(x, 6.0, 2.8, 1.45, name, what, "claude", title_size=8.8)
    c.box(11.0, 2.1, 4.8, 5.6, kind="engine")
    c.text(13.4, 2.5, "Engine qc.mjs", 9.5, True)
    c.text(13.4, 2.95, "(Node, không gọi mô hình)", 8.8)
    for i, line_ in enumerate(("doctor, snapshot: chuẩn bị", "guard: kiểm tĩnh mã test", "freeze: đóng băng bộ gốc",
                               "run: chạy, phân loại", "report: tính số, báo cáo", "score: chạy bản đối chiếu",
                               "wiki, trace: kiểm nguồn")):
        c.box(11.2, 3.35 + i * 0.6, 4.4, 0.5, body=line_, size=8.4)
    c.box(0.2, 9.0, 9.4, 3.15, kind="group")
    c.text(4.9, 9.3, "Thư mục dự án (mọi trao đổi giữa các bước qua file)", 9.5, True)
    c.box(0.45, 9.65, 4.35, 2.3, "Đầu vào", "qc.config.json\npbi.md (các AC)\nOpenAPI, kịch bản\nwiki và đồ thị wiki")
    c.box(5.0, 9.65, 4.35, 2.3, "Sản phẩm", "spec, plan\ntests/\nruns/, scores/\nreport.md")
    c.box(11.0, 9.0, 4.8, 3.15, "Ứng dụng được kiểm thử", "chạy cục bộ trên dữ liệu tạm\n(Vikunja, Gitea, InvenTree;\nbản đo và bản đối chiếu)")
    c.arrow((4.9, 1.3), (4.9, 2.1))
    c.text(5.1, 1.7, "lệnh, quyết định", 8.4, ha="left")
    c.arrow((13.4, 1.3), (13.4, 2.1))
    c.text(13.2, 1.7, "chạy score ngoài phiên", 8.4, ha="right")
    c.arrow((9.6, 4.1), (11.0, 4.1))
    c.text(10.3, 3.8, "gọi lệnh", 8.4)
    c.arrow((11.0, 5.3), (9.6, 5.3))
    c.text(10.3, 5.0, "JSON", 8.4)
    c.arrow((2.6, 7.7), (2.6, 9.0), both=True)
    c.text(2.8, 8.35, "đọc, ghi file", 8.4, ha="left")
    c.path([(11.7, 7.7), (11.7, 8.55), (8.0, 8.55), (8.0, 9.0)])
    c.text(9.6, 8.2, "đọc test, ghi kết quả", 8.4)
    c.arrow((14.5, 7.7), (14.5, 9.0))
    c.text(14.35, 8.35, "khởi động, reset, chạy", 8.4, ha="right")
    c.save("hinh0-kien-truc.png")


def fig_flow():
    c = Canvas(16.0, 17.7)
    left, width, rx, rw = 0.2, 10.0, 10.8, 5.0
    mid = left + width / 2
    c.box(left, 0.15, width, 1.2, "Đầu vào do người chuẩn bị", "qc.config.json, pbi.md (AC1, AC2...), OpenAPI, kịch bản, wiki")
    steps = [
        (1.85, 2.15, "Bước 1: /qc:analyze", "Claude đọc đầu vào; hai subagent phân tích và phản biện;\n"
         "engine snapshot chụp trang (lớp giao diện).\nKhông viết, không chạy test.", "spec.md\nplan.md (status: draft)\nplan.json"),
        (6.0, 1.75, "Bước 2: /qc:generate", "Claude viết test Playwright đúng theo plan, không chạy;\n"
         "engine guard kiểm tĩnh mã test.", "tests/api, tests/ui\ngenerated.md"),
        (8.25, 2.75, "Bước 3: /qc:run-test", "engine: doctor, rồi freeze (đóng băng bộ gốc),\n"
         "rồi run (ứng dụng sạch, ít nhất 2 lượt, phân loại).\nClaude sửa lỗi kịch bản, tối đa 2 vòng, rồi run lại.\n"
         "Phép kiểm fail: không sửa, ghi thành nghi lỗi.", "runs/<mã lần chạy>/\noriginal/ (bản đóng băng)\nrun.json, repairs.md\ndefects.json"),
        (13.9, 1.75, "Bước 4: /qc:update-result", "engine report tính số và áp quyết định;\n"
         "subagent result-evaluator viết nhận xét.", "report.md\nresults.json\ndecisions.json"),
    ]
    for y, h, title, body, out in steps:
        c.box(left, y, width, h, title, body, "claude")
        c.box(rx, y, rw, h, body=out, size=8.6)
        c.arrow((left + width, y + h / 2), (rx, y + h / 2))
    c.box(left, 4.45, width, 1.15, "Cổng 1: người duyệt plan, đổi status thành approved",
          "Lần đo này: PBI 001 người duyệt; PBI 002, 004, 005 Claude làm thay", "replaced", title_size=9.2)
    c.box(left, 11.75, width, 1.45, "Cổng 2: người xác nhận hoặc bác từng nghi lỗi",
          "Lần đo này: phiên Claude làm thay", "replaced", title_size=9.2)
    c.box(rx, 11.55, rw, 1.85, "Ngoài phiên: score", "chạy lại trên bản đối chiếu;\nra nhóm (a), (c); scores/", "engine", size=8.6)
    for y0, y1 in ((1.35, 1.85), (4.0, 4.45), (5.6, 6.0), (7.75, 8.25), (11.0, 11.75), (13.2, 13.9)):
        c.arrow((mid, y0), (mid, y1))
    c.arrow((rx + rw / 2, 11.0), (rx + rw / 2, 11.55))
    c.arrow((rx, 12.48), (left + width, 12.48))
    for y, kind, text_ in ((16.15, "claude", "Skill: Claude làm, gọi engine khi cần"),
                           (16.65, "replaced", "Quyết định theo thiết kế là của người; lần đo này Claude làm thay một phần hoặc toàn bộ"),
                           (17.15, "engine", "Lệnh engine người chạy ngoài phiên Claude")):
        c.ax.add_patch(plt.Rectangle((0.25, y - 0.15), 0.75, 0.32, **BOX_STYLES[kind]))
        c.text(1.2, y, text_, 8.8, ha="left")
    c.save("hinh1-luong.png")


def fig_example():
    c = Canvas(16.0, 14.75)
    rows = [
        ("1. Yêu cầu", "pbi.md", "claude", "AC6: done_at do server đặt, giá trị client gửi bị bỏ qua", False),
        ("2. Nguồn", "wiki", "claude", "TSK-R10 [Tài liệu], câu trích từ đặc tả v2 của 2.7.0:\n"
         "«When the task was marked as done. Set by the server; ignored on write.»", False),
        ("3. Ca trong plan", "/qc:analyze", "claude", "002-api-16 (negative): tạo task done = true kèm done_at năm 2000;\n"
         "mong đợi done_at đọc lại khác giá trị đã gửi.\nDuyệt plan: một phiên Claude làm thay người.", False),
        ("4. Mã test", "/qc:generate", "claude", "// spec: TSK-R10\nexpect(Date.parse(created.done_at))\n"
         "  .not.toBe(Date.parse('2000-01-01T00:00:00Z'));", True),
        ("5. Chạy trên 2.7.0", "engine run", "engine", "assertion_failure ở 4/4 lượt, không chập chờn, không được sửa;\n"
         "ghi thành nghi lỗi D3", False),
        ("6. Bản đối chiếu", "engine score", "engine", "Fail 3/3 lượt trên 2.8.0: nhóm (c) fail cả hai,\n"
         "không phải ứng viên lỗi (a)", False),
        ("7. Quyết định", "Claude thay người", "replaced", "Gửi request kiểm lại: giá trị client gửi được lưu khi tạo task.\n"
         "XÁC NHẬN; engine đặt AC6 là «lỗi đã xác nhận»", False),
    ]
    for i, (head, who, kind, body, mono) in enumerate(rows):
        y = 0.15 + i * 2.1
        c.box(0.2, y, 3.7, 1.65, head, who, kind, title_size=9.2)
        c.box(4.3, y, 11.5, 1.65, body=body, size=8.2 if mono else 9, kind="plain")
        if i:
            c.arrow((2.05, y - 0.45), (2.05, y))
    c.save("hinh6-vi-du.png")


def make_figures():
    FIG.mkdir(exist_ok=True)
    setup_mpl()
    fig_arch()
    fig_flow()
    fig_example()
    fig_plan()
    fig_why()
    fig_runnable()
    fig_funnel()
    fig_score()
    fig_defects()
    fig_control()
    fig_rq6()


# ---------------------------------------------------------------- dựng Word
FONT = "Times New Roman"


def el(tag, **attrs):
    node = OxmlElement(tag)
    for key, value in attrs.items():
        node.set(qn("w:" + key), str(value))
    return node


def set_font(rpr_owner, name, size=None, bold=None, italic=None):
    rpr = rpr_owner.element.get_or_add_rPr()
    fonts = rpr.find(qn("w:rFonts"))
    if fonts is None:
        fonts = el("w:rFonts")
        rpr.insert(0, fonts)
    fonts.attrib.clear()
    for key in ("ascii", "hAnsi", "cs", "eastAsia"):
        fonts.set(qn("w:" + key), name)
    if size:
        rpr_owner.font.size = Pt(size)
    if bold is not None:
        rpr_owner.font.bold = bold
    if italic is not None:
        rpr_owner.font.italic = italic


class Builder:
    def __init__(self):
        self.blocks = []
        self.labels = {}
        self.cite_order = {}
        self.bookmark_id = 0

    # khai báo nội dung (hai lượt: gom trước, đánh số rồi mới dựng)
    def add(self, kind, **kw):
        self.blocks.append((kind, kw))

    def h(self, level, text, key=None, mode="num", brk=False):
        self.add("h", level=level, text=text, key=key, mode=mode, brk=brk)

    def p(self, text, style="Body", **kw):
        self.add("p", text=text, style=style, **kw)

    def bullets(self, items):
        for item in items:
            self.add("li", text=item, num="bullet")

    def numbered(self, items):
        self.add("restart")
        for item in items:
            self.add("li", text=item, num="decimal")

    def table(self, key, caption, rows, widths, center=(), size=11, keep=True, bold_first=False):
        assert abs(sum(widths) - TEXT_CM) < 0.05, (key, sum(widths))
        assert len(widths) == len(rows[0]), key
        self.add("table", key=key, caption=caption, rows=rows, widths=widths, center=set(center),
                 size=size, keep=keep, bold_first=bold_first)

    def figure(self, key, caption, file, width=TEXT_CM):
        self.add("figure", key=key, caption=caption, file=file, width=width)

    # ---- đánh số
    def number(self):
        count = {"tab": 0, "fig": 0, "eq": 0}
        heads = [0, 0, 0]
        appendix = 0
        for kind, kw in self.blocks:
            if kind == "h":
                if kw["mode"] == "num":
                    level = kw["level"]
                    heads[level - 1] += 1
                    for i in range(level, 3):
                        heads[i] = 0
                    label = ".".join(str(x) for x in heads[:level])
                elif kw["mode"] == "app":
                    appendix += 1
                    label = "Phụ lục " + "ABCDEFG"[appendix - 1]
                else:
                    continue
                if kw["key"]:
                    self.labels[("sec", kw["key"])] = label
            elif kind in ("table", "figure", "eq"):
                short = {"table": "tab", "figure": "fig", "eq": "eq"}[kind]
                count[short] += 1
                self.labels[(short, kw["key"])] = str(count[short])

    # ---- chữ trong dòng
    TOKEN = re.compile(r"(N~[^~]+~|\\\*|\*\*|\*|`[^`]*`|\[ĐIỀN[^\]]*\]|\[#[\d,]+\]|\{(?:tab|fig|sec|eq):\w+\})")

    def inline(self, par, text, bold=False, italic=False, size=None, lang=None):
        state = {"b": bold, "i": italic}

        def emit(piece, code=False, mark=False):
            if not piece:
                return
            r = par.add_run(piece)
            if state["b"]:
                r.bold = True
            if state["i"]:
                r.italic = True
            if size:
                r.font.size = Pt(size)
            if code:
                set_font(r, "Consolas", (size or 13) - 1.5)
            if mark:
                r.font.highlight_color = WD_COLOR_INDEX.YELLOW
            if lang:
                r._element.get_or_add_rPr().append(el("w:lang", val=lang))
            return r

        for part in self.TOKEN.split(text):
            if not part:
                continue
            if part.startswith("N~"):
                emit("N").italic = True
                emit(part[2:-1]).font.subscript = True
            elif part == "\\*":
                emit("*")
            elif part == "**":
                state["b"] = not state["b"]
            elif part == "*":
                state["i"] = not state["i"]
            elif part.startswith("`"):
                emit(part[1:-1], code=True)
            elif part.startswith("[ĐIỀN"):
                emit(part, mark=True)
            elif part.startswith("[#"):
                olds = [int(x) for x in part[2:-1].split(",")]
                for old in olds:
                    self.cite_order.setdefault(old, len(self.cite_order) + 1)
                nums = sorted(self.cite_order[o] for o in olds)
                groups = []
                for n in nums:
                    if groups and n == groups[-1][1] + 1:
                        groups[-1][1] = n
                    else:
                        groups.append([n, n])
                out = []
                for a, z in groups:
                    if z - a >= 2:
                        out.append(f"[{a}]–[{z}]")
                    else:
                        out += [f"[{n}]" for n in range(a, z + 1)]
                emit(", ".join(out))
            elif re.fullmatch(r"\{(tab|fig|sec|eq):\w+\}", part):
                kind, key = part[1:-1].split(":")
                switch = " \\r" if kind == "sec" else " \\* CHARFORMAT"
                self.field(par, f"REF _Ref_{kind}_{key}{switch} \\h", self.labels[(kind, key)],
                           bold=state["b"], italic=state["i"], size=size)
            else:
                emit(part)

    def field(self, par, instr, cached, bold=False, italic=False, size=None):
        def run_with(child):
            r = par.add_run()
            if bold:
                r.bold = True
            if italic:
                r.italic = True
            if size:
                r.font.size = Pt(size)
            r._element.append(child)
            return r

        run_with(el("w:fldChar", fldCharType="begin"))
        instr_el = el("w:instrText")
        instr_el.set(qn("xml:space"), "preserve")
        instr_el.text = f" {instr} "
        run_with(instr_el)
        run_with(el("w:fldChar", fldCharType="separate"))
        text = el("w:t")
        text.text = cached
        run_with(text)
        run_with(el("w:fldChar", fldCharType="end"))

    def bookmark(self, par, name, start_index=None, end=True):
        self.bookmark_id += 1
        start = el("w:bookmarkStart", id=self.bookmark_id, name=name)
        stop = el("w:bookmarkEnd", id=self.bookmark_id)
        p = par._p
        if start_index is None:
            ppr = p.pPr
            p.insert(1 if ppr is not None else 0, start)
        else:
            p.insert(start_index, start)
        p.append(stop)

    # ---- khung tài liệu
    def new_document(self):
        doc = Document()
        self.doc = doc
        styles = doc.styles
        normal = styles["Normal"]
        set_font(normal, FONT, 13)
        pf = normal.paragraph_format
        pf.space_before, pf.space_after, pf.line_spacing = Pt(0), Pt(6), 1.3
        pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        pf.widow_control = True
        normal.element.get_or_add_rPr().append(el("w:lang", val="vi-VN"))

        def make(name, base="Normal", size=None, bold=None, italic=None, font=FONT, style_id=None):
            try:
                st = styles[name]
            except KeyError:
                st = styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
            if style_id:
                st.element.set(qn("w:styleId"), style_id)
            if base:
                st.base_style = styles[base]
            set_font(st, font, size, bold, italic)
            st.font.color.rgb = RGBColor(0, 0, 0)
            return st

        body = make("Body")
        body.paragraph_format.first_line_indent = Cm(1)
        body.next_paragraph_style = body
        for level, size, italic, before, after in ((1, 15, False, 18, 12), (2, 13, False, 12, 6), (3, 13, True, 8, 4)):
            st = make(f"Heading {level}", size=size, bold=True, italic=italic)
            f = st.paragraph_format
            f.space_before, f.space_after, f.keep_with_next, f.keep_together = Pt(before), Pt(after), True, True
            f.alignment = WD_ALIGN_PARAGRAPH.LEFT
            f.line_spacing = 1.3
            f.first_line_indent = Cm(0)
            f.left_indent = Cm(0)
        title = make("Front Title", size=15, bold=True)
        title.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
        title.paragraph_format.space_after = Pt(12)
        title.paragraph_format.keep_with_next = True
        cap = make("Caption", size=12, bold=False, italic=False)
        cap.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
        cap.paragraph_format.space_before, cap.paragraph_format.space_after = Pt(6), Pt(6)
        cap.paragraph_format.line_spacing = 1.15
        cell = make("Cell", size=11)
        cell.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
        cell.paragraph_format.space_before = cell.paragraph_format.space_after = Pt(1)
        cell.paragraph_format.line_spacing = 1.0
        code = make("Code", size=8.5, font="Consolas")
        code.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
        code.paragraph_format.space_after = Pt(0)
        code.paragraph_format.line_spacing = 1.0
        code.element.get_or_add_pPr().append(parse_xml(f'<w:shd {nsdecls("w")} w:val="clear" w:color="auto" w:fill="F2F2F2"/>'))
        pic = make("Figure")
        pic.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
        pic.paragraph_format.keep_with_next = True
        pic.paragraph_format.space_before, pic.paragraph_format.space_after = Pt(6), Pt(0)
        pic.paragraph_format.line_spacing = 1.0
        for name in ("List Bullet", "List Number"):
            st = make(name)
            st.paragraph_format.space_after = Pt(3)
        ref = make("Reference", size=12)
        ref.paragraph_format.left_indent = Cm(1)
        ref.paragraph_format.first_line_indent = Cm(-1)
        ref.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.LEFT
        ref.paragraph_format.line_spacing = 1.15
        for name, sid, indent, tab, bold in (("toc 1", "TOC1", 0, 0.75, True), ("toc 2", "TOC2", 0.5, 1.6, False),
                                             ("toc 3", "TOC3", 1.0, 2.4, False), ("table of figures", "TableofFigures", 0, None, False)):
            st = make(name, size=12 if sid == "TableofFigures" else 13, bold=bold, style_id=sid)
            f = st.paragraph_format
            f.alignment = WD_ALIGN_PARAGRAPH.LEFT
            f.space_after, f.space_before = Pt(2), Pt(4 if sid == "TOC1" else 0)
            f.line_spacing = 1.15
            f.left_indent = Cm(indent)
            if tab:
                f.tab_stops.add_tab_stop(Cm(tab))
            else:
                f.left_indent, f.first_line_indent = Cm(1.8), Cm(-1.8)
            f.tab_stops.add_tab_stop(Cm(TEXT_CM), WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS)
            if not tab:
                f.right_indent = Cm(0)
        header = make("Header", size=11, italic=True)
        header.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        header.paragraph_format.space_after = Pt(0)
        footer = make("Footer", size=12)
        footer.paragraph_format.alignment = WD_ALIGN_PARAGRAPH.CENTER
        footer.paragraph_format.space_after = Pt(0)

        sec = doc.sections[0]
        sec.page_width, sec.page_height = Cm(21), Cm(29.7)
        sec.top_margin = sec.bottom_margin = sec.right_margin = Cm(2)
        sec.left_margin = Cm(3)
        sec.header_distance = sec.footer_distance = Cm(1)
        self.make_numbering()

    def make_numbering(self):
        numbering = self.doc.part.numbering_part.element

        def abstract(aid, levels):
            node = el("w:abstractNum", abstractNumId=aid)
            node.append(el("w:multiLevelType", val="multilevel"))
            for i, (fmt, text, left, hanging, suffix, style) in enumerate(levels):
                lvl = el("w:lvl", ilvl=i)
                lvl.append(el("w:start", val=1))
                lvl.append(el("w:numFmt", val=fmt))
                if style:
                    lvl.append(el("w:pStyle", val=style))
                if suffix:
                    lvl.append(el("w:suff", val=suffix))
                lvl.append(el("w:lvlText", val=text))
                lvl.append(el("w:lvlJc", val="left"))
                ppr = el("w:pPr")
                ppr.append(el("w:ind", left=left, hanging=hanging))
                lvl.append(ppr)
                node.append(lvl)
            first = numbering.find(qn("w:num"))
            if first is None:
                numbering.append(node)
            else:
                first.addprevious(node)

        def num(nid, aid, restart=False):
            node = el("w:num", numId=nid)
            node.append(el("w:abstractNumId", val=aid))
            if restart:
                over = el("w:lvlOverride", ilvl=0)
                over.append(el("w:startOverride", val=1))
                node.append(over)
            numbering.append(node)

        abstract(90, [("decimal", "%1.", 0, 0, "space", "Heading1"),
                      ("decimal", "%1.%2.", 0, 0, "space", "Heading2"),
                      ("decimal", "%1.%2.%3.", 0, 0, "space", "Heading3")])
        abstract(91, [("upperLetter", "Phụ lục %1.", 0, 0, "space", None)])
        abstract(92, [("bullet", "–", 1004, 360, None, None)])
        abstract(93, [("decimal", "%1.", 1004, 360, None, None)])
        num(90, 90)
        num(91, 91)
        num(92, 92)
        self.add_num = num
        self.next_num = 100
        for level in (1, 2, 3):
            self.set_num(self.doc.styles[f"Heading {level}"].element.get_or_add_pPr(), 90, level - 1)

    @staticmethod
    def set_num(ppr, nid, level=0):
        numpr = ppr.get_or_add_numPr()
        numpr.get_or_add_ilvl().val = level
        numpr.get_or_add_numId().val = nid

    # ---- dựng từng khối
    def render(self):
        self.number()
        current = None
        for kind, kw in self.blocks:
            if kind == "restart":
                self.next_num += 1
                current = self.next_num
                self.add_num(current, 93, restart=True)
                continue
            if kind == "li":
                par = self.doc.add_paragraph(style="List Bullet" if kw["num"] == "bullet" else "List Number")
                self.set_num(par._p.get_or_add_pPr(), 92 if kw["num"] == "bullet" else current)
                self.inline(par, kw["text"])
                continue
            getattr(self, "r_" + kind)(**kw)

    def r_h(self, level, text, key, mode, brk):
        par = self.doc.add_paragraph(style=f"Heading {level}")
        if brk:
            par.paragraph_format.page_break_before = True
        if mode == "plain":
            self.set_num(par._p.get_or_add_pPr(), 0, 0)
        elif mode == "front":
            self.set_num(par._p.get_or_add_pPr(), 0, 0)
            par.alignment = WD_ALIGN_PARAGRAPH.CENTER
        elif mode == "app":
            self.set_num(par._p.get_or_add_pPr(), 91, 0)
        self.inline(par, text)
        if key:
            self.bookmark(par, f"_Ref_sec_{key}")

    def r_p(self, text, style, align=None, indent=None, size=None, lang=None, keep=False, before=None, after=None):
        par = self.doc.add_paragraph(style=style)
        if align is not None:
            par.alignment = align
        if indent is not None:
            par.paragraph_format.first_line_indent = Cm(indent)
        if keep:
            par.paragraph_format.keep_with_next = True
        if before is not None:
            par.paragraph_format.space_before = Pt(before)
        if after is not None:
            par.paragraph_format.space_after = Pt(after)
        self.inline(par, text, size=size, lang=lang)

    def r_break(self):
        self.doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

    def r_section(self):
        self.doc.add_section(WD_SECTION.NEW_PAGE)

    def r_headerfooter(self, text):
        sec = self.doc.sections[-1]
        sec.header.is_linked_to_previous = False
        sec.footer.is_linked_to_previous = False
        par = sec.header.paragraphs[0]
        par.style = self.doc.styles["Header"]
        par.add_run(text)
        border = parse_xml(f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="4" w:space="2" w:color="808080"/></w:pBdr>')
        par._p.get_or_add_pPr().insert(1, border)
        foot = sec.footer.paragraphs[0]
        foot.style = self.doc.styles["Footer"]
        self.field(foot, "PAGE", "1")

    def r_front_title(self, text, brk):
        par = self.doc.add_paragraph(style="Front Title")
        par.paragraph_format.page_break_before = brk
        par.add_run(text)

    def r_toc(self, instr):
        par = self.doc.add_paragraph(style="toc 1" if "\\o" in instr else "table of figures")
        self.field(par, instr, "Cập nhật field để hiện danh mục.")

    def r_caption(self, kind, key, caption, keep):
        word = {"tab": "Bảng", "fig": "Hình"}[kind]
        par = self.doc.add_paragraph(style="Caption")
        par.paragraph_format.keep_with_next = keep
        start = len(par._p)
        r = par.add_run(word + " ")
        r.bold = True
        first_field = len(par._p)
        self.field(par, f"SEQ {word} \\* ARABIC", self.labels[(kind, key)], bold=True)
        last_field = len(par._p)
        dot = par.add_run(". ")
        dot.bold = True
        self.inline(par, caption, size=None)
        # bookmark chỉ bao số SEQ để REF ra đúng con số
        self.bookmark_id += 1
        a = el("w:bookmarkStart", id=self.bookmark_id, name=f"_Ref_{kind}_{key}")
        z = el("w:bookmarkEnd", id=self.bookmark_id)
        children = list(par._p)
        children[first_field].addprevious(a)
        children[last_field - 1].addnext(z)

    def r_table(self, key, caption, rows, widths, center, size, keep, bold_first):
        self.r_caption("tab", key, caption, True)
        t = self.doc.add_table(rows=len(rows), cols=len(widths))
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        t.autofit = False
        tblpr = t._tbl.tblPr
        style = tblpr.find(qn("w:tblStyle"))
        if style is not None:
            tblpr.remove(style)
        borders = "".join(f'<w:{s} w:val="single" w:sz="4" w:space="0" w:color="595959"/>'
                          for s in ("top", "left", "bottom", "right", "insideH", "insideV"))
        look = tblpr.find(qn("w:tblLook"))
        anchor = look if look is not None else None
        for xml in (f'<w:tblBorders {nsdecls("w")}>{borders}</w:tblBorders>',
                    f'<w:tblLayout {nsdecls("w")} w:type="fixed"/>',
                    f'<w:tblCellMar {nsdecls("w")}><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar>'):
            if anchor is not None:
                anchor.addprevious(parse_xml(xml))
            else:
                tblpr.append(parse_xml(xml))
        for grid, width in zip(t._tbl.tblGrid.findall(qn("w:gridCol")), widths):
            grid.set(qn("w:w"), str(int(width * 567)))
        for i, (row, values) in enumerate(zip(t.rows, rows)):
            trpr = row._tr.get_or_add_trPr()
            trpr.append(el("w:cantSplit"))
            if i == 0:
                trpr.append(el("w:tblHeader"))
            for j, (c, value) in enumerate(zip(row.cells, values)):
                c.width = Cm(widths[j])
                tcpr = c._tc.get_or_add_tcPr()
                if i == 0:
                    tcpr.append(parse_xml(f'<w:shd {nsdecls("w")} w:val="clear" w:color="auto" w:fill="D9D9D9"/>'))
                tcpr.append(el("w:vAlign", val="center" if i == 0 else "top"))
                par = c.paragraphs[0]
                par.style = self.doc.styles["Cell"]
                if i == 0 or j in center:
                    par.alignment = WD_ALIGN_PARAGRAPH.CENTER
                # bảng ngắn giữ nguyên một trang; bảng dài chỉ giữ tiêu đề với dòng đầu
                if (keep and i < len(rows) - 1) or i == 0:
                    par.paragraph_format.keep_with_next = True
                self.inline(par, value, bold=(i == 0) or (bold_first and j == 0), size=size)
        gap = self.doc.add_paragraph(style="Cell")
        gap.paragraph_format.space_after = Pt(4)

    def r_figure(self, key, caption, file, width):
        par = self.doc.add_paragraph(style="Figure")
        par.add_run().add_picture(str(FIG / file), width=Cm(width))
        self.r_caption("fig", key, caption, False)

    def r_eq(self, key, lhs, num, den):
        def run(text, normal):
            prop = '<m:rPr><m:nor/></m:rPr>' if normal else ""
            font = '<w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/><w:sz w:val="24"/></w:rPr>'
            return f'<m:r>{prop}{font}<m:t xml:space="preserve">{text}</m:t></m:r>'

        def term(spec):
            if isinstance(spec, tuple):
                base, lower = spec
                return f'<m:sSub><m:e>{run(base, False)}</m:e><m:sub>{run(lower, True)}</m:sub></m:sSub>'
            return run(spec, True)

        def seq(items):
            return "".join(term(x) for x in items)

        ns = 'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" ' + nsdecls("w")
        math = (f'<m:oMathPara {ns}><m:oMath>{seq(lhs)}{run(" = ", True)}'
                f'<m:f><m:num>{seq(num)}</m:num><m:den>{seq(den)}</m:den></m:f></m:oMath></m:oMathPara>')
        t = self.doc.add_table(rows=1, cols=2)
        t.autofit = False
        tblpr = t._tbl.tblPr
        style = tblpr.find(qn("w:tblStyle"))
        if style is not None:
            tblpr.remove(style)
        for grid, width in zip(t._tbl.tblGrid.findall(qn("w:gridCol")), (14.4, 1.6)):
            grid.set(qn("w:w"), str(int(width * 567)))
        t.rows[0]._tr.get_or_add_trPr().append(el("w:cantSplit"))
        left, right = t.rows[0].cells
        for c, width in ((left, 14.4), (right, 1.6)):
            c.width = Cm(width)
            c._tc.get_or_add_tcPr().append(el("w:vAlign", val="center"))
            c.paragraphs[0].style = self.doc.styles["Cell"]
        left.paragraphs[0]._p.append(parse_xml(math))
        par = right.paragraphs[0]
        par.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        par.add_run("(")
        start = len(par._p)
        self.field(par, "SEQ Congthuc \\* ARABIC", self.labels[("eq", key)])
        end = len(par._p)
        par.add_run(")")
        self.bookmark_id += 1
        children = list(par._p)
        children[start].addprevious(el("w:bookmarkStart", id=self.bookmark_id, name=f"_Ref_eq_{key}"))
        children[end - 1].addnext(el("w:bookmarkEnd", id=self.bookmark_id))

    def r_code(self, lines):
        for i, text in enumerate(lines):
            par = self.doc.add_paragraph(style="Code")
            par.paragraph_format.keep_with_next = i < len(lines) - 1
            par.add_run(text)
        gap = self.doc.add_paragraph(style="Cell")
        gap.paragraph_format.space_after = Pt(6)

    def r_refs(self):
        start = LINES.index("## Tài liệu tham khảo")
        entries = {}
        for text in LINES[start:]:
            m = re.match(r"^(\d+)\. (.+?)\. \*(.+?)\*(.*) (https://\S+) \((.+)\)$", text)
            if not m:
                continue
            old, authors, title, middle, url, level = int(m[1]), m[2], m[3], m[4].strip(), m[5], m[6]
            title = title.rstrip(".")
            label = re.match(r"^\(([^)]*)\)\. (.*)$", middle)
            if label:
                head = f"“{title}” ({label[1]}), {label[2]}"
            else:
                head = f"“{title}{'' if title.endswith('?') else ','}” {middle}"
            entries[old] = f"{authors}, {head} [Trực tuyến]: {url} (Mức đọc: {level})"
        assert sorted(entries) == list(range(1, 11)), sorted(entries)
        assert sorted(self.cite_order) == sorted(entries), ("chưa trích đủ", self.cite_order)
        for old, new in sorted(self.cite_order.items(), key=lambda kv: kv[1]):
            par = self.doc.add_paragraph(style="Reference")
            par.add_run(f"[{new}]\t")
            par.paragraph_format.tab_stops.add_tab_stop(Cm(1))
            self.inline(par, entries[old])

    def finish(self):
        first, front, body = self.doc.sections[0], self.doc.sections[1], self.doc.sections[2]
        for sec in (front, body):
            old = sec._sectPr.find(qn("w:pgNumType"))
            if old is not None:
                sec._sectPr.remove(old)
        for sec, fmt in ((front, "lowerRoman"), (body, "decimal")):
            node = el("w:pgNumType", fmt=fmt, start=1)
            sec._sectPr.find(qn("w:pgMar")).addnext(node)
        borders = "".join(f'<w:{s} w:val="thinThickSmallGap" w:sz="18" w:space="12" w:color="1F3864"/>'
                          for s in ("top", "left", "bottom", "right"))
        first._sectPr.find(qn("w:pgMar")).addnext(parse_xml(f'<w:pgBorders {nsdecls("w")}>{borders}</w:pgBorders>'))
        settings = self.doc.settings.element
        props = self.doc.core_properties
        props.title = "Sinh test API và test giao diện từ đặc tả bằng Claude Code"
        props.author = props.last_modified_by = ""
        props.comments = ""
        self.doc.save(OUT)


# ---------------------------------------------------------------- đọc theo mục của bao-cao.md
def md_blocks(number):
    """Các khối của mục có số `number` ("5.3" hoặc "6" cho phần mở đầu chương): p, bul, num, table, code, quote."""
    pattern = re.compile(rf"^### {re.escape(number)} " if "." in number else rf"^## {number}\. ")
    starts = [i for i, x in enumerate(LINES) if pattern.match(x)]
    assert len(starts) == 1, (number, len(starts))
    out, i = [], starts[0] + 1
    while i < len(LINES) and not re.match(r"^#{1,4} ", LINES[i]):
        text = LINES[i]
        if not text:
            i += 1
        elif text.startswith("```"):
            end = LINES.index("```", i + 1)
            out.append(("code", LINES[i + 1:end]))
            i = end + 1
        elif text.startswith("|"):
            end = i
            while end < len(LINES) and LINES[end].startswith("|"):
                end += 1
            rows = [[c.strip() for c in x.strip().strip("|").split(" | ")] for x in LINES[i:end] if not x.startswith("|---")]
            assert len({len(r) for r in rows}) == 1, (number, [len(r) for r in rows])
            out.append(("table", rows))
            i = end
        elif text.startswith("> "):
            out.append(("quote", text[2:]))
            i += 1
        else:
            m = re.match(r"^(- |\d+\. )(.*)$", text)
            if not m:
                out.append(("p", text))
            else:
                kind = "bul" if m[1] == "- " else "num"
                if out and out[-1][0] == kind:
                    out[-1][1].append(m[2])
                else:
                    out.append((kind, [m[2]]))
            i += 1
    assert out, number
    return out


def md_title(number):
    hit = [x for x in LINES if re.match(rf"^### {re.escape(number)} ", x)]
    assert len(hit) == 1, number
    return hit[0].split(" ", 2)[2]


def render_md(b, number, tables=(), subs=()):
    """Dựng một mục lấy nguyên từ bao-cao.md. tables: (khóa, chú thích, bề rộng cột) theo thứ tự bảng trong mục.
    subs: thay câu dẫn (đổi "bảng sau", số mục) thành tham chiếu chéo; chuỗi cũ phải có trong mục."""
    tables = list(tables)
    used = set()

    def fix(text):
        for old, new in subs:
            if old in text:
                used.add(old)
                text = text.replace(old, new)
        return text

    for kind, data in md_blocks(number):
        if kind == "p":
            b.p(fix(data))
        elif kind == "quote":
            b.p(fix(data), style="Normal", indent=0, size=12)
        elif kind == "bul":
            b.bullets([fix(x) for x in data])
        elif kind == "num":
            b.numbered([fix(x) for x in data])
        elif kind == "code":
            b.add("code", lines=data)
        else:
            key, caption, widths = tables.pop(0)
            b.table(key, caption, [[fix(c) for c in r] for r in data], widths, keep=len(data) <= 8)
    assert not tables, (number, "thiếu bảng")
    assert used == {old for old, _ in subs}, (number, {old for old, _ in subs} - used)


def section(b, number, key=None, **kw):
    b.h(2, md_title(number), key)
    render_md(b, number, **kw)


def check_example():
    """Ví dụ ở chương 6 phải trùng sản phẩm thật."""
    pbi = (ROOT / "bench/vikunja/qc/pbi/002/pbi.md").read_text(encoding="utf-8")
    quote = next(d for k, d in md_blocks("6.1") if k == "quote")
    assert quote.split("): ", 1)[1] in pbi
    wiki = (ROOT / "bench/vikunja/wiki/nghiep-vu-task.md").read_text(encoding="utf-8")
    assert "\n".join(next(d for k, d in md_blocks("6.2") if k == "code")) in wiki
    case = next(c for c in plan_cases("qckit-002") if c["tcId"] == "002-api-16")
    rows = dict(next(d for k, d in md_blocks("6.3") if k == "table")[1:])
    assert rows["Tiêu đề"].replace("`", "") == case["title"].replace("`", "")
    assert (case["layer"], case["type"], case["priority"], case["assumption"], case["ac"]) == ("api", "negative", "P2", False, ["AC6"])
    for row, item in zip(("Then 1 (mong đợi)", "Then 2 (mong đợi)"), case["then"]):
        assert case["data"]["doneAt"] in rows[row] if "2000" in item["expect"] else True
    frozen = FROZEN_TEST.read_text(encoding="utf-8").split("\n")
    at = next(i for i, x in enumerate(frozen) if x.startswith("test('002-api-16"))
    for text in next(d for k, d in md_blocks("6.4") if k == "code"):
        if text and not text.lstrip().startswith("// ... rút gọn"):
            at = frozen.index(text, at) + 1
    run = json.loads((KQ / "qckit-002/run.json").read_text(encoding="utf-8"))
    got = next(t for t in run["latest"]["tests"] if t["tcId"] == "002-api-16")
    assert got["runs"] == ["assertion_failure"] * 4 and not got["flaky"] and not got["changed"]
    score = json.loads((KQ / "qckit-002/score.json").read_text(encoding="utf-8"))
    for suite in score["suites"].values():
        got = next(t for t in suite["tests"] if t["tcId"] == "002-api-16")
        assert got["verdict"] == "failBoth" and got["variant"]["runs"] == ["assertion_failure"] * 3


# ---------------------------------------------------------------- nội dung
def cover(b):
    c = WD_ALIGN_PARAGRAPH.CENTER

    def line_(text, size=13, before=0, after=6, bold=False):
        b.p(f"**{text}**" if bold else text, style="Normal", align=c, size=size, before=before, after=after)

    line_("[ĐIỀN: tên trường]", 15, bold=True)
    line_("[ĐIỀN: khoa]", 14)
    line_("BÁO CÁO ĐỀ TÀI MÔN HỌC C2", 16, before=96, after=30, bold=True)
    line_("SINH TEST API VÀ TEST GIAO DIỆN TỪ ĐẶC TẢ BẰNG CLAUDE CODE:", 18, after=4, bold=True)
    line_("THIẾT KẾ QC KIT VÀ CÁCH ĐO", 18, after=4, bold=True)
    line_("TRÊN VIKUNJA, GITEA VÀ INVENTREE", 18, after=24, bold=True)
    line_("*Đề bài: " + line("**Báo cáo đề tài C2.**").split('Đề bài: "')[1].rstrip('"') + "*", 13, after=84)
    for label, value in (("Người thực hiện", "[ĐIỀN: họ tên, mã học viên]"), ("Lớp, môn học", "[ĐIỀN: lớp, môn]"),
                         ("Giảng viên", "[ĐIỀN: họ tên giảng viên]")):
        b.p(f"{label}: {value}", style="Normal", align=WD_ALIGN_PARAGRAPH.LEFT, indent=3.2, size=14)
    line_("[ĐIỀN: địa điểm], tháng 12/2026", 13, before=130)


def front(b):
    b.add("section")
    b.add("headerfooter", text="QC Kit: sinh test API và giao diện từ đặc tả. Báo cáo đề tài C2")
    b.h(1, "TÓM TẮT", mode="front")
    b.p(line("Đề tài xây dựng **QC Kit**"), size=11)
    b.p(line("Hạng mục 001 (vòng đời dự án và phân quyền)"), size=11)
    b.p(line("Một phiên đối chứng không plugin (B0) trên 001"), size=11)
    b.p("**Lưu ý về người đánh giá:** " + sub(line("**Trạng thái bản này:**"), ("**Trạng thái bản này:** đ", "Đ")), size=11)
    b.p("**Từ khóa:** sinh test tự động; kiểm thử REST API; kiểm thử giao diện web; mô hình ngôn ngữ lớn; "
        "Claude Code; Playwright; OpenAPI; độ khớp đặc tả.", indent=0, size=11)

    b.h(1, "ABSTRACT", mode="front", brk=True)
    en = dict(lang="en-US", size=12)
    b.p("This project builds **QC Kit**, a plugin (add-on package) for Claude Code (Anthropic's language-model-based coding tool), to generate REST API and web UI tests from specifications using Playwright (a test automation library). The user provides a requirement description, the API specification and documentation, and receives a test plan, a test suite, run results and a report per acceptance criterion. Claude reads the specification, writes a plan, and writes and repairs the tests; an **engine** written in Node, which calls no language model, freezes the suite, runs it, classifies the results and computes the metrics. The tool is evaluated on three open-source applications, Vikunja 2.7.0 (task management, two requirement items), Gitea 1.27.0 (Git hosting and issues, one item) and InvenTree 1.7.0 (inventory and purchase orders, one item, chosen as a harder application); the suites are re-run on a newer release (2.8.0, 1.27.3, 1.7.5) to find defect candidates. Each item has only one generation session; the results are descriptive only.", **en)
    b.p('Item 001 produced 56 tests (45 API, 11 UI), 55/56 executable before repair and 56/56 after one repair round. Item 002 had 45 planned cases and produced 43 tests (33 API, 10 UI), 41/43 before and 43/43 after one round. Item 004 had 45 planned cases and produced 38 tests (35 API, 3 UI), 38/38 executable without repair. Item 005 produced 64 tests (47 API, 17 UI), 61/64 executable, 51/64 passing, 2 flaky, no repair round. Counted against planned cases, 198/210 were executable after repair. The two-release comparison gave 0, 2, 0 and 0 defect candidates, none confirmed. After re-checking, **6 defects were confirmed** (one in 002, two in 004, three in 005); all six fail on both releases, so the comparison did not catch them.', **en)
    b.p('A control session without the plugin (B0) on 001 had 81/81 executable tests, exposed the same 5 failing behaviours and had no candidate and no confirmed defect: **no advantage of QC Kit in executability or number of defects could be measured**. On a sample of 40 rules (10 per item), the QC Kit suites correctly checked 38/40 (executable tests only: 37/40), with no wrong expectation found (0/38). This depends on the grader: on item 005 alone, a strict reading of the quoted sentences gives 6/10 correctly checked and 3/9 wrong expectations.', **en)
    b.p('**Note on the evaluators:** approval of plan 002 and of requirement items and plans 004 and 005, suspected-defect decisions and conformance grading were done by **Claude sessions** under delegation from the project author, **not by a human**; being from the same model family that generated the tests, this is less reliable than a human.', **en)
    b.p("**Keywords:** automated test generation; REST API testing; web UI testing; large language models; "
        "Claude Code; Playwright; OpenAPI; specification conformance.", indent=0, **en)

    b.add("front_title", text="MỤC LỤC", brk=True)
    b.add("toc", instr='TOC \\o "1-2" \\h \\z \\u')
    b.h(1, "DANH MỤC HÌNH", mode="front", brk=True)
    b.add("toc", instr='TOC \\h \\z \\c "Hình"')
    b.h(1, "DANH MỤC BẢNG", mode="front", brk=True)
    b.add("toc", instr='TOC \\h \\z \\c "Bảng"')

    b.h(1, "DANH MỤC TỪ VIẾT TẮT VÀ THUẬT NGỮ", mode="front", brk=True)
    b.p("Các từ viết tắt và thuật ngữ dùng trong báo cáo được liệt kê ở Bảng {tab:terms}; chương {sec:background} giải "
        "thích các khái niệm chính.")
    b.table("terms", "Từ viết tắt và thuật ngữ", table("| Thuật ngữ | Nghĩa trong báo cáo"), [3.9, 12.1], size=11, keep=False)


REQ_REFS = [("5.5; 9.2", "{sec:gen}; {sec:rq1}"), ("5.5; 9.1", "{sec:gen}; {sec:sessions}"), ("8.2", "{sec:inputs}"),
            ("5.6; 6.4", "{sec:runtest}; {sec:excode}"), ("8.4; 9.2", "{sec:metrics}; {sec:rq1}"),
            ("8.5; 9.3", "{sec:defmethod}; {sec:rq2}")]


def introduction(b):
    b.h(1, "Giới thiệu", "intro")
    section(b, "1.1", "overview", tables=[("overview", "QC Kit trong một bảng: người dùng, đầu vào, đầu ra", [3.2, 12.8])],
            subs=[("trong bảng sau.", "trong Bảng {tab:overview}."), ("(mục 5.10)", "(mục {sec:roles})")])
    b.h(2, md_title("1.2"), "req")
    rows = table("| Yêu cầu của đề")
    for row, (old, new) in zip(rows[1:], REQ_REFS):
        assert row[4] == old, row
        row[4] = new
    assert len(rows) == len(REQ_REFS) + 1
    b.p(sub(line("Đề C2 yêu cầu sinh test API"), ("Bảng sau", "Bảng {tab:req}")))
    b.table("req", "Đối chiếu yêu cầu của đề với phần đáp ứng (mục là mục của báo cáo)", rows,
            [2.5, 3.1, 3.6, 5.1, 1.7], size=10.5, keep=False, bold_first=True)
    b.h(2, "Bối cảnh")
    b.p("Đề bài của đề tài C2: “" + line("**Báo cáo đề tài C2.**").split('Đề bài: "')[1].rstrip('"') + "”")
    b.p(line("Cho đặc tả của một ứng dụng web"))
    b.h(2, "Mục tiêu")
    b.p("Mục tiêu của đề tài là:")
    b.numbered([
        "sinh test tự động cho REST API và giao diện web từ đặc tả OpenAPI, tài liệu nghiệp vụ và kịch bản người dùng;",
        "đo tỉ lệ chạy được của test sinh ra và số lỗi phát hiện, là hai điều đề bài yêu cầu;",
        "xem test sinh ra khớp đặc tả đến mức nào, vì test chạy được hay pass chưa chắc kiểm đúng điều đặc tả yêu cầu.",
    ])
    b.h(2, "Câu hỏi nghiên cứu", "rqs")
    b.p("Sáu câu hỏi nghiên cứu và trạng thái trả lời của từng câu được nêu ở Bảng {tab:rq}; câu trả lời ngắn nằm đầu mỗi "
        "mục của chương {sec:results} và ở mục {sec:answers}.")
    b.table("rq", "Câu hỏi nghiên cứu và trạng thái trong báo cáo", table("| Mã | Câu hỏi |"), [1.4, 8.4, 6.2], center=(0,))
    b.p(sub(line("RQ1–RQ5 cùng hai giả thuyết"), ("(xem 5.10)", "(xem mục {sec:roles})")))
    b.h(2, "Phạm vi")
    b.p("Công cụ được đo trên ba ứng dụng: Vikunja 2.7.0 (API v2; bộ test được chạy lại trên 2.8.0) với PBI "
        "001 và 002, Gitea 1.27.0 (chạy lại trên 1.27.3) với PBI 004, và InvenTree 1.7.0 (chạy lại trên 1.7.5) "
        "với PBI 005; **PBI 003 không thực hiện**. Cấu hình "
        "đối chứng B0 chỉ đo một phiên trên PBI 001. **RQ5 không thực hiện**. Vì hạn nộp, mỗi hạng mục yêu cầu "
        "chỉ một phiên sinh test, không lặp, không kiểm giả thuyết; kết quả chỉ mang tính mô tả. Các quyết định "
        "nghi lỗi, việc chấm RQ6, duyệt plan PBI 002, duyệt PBI và plan PBI 004 và 005 do các phiên Claude làm theo uỷ "
        "quyền, không phải người.")
    b.h(2, "Đóng góp")
    b.p("Trong phạm vi trên, đề tài tạo ra:")
    b.bullets(next(d for k, d in md_blocks("1.4") if k == "bul"))
    b.p("Các số đo này chưa phải bằng chứng về chất lượng test nói chung.")
    b.p("Phần còn lại của báo cáo gồm kiến thức nền (chương {sec:background}), công trình liên quan (chương {sec:related}), "
        "thành phần của QC Kit (chương {sec:tool}), cách công cụ hoạt động (chương {sec:how}), một ví dụ xuyên suốt "
        "(chương {sec:example}), cách cài và dùng (chương {sec:install}), thiết kế thực nghiệm (chương {sec:method}), kết "
        "quả (chương {sec:results}), thảo luận (chương {sec:discuss}), mối đe dọa tính hợp lệ (chương {sec:threats}) và kết "
        "luận (chương {sec:concl}).")


def background(b):
    b.h(1, "Kiến thức nền và thuật ngữ", "background")
    b.p(line("Chương này giải thích các khái niệm cần để hiểu phần sau.") + " Bảng thuật ngữ nằm ở đầu báo cáo "
        "(Bảng {tab:terms}).")
    for number in ("2.1", "2.2", "2.3", "2.4", "2.5"):
        section(b, number)


def related(b):
    b.h(1, "Công trình liên quan", "related")
    for title, start in (("Sinh test REST API bằng mô hình ngôn ngữ", "**Sinh test REST API bằng mô hình ngôn ngữ:**"),
                         ("Chất lượng test do mô hình viết", "**Chất lượng test do mô hình viết:**"),
                         ("Kỳ vọng đúng hay sai", "**Kỳ vọng đúng hay sai:**"),
                         ("Phân loại test fail", "**Phân loại test fail:**"),
                         ("Phương pháp nghiên cứu thực nghiệm", "**Phương pháp:**")):
        b.h(2, title)
        text = line(start)[len(start):].strip()
        b.p(cites(text[0].upper() + text[1:]))
    b.h(2, "Vị trí của đề tài và giới hạn tra cứu")
    b.p(cites(sub(line("Các số đo ở mục 8 là"), ("ở mục 8", "ở chương {sec:method}"))))
    b.p(cites(sub(line("Trong dự án này chỉ [8]"), ("ở mục Tài liệu tham khảo", "ở danh mục Tài liệu tham khảo"))))


def components(b):
    b.h(1, "Công cụ QC Kit: thành phần", "tool")
    section(b, "4.1", "arch", tables=[("comp", "Các thành phần của QC Kit", [2.9, 4.6, 8.5])],
            subs=[("Bảng sau liệt kê các thành phần.",
                   "Hình {fig:arch} vẽ quan hệ giữa chúng và Bảng {tab:comp} liệt kê từng thành phần.")])
    b.figure("arch", "Kiến trúc thành phần của QC Kit", "hinh0-kien-truc.png", 15.6)
    b.h(2, md_title("4.2"), "skills")
    b.p("Bảng {tab:skills} nêu bốn lệnh người dùng gõ.")
    render_md(b, "4.2", tables=[("skills", "Bốn skill của QC Kit", [4.0, 4.4, 2.9, 4.7])])
    b.h(2, md_title("4.3"), "agents")
    b.p("Ba subagent chỉ đọc và tìm trong file; nơi gọi và đầu ra của chúng ở Bảng {tab:agents}.")
    render_md(b, "4.3", tables=[("agents", "Ba subagent", [3.2, 2.9, 4.9, 5.0])])
    section(b, "4.4", "engine", tables=[("engine", "Các lệnh của engine", [2.3, 9.5, 4.2])],
            subs=[("4 vượt giới hạn quy trình.", "4 vượt giới hạn quy trình. Các lệnh được liệt kê ở Bảng {tab:engine}.")])
    b.h(2, md_title("4.5"), "config")
    b.p("Mỗi dự án khai báo một file cấu hình; các trường chính ở Bảng {tab:config}.")
    render_md(b, "4.5", tables=[("config", "Các trường chính của qc.config.json", [4.8, 11.2])])
    section(b, "4.6", "wiki", tables=[("labels", "Nhãn nguồn trong wiki", [3.8, 12.2])],
            subs=[("Mỗi mục mang một nhãn:", "Mỗi mục mang một trong ba nhãn ở Bảng {tab:labels}.")])


def operation(b):
    b.h(1, "Cách QC Kit hoạt động", "how")
    section(b, "5.1", "flow", tables=[("steps", "Luồng làm việc theo thiết kế: ai làm, đọc gì, ghi gì, khi nào đi tiếp",
                                       [3.3, 2.7, 3.4, 3.2, 3.4])],
            subs=[("ghi file cho bước sau.",
                   "ghi file cho bước sau. Hình {fig:flow} vẽ luồng này và Bảng {tab:steps} ghi từng bước; những bước theo "
                   "thiết kế là của người nhưng lần đo này Claude làm thay được đánh dấu riêng trên hình.")])
    b.figure("flow", "Luồng bốn bước của QC Kit, hai cổng người quyết và bước chấm ngoài phiên", "hinh1-luong.png", 15.4)
    section(b, "5.2", "prepare")
    section(b, "5.3", "analyze")
    section(b, "5.4", "gate")
    section(b, "5.5", "gen")
    section(b, "5.6", "runtest", tables=[("classes", "Phân loại kết quả của một test và quyền sửa", [4.4, 6.0, 5.6])],
            subs=[("theo bảng sau.", "theo Bảng {tab:classes}.")])
    section(b, "5.7", "update")
    section(b, "5.8", "score")
    b.h(2, md_title("5.9"), "why")
    b.p("Bảng {tab:why} tóm tắt lý do của từng quyết định thiết kế.")
    render_md(b, "5.9", tables=[("why", "Lý do của các quyết định thiết kế", [5.2, 10.8])])
    b.h(2, md_title("5.10"), "roles")
    b.p(line("**Vai trò của AI và người.**").replace("**Vai trò của AI và người.** ", ""))
    b.p(line("**Lần đo này khác thiết kế.**"))
    section(b, "5.11", "trace")
    b.h(2, "Kiểm chứng công cụ", "verify")
    b.p("Phần này là kiểm chứng bản thân công cụ, **không phải kết quả đo**.")
    render_md(b, "5.12", subs=[("xem mục 13", "xem {sec:appA}")])


def example(b):
    check_example()
    b.h(1, "Ví dụ xuyên suốt: ca 002-api-16", "example")
    render_md(b, "6")
    b.p("Hình {fig:example} tóm tắt bảy chặng; các mục sau đi qua từng chặng.")
    b.figure("example", "Một ca đi từ yêu cầu đến quyết định (nguồn: bench/vikunja/ket-qua/qckit-002/ và nghi-loi-002.md)",
             "hinh6-vi-du.png", 15.4)
    section(b, "6.1", "exac")
    section(b, "6.2", "exrule")
    section(b, "6.3", "excase", tables=[("excase", "Ca 002-api-16 trong plan", [4.4, 11.6])],
            subs=[("đề xuất ca sau.", "đề xuất ca ở Bảng {tab:excase}.")])
    section(b, "6.4", "excode", subs=[("Bản đầy đủ nằm trong file nói trên và ở phụ lục của bản Word.",
                                       "Bản đầy đủ ở {sec:appC}.")])
    section(b, "6.5", "exrun")
    section(b, "6.6", "exscore")
    section(b, "6.7", "exdecide", tables=[("recheck", "Kiểm lại bằng request trên Vikunja 2.7.0 (do phiên Claude làm)",
                                            [6.2, 4.4, 5.4])],
            subs=[("không kiểm qua giao diện):", "không kiểm qua giao diện); kết quả ở Bảng {tab:recheck}.")])


def installation(b):
    b.h(1, "Cài đặt và sử dụng", "install")
    render_md(b, "7")


def method(b):
    b.h(1, "Thiết kế thực nghiệm", "method")
    b.h(2, "Đối tượng đo", "subject")
    b.h(3, "Vikunja")
    b.p(line("**Vikunja** (quản lý dự án"))
    b.h(3, "Gitea")
    b.p(line("**Gitea** (phần mềm mã nguồn mở"))
    b.h(3, "InvenTree")
    b.p(line("**InvenTree** (phần mềm mã nguồn mở"))
    b.h(2, "Dữ liệu đầu vào", "inputs")
    b.p("Trên Vikunja, đầu vào gồm ba PBI ở Bảng {tab:pbi}, trong đó PBI 003 cuối cùng không được đo.")
    b.table("pbi", "Ba hạng mục yêu cầu (PBI) trên Vikunja", table("| PBI | Nội dung"), [1.4, 8.4, 1.6, 4.6], center=(0, 2))
    b.p(line("Wiki có 80 kịch bản"))
    b.p(line("**PBI 004 (Gitea)** gồm"))
    b.p(line("**PBI 005 (InvenTree)** là"))
    b.h(2, "Quy trình một phiên và đối chứng B0", "process")
    b.p(sub(line("Trong báo cáo, \"một phiên\""), ("(thực tế: 5.10)", "(thực tế: mục {sec:roles})")))
    b.p(line("Đối chứng **B0**"))
    b.p(line("Trên Gitea, PBI 004 đi cùng quy trình"))
    b.p(line("Trên InvenTree, PBI 005 cũng không có"))
    b.h(2, "Độ đo khả năng chạy", "metrics")
    b.p(line("**N** là số test khai báo"))
    b.p("Định nghĩa của từng số đo được nêu ở Bảng {tab:metrics} và viết thành công thức từ ({eq:run}) đến ({eq:keep}).")
    b.table("metrics", "Số đo tự động, định nghĩa theo mã engine", table("| Số đo | Định nghĩa"), [5.0, 11.0], bold_first=True)
    n = ["N"]
    b.add("eq", key="run", lhs=[("T", "chạy được")], num=[("N", "pass"), " + ", ("N", "af")], den=n)
    b.add("eq", key="runem", lhs=[("T", "chạy được, gồm lệch phần tử")], num=[("N", "pass"), " + ", ("N", "af"), " + ", ("N", "em")], den=n)
    b.add("eq", key="pass", lhs=[("T", "pass")], num=[("N", "pass")], den=n)
    b.add("eq", key="stable", lhs=[("T", "pass ổn định")], num=[("N", "pass ổn định")], den=n)
    b.add("eq", key="flaky", lhs=[("T", "chập chờn")], num=[("N", "chập chờn")], den=n)
    b.add("eq", key="keep", lhs=[("T", "giữ lại")], num=[("N", "không bị loại, không mất")], den=n)
    b.p("Trong đó N~pass~ là số test pass, N~af~ là số test fail do phép kiểm (`assertion_failure`) và N~em~ là số test "
        "lệch phần tử (`element_mismatch`).", indent=0, before=4)
    b.p(line("Không tính là chạy được:"))
    b.h(2, "Số lỗi phát hiện", "defmethod")
    b.p(sub(line("Mỗi test được so giữa bản đo và bản đối chiếu"), ("cùng một loại.", "cùng một loại. Các nhóm so sánh được định nghĩa ở Bảng {tab:groups}.")))
    b.table("groups", "Phân nhóm khi so hai phiên bản", table("| Nhóm | Điều kiện"), [3.6, 7.2, 5.2])
    b.p(line("Bộ gốc và bộ sau sửa được chấm riêng"))
    b.h(2, "Độ khớp đặc tả (RQ6)", "rq6method")
    b.p(line("Đơn vị chấm là **một quy tắc nhãn Tài liệu"))
    b.p(line("Mỗi phép kiểm được gắn nhãn:"))
    b.p("Hai số của RQ6 tính theo công thức ({eq:cover}) và ({eq:wrong}), với Đ, S, M, C lần lượt là số quy tắc Đúng, Sai, "
        "Mâu thuẫn và Chưa kiểm.", keep=True)
    b.add("eq", key="cover", lhs=["Được kiểm đúng"], num=["Đ"], den=["Đ + S + M + C"])
    b.add("eq", key="wrong", lhs=["Kỳ vọng sai"], num=["S + M"], den=["Đ + S + M"])
    b.p(line("Báo hai lớp:"), before=4)
    b.p(line("Thiết kế là người chấm, trước khi xem kết quả chạy."))
    b.h(2, "Chống chép hành vi ứng dụng và chống rò đáp án", "leak")
    b.p("Bảng {tab:leak} nêu các nguy cơ làm sai số đo, biện pháp và mức bảo đảm của từng biện pháp.")
    rows = table("| Nguy cơ | Biện pháp")
    assert sum("(mục 5.12)" in c for r in rows for c in r) == 1
    rows = [[c.replace("(mục 5.12)", "(mục {sec:verify})") for c in r] for r in rows]
    b.table("leak", "Chống chép hành vi ứng dụng và chống rò đáp án", rows, [4.0, 8.4, 3.6], keep=False)


def body(b):
    b.add("section")
    for chapter in (introduction, background, related, components, operation, example, installation, method,
                    results, discussion):
        chapter(b)


def results(b):
    b.h(1, "Kết quả", "results")
    b.p(line("Số đo tự động lấy nguyên từ đầu ra"))
    b.h(2, "Các phiên đã chạy", "sessions")
    b.p(sub(line("Mọi phiên chạy ngày 2026-12-05"), ("(bản sau khi thêm câu vào skill).",
            "(bản sau khi thêm câu vào skill). Diễn biến từng bước ghi ở Bảng {tab:sessions} (Vikunja) và Bảng {tab:sessions4} (Gitea, InvenTree), cơ cấu plan ở Bảng {tab:plan}.")))
    b.table("sessions", "Diễn biến các phiên đo QC Kit trên Vikunja", table("| Bước | PBI 001 | PBI 002"), [3.2, 6.6, 6.2], keep=False, bold_first=True)
    b.table("sessions4", "Diễn biến phiên đo trên Gitea (PBI 004) và InvenTree (PBI 005)", table("| Bước | PBI 004"), [3.2, 5.9, 6.9], keep=False,
            bold_first=True)
    plan = table("| Plan | Ca |")
    plan[0] = ["Plan", "Ca", "API", "Giao diện", "happy", "negative", "boundary", "business-rule", "state", "Giả định"]
    assert len(plan) == 1 + len(PLUGIN_SESSIONS)
    for row, key in zip(plan[1:], ("001", "002", "004", "005")):
        d = DATA["plan"][key]
        assert [int(x) for x in row[1:]] == [d[k] for k in ("cases", "api", "ui", "happy", "negative", "boundary", "business_rule", "state", "assumption")]
    b.table("plan", "Cơ cấu plan của bốn PBI", plan, [1.9, 0.9, 1.0, 1.6, 1.5, 1.9, 2.0, 1.9, 1.4, 1.9], center=range(1, 10), size=11)
    shares = ", ".join(f"{DATA['plan'][s['pbi']]['api']}/{DATA['plan'][s['pbi']]['cases']}" for s in PLUGIN_SESSIONS)
    b.p("Hình {fig:plan} vẽ cơ cấu đó. Nhận xét: cả bốn plan có đủ năm loại ca, gồm cả ca bị từ chối và ca biên chứ không "
        f"chỉ luồng đúng; phần lớn là ca API ({shares}).")
    b.figure("plan", "Cơ cấu plan của QC Kit theo loại và theo lớp (nguồn: plan.json trong bench/<ứng dụng>/ket-qua/)",
             "hinh7-plan.png", 14.6)
    b.p(line("Hai plan trên Vikunja có ca cho mọi AC;"))
    b.p(line("**PBI 004:** plan có ca"))
    b.p(line("**PBI 005:** plan có ca"))
    b.p(line("**Khác biệt khi đo trên InvenTree.**"))
    b.p(sub(line("**Kiểm nhật ký:**"), ("Phiên chạy của B0: xem mục 11.", "Phiên chạy của B0: xem chương {sec:threats}.")))

    # RQ1
    b.h(2, "RQ1: Khả năng chạy của test sinh ra", "rq1")
    b.p(line("**Trả lời ngắn cho RQ1:**"))
    rows = [["PBI, lớp", "Thời điểm", "N", "Chạy được", "Pass", "Pass ổn định", "Chập chờn", "Giữ lại", "Đổi thân"]]
    md_rows = table("| PBI, lớp | Thời điểm")[1:]
    i = 0
    for key, name in (("qckit-001", "001"), ("qckit-002", "002"), ("qckit-004", "004"), ("qckit-005", "005")):
        total_changed = 0
        for layer, label in (("api", "API"), ("ui", "giao diện")):
            for when, wl in (("before", "Trước sửa"), ("after", "Sau sửa")):
                d = RUNS[key][when][layer]
                changed = md_rows[i][8]
                row = [f"{name} {label}", wl, str(d["totals"]["declared"])] + \
                      [frac(d[m]) for m in ("executable", "pass", "stablePass", "flaky", "retention")] + [changed]
                assert row == md_rows[i], (row, md_rows[i])
                assert d["executable"] == d["executableWithElementMismatch"] or (key, layer) == ("qckit-005", "ui")
                rows.append(row)
                if when == "after":
                    total_changed += int(changed)
                i += 1
        assert total_changed == RUNS[key]["changedBodies"]
    b.p(sub(line("Số đếm trên N, từ `run.json`"), ("nên lược.", "nên lược. Số theo từng lớp ghi ở Bảng {tab:rq1}; "
            "Hình {fig:runnable} vẽ số gộp hai lớp của năm phiên đã đo, kể cả B0 (mục {sec:rq3}).")))
    b.table("rq1", "Khả năng chạy và pass theo lớp, trước và sau sửa (QC Kit)", rows,
            [2.5, 2.0, 0.9, 1.7, 1.6, 1.8, 1.9, 1.7, 1.9], center=range(2, 9))
    whole = line("Gộp hai lớp: PBI 001 chạy được")
    first, rest = whole.split(" ui-07 được thêm hai lệnh chờ;")
    b.p(first)
    b.p("Nhận xét từ Hình {fig:runnable}: phần lớn test chạy được ngay trước khi sửa; vòng sửa chỉ thêm rất ít. Chạy được "
        "không có nghĩa là pass hay kiểm đúng.")
    b.figure("runnable", "Tỉ lệ chạy được và tỉ lệ pass trước và sau sửa; số test mỗi cấu hình khác nhau nên không so trực "
             "tiếp được (nguồn: run.json)", "hinh2-chay-duoc.png", 15.0)

    # RQ2
    b.h(2, "RQ2: Ứng viên lỗi và lỗi được xác nhận", "rq2")
    b.p(line("**Trả lời ngắn cho RQ2:**"))
    totals = [sum(x) for x in zip(*[funnel_values(s) for s in PLUGIN_SESSIONS])]
    b.p("Hình {fig:funnel} đi từ ca trong plan đến lỗi được xác nhận. Gộp bốn PBI: "
        f"{totals[0]} ca trong plan, {totals[1]} test sinh ra, {totals[3]} chạy được sau sửa, {totals[4]} test fail do phép "
        f"kiểm (trong đó {totals[5]} ứng viên (a)), gom thành {totals[6]} bản ghi nghi lỗi, {totals[7]} được xác nhận. Nhận "
        "xét: số thu hẹp mạnh ở khâu đi từ test fail đến lỗi được xác nhận. Không phải bậc nào cũng là tập con của bậc "
        "ngay trên: ứng viên (a) là một nhánh riêng, và cả sáu lỗi được xác nhận thuộc nhóm (c).")
    b.figure("funnel", "Từ ca trong plan đến lỗi được xác nhận, QC Kit (nguồn: plan.json, run.json, score.json; quyết định do "
             "phiên Claude)", "hinh8-pheu.png", 15.0)
    rows = [table("| PBI, bộ | Lớp")[0]]
    md_rows = table("| PBI, bộ | Lớp")[1:]
    i = 0
    for key, name in (("qckit-001", "001"), ("qckit-002", "002"), ("qckit-004", "004"), ("qckit-005", "005")):
        for suite, sl in (("original", "gốc"), ("final", "sau sửa")):
            for layer, label in (("api", "API"), ("ui", "Giao diện")):
                d = RUNS[key]["score"][suite][layer]
                row = [f"{name} {sl}", label] + [str(d[m]) for m in ("declared", "candidate", "failBoth", "passBoth", "passBaseFailVariant", "flaky", "notRunnable")]
                assert row == md_rows[i], (row, md_rows[i])
                rows.append(row)
                i += 1
    b.p("Kết quả so bản đo với bản đối chiếu của QC Kit theo lớp và theo bộ ghi ở Bảng {tab:score}; Hình {fig:score} vẽ bộ sau sửa "
        "của năm phiên, gộp hai lớp. Nhận xét: đa số test pass ở cả hai bản; ứng viên (a) chỉ xuất hiện ở PBI 002.")
    b.table("score", "So bản đo với bản đối chiếu, bộ test QC Kit (số test)", rows,
            [2.6, 2.0, 0.9, 1.7, 1.6, 1.6, 2.0, 1.6, 2.0], center=range(2, 9))
    b.figure("score", "Kết quả so bản đo với bản đối chiếu theo nhóm, bộ sau sửa; nhãn là số test/N (nguồn: score.json)",
             "hinh3-so-phien-ban.png", 15.0)
    b.p(line("Pass cũ, fail mới: ở PBI 001"))
    b.p(sub(line("**Quyết định** do phiên Claude kiểm lại"), ("**không tính cho công cụ**.",
            "**không tính cho công cụ**. Chín dòng nghi lỗi của hai PBI Vikunja ghi ở Bảng {tab:decide}; bản đầy đủ, tách D2 thành D2a và D2b "
            "và kèm lý lẽ, ở {sec:appB}.")))
    dec = table("| Mã, test | Nguồn của kỳ vọng")
    assert len(dec) == 10
    b.table("decide", "Nghi lỗi trên Vikunja và quyết định (do phiên Claude kiểm lại theo uỷ quyền, không phải người)", dec,
            [2.7, 4.5, 3.9, 1.4, 3.5], center=(3,), keep=False)
    b.bullets([line("**002-D3:** tạo task"), line("**001-D3:** `abcdef12`"), line("Các ca chưa xác định do nguồn mâu thuẫn")])
    b.p(sub(line("**PBI 004 (Gitea).**"), ("ở cả hai bản (hai bản cho đầu ra giống nhau).",
            "ở cả hai bản (hai bản cho đầu ra giống nhau), kết quả ở Bảng {tab:decide4}.")))
    dec4 = table("| Mã, test (Gitea)")
    assert len(dec4) == 1 + DATA["defects_delegated_claude"]["qckit-004"]["records"]
    b.table("decide4", "Nghi lỗi trên Gitea và quyết định (do phiên Claude quản lý theo uỷ quyền, không phải người)", dec4,
            [2.9, 4.6, 3.9, 1.4, 3.2], center=(3,), keep=False)
    b.bullets([line(x) for x in ("**004-D1:**", "**004-D3:**", "**004-D2:**", "Cả ba nằm ở nhóm (c)")])
    b.p(sub(line("**PBI 005 (InvenTree).**"), ("(hai bản cho đầu ra giống nhau),",
            "(hai bản cho đầu ra giống nhau; quyết định ở Bảng {tab:decide5}),")))
    dec5 = table("| Mã, test (InvenTree)")
    assert len(dec5) == 1 + DATA["defects_delegated_claude"]["qckit-005"]["records"]
    b.table("decide5", "Nghi lỗi trên InvenTree và quyết định (do phiên Claude quản lý theo uỷ quyền, không phải người)", dec5,
            [2.9, 4.6, 3.9, 1.4, 3.2], center=(3,), keep=False)
    b.bullets([line(x) for x in ("**005-D1:**", "**005-D4:**", "**005-D5:**", "**005-D2, D3, D6**", "**005-D8, D9**",
                                 "Cả ba lỗi được xác nhận đều còn ở 1.7.5")])
    b.p(line("Engine ghi PBI 001"))
    b.p("Hình {fig:decide} đếm quyết định theo bản ghi nghi lỗi của engine, trong đó D2 của PBI 001 là một bản ghi. Quyết định "
        "của B0 được áp từ phiên kiểm của QC Kit, không kiểm riêng cho B0. Nhận xét: phần lớn nghi lỗi dừng ở mức chưa xác "
        "định.")
    b.figure("decide", "Quyết định nghi lỗi: xác nhận, bác, chưa xác định; do phiên Claude quyết theo uỷ quyền (nguồn: phiếu "
             "nghi lỗi)", "hinh4-quyet-dinh.png", 15.0)

    # RQ3
    b.h(2, "RQ3: So với Claude Code không dùng plugin (chỉ PBI 001)", "rq3")
    b.p(line("**Trả lời ngắn cho RQ3:**"))
    b.p(sub(line("Phiên sinh test của B0 (56 lượt hội thoại)"), ("phải đọc hai lần cùng nhau.",
            "phải đọc hai lần cùng nhau. Hai cấu hình được đặt cạnh nhau ở Bảng {tab:b0} và Hình {fig:control}.")))
    b0 = table("| Số đo (gộp; trong ngoặc: API / giao diện)")

    def triple(key, when, metric):
        d = RUNS[key][when]
        return f"{frac(d['all'][metric])} ({frac(d['api'][metric])} / {frac(d['ui'][metric])})"

    for col, key in ((1, "qckit-001"), (2, "b0-001")):
        assert b0[2][col] == triple(key, "before", "executable")
        assert b0[3][col] == triple(key, "after", "executable")
        assert b0[4][col] == triple(key, "after", "pass")
    b.table("b0", "QC Kit và B0 trên PBI 001", b0, [6.6, 4.7, 4.7], keep=False)
    b.p("Nhận xét từ Hình {fig:control}: hai bên có cùng số test fail cả hai bản và cùng số bản ghi nghi lỗi, đều không có "
        "lỗi được xác nhận. B0 sinh nhiều test hơn và chạy được hết ngay từ đầu. Số liệu không cho thấy QC Kit hơn.")
    b.figure("control", "QC Kit và đối chứng B0 trên PBI 001, một phiên mỗi bên (nguồn: run.json, score.json, phiếu chấm)",
             "hinh9-doi-chung.png", 14.6)
    b.p(line("Ba test pass cũ, fail mới của B0"))
    b.p(line("Với một phiên mỗi bên,"))

    # RQ4
    b.h(2, "RQ4: Tác dụng của vòng sửa test", "rq4")
    b.p(sub(line("**Trả lời ngắn cho RQ4:**"), ("(xem mục 10.1)", "(xem mục {sec:whyhigh})")))
    b.p("Bảng {tab:repair} so lần chạy đầy đủ đầu tiên với lần chạy cuối của năm phiên.")
    rows = [["Cấu hình", "Vòng sửa", "Chạy được: trước, sau", "Pass: trước, sau", "Giữ lại sau sửa", "Test bị đổi thân"]]
    for key, name in CONFIGS:
        r = RUNS[key]
        rows.append([name, str(r["repairRounds"]),
                     f"{frac(r['before']['all']['executable'])}, {frac(r['after']['all']['executable'])}",
                     f"{frac(r['before']['all']['pass'])}, {frac(r['after']['all']['pass'])}",
                     frac(r["after"]["all"]["retention"]), str(r["changedBodies"])])
    b.table("repair", "Trước và sau vòng sửa", rows, [3.6, 1.7, 3.2, 3.2, 2.2, 2.1], center=range(1, 6))
    b.p("ui-07 được thêm hai lệnh chờ;" + rest)
    b.p("B0 và PBI 004 không có vòng sửa nào vì không test nào thuộc lớp được sửa. Ở PBI 005, phiên chạy test không "
        "sửa test nào dù có test thuộc loại được phép sửa, và ghi lý do (mục {sec:rq1}).")
    b.h(2, "RQ5: So với Schemathesis", "rq5")
    b.p("**Không thực hiện.** Do hạn nộp và hạn mức gói Claude Pro, đề tài không chạy Schemathesis trên phần API nên không "
        "có số liệu cho câu hỏi này.")

    # RQ6
    b.h(2, "RQ6: Độ khớp đặc tả trên mẫu quy tắc", "rq6")
    b.p(line("**Trả lời ngắn cho RQ6:**"))
    b.p(sub(line("Người chấm là các phiên Claude ở 8.6."), ("ở 8.6", "ở mục {sec:rq6method}"),
            ("chỉ được kiểm lỏng.", "chỉ được kiểm lỏng. Số theo từng bộ ghi ở Bảng {tab:rq6} và vẽ ở Hình {fig:rq6}.")))
    rows = table("| Bộ | Phạm vi")
    pairs = rq6_pairs()
    order = [(i, scope) for i in range(len(rq6_columns())) for scope in ("all", "runnable")]
    assert len(rows) == 1 + len(order) + 2
    strict = DATA["rq6_delegated_claude"]["qckit-005"]["strict"]
    others = [DATA["rq6_delegated_claude"][s["key"]]["all"] for s in PLUGIN_SESSIONS if s["key"] != "qckit-005"]
    for row, parts in zip(rows[-2:], ([strict], [strict] + others)):
        got = {k: sum(x[k] for x in parts) for k in strict}
        assert row[2:] == [str(got["correct"]), str(got["contradict"]), str(got["unchecked"]),
                           f"{got['correct']}/{sum(got.values())}", f"{got['contradict']}/{got['correct'] + got['contradict']}"], row
    for row, (idx, scope) in zip(rows[1:], order):
        assert row[5] == frac(pairs[scope][idx]), (row, pairs[scope][idx])
    b.table("rq6", "Độ khớp đặc tả (RQ6) trên mẫu quy tắc, phiên Claude chấm", rows,
            [2.8, 3.8, 1.3, 2.0, 1.6, 2.2, 2.3], center=range(2, 7))
    b.figure("rq6", "RQ6, tỉ lệ quy tắc mẫu được kiểm đúng: toàn bộ test gốc so với chỉ test chạy được (nguồn: phiếu chấm)",
             "hinh5-rq6.png", 15.0)
    b.bullets([line(x) for x in ("Bỏ 001-ui-07 không đổi", "B0 mâu thuẫn ở PRJ-R17", "Mẫu test có kỳ vọng trái",
                                 "**RQ6 của PBI 004:**", "Số của PBI 004 phụ thuộc diễn giải",
                                 "**RQ6 của PBI 005:**", "**PBI 005 nếu đọc chặt:**", "**Chấm tĩnh không thấy hết:**",
                                 "Chênh lệch giữa QC Kit và B0", "**Hai phiên Claude đánh giá ngược nhau.**")])


def discussion(b):
    b.h(1, "Thảo luận", "discuss")
    b.h(2, md_title("10.1"), "whyhigh")
    render_md(b, "10.1", tables=[("whyhigh", "Tỉ lệ chạy được theo hai mẫu số, trước và sau sửa (QC Kit)",
                                  [2.8, 3.8, 3.8, 3.8, 1.8])],
              subs=[("Bảng sau đặt cạnh nhau", "Bảng {tab:whyhigh} và Hình {fig:whyhigh} đặt cạnh nhau"),
                    ("2 ở PBI 002, 7 ở PBI 004)", "2 ở PBI 002, 7 ở PBI 004)")])
    b.figure("whyhigh", "Tỉ lệ chạy được trên hai mẫu số: số test đã sinh và số ca trong plan (nguồn: run.json, plan.json)",
             "hinh10-hai-mau-so.png", 14.6)
    for title, start in (("Khả năng chạy", "**Khả năng chạy:**"), ("Phát hiện lỗi", "**Phát hiện lỗi:**"),
                         ("Độ khớp đặc tả", "**Độ khớp:**"), ("Vòng sửa", "**Vòng sửa:**")):
        b.h(2, title)
        text = line(start)[len(start):].strip()
        b.p(text[0].upper() + text[1:])
    b.h(2, "So với không dùng plugin")
    b.p("Với một phiên mỗi bên trên PBI 001, không đo được lợi thế nào của QC Kit về tỉ lệ chạy được và số lỗi, và số liệu "
        "không cho phép kết luận cấu hình nào tốt hơn. Prompt của B0 được viết sau khi đã thấy kết quả của QC Kit, và phiên "
        "chạy B0 có rò tên file (chương {sec:threats}). Plan có người duyệt và truy vết nguồn là đặc điểm thiết kế của QC "
        "Kit, không phải kết quả đo. Trên Gitea và InvenTree chưa có phiên đối chứng.")
    b.h(2, "Ý nghĩa")
    text = line("**Ý nghĩa:**")[len("**Ý nghĩa:**"):].strip()
    b.p(text[0].upper() + text[1:])
    b.h(2, "Hạn mức sử dụng")
    b.p(line("Một cửa sổ hạn mức 5 giờ"))

    # ---------------- mối đe dọa
    b.h(1, "Mối đe dọa tính hợp lệ", "threats")
    b.p("Các hạn chế được xếp thành bốn nhóm: tính hợp lệ cấu trúc (Bảng {tab:construct}), nội tại (Bảng {tab:internal}), "
        "ngoại tại (Bảng {tab:external}) và độ tin cậy (Bảng {tab:reliab}).")
    rows = table("| Hạn chế, mối đe dọa")
    head, items = rows[0], rows[1:]

    def pick(start):
        hits = [r for r in items if r[0].startswith(start)]
        assert len(hits) == 1, start
        used.add(hits[0][0])
        out = list(hits[0])
        out[1] = out[1].replace("(9.4)", "(mục {sec:rq6})").replace("ở 9.4", "ở mục {sec:rq6}")
        return out

    used = set()
    b.h(2, "Tính hợp lệ cấu trúc")
    b.table("construct", "Mối đe dọa tính hợp lệ cấu trúc (số đo có đo đúng điều muốn đo không)", [
        head, pick("Kịch bản trong đầu vào"), pick("Cách chấm chưa chốt"), pick("Chấm độ khớp phụ thuộc"), pick("Plan có ca giả định"),
        pick("Tài liệu trực tuyến"),
        ["Chạy được không có nghĩa là kiểm đúng; phép kiểm yếu vẫn được tính",
         "Phải đọc tỉ lệ chạy được cùng độ khớp, tỉ lệ giữ lại và số test bị đổi; các kẽ hở của engine nêu ở mục {sec:verify}"],
    ], [8.0, 8.0], keep=False)
    b.h(2, "Tính hợp lệ nội tại")
    b.table("internal", "Mối đe dọa tính hợp lệ nội tại", [
        head, pick("Công cụ thay đổi giữa chừng"), pick("Người viết wiki đã chạy thử"), pick("`guard` và thư mục"),
        pick("B0: prompt viết sau"), pick("**Rò thông tin ở B0:**"), pick("**Riêng InvenTree, quy trình:**"),
    ], [8.0, 8.0], keep=False)
    b.h(2, "Tính hợp lệ ngoại tại")
    b.table("external", "Mối đe dọa tính hợp lệ ngoại tại", [head, pick("Mỗi PBI một phiên"), pick("**Riêng Gitea:**"), pick("**Riêng InvenTree, môi trường:**")],
            [8.0, 8.0], keep=False)
    b.h(2, "Độ tin cậy")
    b.table("reliab", "Mối đe dọa độ tin cậy", [
        head, pick("**Không có người chấm:**"),
        ["Mô hình không xác định", "Chạy lại sẽ không cho đúng cùng bộ test; bộ test đã sinh và kết quả được lưu trong kho ({sec:appA})"],
    ], [8.0, 8.0], keep=False)
    assert len(used) == len(items), set(r[0] for r in items) - used

    # ---------------- kết luận
    b.h(1, "Kết luận và hướng phát triển", "concl")
    b.h(2, "Kết luận và câu trả lời cho từng câu hỏi", "answers")
    b.p(line("Đề tài đã xây dựng một quy trình sinh test"))
    b.bullets([line("**RQ1:** tỉ lệ chạy được"), line("**RQ2:** ứng viên lỗi"), line("**RQ3:** so với một phiên"),
               line("**RQ4:** trên Vikunja"), "**RQ5:** không thực hiện.", line("**RQ6:** bộ test QC Kit")])
    b.h(2, "Hướng phát triển")
    b.p("Các hướng làm tiếp theo thứ tự đề xuất:")
    b.numbered([line("Cho người quyết lại nghi lỗi"), line("Chạy đủ thiết kế lặp"),
                sub(line("Kiểm schema phản hồi theo đặc tả"), ("ở mục 5.12", "ở mục {sec:verify}")),
                line("Đo riêng đóng góp của wiki")])

    # ---------------- tài liệu tham khảo
    b.h(1, "Tài liệu tham khảo", mode="plain", brk=True)
    b.p(cites(line("Mức đọc: **N** đã đọc")))
    b.add("refs")
    b.p(line("Nguồn về đối tượng đo:").replace(" ;", ";"), indent=0, before=6)
    b.p(line("[ĐIỀN: xác nhận đã tự đọc"), indent=0)
    appendix(b)


def appendix(b):
    b.h(1, "Cách tái lập", "appA", mode="app", brk=True)
    b.p(sub(line("Yêu cầu: Windows, Node 22"), ("xem 9.1", "xem mục {sec:sessions}")), align=WD_ALIGN_PARAGRAPH.LEFT)
    start = LINES.index("```bash")
    end = LINES.index("```", start + 1)
    b.add("code", lines=LINES[start + 1:end])
    b.p(line("Chạy lại sẽ không cho đúng cùng bộ test"))
    b.p("Các file test trong `bench/<ứng dụng>/ket-qua/` cần thư mục `_qc/` do engine sinh khi chạy, nên không chạy được trực "
        "tiếp từ đó.")

    b.h(1, "Bảng nghi lỗi đầy đủ", "appB", mode="app", brk=True)
    b.p("**Mọi quyết định dưới đây do các phiên Claude đưa ra theo uỷ quyền, không có người kiểm.** Thang quyết định: Xác "
        "nhận (ứng dụng trái một nguồn rõ ràng áp dụng cho bản đo, thao tác đúng); Bác (kỳ vọng không đủ căn cứ hoặc lỗi của "
        "test); Chưa xác định (nguồn mâu thuẫn hoặc mơ hồ). Dấu \\* là ca chạm hành vi đã quan sát trước khi sinh test, "
        "không tính cho công cụ. Bảng {tab:full} ghi bằng chứng của hai mươi hai dòng nghi lỗi (21 bản ghi; D2 của PBI 001 tách làm hai), Bảng {tab:reason} ghi lý do và lý lẽ "
        "ngược mạnh nhất. Chi tiết nằm ở `docs/team/nghi-loi-001.md`, `nghi-loi-002.md`, `nghi-loi-004.md` và `nghi-loi-005.md`.")
    b.table("full", "Bằng chứng và quyết định của từng nghi lỗi (QC Kit, trên bản đo)", [
        ["Mã, test", "Nguồn của kỳ vọng", "Mong đợi / thực tế", "Nhóm", "Quyết định"],
        ["001-D1\\*, api-30", "PRJ-R21, bảng mã lỗi 3013: «This project cannot be archived because a user has set it as their default project.»", "Từ chối (3013) / 200, bị lưu trữ", "(c)", "Chưa xác định, nghiêng APP"],
        ["001-D2a\\*, api-31", "PRJ-R24, bảng mã lỗi 3012 cấm xóa; trang thùng rác: «You can delete your own default project.»", "Từ chối (3012) / 204", "(c)", "Chưa xác định, nghiêng KV"],
        ["001-D2b\\*, api-32", "Như D2a; người xóa là chủ sở hữu, dự án là mặc định của người được chia sẻ", "Từ chối (3012) / 204", "(c)", "Chưa xác định"],
        ["001-D3, api-11", "OpenAPI `hex_color`, `maxLength: 7`", "Lưu nguyên 7 ký tự / lưu 6", "(c)", "Bác (KV)"],
        ["001-D4, api-39, ui-09", "PRJ-R28, trang trợ giúp: «Vikunja creates a new project with copies of its tasks, views, sub-projects, and settings.»", "Bản sao có dự án con / không có", "(c)", "Chưa xác định"],
        ["001-D5\\*, api-24", "PRJ-R27, bảng mã lỗi 3004", "403 kèm mã 3004 / 403 không có mã", "(c)", "Chưa xác định"],
        ["002-D1\\*, api-12", "TSK-R16, đặc tả v2: «How far the task is from done, between 0 and 1.»", "-0.01 và 1.01 bị từ chối / được nhận, lưu nguyên", "(c)", "Chưa xác định, nghiêng APP"],
        ["002-D2, api-14 (ca giả định)", "TSK-R17: «The task color as a hex string without the leading '#'.»", "Đọc lại không có `#` / PATCH lưu kèm `#`", "(a)", "Chưa xác định, nghiêng APP"],
        ["002-D3, api-16", "TSK-R10: «When the task was marked as done. Set by the server; ignored on write.», `readOnly: true`", "Bỏ qua `done_at` client gửi / tạo task `done=true` thì lưu", "(c)", "**Xác nhận**"],
        ["002-D4\\*, api-23", "TSK-R21, trang trợ giúp: «If a month is shorter, the date moves to the last day of that month.»", "2030-02-28 / 2030-03-03", "(a)", "Chưa xác định, nghiêng APP"],
        ["004-D1, api-16", "GIT-R17, đặc tả `labels`: «comma separated list of label names. Fetch only issues that have any of this label names.»", "Lọc `qa-bug,kb-feat` trả 3 issue / chỉ trả 1 issue mang cả hai", "(c)", "**Xác nhận**"],
        ["004-D2, api-06 (ca giả định)", "GIT-R10: «Return all users that have write access and can be assigned to issues»", "Người quyền đọc không thành người được gán / được gán (201)", "(c)", "Chưa xác định"],
        ["004-D3, api-22", "GIT-R29, tài liệu Labels: «Scoped labels are used to ensure at most a single label with the same scope is assigned to an issue or pull request.»", "Nhiều nhất một nhãn `kind/*` / issue vừa tạo mang cả hai", "(c)", "**Xác nhận**"],
        ["005-D1, api-03, api-06", "OpenAPI 1.7.0 `order_po_line_partial_update`, schema `PatchedPurchaseOrderLineItem`: không trường nào bắt buộc", "PATCH một phần được / 400 `Supplier part must be specified` hoặc `Purchase order must be specified`", "(c)", "**Xác nhận**"],
        ["005-D2, api-04 (ca giả định)", "INV-R11: «By disabling the part in the InvenTree system, it will no longer be available for selection in new purchase orders.»", "Từ chối thêm vào đơn mới / POST trả 201", "(c)", "Chưa xác định"],
        ["005-D3, api-14, api-42 (ca giả định)", "INV-R09: thứ tự «Line item currency», «Purchase order currency», «Supplier currency», «Default (base) currency»", "Stock nhận về mang GBP / mang USD", "(c)", "Chưa xác định"],
        ["005-D4, api-15", "INV-R15: «A destination specified at the line item level will override the destination specified at the order level.»", "Hàng vào kệ ghi ở dòng / vào kho ghi ở đơn", "(c)", "**Xác nhận**"],
        ["005-D5, api-25", "INV-R23: «Count stock items (stocktake) to record the number of items in stock at a given point of time.»; «**Last Stocktake** - Date that this stock item was last counted»", "Có `stocktake_date` / đếm ra đúng số cũ thì `null`", "(c)", "**Xác nhận**"],
        ["005-D6, ui-10 (ca giả định)", "INV-R20: «the order will be marked as *overdue*.»", "Trang đơn có chữ overdue / không thấy", "(c)", "Chưa xác định"],
        ["005-D7, ui-06", "INV-R15, như D4", "Form điền sẵn vị trí của dòng / phép kiểm `toContainText` fail, ảnh cho thấy ô đã đúng", "(c)", "Bác (lỗi ở test)"],
        ["005-D8, ui-01", "AC1; INV-R01: «A purchase order is linked to a specific supplier»", "Có một đơn mới / một lượt máy chủ trả 500, `database is locked`", "chập chờn", "Chưa xác định"],
        ["005-D9, ui-07 (ca giả định)", "INV-R14: «Marking line items as received requires the \"Purchase order\" ADD permission.»", "Người chỉ xem không có thao tác nhận / một lượt đếm được 1", "chập chờn", "Chưa xác định"],
    ], [2.8, 5.0, 3.7, 1.4, 3.1], center=(3,), keep=False)
    b.table("reason", "Lý do quyết định và lý lẽ ngược mạnh nhất", [
        ["Mã", "Lý do quyết định", "Lý lẽ ngược mạnh nhất"],
        ["001-D1", "Căn cứ duy nhất là mô tả một mã lỗi, không định nghĩa phạm vi “a user”; ứng dụng chặn nhất quán theo mặc định của chủ sở hữu, không loại trừ được đó là thiết kế.", "Câu gốc nói “a user”, không nguồn nào nói ngược cho thao tác lưu trữ; thông báo lỗi của 2.7.0 cũng ghi “the default project of a user”."],
        ["001-D2a", "Hai nguồn chính thức nói ngược nhau.", "Có hai hướng: bác (ứng dụng làm đúng từng ý của câu trên trang thùng rác) hoặc xác nhận (nếu bỏ câu trên trang đó theo quy ước của PBI, AC9 và bảng mã lỗi cấm rõ)."],
        ["001-D2b", "Không câu nào nói thẳng về ca này; độ rộng của “a user” đã bị D2a làm lung lay.", "Không nguồn nào cho phép rõ, bảng mã lỗi thì cấm; người được chia sẻ mất dự án mặc định do thao tác của người khác."],
        ["001-D3", "Không nguồn nào đòi lưu nguyên 7 ký tự; `maxLength` chỉ là giới hạn trên. Phần được nguồn hỗ trợ trực tiếp (8 ký tự bị từ chối) ứng dụng làm đúng. Bác kỳ vọng của test, không khẳng định việc cắt là đúng.", "Ứng dụng trả thành công cho giá trị hợp lệ theo schema của chính nó rồi lặng lẽ cắt ký tự, và nhận cả chuỗi không phải hex."],
        ["001-D4", "Hành vi đã chắc chắn, nguồn thì chưa: câu trợ giúp không ghi phiên bản trên một trang tả cả tính năng từ 2.8.0; đặc tả của 2.7.0 liệt kê khá chi tiết mà không có dự án con.", "Câu trợ giúp nói đích danh “sub-projects”; danh sách trong đặc tả không đầy đủ."],
        ["001-D5", "Từ chối đúng (403); không nguồn nào nói thao tác đọc dự án phải trả 3004 thay vì lỗi cấm chung; PBI vừa đòi (AC6) vừa ghi là chưa có kỳ vọng.", "Dòng 3004 mô tả đúng tình huống này; phản hồi không mang mã số nào."],
        ["002-D1", "Câu gốc mô tả ý nghĩa của giá trị, không nói server phải từ chối; đặc tả 2.7.0 không công bố ràng buộc kiểm tra.", "Ứng dụng nhận, lưu và trả lại giá trị ngoài khoảng do chính đặc tả 2.7.0 công bố."],
        ["002-D2", "Câu gốc mô tả dạng của chuỗi, không nói server phải chuẩn hóa hay từ chối; ca dựa trên giả định.", "Câu «without the leading '#'» rõ; ứng dụng bỏ `#` khi tạo task nhưng giữ lại khi PATCH hoặc PUT."],
        ["002-D3", "Tạo là thao tác ghi; ứng dụng lưu giá trị client gửi. Hai nguồn cùng phiên bản (đặc tả v2 và v1) nói thẳng, không có nguồn nói ngược.", "Đường tạo có thể cố ý giữ `done_at` để nhập dữ liệu; bản 2.8.0 vẫn fail ca này."],
        ["002-D4", "Kỳ vọng chỉ dựa vào câu trên trang trợ giúp không gắn phiên bản, tải sau khi 2.8.0 có mặt.", "Câu trợ giúp rất cụ thể; kết quả của ứng dụng bỏ hẳn tháng 2 và làm lệch ngày vĩnh viễn."],
        ["004-D1", "Câu trong đặc tả API nói “any”, hành vi là “all”.", "Tài liệu giao diện viết lọc nhiều nhãn lấy issue có mọi nhãn đã chọn: lỗi có thể nằm ở câu mô tả trong đặc tả chứ không ở mã; phép đo không phân định được."],
        ["004-D2", "Hành vi lặp lại được, không nhất quán với danh sách người gán được; nhưng không câu nào nói lời gọi gán phải bị từ chối hay bỏ qua.", "Phiếu không ghi riêng."],
        ["004-D3", "Tài liệu cam kết nhiều nhất một nhãn cùng phạm vi; đường tạo issue vi phạm, đường thêm nhãn giữ đúng.", "Phiếu không ghi riêng."],
        ["005-D1", "Mọi lời gọi sửa một phần bị từ chối trừ khi gửi lại cả `order` và `part`, trái đặc tả; hai bản cho đầu ra giống nhau.", "Giới hạn chiết khấu và các quy tắc khác vẫn đúng khi gửi đủ; lỗi chỉ ở đường sửa một phần."],
        ["005-D2", "Tài liệu chỉ nói không còn được chọn; ca giao diện về danh sách chọn đạt. Việc API phải từ chối là giả định.", "AC1 ghi dòng hàng chỉ nhận supplier part còn hoạt động, áp cho cả API."],
        ["005-D3", "API điền sẵn tiền tệ cơ sở cho dòng ngay lúc tạo; tài liệu không nói API phải để trống.", "Thứ tự ưu tiên trong tài liệu không bao giờ tới bước đơn và nhà cung cấp qua đường API này."],
        ["005-D4", "Vị trí đích của dòng chỉ có tác dụng khi đơn không khai, trái câu “override”.", "Câu tài liệu nằm ở phần mô tả thao tác trên giao diện, nơi form điền sẵn đúng; lỗi ở đường API không gửi `location`."],
        ["005-D5", "Mặt hàng đã được đếm, lệnh báo thành công, nhưng ngày đếm gần nhất không được ghi.", "Có thể ứng dụng chủ ý bỏ qua mặt hàng không đổi; tài liệu không nói như vậy."],
        ["005-D6", "Việc giao diện phải dùng chữ đó là giả định; ảnh chụp dạng cây không cho biết có đánh dấu bằng màu hay biểu tượng không.", "API trả đơn là quá hạn; tài liệu nói đơn được đánh dấu overdue."],
        ["005-D7", "Ảnh chụp lúc fail cho thấy ô vị trí đã có đúng giá trị; phép kiểm không đọc giá trị ô nhập. Test không được sửa theo luật của bước chạy.", "Phiếu không ghi riêng."],
        ["005-D8", "Nhật ký ghi `database is locked` trên SQLite; không phân định được lỗi ứng dụng hay môi trường.", "Phiếu không ghi riêng."],
        ["005-D9", "Ảnh chụp lúc fail là trang của người quản lý nên không biết người xem thấy gì; API từ chối người xem nhận hàng.", "Phiếu không ghi riêng."],
    ], [2.0, 7.2, 6.8], keep=False, size=11)

    b.h(1, "Mã test của lỗi được xác nhận (002-api-16)", "appC", mode="app", brk=True)
    src = FROZEN_TEST.read_text(encoding="utf-8").split("\n")
    start = next(i for i, x in enumerate(src) if x.startswith("test('002-api-16"))
    end = next(i for i in range(start, len(src)) if src[i] == "});")
    merge = next(x for x in src if x.startswith("const MERGE"))
    b.p("Đoạn dưới đây chép nguyên từ bản đóng băng "
        "`bench/vikunja/ket-qua/qckit-002/test-goc/api/task-done-repeat.spec.ts`; dòng khai báo `MERGE` ở đầu file được "
        "chép kèm, các hàm phụ `getTask`, `seedApp`, `apiAs` không chép. Phần chỉ gửi `done_at` bằng PATCH đạt; phép kiểm "
        "fail là phép kiểm cuối, sau khi tạo task kèm `done: true` và `done_at`.")
    b.add("code", lines=[merge, ""] + src[start:end + 1])


# ---------------------------------------------------------------- Word COM
def style_lists(doc):
    """Word đặt lại kiểu TOC khi dựng mục lục, nên định dạng được áp sau bước cập nhật."""
    cm = 28.3465
    # (mã kiểu dựng sẵn, đậm, thụt trái, thụt dòng đầu, cách trước)
    for sid, bold, left, first, before in ((-20, True, 0, 0, 3), (-21, False, 0.6, 0, 0), (-36, False, 1.6, -1.6, 0)):
        st = doc.Styles(sid)
        st.Font.Name, st.Font.Size, st.Font.Bold = FONT, 12, bold
        f = st.ParagraphFormat
        f.Alignment = 0
        f.SpaceBefore, f.SpaceAfter = before, 1
        f.LineSpacingRule, f.LineSpacing = 5, 12 * (1.0 if sid == -36 else 1.1)
        f.LeftIndent, f.FirstLineIndent, f.RightIndent = left * cm, first * cm, 0
        f.TabStops.ClearAll()
        f.TabStops.Add(TEXT_CM * cm - 1, 2, 1)


def update_with_word(pdf):
    """Mở bằng một instance Word riêng, cập nhật mọi field, lưu, đếm trang, xuất PDF."""
    import win32com.client

    app = win32com.client.DispatchEx("Word.Application")
    own = app.Documents.Count == 0
    doc = None
    try:
        app.Visible = False
        app.DisplayAlerts = 0
        doc = app.Documents.Open(str(OUT), ConfirmConversions=False, ReadOnly=False, AddToRecentFiles=False)
        for _ in range(2):
            doc.Fields.Update()
            for toc in doc.TablesOfContents:
                toc.Update()
            for tof in doc.TablesOfFigures:
                tof.Update()
            doc.Repaginate()
        style_lists(doc)
        doc.Repaginate()
        for toc in doc.TablesOfContents:
            toc.UpdatePageNumbers()
        for tof in doc.TablesOfFigures:
            tof.UpdatePageNumbers()
        doc.Save()
        pages = doc.ComputeStatistics(2)
        print(f"Word: {pages} trang, {doc.TablesOfContents.Count} mục lục, {doc.TablesOfFigures.Count} danh mục hình/bảng")
        if pdf:
            Path(pdf).parent.mkdir(parents=True, exist_ok=True)
            doc.ExportAsFixedFormat(str(Path(pdf).resolve()), 17, CreateBookmarks=1)
            print("PDF:", Path(pdf).resolve())
    finally:
        if doc is not None:
            doc.Close(0)
        if own and app.Documents.Count == 0:
            app.NormalTemplate.Saved = True
            app.Quit(0)


def scrub_metadata():
    """Word ghi tên tài khoản Office vào metadata khi lưu; xóa để file không mang tên người."""
    tmp = OUT.with_suffix(".tmp")
    with zipfile.ZipFile(OUT) as src, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as dst:
        for info in src.infolist():
            content = src.read(info.filename)
            if info.filename == "docProps/core.xml":
                content = re.sub(r"(<(dc:creator|cp:lastModifiedBy)>)[^<]*(</\2>)", r"\1\3", content.decode("utf-8")).encode("utf-8")
            dst.writestr(info, content)
    tmp.replace(OUT)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    args = argparse.ArgumentParser()
    args.add_argument("--pdf")
    args.add_argument("--no-word", action="store_true")
    opt = args.parse_args()
    make_figures()
    b = Builder()
    cover(b)
    front(b)
    body(b)
    b.new_document()
    b.render()
    b.finish()
    print("Đã ghi", OUT)
    print("Đánh số trích dẫn (số trong bao-cao.md -> số trong docx):",
          {k: v for k, v in sorted(b.cite_order.items(), key=lambda kv: kv[1])})
    if not opt.no_word:
        update_with_word(opt.pdf)
        scrub_metadata()


if __name__ == "__main__":
    main()
