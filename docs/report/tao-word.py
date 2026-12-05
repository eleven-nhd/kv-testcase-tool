"""Sinh docs/report/bao-cao-C2.docx và các hình trong docs/report/hinh/.

Chạy từ gốc kho:  python docs/report/tao-word.py [--pdf <file.pdf>] [--no-word]

Nguồn nội dung: docs/report/bao-cao.md (đoạn văn và bảng được lấy nguyên bằng code),
docs/report/so-lieu.json (mọi số trong biểu đồ và bảng kết quả), bản test đóng băng trong
bench/vikunja/ket-qua/ (đoạn mã ở phụ lục), docs/team/nghi-loi-00x.md (bảng lý lẽ ở phụ lục,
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
OUT = HERE / "bao-cao-C2.docx"
FROZEN_TEST = ROOT / "bench/vikunja/ket-qua/qckit-002/test-goc/api/task-done-repeat.spec.ts"

TEXT_CM = 16.0
CONFIGS = [("qckit-001", "QC Kit, PBI 001"), ("qckit-002", "QC Kit, PBI 002"), ("b0-001", "B0, PBI 001")]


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


def paired_bars(ax, names, series):
    """series: [(nhãn, [(x, y)...], màu, hatch)]"""
    width = 0.36
    for k, (label, pairs, color, hatch) in enumerate(series):
        for i, (num, den) in enumerate(pairs):
            x = i + (k - 0.5) * (width + 0.03)
            ax.bar(x, 100 * num / den, width, color=color, hatch=hatch, edgecolor=INK, linewidth=0.8,
                   label=label if i == 0 else None)
            ax.text(x, 100 * num / den + 1.5, f"{num}/{den}", ha="center", va="bottom", fontsize=10)
    ax.set_xticks(range(len(names)))
    ax.set_xticklabels(names)


def fig_runnable():
    fig, axes = plt.subplots(2, 1, figsize=(6.3, 5.6), sharex=True)
    names = ["QC Kit\nPBI 001", "QC Kit\nPBI 002", "B0 (không plugin)\nPBI 001"]
    for ax, metric, title in zip(axes, ("executable", "pass"), ("(a) Tỉ lệ chạy được", "(b) Tỉ lệ pass")):
        paired_bars(ax, names, [
            ("Trước sửa", [RUNS[k]["before"]["all"][metric] for k, _ in CONFIGS], LIGHT, "///"),
            ("Sau sửa", [RUNS[k]["after"]["all"][metric] for k, _ in CONFIGS], DARK, None),
        ])
        percent_axis(ax)
        clean_axes(ax)
        ax.set_title(title, fontsize=11, loc="left")
    handles, labels = axes[0].get_legend_handles_labels()
    fig.legend(handles, labels, loc="lower center", ncol=2, frameon=False)
    fig.tight_layout(rect=(0, 0.05, 1, 1))
    fig.savefig(FIG / "hinh2-chay-duoc.png")
    plt.close(fig)


def fig_score():
    cats = [
        ("candidate", "(a) Ứng viên lỗi", "#000000", None, "(a)"),
        ("failBoth", "(c) Fail cả hai", DARK, "///", "(c)"),
        ("passBaseFailVariant", "Pass cũ, fail mới", "#7fa8d1", "...", "cũ/mới"),
        ("flaky", "Chập chờn", "#ffffff", "xxx", "chập chờn"),
        ("notRunnable", "Không chạy được", "#f2b35e", "\\\\\\", "không chạy"),
        ("passBoth", "Pass cả hai", "#e8e8e8", None, "pass cả hai"),
    ]
    fig, ax = plt.subplots(figsize=(6.3, 4.9))
    top = 90
    names = []
    for i, (key, name) in enumerate(CONFIGS):
        counts = RUNS[key]["score_2_8_0"]["final"]["all"]
        total = counts["declared"]
        assert sum(counts[c[0]] for c in cats) == total
        base, marks = 0, []
        for field, label, color, hatch, short in cats:
            value = counts[field]
            if value:
                ax.bar(i, value, 0.36, bottom=base, color=color, hatch=hatch, edgecolor=INK, linewidth=0.8)
                marks.append((base + value / 2, f"{short} {value}/{total}", field))
            base += value
        ax.text(i, total + 1, f"N = {total}", ha="center", va="bottom", fontsize=10, fontweight="bold")
        last = -10.0
        for mid, text, field in marks:
            y = max(mid, last + 5.6)
            last = y
            ax.annotate(text, xy=(i + 0.18, mid), xytext=(i + 0.30, y), fontsize=8.8, va="center",
                        arrowprops=dict(arrowstyle="-", linewidth=0.6, color="#555555", shrinkA=0, shrinkB=1,
                                        relpos=(0, 0.5)))
        names.append(f"{name.replace(', ', chr(10))}\n(a): {counts['candidate']}/{total}")
    ax.set_xticks(range(3))
    ax.set_xticklabels(names)
    ax.set_xlim(-0.35, 2.82)
    ax.set_ylim(0, top)
    ax.set_ylabel("Số test (bộ sau sửa)")
    clean_axes(ax)
    handles = [Patch(facecolor=c, hatch=h, edgecolor=INK, label=lb) for _, lb, c, h, _ in cats]
    fig.legend(handles=handles, loc="lower center", ncol=3, frameon=False, fontsize=9.5)
    fig.tight_layout(rect=(0, 0.11, 1, 1))
    fig.savefig(FIG / "hinh3-so-phien-ban.png")
    plt.close(fig)


def fig_defects():
    cats = [("confirmed", "Xác nhận", "#000000", None), ("rejected", "Bác", "#7fa8d1", "xxx"),
            ("undecided", "Chưa xác định", "#e8e8e8", "///")]
    fig, ax = plt.subplots(figsize=(6.3, 3.0))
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
    ax.set_yticks(range(3))
    ax.set_yticklabels([n for _, n in CONFIGS])
    ax.invert_yaxis()
    ax.set_xlim(0, 6.8)
    ax.set_xticks(range(0, 6))
    ax.set_xlabel("Số bản ghi nghi lỗi của engine")
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    handles = [Patch(facecolor=c, hatch=h, edgecolor=INK, label=lb) for _, lb, c, h in cats]
    fig.legend(handles=handles, loc="lower center", ncol=3, frameon=False)
    fig.tight_layout(rect=(0, 0.1, 1, 1))
    fig.savefig(FIG / "hinh4-quyet-dinh.png")
    plt.close(fig)


def rq6_pairs():
    rq6 = DATA["rq6_delegated_claude"]

    def pair(key, scope):
        r = rq6[key][scope]
        return (r["correct"], r["correct"] + r["contradict"] + r["unchecked"])

    out = {}
    for scope in ("all", "runnable"):
        a, b = pair("qckit-001", scope), pair("qckit-002", scope)
        out[scope] = [a, b, (a[0] + b[0], a[1] + b[1]), pair("b0-001", scope)]
    return out


def fig_rq6():
    pairs = rq6_pairs()
    fig, ax = plt.subplots(figsize=(6.3, 3.4))
    paired_bars(ax, ["QC Kit\nPBI 001", "QC Kit\nPBI 002", "QC Kit\ngộp", "B0\nPBI 001"], [
        ("Toàn bộ test gốc", pairs["all"], DARK, None),
        ("Chỉ test chạy được", pairs["runnable"], LIGHT, "///"),
    ])
    percent_axis(ax)
    clean_axes(ax)
    ax.set_ylabel("Được kiểm đúng (mẫu quy tắc)")
    fig.legend(*ax.get_legend_handles_labels(), loc="lower center", ncol=2, frameon=False)
    fig.tight_layout(rect=(0, 0.09, 1, 1))
    fig.savefig(FIG / "hinh5-rq6.png")
    plt.close(fig)


def fig_flow():
    w, h = 16.0, 18.2
    fig = plt.figure(figsize=(w / 2.54, h / 2.54))
    ax = fig.add_axes([0, 0, 1, 1])
    ax.set_xlim(0, w)
    ax.set_ylim(h, 0)
    ax.axis("off")
    lanes = [(0.1, 5.7, "Claude (skill, agent phụ)"), (5.9, 4.6, "Engine (Node, không gọi mô hình)"),
             (10.6, 5.3, "Người (theo thiết kế)")]
    for i, (x, width, title) in enumerate(lanes):
        ax.add_patch(plt.Rectangle((x, 0.1), width, 16.9, fc="#f7f7f7" if i % 2 == 0 else "#ffffff",
                                   ec="#999999", lw=0.6))
        ax.text(x + width / 2, 0.55, title, ha="center", va="center", fontsize=9.5, fontweight="bold")

    def box(lane, y, height, title, body, kind):
        x, width, _ = lanes[lane]
        x, width = x + 0.2, width - 0.4
        style = {"claude": dict(fc=LIGHT, ec=INK, ls="-", hatch=None),
                 "engine": dict(fc="#ffffff", ec=INK, ls="-", hatch=None),
                 "human": dict(fc="#ffffff", ec=INK, ls="-", hatch=None),
                 "replaced": dict(fc="#fdf0d5", ec=INK, ls="--", hatch=None)}[kind]
        ax.add_patch(FancyBboxPatch((x, y), width, height, boxstyle="round,pad=0,rounding_size=0.18",
                                    lw=1.8 if kind in ("engine", "replaced") else 0.9, **style))
        ax.text(x + width / 2, y + 0.34, title, ha="center", va="center", fontsize=9.5, fontweight="bold")
        ax.text(x + width / 2, y + 0.62 + (height - 0.62) / 2, body, ha="center", va="center",
                fontsize=8.6, linespacing=1.25)
        return (x, y, width, height)

    def arrow(p, q, label=None, dashed=False):
        ax.annotate("", xy=q, xytext=p, arrowprops=dict(arrowstyle="-|>", lw=0.9, color=INK,
                                                        ls="--" if dashed else "-", shrinkA=0, shrinkB=0))
        if label:
            ax.text((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.2, label, ha="center", fontsize=8)

    def path(points):
        xs, ys = zip(*points[:-1])
        ax.plot(list(xs), list(ys), color=INK, lw=0.9)
        arrow(points[-2], points[-1])

    src = box(0, 1.0, 1.35, "Đầu vào", "PBI (các tiêu chí AC),\nOpenAPI, wiki", "claude")
    an = box(0, 2.9, 2.1, "/qc:analyze", "đề xuất ca Given/When/Then,\nnguồn từng kỳ vọng;\nagent phụ phản biện plan", "claude")
    ap = box(2, 2.9, 2.1, "Duyệt plan", "Lần đo này: PBI 001 người\nthực hiện duyệt; PBI 002\nCLAUDE LÀM THAY", "replaced")
    gen = box(0, 5.6, 1.45, "/qc:generate", "viết test Playwright\ntheo plan; không chạy", "claude")
    fz = box(1, 7.4, 1.8, "guard, freeze", "kiểm tĩnh mã test;\nđóng băng bộ test gốc\n(mẫu số mọi tỉ lệ)", "engine")
    rq = box(2, 7.4, 2.05, "Chấm độ khớp (RQ6)", "Thiết kế: người chấm.\nLần đo này: các phiên\nCLAUDE LÀM THAY", "replaced")
    rt = box(0, 9.9, 1.9, "/qc:run-test", "gọi engine; sửa lỗi script,\ntối đa 2 vòng;\nghi nghi lỗi", "claude")
    run = box(1, 9.9, 1.9, "run, report", "chạy trên ứng dụng\nsạch ít nhất 2 lượt,\nphân loại, tính số", "engine")
    up = box(0, 12.3, 1.45, "/qc:update-result", "gọi engine; báo cáo\ntheo từng AC", "claude")
    sc = box(1, 12.3, 1.9, "score (ngoài phiên)", "chạy bộ đóng băng và\nbộ sau sửa trên 2.8.0;\nra ứng viên lỗi", "engine")
    dec = box(2, 14.6, 2.15, "Quyết nghi lỗi", "xác nhận hoặc bác.\nLần đo này: phiên\nCLAUDE LÀM THAY\n(thêm mức: chưa xác định)", "replaced")
    rep = box(1, 14.9, 1.55, "report", "áp quyết định,\nbáo cáo", "engine")

    mid = lambda b: b[0] + b[2] / 2
    bottom = lambda b: b[1] + b[3]
    cy = lambda b: b[1] + b[3] / 2
    arrow((mid(src), bottom(src)), (mid(an), an[1]))
    arrow((an[0] + an[2], cy(an)), (ap[0], cy(ap)), "plan")
    path([(mid(ap), bottom(ap)), (mid(ap), 5.3), (mid(gen), 5.3), (mid(gen), gen[1])])
    path([(gen[0] + gen[2], cy(gen)), (mid(fz), cy(gen)), (mid(fz), fz[1])])
    arrow((fz[0] + fz[2], cy(fz)), (rq[0], cy(fz)), dashed=True)
    arrow((mid(fz), bottom(fz)), (mid(run), run[1]))
    arrow((rt[0] + rt[2], rt[1] + 0.65), (run[0], run[1] + 0.65))
    arrow((run[0], run[1] + 1.35), (rt[0] + rt[2], rt[1] + 1.35))
    arrow((mid(rt), bottom(rt)), (mid(up), up[1]))
    arrow((up[0] + up[2], cy(up)), (sc[0], cy(up)))
    path([(sc[0] + sc[2], cy(sc)), (mid(dec), cy(sc)), (mid(dec), dec[1])])
    arrow((dec[0], cy(rep)), (rep[0] + rep[2], cy(rep)))
    ax.add_patch(plt.Rectangle((0.2, 17.35), 0.8, 0.45, fc="#fdf0d5", ec=INK, ls="--", lw=1.5))
    ax.text(1.2, 17.58, "Bước theo thiết kế là của người, lần đo này Claude làm (một phần hoặc toàn bộ) theo uỷ quyền",
            va="center", fontsize=8.8)
    ax.text(1.2, 17.98, "Mũi tên chỉ thứ tự công việc; bước score chạy ngoài phiên Claude", va="center", fontsize=8.8)
    fig.savefig(FIG / "hinh1-luong.png")
    plt.close(fig)


def make_figures():
    FIG.mkdir(exist_ok=True)
    setup_mpl()
    fig_flow()
    fig_runnable()
    fig_score()
    fig_defects()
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


# ---------------------------------------------------------------- nội dung
def cover(b):
    c = WD_ALIGN_PARAGRAPH.CENTER

    def line_(text, size=13, before=0, after=6, bold=False):
        b.p(f"**{text}**" if bold else text, style="Normal", align=c, size=size, before=before, after=after)

    line_("[ĐIỀN: tên trường]", 15, bold=True)
    line_("[ĐIỀN: khoa]", 14)
    line_("BÁO CÁO ĐỀ TÀI MÔN HỌC C2", 16, before=96, after=30, bold=True)
    line_("SINH TEST API VÀ TEST GIAO DIỆN TỪ ĐẶC TẢ BẰNG CLAUDE CODE:", 18, after=4, bold=True)
    line_("THIẾT KẾ QC KIT VÀ CÁCH ĐO TRÊN VIKUNJA", 18, after=24, bold=True)
    line_("*Đề bài: " + line("**Báo cáo đề tài C2.**").split('Đề bài: "')[1].rstrip('"') + "*", 13, after=84)
    for label, value in (("Người thực hiện", "[ĐIỀN: họ tên, mã học viên]"), ("Lớp, môn học", "[ĐIỀN: lớp, môn]"),
                         ("Giảng viên", "[ĐIỀN: họ tên giảng viên]")):
        b.p(f"{label}: {value}", style="Normal", align=WD_ALIGN_PARAGRAPH.LEFT, indent=3.2, size=14)
    line_("[ĐIỀN: địa điểm], tháng 12/2026", 13, before=130)


def front(b):
    b.add("section")
    b.add("headerfooter", text="QC Kit: sinh test API và giao diện từ đặc tả. Báo cáo đề tài C2")
    b.h(1, "TÓM TẮT", mode="front")
    b.p(line("Đề tài xây dựng **QC Kit**"))
    b.p(line("Hạng mục 001 (vòng đời dự án và phân quyền)"))
    b.p(line("Một phiên đối chứng không plugin (B0) trên 001"))
    b.p("**Lưu ý về người đánh giá:** " + sub(line("**Trạng thái bản này:**"), ("**Trạng thái bản này:** đ", "Đ")))
    b.p("**Từ khóa:** sinh test tự động; kiểm thử REST API; kiểm thử giao diện web; mô hình ngôn ngữ lớn; "
        "Claude Code; Playwright; OpenAPI; độ khớp đặc tả.", indent=0)

    b.h(1, "ABSTRACT", mode="front", brk=True)
    en = dict(lang="en-US")
    b.p("This project builds **QC Kit**, a plugin for Claude Code (Anthropic's language-model-based coding tool), "
        "to generate REST API and web UI tests from specifications using Playwright (a test automation library). "
        "Claude reads the specification, writes a plan, and writes and repairs the tests; an **engine** written in "
        "Node, which calls no language model, freezes the test suite, runs it, classifies the results and computes "
        "the metrics. The subject is Vikunja 2.7.0, an open-source task management application; the suites are "
        "re-run on 2.8.0 to find defect candidates. Because of the submission deadline, each requirement item has "
        "only one test generation session, with no repetition and no hypothesis testing; the results are "
        "descriptive only.", **en)
    b.p("Item 001 (project lifecycle and permissions) produced 56 tests (45 API, 11 UI), with 55/56 executable "
        "before repair and 56/56 after one repair round. Item 002 (tasks) had a plan of 45 cases and produced 43 "
        "tests (33 API, 10 UI), with 41/43 executable before repair and 43/43 after one repair round. Comparing "
        "2.7.0 with 2.8.0 gave 0 and 2 defect candidates, none of which has been confirmed. After re-checking on "
        "2.7.0, **1 defect was confirmed** (in 002: when a task is created as already done, the completion date "
        "sent by the client is stored, contrary to the specification); the two-version comparison did not catch "
        "this defect because the test fails on both versions. In 001 no defect was confirmed.", **en)
    b.p("A single control session without the plugin (B0) on 001 had 81/81 executable tests, exposed the same 5 "
        "failing behaviours as QC Kit, and had 0 candidates and 0 confirmed defects: **in this session no "
        "advantage of QC Kit in executability or number of defects could be measured**. On a sample of 20 rules "
        "from the two items, the QC Kit suites correctly checked 20/20 (counting only tests executable on the "
        "first run: 19/20). Approval of plan 002, re-checking of suspected defects and specification-conformance "
        "grading were done by Claude under delegation; being from the same model family that generated the tests, "
        "it is less reliable than a human.", **en)
    b.p("**Note on the evaluators:** PBI 001 and 002 were measured; PBI 003 was not carried out. Suspected-defect "
        "decisions, RQ6 grading and approval of the PBI 002 plan were done by **Claude sessions** under delegation "
        "from the project author, **not by a human**.", **en)
    b.p("**Keywords:** automated test generation; REST API testing; web UI testing; large language models; "
        "Claude Code; Playwright; OpenAPI; specification conformance.", indent=0, **en)

    b.add("front_title", text="MỤC LỤC", brk=True)
    b.add("toc", instr='TOC \\o "1-2" \\h \\z \\u')
    b.h(1, "DANH MỤC HÌNH", mode="front", brk=True)
    b.add("toc", instr='TOC \\h \\z \\c "Hình"')
    b.h(1, "DANH MỤC BẢNG", mode="front")
    b.add("toc", instr='TOC \\h \\z \\c "Bảng"')

    b.h(1, "DANH MỤC TỪ VIẾT TẮT VÀ THUẬT NGỮ", mode="front", brk=True)
    b.p("Các từ viết tắt và thuật ngữ dùng trong báo cáo được liệt kê ở Bảng {tab:terms}.")
    b.table("terms", "Từ viết tắt và thuật ngữ", [
        ["Từ", "Nghĩa trong báo cáo"],
        ["AC", "Acceptance Criterion: tiêu chí chấp nhận của một PBI, đánh số AC1, AC2..."],
        ["API; REST API", "Giao diện lập trình ứng dụng; API theo kiểu REST"],
        ["OpenAPI", "File mô tả các endpoint của API"],
        ["PBI", "Product Backlog Item: hạng mục yêu cầu, gồm mô tả và các tiêu chí chấp nhận"],
        ["RQ; H1, H2", "Câu hỏi nghiên cứu; hai giả thuyết (không kiểm trong đề tài này)"],
        ["QC Kit", "Plugin cho Claude Code do đề tài xây dựng"],
        ["B0", "Cấu hình đối chứng: Claude Code không dùng plugin"],
        ["Engine", "Chương trình Node không gọi mô hình ngôn ngữ: đóng băng, chạy, phân loại, tính số"],
        ["Skill; agent phụ", "Lệnh đóng gói sẵn chỉ dẫn cho Claude; Claude chạy trong ngữ cảnh riêng, chỉ đọc"],
        ["Playwright", "Thư viện tự động hóa kiểm thử"],
        ["Vikunja", "Ứng dụng quản lý công việc mã nguồn mở, đối tượng đo"],
        ["Assertion", "Phép kiểm một giá trị mong đợi trong mã test"],
        ["Bản đóng băng", "Bản sao kèm mã băm của bộ test gốc; mẫu số của mọi tỉ lệ"],
        ["Chập chờn (flaky)", "Test đổi loại kết quả giữa các lượt hoặc phải thử lại"],
        ["Locator", "Cách định vị một phần tử trên giao diện trong test"],
        ["Wiki", "Bộ trang Markdown ghi quy tắc nghiệp vụ, có nhãn nguồn"],
        ["Graphify", "Công cụ dựng đồ thị cấu trúc của wiki"],
        ["Schemathesis", "Công cụ kiểm thử API không dùng mô hình ngôn ngữ"],
        ["APP; KV; TH; CX", "Nguyên nhân fail: ứng dụng lệch đặc tả; kỳ vọng sai; lỗi tích hợp; chưa xác định"],
        ["SHA-256", "Hàm băm dùng để chọn mẫu theo thứ tự cố định"],
    ], [3.8, 12.2], size=11, keep=False)


def body(b):
    b.add("section")
    # ---------------- 1
    b.h(1, "Giới thiệu", "intro")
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
    b.p("Sáu câu hỏi nghiên cứu và trạng thái trả lời của từng câu được nêu ở Bảng {tab:rq}.")
    b.table("rq", "Câu hỏi nghiên cứu và trạng thái trong báo cáo", table("| Mã | Câu hỏi |"), [1.4, 8.4, 6.2], center=(0,))
    b.p(sub(line("RQ1–RQ5 cùng hai giả thuyết"), ("(xem 3.1)", "(xem mục {sec:roles})")))
    b.h(2, "Phạm vi")
    b.p("Đối tượng đo là Vikunja 2.7.0 với API v2; bộ test được chạy lại trên 2.8.0 để tìm ứng viên lỗi. Đã đo hai hạng "
        "mục PBI 001 và 002; **PBI 003 không thực hiện**. Cấu hình đối chứng B0 chỉ đo một phiên trên PBI 001. "
        "**RQ5 không thực hiện**. Vì hạn nộp, mỗi hạng mục yêu cầu chỉ một phiên sinh test, không lặp, không kiểm giả "
        "thuyết; kết quả chỉ mang tính mô tả. Các quyết định nghi lỗi, việc chấm RQ6 và duyệt plan PBI 002 do các phiên "
        "Claude làm theo uỷ quyền, không phải người.")
    b.h(2, "Đóng góp")
    b.p("Trong phạm vi trên, đề tài tạo ra:")
    b.bullets([
        "QC Kit: plugin cho Claude Code cùng một engine đóng băng bộ test, chạy, phân loại kết quả và tính số theo luật cố định;",
        "một wiki có nhãn nguồn, chuỗi truy vết từ câu trích trong tài liệu đến phép kiểm trong mã test, và các biện pháp chống chép hành vi ứng dụng, chống rò đáp án;",
        "cách đo gồm tỉ lệ chạy được trên bản đóng băng, ứng viên lỗi qua so hai phiên bản và độ khớp đặc tả chấm theo câu trích;",
        "số đo mô tả trên Vikunja cho hai hạng mục và một phiên đối chứng, kèm bộ test và kết quả lưu trong kho mã.",
    ])
    b.p("Các số đo này chưa phải bằng chứng về chất lượng test nói chung.")
    b.p("Phần còn lại của báo cáo gồm công trình liên quan (chương {sec:related}), thiết kế công cụ (chương {sec:tool}), "
        "thiết kế thực nghiệm (chương {sec:method}), kết quả (chương {sec:results}), thảo luận (chương {sec:discuss}), "
        "mối đe dọa tính hợp lệ (chương {sec:threats}) và kết luận (chương {sec:concl}).")

    # ---------------- 2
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
    b.p(cites(sub(line("Các số đo ở mục 5 là"), ("ở mục 5", "ở chương {sec:results}"))))
    b.p(cites(sub(line("Trong dự án này chỉ [8]"), ("ở mục Tài liệu tham khảo", "ở danh mục Tài liệu tham khảo"))))

    # ---------------- 3
    b.h(1, "Thiết kế công cụ QC Kit", "tool")
    b.h(2, "Luồng làm việc", "flow")
    b.p(line("Đơn vị công việc là một **PBI**"))
    b.p("Các bước của quy trình theo thiết kế được tóm tắt ở Bảng {tab:steps}; Hình {fig:flow} vẽ cùng luồng đó và đánh "
        "dấu những bước thuộc về người theo thiết kế nhưng lần đo này Claude làm thay.")
    b.table("steps", "Các bước của QC Kit theo thiết kế", table("| Bước | Ai (theo thiết kế)"), [3.4, 2.9, 6.5, 3.2])
    b.p(line("Ba **agent phụ**"))
    b.figure("flow", "Luồng làm việc của QC Kit và các bước Claude làm thay người ở lần đo này", "hinh1-luong.png", 15.4)
    b.h(2, "Vai trò của AI và người", "roles")
    b.p(line("**Vai trò của AI và người.**").replace("**Vai trò của AI và người.** ", ""))
    b.p(line("**Lần đo này khác thiết kế.**"))
    b.h(2, "Engine", "engine")
    b.p(line("Engine là chương trình dòng lệnh"))
    b.bullets([line(x) for x in ("`doctor`:", "`snapshot`:", "`guard`:", "`freeze`:", "`run`, `report`:", "`score`:")])
    b.h(2, "Wiki của ứng dụng và truy vết nguồn", "wiki")
    b.p(sub(line("Đặc tả OpenAPI không nói hết quy tắc"), ("Mỗi mục mang một nhãn:",
            "Mỗi mục mang một trong ba nhãn ở Bảng {tab:labels}.")))
    b.table("labels", "Nhãn nguồn trong wiki", table("| Nhãn | Được dùng để"), [3.8, 12.2])
    b.p(line("Skill đọc trang mục lục rồi chỉ đọc trang liên quan"))
    b.p(line("Chuỗi truy vết mong muốn:"))
    b.p(line("Với PBI 001, `trace` chạy"))
    b.h(2, "Kiểm chứng công cụ", "verify")
    b.p("Phần này là kiểm chứng bản thân công cụ, **không phải kết quả đo**.")
    b.bullets([sub(line("Bộ test của chính engine đạt"), ("xem mục 10", "xem {sec:appA}")),
               line("Một phiên Claude khác phản biện độc lập"), line("Trên Vikunja thật, engine được thử"),
               line("**Kẽ hở còn lại:**")])

    # ---------------- 4
    b.h(1, "Thiết kế thực nghiệm", "method")
    b.h(2, "Đối tượng đo")
    b.p(line("**Vikunja** (quản lý dự án"))
    b.h(2, "Dữ liệu đầu vào")
    b.p("Đầu vào gồm ba PBI ở Bảng {tab:pbi}, trong đó PBI 003 cuối cùng không được đo.")
    b.table("pbi", "Ba hạng mục yêu cầu (PBI)", table("| PBI | Nội dung"), [1.4, 8.4, 1.6, 4.6], center=(0, 2))
    b.p(line("Wiki có 80 kịch bản"))
    b.h(2, "Quy trình một phiên và đối chứng B0", "process")
    b.p(sub(line("Trong báo cáo, \"một phiên\""), ("(thực tế: 3.1)", "(thực tế: mục {sec:roles})")))
    b.p(line("Đối chứng **B0**"))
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
    b.p(sub(line("Mỗi test được so giữa 2.7.0 và 2.8.0"), ("cùng một loại.", "cùng một loại. Các nhóm so sánh được định nghĩa ở Bảng {tab:groups}.")))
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
    rows = [[sub(c, ("(mục 4.3)", "(mục {sec:verify})")) if "(mục 4.3)" in c else c for c in r] for r in rows]
    b.table("leak", "Chống chép hành vi ứng dụng và chống rò đáp án", rows, [4.0, 8.4, 3.6], keep=False)

    results(b)
    discussion(b)


def results(b):
    # ---------------- 5
    b.h(1, "Kết quả", "results")
    b.p(line("Số đo tự động lấy nguyên từ đầu ra"))
    b.h(2, "Các phiên đã chạy", "sessions")
    b.p(sub(line("Mọi phiên chạy ngày 2026-12-05"), ("(bản sau khi thêm câu vào skill).",
            "(bản sau khi thêm câu vào skill). Diễn biến từng bước ghi ở Bảng {tab:sessions}, cơ cấu hai plan ở Bảng {tab:plan}.")))
    b.table("sessions", "Diễn biến các phiên đo QC Kit", table("| Bước | PBI 001 | PBI 002"), [3.2, 6.6, 6.2], keep=False, bold_first=True)
    plan = table("| Plan | Ca |")
    plan[0] = ["Plan", "Ca", "API", "Giao diện", "happy", "negative", "boundary", "business-rule", "state", "Giả định"]
    for row, key in zip(plan[1:], ("001", "002")):
        d = DATA["plan"][key]
        assert [int(x) for x in row[1:]] == [d[k] for k in ("cases", "api", "ui", "happy", "negative", "boundary", "business_rule", "state", "assumption")]
    b.table("plan", "Cơ cấu plan của hai PBI", plan, [1.9, 0.9, 1.0, 1.6, 1.5, 1.9, 2.0, 1.9, 1.4, 1.9], center=range(1, 10), size=11)
    b.p(line("Cả hai plan có ca cho mọi AC;"))
    b.p(sub(line("**Kiểm nhật ký:**"), ("Phiên chạy của B0: xem mục 8.", "Phiên chạy của B0: xem chương {sec:threats}.")))

    # RQ1
    b.h(2, "RQ1: Khả năng chạy của test sinh ra", "rq1")
    rows = [["PBI, lớp", "Thời điểm", "N", "Chạy được", "Pass", "Pass ổn định", "Chập chờn", "Giữ lại", "Đổi thân"]]
    md_rows = table("| PBI, lớp | Thời điểm")[1:]
    i = 0
    for key, name in (("qckit-001", "001"), ("qckit-002", "002")):
        total_changed = 0
        for layer, label in (("api", "API"), ("ui", "giao diện")):
            for when, wl in (("before", "Trước sửa"), ("after", "Sau sửa")):
                d = RUNS[key][when][layer]
                changed = md_rows[i][8]
                row = [f"{name} {label}", wl, str(d["totals"]["declared"])] + \
                      [frac(d[m]) for m in ("executable", "pass", "stablePass", "flaky", "retention")] + [changed]
                assert row == md_rows[i], (row, md_rows[i])
                assert d["executable"] == d["executableWithElementMismatch"]
                rows.append(row)
                if when == "after":
                    total_changed += int(changed)
                i += 1
        assert total_changed == RUNS[key]["changedBodies"]
    b.p(sub(line("Số đếm trên N, từ `run.json`"), ("nên lược.", "nên lược. Số theo từng lớp ghi ở Bảng {tab:rq1}; "
            "Hình {fig:runnable} vẽ số gộp hai lớp của ba cấu hình đã đo, kể cả B0 (mục {sec:rq3}).")))
    b.table("rq1", "Khả năng chạy và pass theo lớp, trước và sau sửa (QC Kit)", rows,
            [2.5, 2.0, 0.9, 1.7, 1.6, 1.8, 1.9, 1.7, 1.9], center=range(2, 9))
    whole = line("Gộp hai lớp: PBI 001 chạy được")
    first, rest = whole.split(" ui-07 được thêm hai lệnh chờ;")
    b.p(first)
    b.figure("runnable", "Tỉ lệ chạy được và tỉ lệ pass trước và sau sửa (số test mỗi cấu hình khác nhau nên không so trực tiếp được)",
             "hinh2-chay-duoc.png", 15.0)

    # RQ2
    b.h(2, "RQ2: Ứng viên lỗi và lỗi được xác nhận", "rq2")
    rows = [table("| PBI, bộ | Lớp")[0]]
    md_rows = table("| PBI, bộ | Lớp")[1:]
    i = 0
    for key, name in (("qckit-001", "001"), ("qckit-002", "002")):
        for suite, sl in (("original", "gốc"), ("final", "sau sửa")):
            for layer, label in (("api", "API"), ("ui", "Giao diện")):
                d = RUNS[key]["score_2_8_0"][suite][layer]
                row = [f"{name} {sl}", label] + [str(d[m]) for m in ("declared", "candidate", "failBoth", "passBoth", "passBaseFailVariant", "flaky", "notRunnable")]
                assert row == md_rows[i], (row, md_rows[i])
                rows.append(row)
                i += 1
    b.p("Kết quả so 2.7.0 với 2.8.0 của QC Kit theo lớp và theo bộ ghi ở Bảng {tab:score}; Hình {fig:score} vẽ bộ sau sửa "
        "của ba cấu hình, gộp hai lớp.")
    b.table("score", "So 2.7.0 với 2.8.0, bộ test QC Kit (số test)", rows,
            [2.6, 2.0, 0.9, 1.7, 1.6, 1.6, 2.0, 1.6, 2.0], center=range(2, 9))
    b.figure("score", "Kết quả so 2.7.0 với 2.8.0 theo nhóm, bộ sau sửa (nhãn là số test/N)", "hinh3-so-phien-ban.png", 15.0)
    b.p(line("Pass cũ, fail mới: ở PBI 001"))
    b.p(sub(line("**Quyết định** do phiên Claude kiểm lại"), ("**không tính cho công cụ**.",
            "**không tính cho công cụ**. Chín dòng nghi lỗi ghi ở Bảng {tab:decide}; bản đầy đủ, tách D2 thành D2a và D2b "
            "và kèm lý lẽ, ở {sec:appB}.")))
    dec = table("| Mã, test | Nguồn của kỳ vọng")
    assert len(dec) == 10
    b.table("decide", "Nghi lỗi và quyết định (do phiên Claude kiểm lại theo uỷ quyền, không phải người)", dec,
            [2.7, 4.5, 3.9, 1.4, 3.5], center=(3,), keep=False)
    b.bullets([line("**002-D3:** tạo task"), line("**001-D3:** `abcdef12`"),
               sub(line("Các ca chưa xác định do nguồn mâu thuẫn"), ("`nghi-loi-002.md`.", "`nghi-loi-002.md`."))])
    b.p(line("Engine ghi PBI 001"))
    b.p("Hình {fig:decide} đếm quyết định theo bản ghi nghi lỗi của engine, trong đó D2 của PBI 001 là một bản ghi. Quyết định "
        "của B0 được áp từ phiên kiểm của QC Kit, không kiểm riêng cho B0.")
    b.figure("decide", "Quyết định nghi lỗi: xác nhận, bác, chưa xác định (do phiên Claude quyết theo uỷ quyền)",
             "hinh4-quyet-dinh.png", 15.0)

    # RQ3
    b.h(2, "RQ3: So với Claude Code không dùng plugin (chỉ PBI 001)", "rq3")
    b.p(sub(line("Phiên sinh test của B0 (56 lượt hội thoại)"), ("phải đọc hai lần cùng nhau.",
            "phải đọc hai lần cùng nhau. Hai cấu hình được đặt cạnh nhau ở Bảng {tab:b0}.")))
    b0 = table("| Số đo (gộp; trong ngoặc: API / giao diện)")

    def triple(key, when, metric):
        d = RUNS[key][when]
        return f"{frac(d['all'][metric])} ({frac(d['api'][metric])} / {frac(d['ui'][metric])})"

    for col, key in ((1, "qckit-001"), (2, "b0-001")):
        assert b0[2][col] == triple(key, "before", "executable")
        assert b0[3][col] == triple(key, "after", "executable")
        assert b0[4][col] == triple(key, "after", "pass")
    b.table("b0", "QC Kit và B0 trên PBI 001", b0, [6.6, 4.7, 4.7], keep=False)
    b.p(line("Ba test pass cũ, fail mới của B0"))
    b.p(line("Với một phiên mỗi bên,"))

    # RQ4
    b.h(2, "RQ4: Tác dụng của vòng sửa test", "rq4")
    b.p("Bảng {tab:repair} so lần chạy đầy đủ đầu tiên với lần chạy cuối của ba cấu hình.")
    rows = [["Cấu hình", "Vòng sửa", "Chạy được: trước, sau", "Pass: trước, sau", "Giữ lại sau sửa", "Test bị đổi thân"]]
    for key, name in CONFIGS:
        r = RUNS[key]
        rows.append([name, str(r["repairRounds"]),
                     f"{frac(r['before']['all']['executable'])}, {frac(r['after']['all']['executable'])}",
                     f"{frac(r['before']['all']['pass'])}, {frac(r['after']['all']['pass'])}",
                     frac(r["after"]["all"]["retention"]), str(r["changedBodies"])])
    b.table("repair", "Trước và sau vòng sửa", rows, [3.6, 1.7, 3.2, 3.2, 2.2, 2.1], center=range(1, 6))
    b.p("ui-07 được thêm hai lệnh chờ;" + rest)
    b.p("B0 không có vòng sửa nào vì không test nào thuộc lớp được sửa.")
    b.h(2, "RQ5: So với Schemathesis", "rq5")
    b.p("**Không thực hiện.** Do hạn nộp và hạn mức gói Claude Pro, đề tài không chạy Schemathesis trên phần API nên không "
        "có số liệu cho câu hỏi này.")

    # RQ6
    b.h(2, "RQ6: Độ khớp đặc tả trên mẫu quy tắc", "rq6")
    b.p(sub(line("Người chấm là các phiên Claude ở 5.4."), ("ở 5.4", "ở mục {sec:rq6method}"),
            ("chỉ được kiểm lỏng.", "chỉ được kiểm lỏng. Số theo từng bộ ghi ở Bảng {tab:rq6} và vẽ ở Hình {fig:rq6}.")))
    rows = table("| Bộ | Phạm vi")
    pairs = rq6_pairs()
    order = [(0, "all"), (0, "runnable"), (1, "all"), (1, "runnable"), (2, "all"), (2, "runnable"), (3, "all"), (3, "runnable")]
    for row, (idx, scope) in zip(rows[1:], order):
        assert row[5] == frac(pairs[scope][idx]), (row, pairs[scope][idx])
    b.table("rq6", "Độ khớp đặc tả (RQ6) trên mẫu quy tắc, phiên Claude chấm", rows,
            [2.8, 3.8, 1.3, 2.0, 1.6, 2.2, 2.3], center=range(2, 7))
    b.figure("rq6", "RQ6, tỉ lệ quy tắc mẫu được kiểm đúng: toàn bộ test gốc so với chỉ test chạy được", "hinh5-rq6.png", 15.0)
    b.bullets([line(x) for x in ("Bỏ 001-ui-07 không đổi", "B0 mâu thuẫn ở PRJ-R17", "Mẫu test có kỳ vọng trái",
                                 "Chênh lệch giữa QC Kit và B0", "**Hai phiên Claude đánh giá ngược nhau.**")])


def discussion(b):
    # ---------------- 6
    b.h(1, "Thảo luận", "discuss")
    for title, start in (("Khả năng chạy", "**Khả năng chạy:**"), ("Phát hiện lỗi", "**Phát hiện lỗi:**"),
                         ("Độ khớp đặc tả", "**Độ khớp:**"), ("Vòng sửa", "**Vòng sửa:**")):
        b.h(2, title)
        text = line(start)[len(start):].strip()
        b.p(text[0].upper() + text[1:])
    b.h(2, "So với không dùng plugin")
    b.p("Với một phiên mỗi bên trên PBI 001, không đo được lợi thế nào của QC Kit về tỉ lệ chạy được và số lỗi, và số liệu "
        "không cho phép kết luận cấu hình nào tốt hơn. Prompt của B0 được viết sau khi đã thấy kết quả của QC Kit, và phiên "
        "chạy B0 có rò tên file (chương {sec:threats}). Plan có người duyệt và truy vết nguồn là đặc điểm thiết kế của QC "
        "Kit, không phải kết quả đo.")
    b.h(2, "Hạn mức sử dụng")
    b.p(line("Một cửa sổ hạn mức 5 giờ"))

    # ---------------- 7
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
        if "(6.4)" in out[1]:
            out[1] = out[1].replace("(6.4)", "(mục {sec:rq6})")
        return out

    used = set()
    b.h(2, "Tính hợp lệ cấu trúc")
    b.table("construct", "Mối đe dọa tính hợp lệ cấu trúc (số đo có đo đúng điều muốn đo không)", [
        head, pick("Kịch bản trong đầu vào"), pick("Cách chấm chưa chốt"), pick("Plan có ca giả định"),
        pick("Tài liệu trực tuyến"),
        ["Chạy được không có nghĩa là kiểm đúng; phép kiểm yếu vẫn được tính",
         "Phải đọc tỉ lệ chạy được cùng độ khớp, tỉ lệ giữ lại và số test bị đổi; các kẽ hở của engine nêu ở mục {sec:verify}"],
    ], [8.0, 8.0], keep=False)
    b.h(2, "Tính hợp lệ nội tại")
    b.table("internal", "Mối đe dọa tính hợp lệ nội tại", [
        head, pick("Công cụ thay đổi giữa chừng"), pick("Người viết wiki đã chạy thử"), pick("`guard` và thư mục"),
        pick("B0: prompt viết sau"), pick("**Rò thông tin ở B0:**"),
    ], [8.0, 8.0], keep=False)
    b.h(2, "Tính hợp lệ ngoại tại")
    b.table("external", "Mối đe dọa tính hợp lệ ngoại tại", [head, pick("Mỗi PBI một phiên")], [8.0, 8.0])
    b.h(2, "Độ tin cậy")
    b.table("reliab", "Mối đe dọa độ tin cậy", [
        head, pick("**Không có người chấm:**"),
        ["Mô hình không xác định", "Chạy lại sẽ không cho đúng cùng bộ test; bộ test đã sinh và kết quả được lưu trong kho ({sec:appA})"],
    ], [8.0, 8.0], keep=False)
    assert len(used) == len(items), set(r[0] for r in items) - used

    # ---------------- 8
    b.h(1, "Kết luận và hướng phát triển", "concl")
    b.h(2, "Kết luận")
    b.p(line("Đề tài đã xây dựng một quy trình sinh test"))
    b.bullets([line("**RQ1:** tỉ lệ chạy được"), line("**RQ2:** ứng viên lỗi"), line("**RQ3:** so với một phiên"),
               line("**RQ4:** một vòng sửa"), "**RQ5:** không thực hiện.", line("**RQ6:** bộ test QC Kit")])
    b.h(2, "Hướng phát triển")
    b.p("Các hướng làm tiếp theo thứ tự đề xuất:")
    b.numbered([line("Cho người quyết lại nghi lỗi"), line("Chạy đủ thiết kế lặp"),
                sub(line("Kiểm schema phản hồi theo đặc tả"), ("ở mục 4.3", "ở mục {sec:verify}")),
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
    b.p(sub(line("Yêu cầu: Windows, Node 22"), ("xem 6.1", "xem mục {sec:sessions}")))
    start = LINES.index("```bash")
    end = LINES.index("```", start + 1)
    b.add("code", lines=LINES[start + 1:end])
    b.p(line("Chạy lại sẽ không cho đúng cùng bộ test"))
    b.p("Các file test trong `bench/vikunja/ket-qua/` cần thư mục `_qc/` do engine sinh khi chạy, nên không chạy được trực "
        "tiếp từ đó.")

    b.h(1, "Bảng nghi lỗi đầy đủ", "appB", mode="app", brk=True)
    b.p("**Mọi quyết định dưới đây do các phiên Claude đưa ra theo uỷ quyền, không có người kiểm.** Thang quyết định: Xác "
        "nhận (ứng dụng trái một nguồn rõ ràng áp dụng cho 2.7.0, thao tác đúng); Bác (kỳ vọng không đủ căn cứ hoặc lỗi của "
        "test); Chưa xác định (nguồn mâu thuẫn hoặc mơ hồ). Dấu \\* là ca chạm hành vi đã quan sát trước khi sinh test, "
        "không tính cho công cụ. Bảng {tab:full} ghi bằng chứng của mười nghi lỗi, Bảng {tab:reason} ghi lý do và lý lẽ "
        "ngược mạnh nhất. Chi tiết nằm ở `docs/team/nghi-loi-001.md` và `nghi-loi-002.md`.")
    b.table("full", "Bằng chứng và quyết định của từng nghi lỗi (QC Kit, ứng dụng 2.7.0)", [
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
