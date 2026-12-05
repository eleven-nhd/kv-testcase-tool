# -*- coding: utf-8 -*-
"""Sinh docs/report/slide-C2-v3.pptx từ docs/report/so-lieu.json và nội dung báo cáo.

Chạy từ gốc kho:  python docs/report/tao-slide.py
Thư viện: python-pptx trong docs/report/.pylib (không cần cài thêm).
Thứ tự: bài toán -> công cụ là gì, hoạt động ra sao -> ví dụ thật -> cách đo -> kết quả -> thảo luận.
Biểu đồ là biểu đồ gốc của PowerPoint; số trong biểu đồ đọc từ so-lieu.json, cột lấy theo DATA["sessions"].
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE / ".pylib"))

from lxml import etree  # noqa: E402
from pptx import Presentation  # noqa: E402
from pptx.chart.data import CategoryChartData  # noqa: E402
from pptx.dml.color import RGBColor  # noqa: E402,F401
from pptx.enum.chart import XL_CHART_TYPE, XL_LABEL_POSITION, XL_LEGEND_POSITION, XL_TICK_MARK  # noqa: E402
from pptx.enum.dml import MSO_LINE  # noqa: E402
from pptx.enum.dml import MSO_THEME_COLOR as TC  # noqa: E402
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE  # noqa: E402
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN  # noqa: E402
from pptx.opc.constants import RELATIONSHIP_TYPE as RT  # noqa: E402
from pptx.oxml.ns import qn  # noqa: E402
from pptx.util import Inches, Pt  # noqa: E402

OUT = HERE / "slide-C2-v3.pptx"
DATA = json.loads((HERE / "so-lieu.json").read_text(encoding="utf-8"))
MD = (HERE / "bao-cao.md").read_text(encoding="utf-8")
SPEC_002 = ROOT / "bench/vikunja/ket-qua/qckit-002/test-goc/api/task-done-repeat.spec.ts"
PBI_002 = ROOT / "bench/vikunja/qc/pbi/002/pbi.md"

# thứ tự slide; số slide được trích trong bảng và mục lục lấy từ đây
ORDER = [
    "cover", "toc", "req", "problem",
    "what", "terms", "parts",
    "flow", "plan_write", "run", "report_score", "why", "leak",
    "ex_source", "ex_code", "ex_decide",
    "rq", "related", "method", "gitea", "inventree",
    "r_plan", "r_run", "r_funnel", "r_defect", "g_defects", "i_defects", "r_control", "r_rq6",
    "high_num", "i_harder", "high_why", "discuss", "answer", "limits", "concl", "qa",
    "b_defects", "b_install", "b_refs",
]
NUM = {key: i + 1 for i, key in enumerate(ORDER)}
assert len(NUM) == len(ORDER)


def pages(first, last=None):
    return str(NUM[first]) if last is None else f"{NUM[first]}–{NUM[last]}"


# ---------------------------------------------------------------- hệ màu (ghi vào theme)
THEME_HEX = {
    "dk1": "1B2432", "lt1": "FFFFFF", "dk2": "14213D", "lt2": "F1F4F8",
    "accent1": "2A78D6",  # Claude, QC Kit
    "accent2": "EB6834",  # B0
    "accent3": "008300",  # PBI 001
    "accent4": "4A3AA7",  # PBI 002
    "accent5": "9A5B00",  # người, lưu ý
    "accent6": "52627A",  # engine, chữ phụ
}
INK = (TC.TEXT_1, 0)
NAVY = (TC.TEXT_2, 0)
WHITE = (TC.BACKGROUND_1, 0)
PANEL = (TC.BACKGROUND_2, 0)
BLUE = (TC.ACCENT_1, 0)
BLUE_DARK = (TC.ACCENT_1, -0.25)
BLUE_LIGHT = (TC.ACCENT_1, 0.45)
BLUE_TINT = (TC.ACCENT_1, 0.88)
ORANGE = (TC.ACCENT_2, 0)
GREEN = (TC.ACCENT_3, 0)
VIOLET = (TC.ACCENT_4, 0)
AMBER = (TC.ACCENT_5, 0)
AMBER_TINT = (TC.ACCENT_5, 0.89)
SLATE = (TC.ACCENT_6, 0)
SLATE_TINT = (TC.ACCENT_6, 0.88)
SLATE_LINE = (TC.ACCENT_6, 0.65)
GRID = (TC.ACCENT_6, 0.8)
SERIES_COLORS = [GREEN, VIOLET, BLUE, SLATE, AMBER]  # mỗi phiên dùng plugin một màu

FONT_CODE = "Consolas"
CENTER = PP_ALIGN.CENTER


def set_color(color_format, spec):
    theme, bright = spec
    color_format.theme_color = theme
    if bright:
        color_format.brightness = bright


# ---------------------------------------------------------------- tiện ích vẽ
prs = Presentation()
prs.slide_width, prs.slide_height = Inches(13.333), Inches(7.5)


def apply_theme():
    part = prs.slide_master.part.part_related_by(RT.THEME)
    xml = etree.fromstring(part.blob)
    ns = {"a": "http://schemas.openxmlformats.org/drawingml/2006/main"}
    scheme = xml.find(".//a:clrScheme", ns)
    scheme.set("name", "QC Kit C2")
    for name, value in THEME_HEX.items():
        node = scheme.find("a:" + name, ns)
        for child in list(node):
            node.remove(child)
        etree.SubElement(node, qn("a:srgbClr")).set("val", value)
    # theme mặc định gán phông riêng cho chữ Việt (Times New Roman, Arial): đổi về một phông
    for node in xml.iterfind(".//a:fontScheme//a:font[@script='Viet']", ns):
        node.set("typeface", "Calibri")
    part._blob = etree.tostring(xml, xml_declaration=True, encoding="UTF-8", standalone=True)


def style_run(run, size, color=INK, bold=False, italic=False, font=None):
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    set_color(run.font.color, color)
    if font:
        run.font.name = font


def fill_tf(tf, paras, size=18, color=INK, bold=False, align=PP_ALIGN.LEFT,
            space_after=0, bullet=False, font=None, line_spacing=None):
    """paras: danh sách đoạn; mỗi đoạn là chuỗi hoặc danh sách (chữ, {tùy chọn})."""
    if isinstance(paras, str):
        paras = [paras]
    tf.word_wrap = True
    for i, para in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        p.space_after = Pt(space_after)
        if line_spacing:
            p.line_spacing = line_spacing
        runs = [(para, {})] if isinstance(para, str) else para
        for text_, opt in runs:
            r = p.add_run()
            r.text = text_
            style_run(r, opt.get("size", size), opt.get("color", color), opt.get("bold", bold),
                      opt.get("italic", False), opt.get("font", font))
        if bullet:
            pPr = p._p.get_or_add_pPr()
            pPr.set("marL", str(Inches(0.25)))
            pPr.set("indent", str(-Inches(0.25)))
            bu_font = etree.SubElement(pPr, qn("a:buFont"))
            bu_font.set("typeface", "Arial")
            etree.SubElement(pPr, qn("a:buChar")).set("char", "•")


def set_margins(tf, l=0.0, r=0.0, t=0.0, b=0.0):
    tf.margin_left, tf.margin_right = Inches(l), Inches(r)
    tf.margin_top, tf.margin_bottom = Inches(t), Inches(b)


def text(slide, x, y, w, h, paras, anchor=MSO_ANCHOR.TOP, **kw):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    set_margins(tf)
    tf.vertical_anchor = anchor
    fill_tf(tf, paras, **kw)
    return tb


def box(slide, x, y, w, h, paras=None, fill=PANEL, line=None, shape=MSO_SHAPE.RECTANGLE,
        anchor=MSO_ANCHOR.MIDDLE, pad=0.12, dash=False, **kw):
    s = slide.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    if shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        s.adjustments[0] = 0.08
    if fill is None:
        s.fill.background()
    else:
        s.fill.solid()
        set_color(s.fill.fore_color, fill)
    if line is None:
        s.line.fill.background()
    else:
        set_color(s.line.color, line)
        s.line.width = Pt(1.25)
        if dash:
            s.line.dash_style = MSO_LINE.DASH
    s.shadow.inherit = False
    tf = s.text_frame
    set_margins(tf, pad, pad, 0.05, 0.05)
    tf.vertical_anchor = anchor
    if paras is not None:
        fill_tf(tf, paras, **kw)
    return s


def node(slide, x, y, w, h, head, sub=None, line=BLUE_DARK, fill=WHITE, size=16, dash=False):
    paras = [[(head, {"bold": True})]] + ([sub] if sub else [])
    return box(slide, x, y, w, h, paras, fill=fill, line=line, shape=MSO_SHAPE.ROUNDED_RECTANGLE,
               pad=0.06, size=size, align=CENTER, dash=dash)


def panel(slide, x, y, w, h, head, body, fill=PANEL, head_color=NAVY, head_size=20, size=17, bullet=True, gap=8):
    """Khung có tiêu đề và các gạch đầu dòng."""
    box(slide, x, y, w, h, fill=fill)
    text(slide, x + 0.2, y + 0.14, w - 0.4, 0.42, head, size=head_size, bold=True, color=head_color)
    text(slide, x + 0.2, y + 0.68, w - 0.4, h - 0.78, body, size=size, bullet=bullet, space_after=gap)


def arrow(slide, x1, y1, x2, y2, color=SLATE, width=2.0, both=False, dash=False):
    c = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    set_color(c.line.color, color)
    c.line.width = Pt(width)
    if dash:
        c.line.dash_style = MSO_LINE.DASH
    ln = c.line._get_or_add_ln()
    for tag in (("a:headEnd",) if both else ()) + ("a:tailEnd",):
        end = etree.SubElement(ln, qn(tag))
        end.set("type", "triangle")
        end.set("w", "med")
        end.set("len", "med")
    return c


def slide_number(slide):
    tb = slide.shapes.add_textbox(Inches(12.35), Inches(7.07), Inches(0.65), Inches(0.32))
    tf = tb.text_frame
    set_margins(tf)
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.RIGHT
    fld = etree.SubElement(p._p, qn("a:fld"))
    fld.set("id", "{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}")
    fld.set("type", "slidenum")
    rpr = etree.SubElement(fld, qn("a:rPr"))
    rpr.set("lang", "vi-VN")
    rpr.set("sz", "1600")
    fill = etree.SubElement(rpr, qn("a:solidFill"))
    etree.SubElement(fill, qn("a:schemeClr")).set("val", "accent6")
    etree.SubElement(fld, qn("a:t")).text = str(len(prs.slides))


def notes(slide, body):
    slide.notes_slide.notes_text_frame.text = body


def new_slide(key, title, note, backup=False):
    slide = prs.slides.add_slide(prs.slide_layouts[5])  # Title Only
    assert len(prs.slides) == NUM[key], (key, len(prs.slides))
    t = slide.shapes.title
    t.left, t.top, t.width, t.height = Inches(0.55), Inches(0.24), Inches(12.25), Inches(1.0)
    tf = t.text_frame
    set_margins(tf)
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    tf.word_wrap = True
    tf.text = title
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.LEFT
    p.line_spacing = 0.9
    style_run(p.runs[0], 28, NAVY, bold=True)
    if backup:
        text(slide, 0.55, 7.07, 3.0, 0.32, "Slide dự phòng", size=16, color=SLATE)
    slide_number(slide)
    notes(slide, note)
    return slide


def takeaway(slide, paras, y=6.28, h=0.68, fill=PANEL, size=18):
    """Câu kết luận hoặc lưu ý của slide, đặt ở đáy."""
    return box(slide, 0.6, y, 12.15, h, paras, fill=fill, size=size, align=CENTER)


def source(slide, body, y=7.07):
    text(slide, 0.6, y, 11.6, 0.3, body, size=16, color=SLATE)


def table(slide, x, y, widths, rows, row_h=0.45, size=16, header_fill=NAVY, fills=None,
          aligns=None, bold_first_col=False):
    """rows[0] là tiêu đề cột. Ô là chuỗi hoặc danh sách run."""
    n_r, n_c = len(rows), len(widths)
    heights = row_h if isinstance(row_h, list) else [row_h] * n_r
    assert len(heights) == n_r
    gf = slide.shapes.add_table(n_r, n_c, Inches(x), Inches(y), Inches(sum(widths)), Inches(sum(heights)))
    tbl = gf.table
    tblPr = tbl._tbl.tblPr
    for attr in ("firstRow", "bandRow"):
        tblPr.set(attr, "1" if attr == "firstRow" else "0")
    style = tblPr.find(qn("a:tableStyleId"))
    if style is not None:
        style.text = "{2D5ABB26-0587-4C30-8999-92F81FD0307C}"  # không kiểu, không viền
    for j, w in enumerate(widths):
        tbl.columns[j].width = Inches(w)
    for i, h in enumerate(heights):
        tbl.rows[i].height = Inches(h)
    for i, row in enumerate(rows):
        assert len(row) == n_c
        for j, value in enumerate(row):
            cell = tbl.cell(i, j)
            cell.margin_left = cell.margin_right = Inches(0.09)
            cell.margin_top = cell.margin_bottom = Inches(0.04)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            head = i == 0
            fill = header_fill if head else (PANEL if i % 2 == 0 else WHITE)
            if fills and (i, j) in fills:
                fill = fills[(i, j)]
            cell.fill.solid()
            set_color(cell.fill.fore_color, fill)
            cell.text_frame.text = ""
            align = aligns[j] if aligns else PP_ALIGN.LEFT
            fill_tf(cell.text_frame, [value], size=size, color=WHITE if head else INK,
                    bold=head or (bold_first_col and j == 0), align=align)
            _cell_bottom_border(cell)
    return gf


def _cell_bottom_border(cell):
    tcPr = cell._tc.get_or_add_tcPr()
    ln = etree.Element(qn("a:lnB"))
    ln.set("w", str(Pt(0.75)))
    sf = etree.SubElement(ln, qn("a:solidFill"))
    clr = etree.SubElement(sf, qn("a:schemeClr"))
    clr.set("val", "accent6")
    etree.SubElement(clr, qn("a:lumMod")).set("val", "30000")
    etree.SubElement(clr, qn("a:lumOff")).set("val", "70000")
    tcPr.insert(0, ln)


def chart(slide, x, y, w, h, categories, series, kind=XL_CHART_TYPE.COLUMN_CLUSTERED,
          vmax=1.1, unit=0.25, fmt="0%", gap=70, overlap=-8, reverse=False, label="frac", legend=True):
    """series: danh sách (tên, [(tử, mẫu)], màu). fmt phần trăm: giá trị = tử/mẫu; còn lại: giá trị = tử.
    label: "frac" ghi tử/mẫu trên cột, "value" chỉ ghi tử. Trục giá trị luôn bắt đầu từ 0."""
    cd = CategoryChartData()
    cd.categories = categories
    percent = fmt.endswith("%")
    for name, pairs, _ in series:
        cd.add_series(name, [(a / b if percent else a) for a, b in pairs],
                      number_format="0.0%" if percent else "0")
    gf = slide.shapes.add_chart(kind, Inches(x), Inches(y), Inches(w), Inches(h), cd)
    ch = gf.chart
    ch.font.size = Pt(16)
    set_color(ch.font.color, INK)
    ch.has_title = False
    ch.has_legend = legend
    if legend:
        ch.legend.position = XL_LEGEND_POSITION.TOP
        ch.legend.include_in_layout = False
        ch.legend.font.size = Pt(16)
    va, ca = ch.value_axis, ch.category_axis
    va.minimum_scale = 0
    va.maximum_scale = vmax
    va.major_unit = unit
    va.has_major_gridlines = True
    set_color(va.major_gridlines.format.line.color, GRID)
    va.major_gridlines.format.line.width = Pt(0.75)
    va.tick_labels.number_format = fmt
    va.tick_labels.number_format_is_linked = False
    va.format.line.fill.background()
    va.major_tick_mark = XL_TICK_MARK.NONE
    va.tick_labels.font.size = Pt(16)
    set_color(va.tick_labels.font.color, SLATE)
    ca.tick_labels.font.size = Pt(16)
    ca.major_tick_mark = XL_TICK_MARK.NONE
    set_color(ca.format.line.color, SLATE)
    if reverse:
        ca.reverse_order = True
    plot = ch.plots[0]
    plot.gap_width = gap
    plot.overlap = overlap
    for s, (_, pairs, color) in zip(plot.series, series):
        s.format.fill.solid()
        set_color(s.format.fill.fore_color, color)
        s.invert_if_negative = False
        for i, (a, b) in enumerate(pairs):
            dl = s.points[i].data_label
            dl.position = XL_LABEL_POSITION.OUTSIDE_END
            tf = dl.text_frame
            tf.text = f"{a}/{b}" if label == "frac" else str(a)
            style_run(tf.paragraphs[0].runs[0], 16, INK)
    return ch


def pair(v):
    return (v[0], v[1])


def frac(v):
    return f"{v[0]}/{v[1]}"


# ---------------------------------------------------------------- số liệu
SESSIONS = DATA["sessions"]
PLUGIN = [s for s in SESSIONS if s["plugin"]]
OTHERS = [s for s in SESSIONS if not s["plugin"]]
MANY_APPS = len({s["app"] for s in SESSIONS}) > 1
R = DATA["runs"]
Q1, Q2, Q4, B0 = R["qckit-001"], R["qckit-002"], R["qckit-004"], R["b0-001"]
PLAN = DATA["plan"]
DEF = DATA["defects_delegated_claude"]
RQ6 = DATA["rq6_delegated_claude"]
KEYS = [s["key"] for s in PLUGIN]  # bốn phiên QC Kit; câu chữ "cộng bốn" chỉ nói về bốn phiên này
assert KEYS == ["qckit-001", "qckit-002", "qckit-004", "qckit-005"]
Q5 = R["qckit-005"]


def pbi_label(s):
    return (f"{s['app']} " if MANY_APPS else "PBI ") + s["pbi"]


def exe(run, when, layer="all"):
    return pair(run[when][layer]["executable"])


def passed(run, when, layer="all"):
    return pair(run[when][layer]["pass"])


def add(pairs):
    return (sum(a for a, _ in pairs), sum(b for _, b in pairs))


def three(values):
    return ", ".join(str(v) for v in values)


def rq6_ok(keys, scope):
    a = sum(RQ6[k][scope]["correct"] for k in keys)
    n = sum(sum(RQ6[k][scope].values()) for k in keys)
    return (a, n)


def rq6_wrong(keys, scope):
    a = sum(RQ6[k][scope]["contradict"] for k in keys)
    n = sum(RQ6[k][scope]["correct"] + RQ6[k][scope]["contradict"] for k in keys)
    return (a, n)


FUNNEL = ["Ca trong plan", "Test sinh ra (N)", "Chạy được, trước sửa", "Chạy được, sau sửa",
          "Fail (assert, lệch)", "trong đó ứng viên (a)", "Bản ghi nghi lỗi", "Lỗi được xác nhận"]


def funnel_values(s):
    run = R[s["key"]]
    totals = run["after"]["all"]["totals"]
    rec = DEF[s["key"]]
    return [PLAN[s["pbi"]]["cases"], totals["declared"], run["before"]["all"]["executable"][0],
            run["after"]["all"]["executable"][0],
            totals.get("assertion_failure", 0) + totals.get("element_mismatch", 0),
            run["score"]["final"]["all"]["candidate"], rec["records"], rec["confirmed"]]


TOTAL = [sum(v) for v in zip(*(funnel_values(s) for s in PLUGIN))]
CAND = [R[k]["score"]["original"]["all"]["candidate"] for k in KEYS]
CAND_AFTER = [R[k]["score"]["final"]["all"]["candidate"] for k in KEYS]
CONFIRMED = [DEF[k]["confirmed"] for k in KEYS]
ok_all, ok_run = rq6_ok(KEYS, "all"), rq6_ok(KEYS, "runnable")
NOT_HAPPY = [PLAN[s["pbi"]]["cases"] - PLAN[s["pbi"]]["happy"] for s in PLUGIN]
RECORDS = sum(DEF[k]["records"] for k in KEYS)
UNDECIDED = sum(DEF[k]["undecided"] for k in KEYS)
BEFORE = [exe(R[k], "before") for k in KEYS]
AFTER = [exe(R[k], "after") for k in KEYS]
ON_PLAN = [(exe(R[s["key"]], "after")[0], PLAN[s["pbi"]]["cases"]) for s in PLUGIN]
PASS_BEFORE = [passed(R[k], "before") for k in KEYS]
PASS_AFTER = [passed(R[k], "after") for k in KEYS]
API_TESTS = sum(PLAN[s["pbi"]]["api"] for s in PLUGIN)  # mọi ca API đều sinh được
NOT_GENERATED = sum(PLAN[s["pbi"]]["cases"] - PLAN[s["pbi"]]["generated"] for s in PLUGIN)

# Các câu chữ trên slide có nêu số: dừng nếu số liệu đổi để người sửa lại câu chữ.
assert (CAND, CAND_AFTER, CONFIRMED) == ([0, 2, 0, 0], [0, 2, 0, 0], [0, 1, 2, 3])
assert (ok_all, ok_run) == ((38, 40), (37, 40))
assert (rq6_wrong(KEYS, "all"), rq6_wrong(KEYS, "runnable")) == ((0, 38), (0, 37))
assert [R[k]["changedBodies"] for k in KEYS] == [1, 2, 0, 0] and [R[k]["repairRounds"] for k in KEYS] == [1, 1, 0, 0]
for key in KEYS[:3]:
    assert exe(R[key], "after")[0] == exe(R[key], "after")[1]
    assert exe(R[key], "before", "api")[0] == exe(R[key], "before", "api")[1]
for key in KEYS:
    assert exe(R[key], "before", "api")[1] == PLAN[key[-3:]]["api"]
assert (exe(Q5, "before"), exe(Q5, "after"), passed(Q5, "after")) == ((61, 64), (61, 64), (51, 64))
assert (exe(Q5, "before", "api"), exe(Q5, "before", "ui")) == ((46, 47), (15, 17))
assert TOTAL == [210, 201, 195, 198, 25, 2, 21, 6]
assert NOT_HAPPY == [44, 33, 35, 52] and (RECORDS, UNDECIDED) == (21, 13)
assert (add(BEFORE), add(AFTER), add(ON_PLAN)) == ((195, 201), (198, 201), (198, 210))
assert (add(PASS_BEFORE), add(PASS_AFTER)) == ((171, 201), (174, 201))
assert (API_TESTS, NOT_GENERATED) == (160, 9)
assert (PLAN["002"]["cases"], PLAN["002"]["generated"], PLAN["004"]["cases"], PLAN["004"]["generated"]) == (45, 43, 45, 38)
assert (PLAN["005"]["cases"], PLAN["005"]["generated"], PLAN["005"]["ui"]) == (64, 64, 17)
assert exe(B0, "before") == (81, 81) and B0["repairRounds"] == 0
STRICT = RQ6["qckit-005"]["strict"]
STRICT_OK = (STRICT["correct"], sum(STRICT.values()))
STRICT_WRONG = (STRICT["contradict"], STRICT["correct"] + STRICT["contradict"])
assert (STRICT_OK, STRICT_WRONG) == ((6, 10), (3, 9)) and DEF["qckit-005"]["flakyOnly"] == 2

# Câu trích và số về InvenTree phải khớp file thật
INV_DEFECTS = (ROOT / "docs/team/nghi-loi-005.md").read_text(encoding="utf-8")
D4_QUOTE = "A destination specified at the line item level will override the destination specified at the order level."
D5_QUOTE = "Date that this stock item was last counted"
assert D4_QUOTE in INV_DEFECTS and D5_QUOTE in INV_DEFECTS and "Supplier part must be specified" in INV_DEFECTS
assert "còn Đúng 6, Mâu thuẫn 3" in (ROOT / "docs/team/rq6-cham-005.md").read_text(encoding="utf-8")
assert "36 quy tắc nhãn Tài liệu, không có mục Quan sát, 30 kịch bản (20 API, 10 giao diện)" in MD and "94/94" in MD
assert "292 đường dẫn và 617 thao tác" in MD
INV_SPEC = (ROOT / "bench/inventree/ket-qua/qckit-005/test-goc/api/purchase-order.spec.ts").read_text(encoding="utf-8")
assert "const switched = await api.patch(`/api/order/po-line/${line.pk}/`, { data: { part: otherPart.pk } });" in INV_SPEC
for k in ("005-api-03", "005-api-06", "005-api-15", "005-api-25"):
    for suite in json.loads((ROOT / "bench/inventree/ket-qua/qckit-005/score.json").read_text(encoding="utf-8"))["suites"].values():
        got = next(t for t in suite["tests"] if t["tcId"] == k)
        assert got["verdict"] == "failBoth", (k, got["verdict"])

# Câu trích và số về Gitea phải khớp file thật
GITEA_DEFECTS = (ROOT / "docs/team/nghi-loi-004.md").read_text(encoding="utf-8")
D1_QUOTE = "Fetch only issues that have any of this label names."
D3_QUOTE = ("Scoped labels are used to ensure at most a single label with the same scope is assigned to an issue "
            "or pull request.")
assert D1_QUOTE in GITEA_DEFECTS and D3_QUOTE in GITEA_DEFECTS
assert D1_QUOTE in (ROOT / "bench/gitea/openapi.json").read_text(encoding="utf-8")
assert "35 quy tắc nhãn Tài liệu, 29 kịch bản (21 API, 8 giao diện)" in MD and "58/58" in MD
assert "308 đường dẫn và 482 thao tác" in MD and "ít nhất ba bản vá" in MD

# Ví dụ xuyên suốt phải khớp file thật
AC6 = "Đánh dấu xong và mở lại được; `done_at` do server đặt, giá trị client gửi bị bỏ qua. [TSK-R09, TSK-R10]"
assert AC6 in PBI_002.read_text(encoding="utf-8")
QUOTE = "When the task was marked as done. Set by the server; ignored on write."
assert QUOTE in (ROOT / "bench/vikunja/wiki/nghiep-vu-task.md").read_text(encoding="utf-8")
CODE = MD.split("```ts\n", 1)[1].split("\n```", 1)[0].split("\n")
CODE = [line for line in CODE if line.strip()]
SPEC_TEXT = SPEC_002.read_text(encoding="utf-8")
for line in CODE:
    assert line.strip().startswith("// ...") or line in SPEC_TEXT, line
assert any("rút gọn" in line for line in CODE) and "not.toBe" in CODE[-2]

apply_theme()

# ================================================================ Bìa
s = prs.slides.add_slide(prs.slide_layouts[0])
for ph in list(s.placeholders)[1:]:
    ph._element.getparent().remove(ph._element)
box(s, 0, 0, 13.333, 4.55, fill=NAVY)
t = s.shapes.title
t.left, t.top, t.width, t.height = Inches(0.9), Inches(1.35), Inches(11.5), Inches(1.9)
tf = t.text_frame
set_margins(tf)
tf.vertical_anchor = MSO_ANCHOR.BOTTOM
tf.word_wrap = True
tf.text = "Sinh test API và test giao diện từ đặc tả bằng Claude Code"
tf.paragraphs[0].alignment = PP_ALIGN.LEFT
style_run(tf.paragraphs[0].runs[0], 40, WHITE, bold=True)
# đưa tiêu đề lên trên hình nền
s.shapes._spTree.append(t._element)
text(s, 0.9, 0.6, 11.5, 0.4, "[ĐIỀN: tên trường]", size=20, color=WHITE)
text(s, 0.9, 3.45, 11.5, 0.5, "Công cụ QC Kit: cấu tạo, cách hoạt động, số đo trên Vikunja, Gitea, InvenTree  ·  Đề tài C2",
     size=22, color=(TC.ACCENT_1, 0.7))
text(s, 0.9, 5.0, 7.5, 1.7, [
    "Người thực hiện: [ĐIỀN: họ tên, mã học viên]",
    "Lớp, môn học: [ĐIỀN: lớp, môn]",
    "Giảng viên: [ĐIỀN: họ tên giảng viên]",
], size=20, space_after=8)
text(s, 8.9, 5.0, 3.55, 0.4, "Ngày nộp: 2026-12-06", size=20, align=PP_ALIGN.RIGHT)
slide_number(s)
notes(s, "Khoảng 15 giây. Đề tài C2: sinh test API và test giao diện từ đặc tả. Công cụ tự xây là QC Kit, đo trên ứng dụng "
         "mã nguồn mở Vikunja, Gitea và InvenTree. Nói ngay: nhiều bước quyết định trong lần đo này do Claude làm theo uỷ quyền, sẽ nêu rõ từng chỗ.")

# ================================================================ Nội dung
s = new_slide("toc", "Hiểu công cụ trước, xem số đo sau",
              "Khoảng 20 giây. Bảy phần. Ba phần đầu giải thích QC Kit là gì và chạy thế nào, rồi một ví dụ thật, rồi mới đến số.")
items = [("Đề bài và bài toán", "yêu cầu C2, cái khó", pages("req", "problem")),
         ("QC Kit là gì, gồm những gì", "đầu vào, đầu ra, khái niệm, thành phần", pages("what", "parts")),
         ("QC Kit hoạt động thế nào", "bốn bước, vì sao thiết kế như vậy", pages("flow", "leak")),
         ("Một ví dụ thật từ đầu đến cuối", "từ tiêu chí nghiệm thu đến quyết định lỗi", pages("ex_source", "ex_decide")),
         ("Cách đo", "câu hỏi, công trình liên quan, độ đo, ba ứng dụng", pages("rq", "inventree")),
         ("Kết quả", "khả năng chạy, lỗi, đối chứng, độ khớp đặc tả", pages("r_plan", "r_rq6")),
         ("Thảo luận, hạn chế, kết luận", "vì sao số cao, đọc đến mức nào", pages("high_num", "concl"))]
for i, (head, sub, where) in enumerate(items):
    y = 1.45 + i * 0.77
    box(s, 0.75, y, 0.58, 0.58, str(i + 1), fill=BLUE_DARK, shape=MSO_SHAPE.OVAL, pad=0, size=20,
        color=WHITE, bold=True, align=CENTER)
    text(s, 1.6, y, 4.9, 0.58, head, anchor=MSO_ANCHOR.MIDDLE, size=21, bold=True)
    text(s, 6.65, y, 4.65, 0.58, sub, anchor=MSO_ANCHOR.MIDDLE, size=17, color=SLATE)
    text(s, 11.4, y, 1.4, 0.58, "slide " + where, anchor=MSO_ANCHOR.MIDDLE, size=16, color=SLATE, align=PP_ALIGN.RIGHT)

# ================================================================ Đề bài -> đáp ứng
s = new_slide("req", "Đề C2 yêu cầu sinh hai loại test và đo hai số",
              "Khoảng 35 giây. Đọc nguyên văn đề. Mỗi dòng là một yêu cầu tách ra, cách bài này đáp ứng, và slide có bằng chứng. "
              f"Số đo cụ thể và chỗ còn yếu nằm ở slide {NUM['answer']}.")
box(s, 0.6, 1.4, 12.15, 1.15, [
    [("Đề bài C2", {"bold": True, "color": BLUE_DARK})],
    "“Sinh test API và test giao diện từ đặc tả. Sinh test từ đặc tả OpenAPI hoặc kịch bản người dùng (Playwright); "
    "đo tỉ lệ chạy được và số lỗi phát hiện.”",
], fill=BLUE_TINT, size=18, pad=0.22)
table(s, 0.6, 2.75, [3.35, 6.8, 2.0], [
    ["Yêu cầu", "QC Kit đáp ứng bằng gì", "Xem slide"],
    ["Sinh test API", "Lệnh /qc:generate viết test Playwright gọi REST API", f"{pages('plan_write')}; {pages('r_run')}"],
    ["Sinh test giao diện", "Test Playwright điều khiển trình duyệt như người dùng", f"{pages('plan_write')}; {pages('r_run')}"],
    ["Từ OpenAPI hoặc kịch bản", "Đầu vào là đặc tả OpenAPI, kịch bản người dùng, yêu cầu, tài liệu", f"{pages('what')}; {pages('method', 'inventree')}"],
    ["Dùng Playwright", "Mọi test là file .spec.ts; engine chạy và phân loại", f"{pages('run')}; {pages('ex_code')}"],
    ["Đo tỉ lệ chạy được", "Engine đóng băng bộ test làm mẫu số, chạy ít nhất 2 lượt", f"{pages('r_run')}; {pages('r_funnel')}"],
    ["Đo số lỗi phát hiện", "So hai phiên bản ứng dụng, rồi đối chiếu từng nghi lỗi với tài liệu", f"{pages('r_defect')}; {pages('ex_decide')}"],
], row_h=[0.45] + [0.52] * 6, size=17, bold_first_col=True, aligns=[PP_ALIGN.LEFT, PP_ALIGN.LEFT, CENTER])
takeaway(s, "Đáp ứng đủ sáu việc; test giao diện yếu hơn API, và đo số lỗi còn yếu: số nhỏ, không có người chấm",
         y=6.4, h=0.6, fill=AMBER_TINT, size=18)

# ================================================================ Bài toán
s = new_slide("problem", "Để mô hình ngôn ngữ viết test thì nhanh, nhưng khó tin",
              "Khoảng 45 giây. Viết test tay tốn công. Giao cho mô hình thì có bốn nguy cơ. Nguy cơ thứ hai nặng nhất: nếu kết quả mong đợi "
              "được chép từ hành vi hiện tại thì lỗi đang có sẵn được coi là đúng. Vì vậy chỉ đo chạy được là chưa đủ, đề tài đo thêm "
              "độ khớp đặc tả.")
risks = [("Bịa kết quả mong đợi", "Test khẳng định một quy tắc không có trong tài liệu nào"),
         ("Chép hành vi hiện tại", "Ứng dụng đang sai thì test cũng đòi sai: lỗi có sẵn được coi là đúng"),
         ("Sửa test cho đến khi pass", "Phép kiểm bị nới, bị bỏ, hoặc test khó bị xóa"),
         ("Tự báo con số đẹp", "Mô hình đếm sai hoặc mô tả quá tốt kết quả của chính nó")]
for i, (head, body) in enumerate(risks):
    x, y = 0.6 + (i % 2) * 6.17, 1.55 + (i // 2) * 2.2
    box(s, x, y, 5.98, 2.0, fill=AMBER_TINT if i == 1 else PANEL)
    text(s, x + 0.3, y + 0.25, 5.4, 0.5, head, size=24, bold=True, color=AMBER if i == 1 else NAVY)
    text(s, x + 0.3, y + 0.95, 5.4, 0.9, body, size=19)
takeaway(s, [[("Cần test vừa chạy được, vừa kiểm đúng điều đặc tả yêu cầu", {"bold": True})]],
         y=6.1, h=0.75, fill=BLUE_TINT, size=21)

# ================================================================ QC Kit là gì
s = new_slide("what", "QC Kit đi từ một yêu cầu viết bằng chữ đến bộ test và báo cáo",
              "Khoảng 60 giây. QC Kit là một plugin, tức gói cài thêm cho Claude Code, công cụ lập trình chạy trong cửa sổ dòng lệnh. "
              "Đi từ trái sang phải: người dùng đưa gì vào, QC Kit làm gì, nhận lại gì. Ý chính: Claude đọc và viết, engine chạy và đếm, "
              "người duyệt và quyết. Chỉ dùng trên môi trường kiểm thử vì test có thể ghi và xóa dữ liệu.")
panel(s, 0.6, 1.45, 3.7, 3.85, "Người dùng đưa vào", [
    "Yêu cầu, có tiêu chí đánh số",
    "Đặc tả OpenAPI, kịch bản người dùng",
    "Tài liệu nghiệp vụ (wiki), nếu có",
    "Cấu hình cách khởi động ứng dụng",
])
box(s, 4.85, 1.45, 3.65, 3.85, fill=NAVY, shape=MSO_SHAPE.RECTANGLE)
text(s, 5.0, 1.58, 3.35, 0.45, "QC Kit", size=24, bold=True, color=WHITE, align=CENTER)
text(s, 5.0, 2.07, 3.35, 0.4, "plugin cho Claude Code", size=17, color=(TC.ACCENT_1, 0.7), align=CENTER)
box(s, 5.05, 2.65, 3.25, 1.15, [[("Claude (mô hình)", {"bold": True, "color": BLUE_DARK})], "đọc, lập kế hoạch, viết test"],
    fill=BLUE_TINT, size=17, align=CENTER)
box(s, 5.05, 3.98, 3.25, 1.15, [[("Engine (không dùng mô hình)", {"bold": True, "color": SLATE})], "chạy, phân loại, đếm"],
    fill=SLATE_TINT, size=17, align=CENTER)
panel(s, 9.05, 1.45, 3.7, 3.85, "Người dùng nhận lại", [
    "Kế hoạch test để duyệt",
    "Test Playwright cho API và giao diện",
    "Kết quả chạy, danh sách nghi lỗi",
    "Báo cáo theo từng tiêu chí",
], fill=BLUE_TINT)
arrow(s, 4.33, 3.35, 4.83, 3.35, width=3)
arrow(s, 8.52, 3.35, 9.02, 3.35, width=3)
box(s, 0.6, 5.5, 6.0, 1.4, [
    [("Người phải làm", {"bold": True, "color": AMBER})],
    "viết hoặc duyệt yêu cầu; duyệt kế hoạch; xác nhận hoặc bác từng nghi lỗi",
], fill=AMBER_TINT, size=18, pad=0.2)
box(s, 6.75, 5.5, 6.0, 1.4, [
    [("QC Kit không làm", {"bold": True, "color": SLATE})],
    "không sửa mã ứng dụng; không tự quyết đâu là lỗi; test pass không chứng minh tính năng đúng",
], fill=PANEL, size=18, pad=0.2)

# ================================================================ Khái niệm
s = new_slide("terms", "Tám khái niệm đủ để theo dõi phần còn lại",
              "Khoảng 45 giây. Không đọc hết; chỉ vào bốn dòng đầu (Claude Code, plugin, skill, engine) và dòng PBI. "
              "Các dòng khác để người nghe tra khi cần.")
table(s, 0.6, 1.45, [2.85, 9.3], [
    ["Từ", "Nghĩa trong bài này"],
    ["Claude Code", "Công cụ chạy trong cửa sổ dòng lệnh: người gõ yêu cầu, mô hình Claude đọc, sửa file và chạy lệnh"],
    ["Plugin, skill", "Gói cài thêm cho Claude Code; skill là một lệnh đóng sẵn chỉ dẫn, ví dụ /qc:analyze"],
    ["Subagent (agent phụ)", "Một lượt Claude khác được gọi giữa chừng, có ngữ cảnh riêng; ở đây chỉ được đọc file"],
    ["Engine", "Chương trình thường viết bằng Node, không gọi mô hình: chạy test, phân loại, tính số"],
    ["OpenAPI", "File chuẩn mô tả các thao tác (endpoint) của một API: tham số, trường dữ liệu, mã trả về"],
    ["Playwright, assertion", "Thư viện viết test tự động: gọi API hoặc điều khiển trình duyệt; assertion là phép kiểm expect(...)"],
    ["PBI, AC", "Một hạng mục yêu cầu; các tiêu chí nghiệm thu của nó, đánh số AC1, AC2, ..."],
    ["Wiki", "Quy tắc nghiệp vụ viết từ tài liệu chính thức, mỗi quy tắc có mã và câu trích nguyên văn"],
], row_h=[0.45] + [0.63] * 8, size=17, bold_first_col=True)

# ================================================================ Thành phần
s = new_slide("parts", "Gồm 4 lệnh, 3 agent phụ, 1 engine; mọi trao đổi đi qua file",
              "Khoảng 60 giây. Từ trên xuống: tầng Claude gồm bốn lệnh người dùng gõ và ba agent phụ chỉ đọc. Tầng giữa là thư mục dự án: "
              "đầu vào và sản phẩm đều là file, người mở đọc được. Tầng dưới là engine, một chương trình Node không gọi mô hình, "
              "là nơi duy nhất khởi động ứng dụng, chạy và đếm. Lệnh wiki và trace mới thêm, chỉ báo cáo, chưa skill nào tự gọi.")
box(s, 0.6, 1.38, 12.15, 1.95, fill=BLUE_TINT)
text(s, 0.8, 1.43, 11.8, 0.38, "Claude Code + plugin qc: Claude suy luận (đọc, viết)", size=18, bold=True, color=BLUE_DARK)
skills = ["/qc:analyze", "/qc:generate", "/qc:run-test", "/qc:update-result"]
for i, name in enumerate(skills):
    node(s, 0.8 + i * 2.99, 1.88, 2.78, 0.55, name, size=17)
node(s, 0.8, 2.6, 5.77, 0.6, "Agent phụ: pbi-analyst, spec-reviewer", line=BLUE_LIGHT, size=16, dash=True)
node(s, 6.78, 2.6, 5.77, 0.6, "Agent phụ: result-evaluator", line=BLUE_LIGHT, size=16, dash=True)
arrow(s, 3.5, 3.35, 3.5, 3.68, both=True)
arrow(s, 9.85, 3.35, 9.85, 3.68, both=True)
box(s, 0.6, 3.7, 12.15, 1.2, fill=WHITE, line=NAVY)
text(s, 0.8, 3.76, 11.8, 0.38, "Thư mục dự án được kiểm thử", size=18, bold=True, color=NAVY)
box(s, 0.8, 4.2, 5.77, 0.55, "Đầu vào: qc.config.json, pbi.md, OpenAPI, wiki", fill=PANEL, size=16, align=CENTER, pad=0.05)
box(s, 6.78, 4.2, 5.77, 0.55, "Sản phẩm: spec, plan, tests, runs, báo cáo", fill=PANEL, size=16, align=CENTER, pad=0.05)
arrow(s, 3.5, 4.92, 3.5, 5.25, both=True)
arrow(s, 9.85, 4.92, 9.85, 5.25, both=True)
box(s, 0.6, 5.27, 12.15, 1.12, fill=SLATE_TINT)
text(s, 0.8, 5.32, 11.8, 0.38, "Engine (Node, không gọi mô hình): skill gọi bằng dòng lệnh", size=18, bold=True, color=SLATE)
commands = ["doctor", "snapshot", "guard", "freeze", "run", "report", "score", "wiki", "trace"]
for i, name in enumerate(commands):
    node(s, 0.8 + i * 1.31, 5.76, 1.19, 0.5, name, line=SLATE, size=16, dash=name in ("wiki", "trace"))
arrow(s, 6.67, 6.4, 6.67, 6.6, both=False)
box(s, 3.4, 6.62, 6.55, 0.42, "Ứng dụng được kiểm thử, dữ liệu sạch mỗi lượt", fill=NAVY, color=WHITE, size=16,
    align=CENTER, pad=0.05)

# ================================================================ Luồng bốn bước
s = new_slide("flow", "Bốn lệnh, xen giữa là hai chỗ người phải quyết",
              "Khoảng 60 giây. Đi từ trái sang phải. Ô vàng là chỗ người quyết. Hàng giữa là file mỗi bước ghi ra, bước sau đọc. "
              "Hàng dưới là lệnh engine được gọi. Lệnh score chạy ngoài phiên Claude để phiên sinh test không thấy bản đối chiếu. "
              "Ô lưu ý: lần đo này không đúng thiết kế ở các cổng người.")
steps = [("/qc:analyze", "đề xuất kế hoạch", False),
         ("Người duyệt", "đổi plan thành approved", True),
         ("/qc:generate", "viết test, chưa chạy", False),
         ("/qc:run-test", "đóng băng, chạy, sửa", False),
         ("Người quyết", "xác nhận, bác nghi lỗi", True),
         ("/qc:update-result", "báo cáo theo tiêu chí", False)]
XS = [0.45 + i * 2.1 for i in range(6)]
W = 1.93
for i, (head, sub, human) in enumerate(steps):
    box(s, XS[i], 1.5, W, 1.35, [[(head, {"bold": True})], sub], fill=AMBER_TINT if human else BLUE_TINT,
        line=AMBER if human else BLUE_DARK, shape=MSO_SHAPE.ROUNDED_RECTANGLE, pad=0.03, size=16, align=CENTER)
    if i:
        arrow(s, XS[i - 1] + W, 2.18, XS[i], 2.18, width=2.25)
text(s, 0.45, 3.02, 5.0, 0.38, "Ghi ra file", size=17, bold=True, color=NAVY)
writes = {0: ["spec.md", "plan.md, plan.json"], 1: ["status:", "approved"], 2: ["tests/api", "tests/ui"],
          3: ["runs/<mã>/", "defects.json"], 4: ["cờ xác nhận", "hoặc bác"], 5: ["report.md", "results.json"]}
for i, lines in writes.items():
    box(s, XS[i], 3.45, W, 0.85, lines, fill=PANEL, size=16, align=CENTER, pad=0.03)
text(s, 0.45, 4.45, 5.0, 0.38, "Engine được gọi", size=17, bold=True, color=NAVY)
calls = {0: ["snapshot", "(giao diện)"], 2: ["guard"], 3: ["doctor, freeze,", "run, guard"], 5: ["report"]}
for i, lines in calls.items():
    box(s, XS[i], 4.88, W, 0.82, lines, fill=SLATE_TINT, size=16, align=CENTER, pad=0.03)
box(s, XS[4], 4.88, W, 0.82, ["score: ngoài", "phiên Claude"], fill=WHITE, line=SLATE, dash=True, size=16,
    align=CENTER, pad=0.03)
box(s, 0.45, 5.92, 12.43, 1.02, [
    [("Lần đo này khác thiết kế: ", {"bold": True, "color": AMBER}),
     ("người thực hiện tự duyệt PBI, kịch bản của Vikunja và plan PBI 001.", {})],
    [("Duyệt plan 002, PBI và plan 004, 005, quyết nghi lỗi, chấm RQ6: các phiên Claude theo uỷ quyền, không phải người.", {"bold": True})],
], fill=WHITE, line=AMBER, size=17, pad=0.2)

# ================================================================ Bước 1, 2
s = new_slide("plan_write", "Bước 1–2: kế hoạch có nguồn được duyệt rồi mới viết test",
              "Khoảng 60 giây. analyze đọc yêu cầu, tài liệu và đặc tả, gọi agent phân tích rồi agent phản biện, ghi plan ở trạng thái nháp. "
              "Mỗi ca nói rõ cho trước gì, làm gì, mong đợi gì và nguồn nào. generate chỉ chạy khi plan đã duyệt. "
              "Các điều cấm là chỉ dẫn viết trong skill, không phải cơ chế cưỡng chế; cổng duyệt cũng vậy, engine chỉ ghi lại và cảnh báo.")
panel(s, 0.6, 1.45, 5.5, 4.65, "Bước 1  /qc:analyze", [
    "Đọc yêu cầu, OpenAPI, wiki, kịch bản",
    "Agent pbi-analyst suy ra ca test cho từng tiêu chí",
    "Ghi spec.md, plan.md (nháp), plan.json: mỗi ca có thao tác, kết quả mong đợi kèm nguồn",
    "Agent spec-reviewer phản biện, sửa tối đa 1 vòng",
    [("Cấm: viết hay chạy test, tự đặt plan đã duyệt, lấy hành vi ứng dụng làm kỳ vọng", {"color": AMBER, "bold": True})],
], size=17)
box(s, 6.22, 2.95, 0.9, 0.9, "duyệt", fill=AMBER_TINT, line=AMBER, shape=MSO_SHAPE.OVAL, pad=0, size=16,
    bold=True, align=CENTER)
arrow(s, 6.12, 4.1, 7.22, 4.1, color=AMBER, width=3)
panel(s, 7.25, 1.45, 5.5, 4.65, "Bước 2  /qc:generate", [
    "Dừng nếu plan.md chưa có status: approved",
    "Viết tests/api và tests/ui; mỗi phép kiểm nghiệp vụ có chú thích nguồn // spec:",
    "Ca thiếu endpoint, locator hay nguồn thì bỏ và ghi lý do, không đoán",
    "Engine guard kiểm tĩnh mã test; sửa vi phạm tối đa 2 lần",
    [("Cấm: chạy test, thêm kỳ vọng ngoài plan, test.skip, bọc phép kiểm trong try/catch", {"color": AMBER, "bold": True})],
], fill=BLUE_TINT, size=17)
takeaway(s, "Sửa một kết quả mong đợi sai trên kế hoạch rẻ hơn sửa trên mã, và người biết trước test sẽ kiểm gì")

# ================================================================ Bước 3
s = new_slide("run", "Bước 3: đóng băng trước khi chạy, chỉ lỗi của kịch bản được sửa",
              "Khoảng 70 giây. Đây là phần quan trọng nhất của thiết kế. Đóng băng nghĩa là lưu bản sao và mã băm của bộ test gốc; "
              "số test lúc đó là mẫu số của mọi tỉ lệ, nên bỏ test khó không làm tỉ lệ đẹp lên. Sau khi chạy, engine phân loại từng test. "
              "Lỗi của kịch bản thì Claude được sửa tối đa 2 vòng. Phép kiểm fail là thông tin về ứng dụng: không sửa, ghi thành nghi lỗi. "
              "Một số kẽ hở vẫn còn, ví dụ test lỗi định vị có thể được viết lại thành phép kiểm khác.")
top = [("1. doctor", "môi trường, ứng dụng, dữ liệu mẫu"),
       ("2. freeze", "lưu bộ gốc và mã băm: mẫu số N"),
       ("3. run", "ít nhất 2 lượt trên ứng dụng sạch"),
       ("4. phân loại", "engine gán loại cho từng test")]
for i, (head, sub) in enumerate(top):
    x = 0.6 + i * 3.12
    node(s, x, 1.45, 2.78, 1.18, head, sub, line=SLATE, fill=SLATE_TINT, size=17)
    if i:
        arrow(s, x - 0.34, 2.04, x, 2.04, width=2.25)
branches = [
    ("Pass", "phép kiểm có chạy", "Giữ nguyên. Không được đổi (trừ test chập chờn)", PANEL, SLATE),
    ("Phép kiểm fail", "assertion_failure", "KHÔNG sửa. Đây là kết quả: ghi vào defects.json thành nghi lỗi", AMBER_TINT, AMBER),
    ("Lỗi của kịch bản", "locator, mã test, quá giờ, không nạp được; pass rỗng", "Claude sửa, ghi repairs.md, chạy lại; tối đa 2 vòng", BLUE_TINT, BLUE_DARK),
    ("Lỗi môi trường", "ứng dụng hay dữ liệu hỏng", "Dừng toàn bộ, không sửa test", PANEL, SLATE),
]
BX = [0.6 + i * 3.07 for i in range(4)]
arrow(s, 11.35, 2.66, 11.35, 2.98, width=2.25)
line_ = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(BX[0] + 1.47), Inches(2.98), Inches(11.35), Inches(2.98))
set_color(line_.line.color, SLATE)
line_.line.width = Pt(2.25)
for i, (head, kind, action, fill, edge) in enumerate(branches):
    x = BX[i]
    arrow(s, x + 1.47, 2.98, x + 1.47, 3.3, width=2.25)
    box(s, x, 3.32, 2.94, 1.22, [[(head, {"bold": True, "size": 18})], kind], fill=fill, line=edge, size=16,
        align=CENTER, shape=MSO_SHAPE.ROUNDED_RECTANGLE, pad=0.06)
    arrow(s, x + 1.47, 4.56, x + 1.47, 4.82)
    box(s, x, 4.84, 2.94, 1.28, action, fill=WHITE, line=edge, size=16, align=CENTER, pad=0.1)
takeaway(s, "Engine loại mọi thay đổi trên test đã pass hoặc fail do phép kiểm ở lần chạy đầy đủ đầu (không chập chờn)",
         size=17)

# ================================================================ Bước 4 và bản đối chiếu
s = new_slide("report_score", "Bước 4: engine tính lại số; chạy thêm bản khác để tìm ứng viên lỗi",
              "Khoảng 60 giây. Bên trái: người xem nghi lỗi rồi gõ xác nhận hoặc bác; Claude chỉ được chuyển đúng cờ người đã gõ. "
              "Engine tính lại từ dữ liệu thô. Bên phải: ứng dụng thật không có đáp án lỗi, nên chạy lại bộ test trên một phiên bản khác. "
              "Nhóm (a) có thêm tín hiệu từ bản sau; nhóm (c) không có, nhưng vẫn có thể là lỗi. Cả hai đều phải đối chiếu tài liệu.")
panel(s, 0.6, 1.45, 5.6, 4.65, "/qc:update-result", [
    "Người gõ --confirm <mã ca> hoặc --reject <mã ca> \"lý do\"",
    "Engine report tính lại từ dữ liệu thô: report.md, results.json, decisions.json",
    "Mỗi tiêu chí nhận một trạng thái: lỗi đã xác nhận, nghi lỗi, xanh, chưa kiểm đủ, chưa có test",
    "Agent result-evaluator chỉ viết nhận xét, vào mục riêng không phải số liệu",
], size=17, gap=10)
text(s, 6.55, 1.48, 6.2, 0.42, "score: cùng bộ test, hai phiên bản", size=20, bold=True, color=NAVY)
table(s, 6.55, 2.05, [2.0, 2.1, 2.1], [
    ["", "Bản đối chiếu: pass", "Bản đối chiếu: fail"],
    ["Bản đo: fail", [("(a) Ứng viên lỗi", {"bold": True})], [("(c) Fail cả hai", {"bold": True})]],
    ["Bản đo: pass", "Pass cả hai", "Pass cũ, fail mới"],
], row_h=[0.72, 0.92, 0.92], size=17, bold_first_col=True, aligns=[PP_ALIGN.LEFT, CENTER, CENTER],
    fills={(1, 1): BLUE_TINT, (1, 2): AMBER_TINT})
text(s, 6.55, 4.75, 6.2, 1.35, [
    "Ngoài ra: nhóm chập chờn, nhóm không chạy được",
    "Chạy ngoài phiên Claude. Đối chiếu: Vikunja 2.7.0 → 2.8.0, Gitea 1.27.0 → 1.27.3, InvenTree 1.7.0 → 1.7.5",
], size=17, bullet=True, space_after=8)
takeaway(s, "(a) và (c) chỉ là chỗ cần đọc: phải đối chiếu tài liệu rồi mới gọi là lỗi", fill=AMBER_TINT)

# ================================================================ Vì sao
s = new_slide("why", "Mỗi quyết định thiết kế chặn một cách làm sai hoặc làm đẹp số",
              "Khoảng 50 giây. Chọn hai hoặc ba dòng để nói: tách mô hình với engine, đóng băng, chỉ sửa lỗi kịch bản.")
table(s, 0.6, 1.45, [4.45, 7.7], [
    ["Quyết định thiết kế", "Lý do"],
    ["Tách mô hình với engine", "Mô hình có thể đếm sai hoặc mô tả quá tốt kết quả của chính nó"],
    ["Duyệt kế hoạch trước khi viết test", "Sửa kỳ vọng sai trên kế hoạch rẻ hơn trên mã"],
    ["Đóng băng bộ test trước khi chạy", "Giữ mẫu số: bỏ hay làm rỗng test khó không làm tỉ lệ đẹp lên"],
    ["Chạy lặp trên ứng dụng sạch", "Lộ test chập chờn; dữ liệu lượt trước không ảnh hưởng lượt sau"],
    ["Vòng sửa có giới hạn, chỉ lỗi kịch bản", "Phép kiểm fail là thông tin về ứng dụng; sửa đi là mất lỗi"],
    ["Kỳ vọng chỉ từ nguồn viết", "Chép hành vi ứng dụng thì lỗi có sẵn được coi là đúng"],
    ["Chấm bản đối chiếu, tách (a) và (c)", "(a) có thêm tín hiệu; (c) vẫn có thể là lỗi nên không bỏ"],
], row_h=[0.45] + [0.68] * 7, size=18, bold_first_col=True)

# ================================================================ Chống chép hành vi, rò đáp án
s = new_slide("leak", "Kỳ vọng chỉ lấy từ nguồn viết; đáp án để ngoài phiên sinh test",
              "Khoảng 50 giây. Ba nhãn của wiki: chỉ mục Tài liệu (có mã quy tắc, URL, câu trích) được làm kỳ vọng. "
              "Mỗi assertion nghiệp vụ phải có chú thích // spec. Nói thật mức bảo đảm: có chỗ chỉ là quy tắc trong chỉ dẫn. "
              "Kẽ hở: phép kiểm yếu vẫn được tính; test lỗi định vị hoặc lỗi script có thể được viết lại thành phép kiểm khác rồi pass "
              "(có bảng cảnh báo, người phải đọc). Đồ thị Graphify chỉ dùng để tìm trang cần đọc; chưa đo nó có cải thiện gì không.")
chips = [("Tài liệu", "được làm kỳ vọng: mã quy tắc, URL, câu trích", BLUE_TINT, BLUE_DARK),
         ("Quan sát (app 2.7.0)", "chỉ để thao tác, định vị, chuẩn bị dữ liệu", SLATE_TINT, SLATE),
         ("Chưa rõ", "không làm kỳ vọng; chuyển thành câu hỏi", AMBER_TINT, AMBER)]
for i, (head, sub, fill, hc) in enumerate(chips):
    sh = box(s, 0.6 + i * 4.13, 1.4, 3.9, 0.98, [[("Wiki · " + head, {"bold": True, "color": hc, "size": 18})], sub],
             fill=fill, size=16, align=CENTER, anchor=MSO_ANCHOR.TOP)
    set_margins(sh.text_frame, 0.12, 0.12, 0.12, 0.05)
table(s, 0.6, 2.6, [3.0, 6.35, 2.8], [
    ["Nguy cơ", "Biện pháp", "Mức bảo đảm"],
    ["Kỳ vọng chép theo hành vi app", "Kỳ vọng chỉ từ PBI, OpenAPI, quy tắc nhãn Tài liệu", "Chỉ dẫn, không cưỡng chế hết"],
    ["Sửa test cho xanh", "Phép kiểm fail là kết quả; test đã pass hoặc fail do phép kiểm ở lần chạy đầy đủ đầu (không chập chờn) mà đổi thân thì bị loại", "Engine, còn kẽ hở"],
    ["Mất test khó khỏi mẫu số", "Mẫu số lấy từ bản đóng băng; đóng băng nhiều lần bị cảnh báo", "Engine"],
    ["Biết trước lỗi đã sửa", "Viết wiki: cấm đọc changelog, issue, commit, mã nguồn, test có sẵn, phiên bản khác", "Quy tắc"],
    ["Phiên sinh test thấy đáp án", "Thư mục tách ngoài kho mã: chỉ có file chạy bản đo, không có mã nguồn app; chấm bản đối chiếu ngoài phiên", "Không phải sandbox; phải kiểm nhật ký"],
], row_h=[0.45, 0.68, 0.84, 0.68, 0.74, 0.74], size=16, bold_first_col=True)

# ================================================================ Ví dụ 1: nguồn -> ca
s = new_slide("ex_source", "Ví dụ thật: một tiêu chí thành một ca test truy được nguồn",
              "Khoảng 60 giây. Đi theo một ca từ đầu đến cuối. done_at là thời điểm một công việc được đánh dấu hoàn thành. "
              "Tiêu chí AC6 nói giá trị này do server đặt. Wiki có quy tắc TSK-R10 kèm câu trích từ đặc tả OpenAPI của chính bản 2.7.0. "
              "analyze đề xuất ca 002-api-16 dẫn đúng quy tắc đó. Plan này do một phiên Claude duyệt theo uỷ quyền.")
box(s, 0.6, 1.4, 12.15, 1.08, [
    [("1. Yêu cầu: PBI 002, tiêu chí AC6", {"bold": True, "color": BLUE_DARK})],
    "“Đánh dấu xong và mở lại được; done_at do server đặt, giá trị client gửi bị bỏ qua.” [TSK-R09, TSK-R10]",
], fill=BLUE_TINT, size=18, pad=0.22)
arrow(s, 6.67, 2.5, 6.67, 2.78, width=2.5)
box(s, 0.6, 2.8, 12.15, 1.08, [
    [("2. Nguồn: wiki, quy tắc TSK-R10, nhãn Tài liệu (đặc tả OpenAPI của Vikunja 2.7.0)", {"bold": True, "color": BLUE_DARK})],
    f"«{QUOTE}»",
], fill=BLUE_TINT, size=18, pad=0.22)
arrow(s, 6.67, 3.9, 6.67, 4.18, width=2.5)
text(s, 0.6, 4.22, 12.15, 0.38, "3. Kế hoạch: ca 002-api-16 trong plan.json (lớp api, loại negative, ưu tiên P2, không giả định)",
     size=18, bold=True, color=BLUE_DARK)
table(s, 0.6, 4.68, [2.3, 9.85], [
    ["Phần của ca", "Nội dung"],
    ["Thao tác", "Chủ dự án tạo công việc mới với done: true và done_at năm 2000, rồi đọc lại (cũng thử chỉ sửa done_at)"],
    ["Mong đợi", "done_at đọc lại KHÔNG bằng 2000-01-01T00:00:00Z"],
    ["Nguồn", "AC6; TSK-R10"],
], row_h=[0.42, 0.62, 0.48, 0.48], size=17, bold_first_col=True)
source(s, "Nguồn: bench/vikunja/qc/pbi/002/pbi.md, wiki/nghiep-vu-task.md, ket-qua/qckit-002/plan.json", y=6.98)

# ================================================================ Ví dụ 2: mã test và kết quả
s = new_slide("ex_code", "Test do QC Kit viết fail ở cả 4 lượt chạy trên bản 2.7.0",
              "Khoảng 55 giây. Chỉ vào dòng cuối: ngày hoàn thành đọc lại phải khác giá trị test đã gửi. Số 946684800000 là "
              "2000-01-01T00:00:00Z tính bằng mili giây. Phép kiểm fail nên vòng sửa không được đụng tới; ca thành nghi lỗi D3.")
text(s, 0.6, 1.33, 12.15, 0.36, "Mã rút gọn từ tests/api/task-done-repeat.spec.ts (phần PATCH được thay bằng một dòng chú thích)",
     size=16, color=SLATE)
box(s, 0.6, 1.72, 12.15, 3.98, CODE, fill=PANEL, anchor=MSO_ANCHOR.MIDDLE, pad=0.2, size=16, font=FONT_CODE)
results = [("Đóng băng", "43 test, lần chạy 20261205-083534", PANEL),
           ("assertion_failure 4/4 lượt", "không chập chờn; thân test không đổi", AMBER_TINT),
           ("Mong đợi: khác 946684800000", "tức giá trị năm 2000 đã gửi bị đọc lại", AMBER_TINT)]
for i, (head, body, fill) in enumerate(results):
    box(s, 0.6 + i * 4.13, 5.88, 3.9, 1.05, [[(head, {"bold": True})], body], fill=fill, size=16, align=CENTER)

# ================================================================ Ví dụ 3: kiểm lại, quyết định
s = new_slide("ex_decide", "Kiểm lại: tạo công việc đã xong thì ngày client gửi bị lưu",
              "Khoảng 70 giây. Chạy trên 2.8.0 cả ba lượt đều fail nên ca thuộc nhóm (c), không phải ứng viên: chỉ so hai phiên bản sẽ bỏ sót. "
              "Phiên Claude gửi request trực tiếp tới một ứng dụng 2.7.0 riêng, không kiểm qua giao diện. Đường sửa thì đúng, đường tạo thì giữ giá trị. "
              "Tiêu đề ca (chỉ gửi done_at không đặt được giá trị) hẹp hơn chỗ fail. Đặc tả v1 của 2.7.0 cũng nói trường này do hệ thống quản lý. "
              "Quyết định được ghi vào engine bằng cờ --confirm 002-api-16, AC6 thành lỗi đã xác nhận. Chưa có người kiểm.")
box(s, 0.6, 1.38, 12.15, 0.62, "Chạy trên 2.8.0: fail 3/3 lượt, nên thuộc nhóm (c) fail cả hai: so phiên bản không chỉ ra lỗi này",
    fill=PANEL, size=18, align=CENTER)
table(s, 0.6, 2.2, [6.0, 3.0, 3.15], [
    ["Thao tác kiểm lại trên Vikunja 2.7.0", "done_at đọc lại", "So với đặc tả"],
    ["Chỉ sửa (PATCH) done_at trên việc chưa xong", "0001-01-01 (trống)", "Đúng"],
    ["Tạo (POST) done: true, kèm done_at năm 2000", "2000-01-01", [("Trái đặc tả", {"bold": True})]],
    ["Tạo (POST) done: true, không gửi done_at", "0001-01-01 (trống)", "Server không tự đặt"],
    ["Sửa (PATCH) done: true, kèm done_at năm 2000", "giờ của server", "Đúng"],
], row_h=[0.45, 0.52, 0.52, 0.52, 0.52], size=17, aligns=[PP_ALIGN.LEFT, CENTER, CENTER],
    fills={(2, 0): AMBER_TINT, (2, 1): AMBER_TINT, (2, 2): AMBER_TINT})
box(s, 0.6, 4.95, 5.98, 1.95, [
    [("Quyết định: XÁC NHẬN lỗi (002-D3)", {"bold": True, "color": BLUE_DARK, "size": 19})],
    "Tạo cũng là một thao tác ghi; hai đặc tả của 2.7.0 nói trường này do server đặt, không nguồn nào nói ngược",
], fill=BLUE_TINT, size=17, pad=0.2)
box(s, 6.77, 4.95, 5.98, 1.95, [
    [("Cần đọc dè dặt", {"bold": True, "color": AMBER, "size": 19})],
    "Do phiên Claude quyết theo uỷ quyền, chưa có người kiểm. Lý lẽ ngược mạnh nhất: đường tạo có thể cố ý giữ ngày để nhập dữ liệu",
], fill=AMBER_TINT, size=17, pad=0.2)

# ================================================================ Câu hỏi nghiên cứu
s = new_slide("rq", "Đề hỏi hai số; đề tài hỏi thêm so sánh, vòng sửa, độ khớp",
              "Khoảng 40 giây. RQ1, RQ2 là hai số đề bài yêu cầu. RQ5 không thực hiện. Thiết kế ban đầu là 3 hạng mục, "
              "2 cấu hình, 3 lần lặp (khoảng 18 phiên); do hạn nộp và hạn mức gói Claude Pro nên không lặp, không kiểm H1 "
              "(dùng plugin phát hiện nhiều lỗi hơn) và H2 (vòng sửa tăng tỉ lệ chạy được mà ít mất khả năng bắt lỗi), "
              "không có người chấm, cách chấm chưa chốt qua pilot riêng. PBI 003 không thực hiện.")
no = {(5, 0): AMBER_TINT, (5, 1): AMBER_TINT, (5, 2): AMBER_TINT}
table(s, 0.6, 1.45, [0.9, 6.6, 4.65], [
    ["Mã", "Câu hỏi", "Trạng thái trong lần đo này"],
    ["RQ1", "Test API và giao diện sinh bằng QC Kit có tỉ lệ chạy được bao nhiêu?", "Đo, mỗi hạng mục một phiên"],
    ["RQ2", "Các bộ test đó phát hiện bao nhiêu lỗi?", "Đo; nghi lỗi do phiên Claude quyết theo uỷ quyền"],
    ["RQ3", "So với Claude Code không dùng plugin, cùng đầu vào, hai số trên đổi thế nào?", "Một phiên đối chứng (B0), chỉ PBI 001"],
    ["RQ4", "Vòng sửa test tăng tỉ lệ chạy được bao nhiêu, đổi lại điều gì?", "Mô tả từ chính các phiên đã chạy"],
    ["RQ5", "Phần API: QC Kit bắt được gì khác Schemathesis (không dùng mô hình ngôn ngữ)?", [("Không thực hiện", {"bold": True})]],
    ["RQ6", "Test sinh ra khớp đặc tả đến mức nào?", "Mẫu nhỏ, phiên Claude chấm; không có người chấm"],
], row_h=[0.45] + [0.66] * 6, size=17, fills=no, bold_first_col=True)
takeaway(s, "Mỗi hạng mục chỉ một phiên, không lặp, không kiểm giả thuyết: mọi kết quả chỉ mang tính mô tả",
         y=6.2, h=0.7, fill=AMBER_TINT, size=19)

# ================================================================ Công trình liên quan
s = new_slide("related", "Nghiên cứu trước cho thấy test pass chưa đủ để tin",
              "Khoảng 35 giây. Chỉ nói hai ý: test do mô hình viết có thể pass mà kiểm yếu; kỳ vọng có thể chạy theo mã. "
              "[3] là phân tích tĩnh, không chạy test, không xét kỳ vọng đúng sai. Số của [5] là cấu hình có tỉ lệ pass cao nhất của họ. "
              "Chỉ [3] được đọc toàn văn (bản HTML, không xem hình, do một phiên Claude đọc). Không bài nào đã kiểm đo đúng trường hợp của đề tài.")
table(s, 0.6, 1.45, [2.75, 9.4], [
    ["Hướng", "Điều rút ra (số trong [ ] là tài liệu tham khảo)"],
    ["Sinh test REST API bằng mô hình ngôn ngữ", "Đã có nhiều công cụ, ví dụ AutoRestTest [1]; WFC/WFD [2] bàn cách so sánh công cụ kiểm thử REST"],
    ["Chất lượng test do mô hình viết",
     "Phân tích tĩnh 86.156 bản vá file test: 80,2% có tín hiệu kiểm tra yếu hoặc không có [3]. Cấu hình pass cao nhất "
     "(trung bình 8 dự án): 82,8% ca pass nhưng chỉ 33,8% ca vừa pass vừa diệt hết lỗi cấy mà test của lập trình viên diệt được [5]"],
    ["Kỳ vọng đúng hay sai",
     "Được đưa mã nguồn, mô hình có xu hướng sinh kỳ vọng theo hành vi thực của mã (GPT‑3.5, Java) [6]; "
     "SATORI đo độ chính xác kỳ vọng sinh từ OpenAPI ở mức trường phản hồi [7]"],
    ["Phân loại test fail", "Tách fail do lỗi thật khỏi fail do viết sai hay hiểu sai đặc tả [8]; [9] nêu rằng không thể tự động phân biệt hai trường hợp"],
    ["Phương pháp", "Ghi phiên bản mô hình, lặp lại, có mốc so sánh, quy trình người gán nhãn [10]"],
], row_h=[0.45, 0.75, 1.1, 1.0, 0.75, 0.65], size=18, bold_first_col=True)
text(s, 0.6, 6.45, 12.15, 0.4,
     "Chỉ [3] được đọc toàn văn, các bài khác đọc một phần hoặc tóm tắt; đây không phải tổng quan hệ thống",
     size=16, color=SLATE)

# ================================================================ Cách đo
s = new_slide("method", "Ba ứng dụng, bốn hạng mục, mỗi hạng mục một phiên: chỉ mô tả",
              "Khoảng 50 giây. Vikunja là ứng dụng quản lý công việc, Gitea là dịch vụ quản lý kho mã Git và issue, InvenTree quản lý kho và sản xuất, đều mã nguồn mở. "
              "Bản đo dùng để sinh và chạy test; bản đối chiếu mới hơn dùng để tìm ứng viên lỗi. Vikunja: API v2, đặc tả OpenAPI 3.1, "
              "138 đường dẫn, 204 thao tác, wiki 80 kịch bản (55 API, 25 giao diện). Cả ba ứng dụng: mô hình claude-sonnet-5-5, Claude Code 2.1.334, "
              "effort high. Mọi phiên chạy ngày 2026-12-05. PBI 003 không thực hiện. "
              "B0 là Claude Code không plugin, cùng engine, OpenAPI, wiki, PBI. Chạy được không có nghĩa là kiểm đúng.")
steps = ["Phân tích", "Duyệt plan", "Sinh test", "Đóng băng, chạy bản đo", "Sửa tối đa 2 vòng", "Chấm bản mới, 3 lượt", "Đọc từng ca"]
for i, label in enumerate(steps):
    x = 0.6 + i * 1.755
    sh = box(s, x, 1.4, 1.74, 0.78, label, fill=BLUE_DARK if i < 5 else SLATE,
             shape=MSO_SHAPE.PENTAGON if i == 0 else MSO_SHAPE.CHEVRON, pad=0.0, size=16, color=WHITE, align=CENTER)
    set_margins(sh.text_frame, 0.0 if i else 0.04, 0.0, 0.0, 0.0)
    sh.adjustments[0] = 0.25
text(s, 0.6, 2.42, 6.2, 0.4, "Đối tượng đo (bản đo → bản đối chiếu)", size=20, bold=True, color=NAVY)
table(s, 0.6, 2.92, [0.65, 1.9, 3.1, 0.55], [
    ["PBI", "Ứng dụng", "Nội dung", "AC"],
    ["001", "Vikunja 2.7.0 → 2.8.0", "Vòng đời dự án và phân quyền", "12"],
    ["002", "Vikunja 2.7.0 → 2.8.0", "Công việc: tạo, sửa, hoàn thành, ngày, lặp, xóa", "11"],
    ["004", "Gitea 1.27.0 → 1.27.3", "Issue, nhãn, milestone, quyền cộng tác viên", "10"],
    ["005", "InvenTree 1.7.0 → 1.7.5", "Đơn mua, nhận hàng, điều chỉnh tồn kho", "10"],
], row_h=[0.4] + [0.61] * 4, size=16, bold_first_col=True)
text(s, 0.6, 5.92, 6.2, 1.05, [
    "Đầu vào mỗi PBI: đặc tả API, wiki, kịch bản, PBI",
    "Đối chứng B0: không plugin, một phiên, chỉ PBI 001",
    "PBI 003 (Vikunja): không thực hiện",
], size=16, bullet=True, space_after=3)
text(s, 7.1, 2.42, 5.65, 0.4, "Độ đo", size=20, bold=True, color=NAVY)
metrics = [("Tỉ lệ chạy được", "(pass + fail do phép kiểm) / N; N = số test trong bản đóng băng"),
           ("Ứng viên lỗi (a)", "Fail ổn định ở bản đo, pass ổn định ở bản đối chiếu; chưa phải lỗi"),
           ("Lỗi đã xác nhận", "Đối chiếu tài liệu, quyết app sai (thiết kế: người; lần này: Claude)"),
           ("Được kiểm đúng (RQ6)", "Đúng / (Đúng + Sai + Mâu thuẫn + Chưa kiểm), trên mẫu quy tắc")]
for i, (head_, body) in enumerate(metrics):
    box(s, 7.1, 2.92 + i * 1.0, 5.65, 0.9, [[(head_, {"bold": True, "color": BLUE_DARK, "size": 17})], body],
        fill=PANEL, size=16, pad=0.12)

# ================================================================ Ứng dụng thứ hai
s = new_slide("gitea", "Sang ứng dụng thứ hai (Gitea): engine giữ nguyên, thêm một lớp bọc",
              "Khoảng 45 giây. Gitea không có endpoint đưa dữ liệu về trạng thái sạch, trong khi engine cần điều đó trước mỗi lượt. "
              "Lớp bọc là một chương trình Node đứng trước Gitea: dựng dữ liệu chuẩn một lần, thêm đường dẫn khôi phục và đăng nhập, "
              "chuyển tiếp nguyên vẹn các request khác. Phiên bản chọn theo quy tắc cố định ghi ở bench/gitea/phien-ban.txt, không đọc "
              "ghi chú phát hành. Thêm ứng dụng này sau khi đã có kết quả Vikunja, nằm ngoài thiết kế ban đầu.")
node(s, 0.6, 1.5, 3.0, 1.15, "Engine QC Kit", "không sửa mã engine", line=SLATE, fill=SLATE_TINT, size=18)
node(s, 4.45, 1.5, 4.45, 1.15, "Lớp bọc wrapper.mjs", "thêm khôi phục dữ liệu và đăng nhập", line=AMBER, fill=AMBER_TINT,
     size=18)
node(s, 9.75, 1.5, 3.0, 1.15, "Gitea", "1.27.0, đối chiếu 1.27.3", line=NAVY, size=18)
arrow(s, 3.62, 2.07, 4.43, 2.07, both=True, width=2.5)
arrow(s, 8.92, 2.07, 9.73, 2.07, both=True, width=2.5)
panel(s, 0.6, 2.95, 3.9, 3.15, "Chọn phiên bản", [
    "Quy tắc cố định: dòng ổn định mới nhất có ít nhất 3 bản vá",
    "Đo bản .0, đối chiếu bản vá cao nhất",
    "Không đọc ghi chú phát hành",
], size=17)
panel(s, 4.73, 2.95, 3.9, 3.15, "Đầu vào", [
    "Swagger 2.0: 308 đường dẫn, 482 thao tác",
    "Wiki do agent Claude viết: 35 quy tắc; 58/58 câu trích khớp bản tải",
    "29 kịch bản (21 API, 8 giao diện); PBI 10 tiêu chí",
], fill=BLUE_TINT, size=17)
panel(s, 8.86, 2.95, 3.89, 3.15, "Khác với Vikunja", [
    "PBI và plan do Claude duyệt, không có người xem",
    "Wiki không có mục Quan sát",
    "Chưa chạy đối chứng không plugin",
], size=17)
takeaway(s, "Không phải sửa engine; phần viết thêm cho ứng dụng mới là lớp bọc, wiki, kịch bản và PBI", y=6.28, h=0.65)

# ================================================================ Ứng dụng thứ ba
s = new_slide("inventree", "Ứng dụng thứ ba (InvenTree): khó hơn, engine vẫn không sửa",
              "Khoảng 55 giây. Chọn InvenTree để thử một ứng dụng khó hơn và ít phổ biến hơn Gitea. Khó hơn là nhận định theo tiêu "
              "chí, không phải đại lượng đo. Ứng dụng dựng trên Windows từ gói mã nguồn theo tag, chạy bằng waitress với SQLite; lớp "
              "bọc khôi phục dữ liệu trong tiến trình; không có tiến trình nền, plugin của ứng dụng tắt; việc chặn gọi ra mạng chưa "
              "kiểm chứng. Thư mục đo có junction tới thư mục ứng dụng chứa mã nguồn, nhật ký cho thấy không đọc; không có bản chép "
              "tài liệu gốc, câu trích đã kiểm ở wiki trong kho. Theo phiên quản lý, tài liệu tải về có thể đã được cập nhật sau khi "
              "phát hành; ở phiên lập wiki một lệnh định đọc ngoài thư mục tài liệu bị chặn, file CLAUDE.md của gói bị tự chèn (đã bỏ "
              "qua) và phiên có thấy nhãn bản đo, bản đối chiếu. Reviewer của analyze kết luận cần sửa, bản sửa không được phản biện lại.")
node(s, 0.6, 1.45, 2.9, 1.1, "Engine QC Kit", "không sửa mã engine", line=SLATE, fill=SLATE_TINT, size=18)
node(s, 4.3, 1.45, 4.75, 1.1, "Lớp bọc wrapper.mjs, serve.py", "khôi phục dữ liệu, đăng nhập", line=AMBER, fill=AMBER_TINT,
     size=18)
node(s, 9.85, 1.45, 2.9, 1.1, "InvenTree", "1.7.0, đối chiếu 1.7.5", line=NAVY, size=18)
arrow(s, 3.52, 2.0, 4.28, 2.0, both=True, width=2.5)
arrow(s, 9.07, 2.0, 9.83, 2.0, both=True, width=2.5)
panel(s, 0.6, 2.75, 3.9, 3.4, "Vì sao gọi là khó hơn", [
    "Đơn mua qua nhiều trạng thái; nhận hàng, điều chỉnh tồn",
    "Phân quyền theo vai trò, nhiều thực thể phụ thuộc nhau",
    "Là nhận định theo tiêu chí, không phải số đo",
], size=17)
panel(s, 4.73, 2.75, 3.9, 3.4, "Đầu vào", [
    "OpenAPI 3.0.3: 292 đường dẫn, 617 thao tác",
    "Wiki do agent Claude viết: 36 quy tắc; 94/94 câu trích khớp bản chép",
    "30 kịch bản (20 API, 10 giao diện); PBI 10 tiêu chí",
], fill=BLUE_TINT, size=17)
panel(s, 8.86, 2.75, 3.89, 3.4, "Khác biệt khi đo", [
    "Phiên analyze đầu dừng ở trang đăng nhập; đổi đường dẫn đăng nhập, chạy lại",
    "Sinh đủ 17 ca giao diện dù bản chụp thiếu form, hộp thoại",
    "PBI, plan do Claude duyệt; chưa có đối chứng",
], fill=AMBER_TINT, head_color=AMBER, size=17)
takeaway(s, "Lỗi đăng nhập thấy khi dựng môi trường không được tính là lỗi do công cụ tìm ra", y=6.28, h=0.65)
source(s, "Nguồn: bench/inventree/phien-ban.txt, wiki/, qc/pbi/005/pbi.md", y=6.98)

# ================================================================ Cơ cấu plan
s = new_slide("r_plan", "Cả bốn kế hoạch không chỉ kiểm luồng đúng: "
                        + ", ".join(f"{n}/{PLAN[s_['pbi']]['cases']}" for n, s_ in zip(NOT_HAPPY, PLUGIN))
                        + " ca thuộc loại khác",
              "Khoảng 35 giây. Năm loại ca: luồng đúng, bị từ chối, giá trị biên, quy tắc nghiệp vụ, chuyển trạng thái. "
              "Đây là cơ cấu của kế hoạch, không phải bằng chứng về độ phủ hay chất lượng. PBI 002 thiếu 002-ui-05 (không có "
              "locator cho ngày) và 002-ui-06 (guard cấm evaluate), nên AC4 không còn test giao diện. PBI 004 thiếu 7 ca giao diện: "
              "bản chụp giao diện không mở form New Label và các ô chọn Labels, Assignees, nên không có cơ sở đặt locator; AC1, AC2, "
              "AC6, AC7 không còn test giao diện. PBI 005 sinh đủ 64/64 ca, nhưng 17 ca giao diện được viết khi bản chụp thiếu menu, "
              "form, hộp thoại; skill yêu cầu bỏ ca thiếu locator, nên mẫu số không được tạo cùng cách với Gitea.")
TYPES = [("happy", "Luồng đúng"), ("negative", "Bị từ chối"), ("boundary", "Giá trị biên"),
         ("business_rule", "Quy tắc"), ("state", "Trạng thái")]


def plan_series(keys):
    return [(f"{pbi_label(s_)}: {PLAN[s_['pbi']]['cases']} ca", [(PLAN[s_["pbi"]][k], PLAN[s_["pbi"]]["cases"]) for k in keys],
             SERIES_COLORS[n % len(SERIES_COLORS)]) for n, s_ in enumerate(PLUGIN)]


most = max(PLAN[s_["pbi"]][k] for s_ in PLUGIN for k, _ in TYPES)
text(s, 0.6, 1.38, 7.9, 0.36, "Số ca trong kế hoạch theo loại", size=18, bold=True, color=NAVY)
chart(s, 0.45, 1.75, 8.35, 4.35, [n for _, n in TYPES], plan_series([k for k, _ in TYPES]),
      vmax=(most // 5 + 1) * 5, unit=5, fmt="0", gap=45, overlap=-4, label="value")
most_layer = max(PLAN[s_["pbi"]][k] for s_ in PLUGIN for k in ("api", "ui"))
text(s, 9.0, 1.38, 3.75, 0.36, "Theo lớp", size=18, bold=True, color=NAVY)
chart(s, 8.9, 1.75, 3.95, 4.35, ["API", "Giao diện"], plan_series(["api", "ui"]),
      vmax=(most_layer // 10 + 1) * 10, unit=10, fmt="0", gap=35, overlap=-4, label="value", legend=False)
takeaway(s, f"{NOT_GENERATED} ca giao diện không sinh được (2 ở PBI 002, 7 ở PBI 004); PBI 005 sinh đủ nhưng locator chưa kiểm chứng",
         y=6.22, h=0.62, fill=AMBER_TINT, size=17)
source(s, "Nguồn: plan.json của từng phiên (bench/<ứng dụng>/ket-qua/)", y=6.98)

# ================================================================ RQ1 / RQ4
s = new_slide("r_run", "Chạy được cao ngay trước khi sửa; chỗ hụt chủ yếu ở giao diện",
              "Khoảng 60 giây. Trả lời RQ1 và RQ4. Vikunja, ba test không chạy được lần đầu: 001-ui-07 (lỗi khung chạy ERR_ABORTED, "
              "chập chờn; thêm hai lệnh chờ, nguyên nhân là suy đoán), 002-ui-02 và ui-04 (lỗi định vị; đổi hai dòng locator). "
              "PBI 004 chạy được 38/38 ngay lần đầu, chỉ có 3 test giao diện. PBI 005: ba test không tính là chạy được là api-09 "
              "(ứng dụng trả 400 ở bước chuẩn bị), ui-10 (không thấy chữ overdue), ui-16 (không có tab History); ui-01 và ui-07 "
              "chập chờn; phiên chạy test không sửa test nào và ghi lý do. Mức tăng nhờ sửa quá nhỏ để nói về giá trị của vòng sửa.")
layers = [(f"{s_['pbi']} {name}", R[s_["key"]], k) for s_ in PLUGIN for name, k in (("API", "api"), ("UI", "ui"))]
chart(s, 0.45, 1.34, 8.5, 4.9, [l[0] for l in layers], [
    ("Chạy được, trước sửa", [exe(r, "before", k) for _, r, k in layers], BLUE_LIGHT),
    ("Chạy được, sau sửa", [exe(r, "after", k) for _, r, k in layers], BLUE_DARK),
], kind=XL_CHART_TYPE.BAR_CLUSTERED, vmax=1.2, gap=35, overlap=0, reverse=True)
for i, s_ in enumerate(PLUGIN):
    run, y = R[s_["key"]], 1.4 + i * 0.99
    box(s, 9.2, y, 3.55, 0.92, [
        [(pbi_label(s_) + "  ", {"size": 16, "color": SLATE}),
         (f"{frac(exe(run, 'before'))} → {frac(exe(run, 'after'))}", {"size": 18, "bold": True, "color": BLUE_DARK})],
        [(f"pass {frac(passed(run, 'before'))} → {frac(passed(run, 'after'))}", {"size": 16})],
    ], fill=PANEL, align=CENTER, pad=0.03)
text(s, 9.2, 5.38, 3.55, 0.85, [
    f"Vòng sửa: {three(R[k]['repairRounds'] for k in KEYS)}",
    f"Đổi thân {three(R[k]['changedBodies'] for k in KEYS)} test",
], size=16, bullet=True, space_after=2)
takeaway(s, "Chạy được chỉ nghĩa là test thực thi tới phép kiểm, chưa nghĩa là kiểm đúng", y=6.3, h=0.58, fill=AMBER_TINT)
source(s, "001, 002: Vikunja; 004: Gitea; 005: InvenTree. UI: giao diện. Nhãn: chạy được / N. Nguồn: run.json", y=6.98)

# ================================================================ Phễu
s = new_slide("r_funnel", f"Cộng bốn hạng mục: từ {TOTAL[0]} ca trong kế hoạch còn {TOTAL[7]} lỗi được xác nhận",
              f"Khoảng 50 giây. Biểu đồ là số cộng bốn PBI: {TOTAL[0]} ca, {TOTAL[1]} test, chạy được trước sửa {TOTAL[2]}, sau sửa "
              f"{TOTAL[3]}, {TOTAL[4]} test fail do assert hoặc lệch phần tử (trong đó 1 test lệch phần tử không tính là chạy được), {TOTAL[5]} ứng viên (a), {TOTAL[6]} bản ghi nghi lỗi, {TOTAL[7]} xác "
              "nhận; bảng bên phải tách từng PBI. Chú ý đơn vị: hai dòng cuối đếm bản ghi nghi lỗi, một bản ghi có thể gồm nhiều test. "
              "Cả sáu lỗi xác nhận thuộc nhóm (c), không phải tập con của ứng viên (a). PBI 005 có 9 bản ghi, gồm 2 chỉ từ test chập "
              "chờn mà engine liệt kê riêng. Quyết định do các phiên Claude.")
text(s, 0.6, 1.34, 7.4, 0.35, "Cộng bốn hạng mục của QC Kit", size=18, bold=True, color=NAVY)
chart(s, 0.45, 1.68, 7.55, 4.55, FUNNEL, [
    ("Cộng bốn hạng mục", [(v, 0) for v in TOTAL], BLUE_DARK),
], kind=XL_CHART_TYPE.BAR_CLUSTERED, vmax=(TOTAL[0] // 20 + 2) * 20, unit=40, fmt="0", gap=45, overlap=0, reverse=True,
      label="value", legend=False)
per = [funnel_values(s_) for s_ in PLUGIN]
table(s, 8.15, 1.45, [2.3] + [0.58] * len(PLUGIN), [["Bước"] + [s_["pbi"] for s_ in PLUGIN]] + [
    [label.replace("trong đó ứng", "Ứng")] + [str(v[i]) for v in per] for i, label in enumerate(FUNNEL)
], row_h=[0.45] + [0.52] * 8, size=16, aligns=[PP_ALIGN.LEFT] + [CENTER] * len(PLUGIN),
    fills={(8, j): AMBER_TINT for j in range(len(PLUGIN) + 1)})
takeaway(s, "Phần lớn ca đi đến phép kiểm; đến bước quyết lỗi thì số còn lại rất nhỏ", y=6.35, h=0.52)
source(s, "Hai dòng cuối đếm bản ghi nghi lỗi. Nguồn: plan.json, run.json, score.json, phiếu nghi lỗi", y=6.98)

# ================================================================ RQ2
s = new_slide("r_defect", f"So hai phiên bản: {CAND[0]}, {CAND[1]}, {CAND[2]} và {CAND[3]} ứng viên lỗi, chưa cái nào được xác nhận",
              "Khoảng 60 giây. Trả lời RQ2. Biểu đồ là bộ gốc (đóng băng), không vẽ nhóm pass cả hai. Bộ sau sửa chấm riêng, số ứng "
              "viên không đổi. Pass cũ, fail mới: PBI 001 đều là thao tác xóa; PBI 002 là api-31 (mã lỗi sau khi xóa) và api-13 "
              "(hex_color 7 ký tự bị 422); PBI 004 không có. Giải thích bằng thùng rác hay việc 2.8.0 siết kiểm tra là diễn giải của "
              "Claude, engine chỉ so loại kết quả. PBI 002: chập chờn 1; không chạy được 3 gồm ui-02, ui-04 (bộ gốc, locator hỏng) "
              "và ui-12 (2.8.0 bỏ hộp xác nhận xóa). PBI 005: chập chờn 2, không chạy được 2 (api-09, ui-16), không có pass cũ, fail mới.")
groups = [("(a) Ứng viên lỗi", ["candidate"]), ("(c) Fail cả hai", ["failBoth"]),
          ("Pass cũ, fail mới", ["passBaseFailVariant"]), ("Chập chờn, không chạy", ["flaky", "notRunnable"])]
originals = [(s_, R[s_["key"]]["score"]["original"]["all"]) for s_ in PLUGIN]
for _, o in originals:
    assert sum(o[k] for k in ("candidate", "failBoth", "passBoth", "passBaseFailVariant", "flaky", "notRunnable")) == o["declared"]
text(s, 0.6, 1.36, 7.7, 0.35, "Số test theo nhóm, bộ gốc (đóng băng); nhãn là số test / N", size=17, color=SLATE)
most = max(sum(o[k] for k in ks) for _, o in originals for _, ks in groups)
chart(s, 0.45, 1.68, 7.85, 4.15, [g[0] for g in groups], [
    (pbi_label(s_), [(sum(o[k] for k in ks), o["declared"]) for _, ks in groups], SERIES_COLORS[n % len(SERIES_COLORS)])
    for n, (s_, o) in enumerate(originals)
], kind=XL_CHART_TYPE.BAR_CLUSTERED, vmax=(most // 5 + 1) * 5, unit=5, fmt="0", gap=25, overlap=0, reverse=True)
text(s, 0.6, 5.85, 7.7, 0.36, "Pass cả hai (không vẽ): " + ", ".join(f"{o['passBoth']}/{o['declared']}" for _, o in originals),
     size=16, color=SLATE)
text(s, 8.55, 1.42, 4.2, 0.9, [[("Nghi lỗi, kiểm lại trên bản đo", {"bold": True, "size": 19, "color": NAVY})],
                               [("Claude quyết theo uỷ quyền, không phải người", {"size": 16, "color": AMBER, "bold": True})]])
table(s, 8.55, 2.4, [1.9] + [0.58] * len(PLUGIN), [["Quyết định"] + [s_["pbi"] for s_ in PLUGIN]] + [
    [label] + [str(DEF[s_["key"]][field]) for s_ in PLUGIN]
    for label, field in (("Xác nhận", "confirmed"), ("Bác", "rejected"), ("Chưa xác định", "undecided"))
], row_h=0.46, size=16, aligns=[PP_ALIGN.LEFT] + [CENTER] * len(PLUGIN),
    fills={(1, j): BLUE_TINT for j in range(len(PLUGIN) + 1)})
text(s, 8.55, 4.45, 4.2, 1.75, [
    f"Cả {sum(CONFIRMED)} lỗi được xác nhận nằm ở nhóm (c), không phải ứng viên (a)",
    f"Bộ sau sửa: (a) vẫn là {three(CAND_AFTER)}",
    "005: gồm 2 bản ghi chỉ từ test chập chờn",
], size=16, bullet=True, space_after=5)
takeaway(s, "Chỉ đếm khác biệt giữa hai phiên bản là chưa đủ: phải đọc từng ca và đối chiếu tài liệu", y=6.28, h=0.6)
source(s, "001, 002: Vikunja; 004: Gitea; 005: InvenTree. Nguồn: score.json; quyết định: phiếu nghi lỗi", y=6.98)

# ================================================================ Lỗi trên Gitea
for k in ("004-api-16", "004-api-22", "004-api-06"):
    for suite in json.loads((ROOT / "bench/gitea/ket-qua/qckit-004/score.json").read_text(encoding="utf-8"))["suites"].values():
        got = next(t for t in suite["tests"] if t["tcId"] == k)
        assert got["verdict"] == "failBoth", (k, got["verdict"])
s = new_slide("g_defects", "Trên Gitea: hai lỗi được xác nhận, cả hai đều fail ở cả hai phiên bản",
              "Khoảng 60 giây. D1: đặc tả API nói lọc nhiều nhãn lấy issue có bất kỳ nhãn nào, Gitea chỉ trả issue có đủ mọi nhãn. "
              "Nói luôn giới hạn: tài liệu giao diện lại viết là phải có mọi nhãn, nên lỗi có thể nằm ở câu mô tả trong đặc tả. "
              "D3: tài liệu cam kết nhiều nhất một nhãn mỗi phạm vi; tạo issue kèm hai nhãn thì giữ cả hai, còn thêm nhãn vào issue "
              "có sẵn thì đúng. Câu trích D3 được phiên quản lý đối chiếu với bản tải trang tài liệu; phiên phân tích không kiểm được. "
              "D2 (gán người chỉ có quyền đọc trả 201) chưa xác định. Không tra issue hay changelog xem lỗi đã được báo trước chưa.")
cards = [
    ("004-D1: lọc theo nhiều nhãn", "Xác nhận, có giới hạn", "Đặc tả API (tham số labels)", D1_QUOTE,
     "Lọc hai nhãn chỉ trả 1 issue mang cả hai; theo câu trên phải trả 3",
     "Giới hạn: tài liệu giao diện lại viết lấy issue có mọi nhãn đã chọn"),
    ("004-D3: hai nhãn loại trừ nhau", "Xác nhận", "Tài liệu Gitea, mục Labels", D3_QUOTE,
     "Tạo issue kèm hai nhãn cùng phạm vi: issue mang cả hai",
     "Thêm hai nhãn đó vào issue có sẵn thì chỉ còn một (đúng)"),
]
for i, (title_, verdict, where, quote, got, extra) in enumerate(cards):
    x = 0.6 + i * 6.17
    box(s, x, 1.38, 5.98, 4.1, fill=PANEL)
    text(s, x + 0.22, 1.47, 5.55, 0.42, title_, size=20, bold=True, color=NAVY)
    text(s, x + 0.22, 1.9, 5.55, 0.36, verdict, size=17, bold=True, color=BLUE_DARK)
    text(s, x + 0.22, 2.34, 5.55, 0.34, where, size=16, color=SLATE)
    box(s, x + 0.22, 2.7, 5.54, 1.02, [[("“" + quote + "”", {"italic": True})]], fill=WHITE, line=SLATE_LINE, size=16, pad=0.1)
    text(s, x + 0.22, 3.86, 5.55, 0.34, "Gitea 1.27.0 làm", size=16, color=SLATE)
    text(s, x + 0.22, 4.2, 5.55, 0.62, got, size=17, bold=True)
    text(s, x + 0.22, 4.86, 5.55, 0.56, extra, size=16, color=AMBER if i == 0 else SLATE)
text(s, 0.6, 5.58, 12.15, 0.62, [
    "004-D2 chưa xác định: gán người chỉ có quyền đọc vẫn được. Một lỗi 500 thấy khi thử tay không do test sinh ra: không tính",
], size=16, bullet=True)
takeaway(s, [[("Phiên Claude quản lý quyết theo uỷ quyền, khi đã biết kết quả chấm; ", {"bold": True}),
              ("tái hiện bằng request API trên cả hai bản", {})]], y=6.28, h=0.6, fill=AMBER_TINT, size=17)
source(s, "Nguồn: docs/team/nghi-loi-004.md, score.json (20261205-131602-1.27.3-1)", y=6.98)

# ================================================================ Lỗi trên InvenTree
s = new_slide("i_defects", "Trên InvenTree: ba lỗi được xác nhận, cả ba vẫn còn ở bản 1.7.5",
              "Khoảng 60 giây. D1: đặc tả nói sửa một phần, không trường nào bắt buộc, nhưng ứng dụng từ chối nếu không gửi lại cả "
              "đơn và supplier part; gửi đủ thì giới hạn chiết khấu vẫn đúng. D4: giới hạn là câu tài liệu nằm ở phần thao tác trên "
              "giao diện, và form giao diện điền sẵn đúng vị trí của dòng; lỗi thấy ở đường API không gửi vị trí. D5: có thể ứng dụng "
              "cố ý bỏ qua mặt hàng không đổi, tài liệu không nói vậy. D1 đến D5 được tái hiện bằng request trên cả hai bản; D6 đến "
              "D9 chỉ đọc lại mã test, ảnh chụp, nhật ký. D8, D9 chỉ đến từ test chập chờn, engine liệt kê riêng. Không tra issue, "
              "changelog hay mã nguồn.")
cards = [
    ("005-D1: sửa một phần", "Xác nhận", "Đặc tả: PATCH dòng đơn mua", "Sửa một phần: không trường nào bắt buộc (diễn đạt lại)",
     "PATCH chỉ số lượng: 400 “Supplier part must be specified”",
     "Gửi đủ đơn và supplier part thì được"),
    ("005-D4: vị trí nhận hàng", "Xác nhận, có giới hạn", "Tài liệu đơn mua", "“" + D4_QUOTE + "”",
     "Nhận hàng qua API không gửi vị trí: hàng vào vị trí đích của đơn",
     "Giới hạn: form giao diện điền sẵn đúng vị trí của dòng"),
    ("005-D5: ngày kiểm kê", "Xác nhận, có giới hạn", "Tài liệu tồn kho", "“Last Stocktake - " + D5_QUOTE + "”",
     "Đếm ra đúng số đang có: lệnh thành công, ngày kiểm kê để trống",
     "Giới hạn: có thể ứng dụng cố ý; tài liệu không nói vậy"),
]
for i, (title_, verdict, where, quote, got, extra) in enumerate(cards):
    x = 0.6 + i * 4.13
    box(s, x, 1.38, 3.9, 4.2, fill=PANEL)
    text(s, x + 0.16, 1.45, 3.6, 0.4, title_, size=19, bold=True, color=NAVY)
    text(s, x + 0.16, 1.86, 3.6, 0.34, verdict, size=16, bold=True, color=BLUE_DARK)
    text(s, x + 0.16, 2.22, 3.6, 0.32, where, size=16, color=SLATE)
    box(s, x + 0.14, 2.58, 3.62, 1.33, [[(quote, {"italic": i > 0})]], fill=WHITE, line=SLATE_LINE, size=16, pad=0.08)
    text(s, x + 0.16, 3.98, 3.6, 0.3, "InvenTree 1.7.0 làm", size=16, color=SLATE)
    text(s, x + 0.16, 4.28, 3.6, 0.62, got, size=16, bold=True)
    text(s, x + 0.16, 4.95, 3.6, 0.58, extra, size=16, color=AMBER if i else SLATE)
text(s, 0.6, 5.65, 12.15, 0.55, [
    "Chưa xác định: D2 (supplier part đã tắt), D3 (tiền tệ), D6 (chữ overdue), D8, D9 (chập chờn). Bác: D7 (lỗi ở test)",
], size=16, bullet=True)
takeaway(s, [[("Phiên Claude quản lý quyết theo uỷ quyền, khi đã biết kết quả chấm; ", {"bold": True}),
              ("so hai phiên bản không bắt được lỗi nào", {})]], y=6.28, h=0.6, fill=AMBER_TINT, size=17)
source(s, "Nguồn: docs/team/nghi-loi-005.md, score.json (20261205-144113-1.7.5-1)", y=6.98)

# ================================================================ RQ3
s = new_slide("r_control", "So một phiên không dùng plugin: không đo được lợi thế của QC Kit",
              "Khoảng 60 giây. Trả lời RQ3. B0 là Claude Code không plugin. Nó chạy được 81/81 và làm lộ cùng 5 hành vi fail; 5 nghi lỗi "
              "ứng một-một với 001-D1 đến D5, quyết định áp từ phiên kiểm của QC Kit, không kiểm riêng. Số test khác nhau nên tỉ lệ không "
              "so trực tiếp được; số liệu không cho phép kết luận cấu hình nào tốt hơn. Chênh 10/10 và 9/10 không có ý nghĩa. "
              "Plan có người duyệt và truy vết nguồn là đặc điểm thiết kế, không phải kết quả đo. Phiên chạy B0 bị ngắt vì hạn mức rồi nối lại.")
cats = ["Chạy được, trước sửa", "Chạy được, sau sửa", "Pass, sau sửa", "Quy tắc mẫu kiểm đúng"]


def rq3(key):
    run = R[key]
    return [exe(run, "before"), exe(run, "after"), pair(run["after"]["all"]["pass"]), rq6_ok([key], "all")]


chart(s, 0.45, 1.4, 8.0, 4.15, cats, [
    ("QC Kit, PBI 001", rq3("qckit-001"), BLUE),
    ("B0 (không plugin), PBI 001", rq3("b0-001"), ORANGE),
], gap=55, overlap=-12)
f1, fb = Q1["score"]["final"]["all"], B0["score"]["final"]["all"]
d1, db = DEF["qckit-001"], DEF["b0-001"]
table(s, 8.75, 1.5, [2.2, 0.9, 0.9], [
    ["PBI 001", "QC Kit", "B0"],
    ["Test khai báo N", str(Q1["after"]["all"]["totals"]["declared"]), str(B0["after"]["all"]["totals"]["declared"])],
    ["Vòng sửa", str(Q1["repairRounds"]), str(B0["repairRounds"])],
    ["Ứng viên (a)", str(f1["candidate"]), str(fb["candidate"])],
    ["Fail cả hai (c)", str(f1["failBoth"]), str(fb["failBoth"])],
    ["Nghi lỗi", str(d1["records"]), str(db["records"])],
    ["Lỗi xác nhận", str(d1["confirmed"]), str(db["confirmed"])],
    ["Bác / chờ xem", f"{d1['rejected']} / {d1['undecided']}", f"{db['rejected']} / {db['undecided']}"],
], row_h=0.48, size=16, aligns=[PP_ALIGN.LEFT, CENTER, CENTER])
box(s, 0.6, 5.65, 12.15, 1.32, fill=AMBER_TINT)
text(s, 0.8, 5.72, 5.85, 1.18, [
    [("Prompt B0 được viết sau khi đã thấy kết quả QC Kit", {"bold": True})],
    "Số test khác nhau: tỉ lệ không so trực tiếp được",
    "Chênh 10/10 và 9/10 quy tắc không có ý nghĩa",
], size=16, bullet=True, space_after=2, anchor=MSO_ANCHOR.MIDDLE)
text(s, 6.85, 5.72, 5.75, 1.18, [
    "Phiên B0 nối lại đã thấy tên file chứa “2.8.0”; theo nhật ký không mở file",
    "Quyết định nghi lỗi không kiểm riêng cho B0",
], size=16, bullet=True, space_after=2, anchor=MSO_ANCHOR.MIDDLE)
source(s, "Mỗi bên một phiên; Gitea, InvenTree chưa có đối chứng. Nguồn: run.json, score.json, phiếu chấm", y=7.07)

# ================================================================ RQ6
s = new_slide("r_rq6", f"Mẫu {ok_all[1]} quy tắc: QC Kit kiểm đúng {frac(ok_all)}, nhưng con số phụ thuộc người chấm",
              "Khoảng 60 giây. Trả lời RQ6: test có kiểm đúng điều tài liệu nói không. Mỗi PBI lấy 10 quy tắc nhãn Tài liệu theo "
              "thứ tự băm, công thức chốt trước; danh sách của 004 tính sau khi đã chạy test, của 005 tính bằng đúng công thức đã "
              "chốt. PBI 004: hai quy tắc giao diện chưa kiểm vì ca bị bỏ. PBI 005 theo cách chấm chính là 10/10; người chấm ghi thêm: "
              "hiểu chặt bốn chỗ tự diễn giải (API phải từ chối supplier part đã tắt; đóng đơn thiếu cờ phải bị từ chối; từ chối cả "
              "yêu cầu khi một phần serial trùng; mức giá chỉ kiểm một phần) thì còn 6/10 đúng, 3/9 kỳ vọng sai. Lớp chỉ chạy được "
              "của 005 là suy ra bằng cách bỏ ba test không chạy được. Người chấm chỉ đọc mã nên không thấy phép kiểm đạt vì lý do "
              "sai ở 005-api-03. B0 mâu thuẫn ở PRJ-R17; chênh QC Kit và B0 không có ý nghĩa.")
sets = ([(pbi_label(s_), [s_["key"]]) for s_ in PLUGIN] + [("QC Kit cộng bốn", KEYS)]
        + [(f"B0 {s_['pbi']}", [s_["key"]]) for s_ in OTHERS])
text(s, 0.6, 1.36, 8.2, 0.35, "Quy tắc mẫu được kiểm đúng; nhãn là số quy tắc đúng / số quy tắc", size=17, color=SLATE)
chart(s, 0.45, 1.72, 8.5, 4.45, [n for n, _ in sets], [
    ("Toàn bộ test gốc", [rq6_ok(k, "all") for _, k in sets], BLUE_DARK),
    ("Chỉ test chạy được", [rq6_ok(k, "runnable") for _, k in sets], BLUE_LIGHT),
], vmax=1.2, gap=30, overlap=-25)
text(s, 9.15, 1.42, 3.6, 0.35, "Kỳ vọng sai", size=18, bold=True, color=NAVY)
table(s, 9.15, 1.85, [2.35, 1.25], [
    ["Bộ", "Số quy tắc"],
    ["QC Kit, cộng bốn", frac(rq6_wrong(KEYS, "all"))],
    ["QC Kit, chỉ chạy được", frac(rq6_wrong(KEYS, "runnable"))],
    ["005 đọc chặt", frac(STRICT_WRONG)],
    ["B0, 001", frac(rq6_wrong(["b0-001"], "all"))],
], row_h=0.42, size=16, aligns=[PP_ALIGN.LEFT, CENTER], fills={(3, 0): AMBER_TINT, (3, 1): AMBER_TINT})
box(s, 9.15, 4.15, 3.6, 2.02, [
    [("InvenTree, cùng bộ test", {"bold": True, "color": AMBER})],
    [(f"{frac(rq6_ok(['qckit-005'], 'all'))} → {frac(STRICT_OK)}", {"size": 30, "bold": True, "color": AMBER})],
    "khi hiểu chặt theo câu trích thay vì cách chấm chính",
], fill=AMBER_TINT, size=16, align=CENTER, pad=0.1)
takeaway(s, [[("Người chấm là các phiên Claude theo uỷ quyền, không phải người; ", {"bold": True}),
              ("cùng họ mô hình đã sinh test", {})]], y=6.28, h=0.6, fill=AMBER_TINT)
source(s, "001, 002: Vikunja; 004: Gitea; 005: InvenTree. Nguồn: phiếu chấm RQ6, so-lieu.json", y=6.98)

# ================================================================ Vì sao cao: trước hay sau sửa
s = new_slide("high_num", "Tỉ lệ chạy được cao gần như ngay từ đầu: vòng sửa chỉ thêm 3 test",
              "Khoảng 55 giây. Trả lời câu hỏi: tốt nhờ sửa hay tốt từ đầu. Đọc cột nhạt rồi cột đậm: chênh rất ít. Cộng bốn hạng "
              f"mục: chạy được {frac(add(BEFORE))} trước sửa, {frac(add(AFTER))} sau sửa; pass {frac(add(PASS_BEFORE))} lên "
              f"{frac(add(PASS_AFTER))}. Cột cam đổi mẫu số sang số ca trong kế hoạch: {frac(add(ON_PLAN))}, vì {NOT_GENERATED} ca "
              "giao diện không sinh được. Luôn đọc hai mẫu số cạnh nhau.")
cats = [pbi_label(s_) for s_ in PLUGIN]
chart(s, 0.45, 1.38, 12.4, 3.95, cats, [
    ("Trước sửa, trên test đã sinh", BEFORE, BLUE_LIGHT),
    ("Sau sửa, trên test đã sinh", AFTER, BLUE_DARK),
    ("Sau sửa, trên ca trong kế hoạch", ON_PLAN, ORANGE),
], gap=45, overlap=-15)
table(s, 0.5, 5.45, [2.75] + [1.82] * 4 + [2.32], [
    ["", *[pbi_label(s_) for s_ in PLUGIN], "Cộng bốn"],
    ["Pass: trước → sau sửa", *[f"{frac(a)} → {frac(b)}" for a, b in
                                  zip(PASS_BEFORE + [add(PASS_BEFORE)], PASS_AFTER + [add(PASS_AFTER)])]],
], row_h=0.38, size=16, bold_first_col=True, aligns=[PP_ALIGN.LEFT] + [CENTER] * 5)
takeaway(s, [[(f"Cộng bốn: {frac(add(AFTER))} test đã viết ra chạy được (trước sửa {frac(add(BEFORE))}), "
               f"nhưng so với kế hoạch là {frac(add(ON_PLAN))}", {"bold": True})]],
         y=6.35, h=0.52, fill=AMBER_TINT)
source(s, "Trục bắt đầu từ 0. Nguồn: run.json, plan.json của bốn phiên QC Kit", y=6.98)

# ================================================================ Trên ứng dụng khó hơn
s = new_slide("i_harder", "Ứng dụng khó hơn: chạy được vẫn cao, pass thấp hơn, có phép kiểm yếu",
              "Khoảng 65 giây. InvenTree vẫn chạy được 61/64, tức 95.3%, nhưng pass chỉ 51/64, tức 79.7%. Có 2 test chập chờn, 3 "
              "test không tính là chạy được, không test nào được cứu bằng sửa. Các bộ test khác nhau nên đây là mô tả, không phải so "
              "sánh có kiểm soát. Cả ba lỗi xác nhận còn ở 1.7.5 nên nhóm (a) không bắt được lỗi nào. Ví dụ bên phải: test đòi ứng "
              "dụng từ chối việc đổi dòng sang supplier part của nhà cung cấp khác. Ứng dụng từ chối thật, nhưng vì yêu cầu không gửi "
              "lại đơn hàng, chính là lỗi D1, nên phép kiểm đạt mà không chứng minh quy tắc được thực thi. Cùng kiểu ở 005-api-06. "
              "Mọi quyết định lỗi và điểm RQ6 là của Claude.")
text(s, 0.6, 1.36, 6.5, 0.35, "Sau sửa, bốn hạng mục; nhãn là số test / N", size=17, color=SLATE)
chart(s, 0.45, 1.72, 6.75, 3.65, [f"{s_['pbi']} {s_['app']}" for s_ in PLUGIN], [
    ("Chạy được", AFTER, BLUE_DARK),
    ("Pass", PASS_AFTER, ORANGE),
], vmax=1.2, gap=45, overlap=-18)
text(s, 0.6, 5.45, 6.5, 0.8, [
    "InvenTree: 2 test chập chờn, 3 không chạy được, 0 vòng sửa",
    "Ba lỗi xác nhận vẫn còn ở 1.7.5: (a) = 0",
], size=16, bullet=True, space_after=3)
box(s, 7.45, 1.38, 5.3, 4.85, fill=AMBER_TINT)
text(s, 7.65, 1.48, 4.95, 0.42, "Phép kiểm đạt vì lý do sai", size=20, bold=True, color=AMBER)
text(s, 7.65, 1.98, 4.95, 0.62, "005-api-03: đổi dòng đơn mua sang hàng của nhà cung cấp khác", size=16)
box(s, 7.65, 2.72, 4.9, 1.0, ["api.patch(`/api/order/po-line/${line.pk}/`,", "  { data: { part: otherPart.pk } })"],
    fill=WHITE, line=SLATE_LINE, size=16, font=FONT_CODE, pad=0.1)
text(s, 7.65, 3.88, 4.95, 2.25, [
    "Test đòi mã 4xx: đạt",
    "Nhưng yêu cầu không gửi lại đơn hàng, và InvenTree từ chối mọi yêu cầu sửa kiểu đó (lỗi D1)",
    "Nên chưa chứng minh được quy tắc về nhà cung cấp trên đường sửa",
], size=16, bullet=True, space_after=6)
takeaway(s, "“Chạy được” và “pass” không bảo đảm test kiểm đúng điều cần kiểm", y=6.3, h=0.58, fill=BLUE_TINT)
source(s, "Nguồn: run.json, score.json, docs/team/nghi-loi-005.md, bản đóng băng của PBI 005", y=6.98)

# ================================================================ Vì sao cao: nhờ đâu
LABEL_SPEC = next((ROOT / "bench/gitea/ket-qua/qckit-004/test-goc/api").glob("labels*.spec.ts"))
assert "004-api-23" in LABEL_SPEC.read_text(encoding="utf-8")
s = new_slide("high_why", "Vì sao cao thì chưa tách được; cao không chứng minh là nhờ QC Kit",
              "Khoảng 55 giây. Các yếu tố bên trái là giả thuyết, đề tài không có thí nghiệm bỏ từng yếu tố nên không nói được yếu "
              "tố nào quan trọng. Giữa: chạy được không có nghĩa test đúng hay mạnh, hai ví dụ lấy ngay trong các bộ này. 004-api-23: "
              "phép kiểm về tên nhãn kết thúc bằng dấu / luôn đạt dù ứng dụng hiểu quy tắc đúng hay sai. Phải: đối chứng không "
              "plugin cũng đạt 81/81, nên tỉ lệ cao không phải bằng chứng cho công cụ.")
panel(s, 0.6, 1.45, 5.0, 4.65, "Có thể làm số cao (giả thuyết)", [
    f"Phần lớn là test API ({API_TESTS}/{TOTAL[1]}), đặc tả mô tả rõ",
    f"{NOT_GENERATED} ca giao diện không sinh được nằm ngoài mẫu số test",
    "Wiki, kịch bản viết riêng; dữ liệu mẫu và trạng thái sạch mỗi lượt",
    "Ứng dụng mã nguồn mở: mô hình có thể đã biết",
    "Wiki do cùng họ mô hình viết",
], size=17, gap=10)
panel(s, 5.78, 1.45, 3.5, 4.65, "Chạy được chưa phải đúng", [
    "001-api-11 chạy được, nhưng kỳ vọng của nó bị bác khi kiểm lại",
    "004-api-23 có một phép kiểm luôn đạt, dù ứng dụng hiểu quy tắc đúng hay sai",
    "005-api-03, 06 có phép kiểm đạt vì lý do khác",
], fill=AMBER_TINT, head_color=AMBER, size=17, gap=14, head_size=19)
box(s, 9.46, 1.45, 3.29, 4.65, fill=BLUE_TINT)
text(s, 9.62, 1.6, 2.98, 0.45, "Đối chứng", size=20, bold=True, color=BLUE_DARK, align=CENTER)
text(s, 9.62, 2.35, 2.98, 1.0, frac(exe(B0, "before")), size=54, bold=True, color=ORANGE, align=CENTER,
     anchor=MSO_ANCHOR.MIDDLE)
text(s, 9.7, 3.6, 2.82, 2.3, "Claude Code không plugin, cùng đầu vào, trên Vikunja PBI 001 cũng chạy được hết. Gitea, InvenTree chưa có đối chứng",
     size=18, align=CENTER)
takeaway(s, "Đọc tỉ lệ chạy được cùng với độ khớp đặc tả, số ca không sinh được và đối chứng", y=6.28, h=0.6)

# ================================================================ Thảo luận
s = new_slide("discuss", "Quy trình chạy trọn, nhưng chưa cho thấy tốt hơn dùng Claude Code trực tiếp",
              "Khoảng 50 giây. Nói rõ ba tầng: cái lần đo cho thấy, cái nó không cho thấy, và một bài học về cách đo. "
              "Khác biệt của QC Kit là có kế hoạch để người duyệt, nguồn truy được và số do engine tính; đó là đặc điểm thiết kế, "
              "giá trị của chúng chưa được đo.")
cols = [("Lần đo cho thấy", [
            "Mô hình viết test, chương trình thường giữ mẫu số và đếm: đi hết quy trình trên ba ứng dụng thật",
            "Thêm ứng dụng không phải sửa engine, chỉ thêm lớp bọc",
            f"Chạy được sau sửa {frac(add(AFTER))} test, {frac(add(ON_PLAN))} ca trong kế hoạch",
        ], BLUE_TINT, BLUE_DARK),
        ("Lần đo không cho thấy", [
            "QC Kit tạo nhiều test chạy được hơn, hay tìm nhiều lỗi hơn, so với Claude Code không plugin",
            "Giá trị của kế hoạch duyệt được và nguồn truy được: chưa đo",
        ], AMBER_TINT, AMBER),
        ("Bài học về cách đo", [
            f"Cả {sum(CONFIRMED)} lỗi được xác nhận nằm ở nhóm fail cả hai bản",
            "Chỉ đếm khác biệt giữa hai phiên bản sẽ bỏ sót cả sáu",
            "Vikunja 2.8.0 đổi hành vi làm test đúng theo tài liệu cũ chuyển sang fail",
        ], PANEL, NAVY)]
for i, (head_, body, fill, hc) in enumerate(cols):
    panel(s, 0.6 + i * 4.13, 1.5, 3.9, 4.55, head_, body, fill=fill, head_color=hc, size=18, gap=12)
takeaway(s, "Số lỗi nhỏ không chứng minh ứng dụng ít lỗi: chỉ bốn nhóm chức năng, mỗi nhóm một phiên", y=6.25, h=0.68)

# ================================================================ Đối chiếu đề
s = new_slide("answer", "Đối chiếu đề C2: làm đủ sáu việc; test giao diện và đo lỗi còn yếu",
              "Khoảng 55 giây. Quay lại sáu yêu cầu ở đầu bài, lần này kèm số. Bốn số trong mỗi ô lần lượt thuộc PBI 001, 002 "
              "(Vikunja), 004 (Gitea) và 005 (InvenTree). Nói thẳng hai dòng tô màu: giao diện yếu hơn API; số lỗi nhỏ, quyết định "
              "do Claude, phần lớn nghi lỗi chưa xác định, và không có danh sách lỗi biết trước nên không biết đã bỏ sót bao nhiêu.")
api = [exe(R[k], "before", "api") for k in KEYS]
ui = [exe(R[k], "before", "ui") for k in KEYS]
ui_after = [exe(R[k], "after", "ui") for k in KEYS]
fracs = lambda vs: ", ".join(frac(v) for v in vs)
weak = {(i, j): AMBER_TINT for i in (2, 6) for j in range(3)}
table(s, 0.6, 1.36, [2.45, 5.35, 4.35], [
    ["Yêu cầu của đề", "Kết quả (PBI 001, 002, 004, 005)", "Mức đáp ứng, chỗ còn yếu"],
    ["Sinh test API", f"{three(v[1] for v in api)} test; chạy được trước sửa {fracs(api)}",
     "Đáp ứng; chưa tự động kiểm cấu trúc phản hồi theo đặc tả"],
    ["Sinh test giao diện", f"{three(v[1] for v in ui)} test; chạy được {fracs(ui)}; sau sửa {fracs(ui_after)}",
     [("Yếu hơn API: 9 ca không sinh được (002, 004); 005 còn 2 không chạy được, 2 chập chờn", {"bold": True})]],
    ["Từ OpenAPI hoặc kịch bản", "Thao tác API, kịch bản: Vikunja 204, 80; Gitea 482, 29 (Swagger 2.0); InvenTree 617, 30",
     "Đáp ứng; kịch bản do Claude viết; chưa đo riêng từng loại đầu vào"],
    ["Dùng Playwright", f"{three(v[1] for v in BEFORE)} test .spec.ts trong bản đóng băng", "Đáp ứng"],
    ["Đo tỉ lệ chạy được", f"Trước sửa {fracs(BEFORE)}; sau sửa {fracs(AFTER)}",
     f"Đáp ứng; trên ca trong kế hoạch {frac(add(ON_PLAN))}; chưa biết độ dao động"],
    ["Đo số lỗi phát hiện", f"Ứng viên {three(CAND)}, chưa cái nào được xác nhận; lỗi xác nhận {three(CONFIRMED)}",
     [(f"Đáp ứng yếu: số nhỏ; Claude quyết; {UNDECIDED}/{RECORDS} bản ghi chưa xác định", {"bold": True})]],
], row_h=[0.45] + [0.83] * 6, size=16, bold_first_col=True, fills=weak)
source(s, "Nguồn: run.json, score.json, plan.json, phiếu nghi lỗi", y=6.98)

# ================================================================ Hạn chế
s = new_slide("limits", "Hạn chế lớn: không có người chấm, không lặp, khó khái quát",
              "Khoảng 65 giây. Nói thẳng, không bào chữa. Thêm nếu được hỏi: phiên điều phối đã mở trang changelog của Vikunja, "
              "người viết wiki Vikunja đã chạy thử app; hành vi đã quan sát từ trước không tính cho công cụ. Tài liệu trực tuyến "
              "không đánh phiên bản. Gitea: tài liệu 1.27 trên docs.gitea.com tự ghi là của 1.27.3; thư mục đo không có bản tải "
              "trang tài liệu; cấu hình đo chứa tài khoản quản trị thử nên phiên sinh test đọc được. InvenTree: bản chép tài liệu "
              "không có trong thư mục đo; theo phiên quản lý, tài liệu tải về có thể đã được cập nhật sau khi phát hành; phiên lập "
              "wiki có một lệnh bị chặn, bị tự chèn CLAUDE.md của gói (đã bỏ qua) và thấy nhãn phiên bản; reviewer kết luận cần sửa, "
              "bản sửa không được phản biện lại; khó hơn là nhận định, không phải số đo. RQ6 của 004 theo diễn giải khác có thể là "
              "9/10, hoặc thấp hơn 8/10.")
cards = [
    ("Không có người chấm", "Cùng họ mô hình viết wiki, test, duyệt plan, quyết nghi lỗi, chấm RQ6 theo uỷ quyền"),
    ("Không lặp, khó khái quát", "Mỗi hạng mục một phiên; không kiểm H1, H2; ba ứng dụng mã nguồn mở, mô hình có thể đã biết"),
    ("Riêng Gitea", "Docs 1.27 ghi là của 1.27.3 (bản đối chiếu); thư mục đo thiếu bản tải docs; chỉ 3 test giao diện"),
    ("InvenTree: môi trường", "SQLite, waitress; reset bằng lớp bọc; không tiến trình nền; chặn mạng chưa kiểm; có đường tới mã nguồn, nhật ký: không đọc"),
    ("InvenTree: quy trình", "Sửa đăng nhập rồi chạy lại; sinh đủ ca giao diện dù thiếu bản chụp; chạy test phải bảo “tiếp tục”"),
    ("Chấm độ khớp", f"Phụ thuộc người chấm (005: {frac(STRICT_OK)} nếu đọc chặt); chưa pilot; mẫu 004 tính sau khi chạy test"),
    ("Truy vết, công cụ", "Ca giả định 5, 5, 11, 17; PBI 001 có 134 cảnh báo nguồn; skill sinh test đổi giữa chừng"),
    ("Đối chứng, cô lập", "Chỉ PBI 001; prompt B0 viết sau; B0 thấy tên file chứa “2.8.0”; không phải sandbox"),
]
for i, (head_, body) in enumerate(cards):
    x, y = 0.6 + (i % 4) * 3.07, 1.45 + (i // 4) * 2.75
    first_card = i == 0
    box(s, x, y, 2.94, 2.6, fill=AMBER_TINT if first_card else PANEL)
    text(s, x + 0.17, y + 0.14, 2.6, 0.72, head_, size=19, bold=True, color=AMBER if first_card else NAVY,
         anchor=MSO_ANCHOR.MIDDLE)
    text(s, x + 0.17, y + 0.94, 2.62, 1.6, body, size=16)

# ================================================================ Kết luận
s = new_slide("concl", "Kết luận: quy trình đi trọn bốn hạng mục, chất lượng test còn phải chứng minh",
              "Khoảng 45 giây. Đọc lại từng câu hỏi bằng một dòng. Nhắc lại: các bước quyết định theo thiết kế của người phần lớn "
              "do Claude làm thay. Việc cần làm đầu tiên là cho người quyết lại nghi lỗi và chấm lại mẫu RQ6.")
table(s, 0.6, 1.45, [0.9, 6.85], [
    ["RQ", "Trả lời ngắn (mô tả, mỗi hạng mục một phiên)"],
    ["RQ1", f"Chạy được trước sửa {fracs(BEFORE)} (PBI 001, 002, 004, 005)"],
    ["RQ2", f"Ứng viên {three(CAND)}; lỗi xác nhận {three(CONFIRMED)} (Claude quyết), so phiên bản không bắt được lỗi nào"],
    ["RQ3", "So một phiên B0 trên PBI 001: không đo được lợi thế của QC Kit; Gitea, InvenTree chưa có đối chứng"],
    ["RQ4", f"Vikunja, một vòng sửa mỗi PBI: {frac(AFTER[0])}, {frac(AFTER[1])}; đổi thân 1 và 2 test. PBI 004, 005 không sửa"],
    ["RQ5", "Không thực hiện"],
    ["RQ6", f"Kiểm đúng {frac(ok_all)}, kỳ vọng sai {frac(rq6_wrong(KEYS, 'all'))} (chỉ chạy được: {frac(ok_run)}, "
            f"{frac(rq6_wrong(KEYS, 'runnable'))}); Claude chấm; 005 đọc chặt: {frac(STRICT_OK)}"],
], row_h=[0.45, 0.62, 0.78, 0.78, 0.78, 0.45, 0.85], size=17, bold_first_col=True)
text(s, 8.65, 1.45, 4.1, 0.4, "Hướng làm tiếp", size=20, bold=True, color=NAVY)
nexts = ["Người quyết lại nghi lỗi, chấm lại RQ6; thêm người chấm thứ hai; pilot",
         "Lặp ít nhất 3 lần rồi mới kiểm H1, H2; làm RQ5 với Schemathesis",
         "Kiểm schema phản hồi; đóng kẽ hở; sandbox",
         "Đối chứng trên Gitea, InvenTree; lỗi cấy; chụp được form đã mở"]
for i, body in enumerate(nexts):
    y = 2.0 + i * 1.2
    box(s, 8.65, y, 0.5, 0.5, str(i + 1), fill=BLUE_DARK, shape=MSO_SHAPE.OVAL, pad=0, size=17, color=WHITE,
        bold=True, align=CENTER)
    text(s, 9.3, y - 0.02, 3.45, 1.1, body, size=17)

# ================================================================ Hỏi đáp
s = new_slide("qa", "Hỏi đáp: chạy được cao, sáu lỗi xác nhận, chưa thấy lợi thế so B0",
              f"Giữ slide này khi trả lời câu hỏi. Slide dự phòng {pages('b_defects', 'b_refs')}: nghi lỗi trên Vikunja, cài đặt và "
              f"tái lập, tài liệu tham khảo. Nghi lỗi Gitea ở slide {NUM['g_defects']}, InvenTree ở slide {NUM['i_defects']}; câu hỏi vì sao số cao ở slide "
              f"{pages('high_num', 'high_why')}.")
stats = [(frac(add(BEFORE)), f"test chạy được trước sửa, cộng bốn hạng mục; sau sửa {frac(add(ON_PLAN))} ca trong kế hoạch",
          BLUE_DARK),
         (str(sum(CONFIRMED)), "lỗi được xác nhận (002-D3; 004-D1, D3; 005-D1, D4, D5), Claude quyết", AMBER),
         (frac(ok_all), f"quy tắc mẫu được kiểm đúng, Claude chấm; InvenTree đọc chặt: {frac(STRICT_OK)}", BLUE_DARK)]
for i, (big, small, color) in enumerate(stats):
    x = 0.6 + i * 4.13
    box(s, x, 1.75, 3.9, 2.95, fill=PANEL)
    text(s, x + 0.1, 1.95, 3.7, 0.9, big, size=54, bold=True, color=color, align=CENTER, anchor=MSO_ANCHOR.MIDDLE)
    text(s, x + 0.25, 3.1, 3.4, 1.4, small, size=18, align=CENTER)
text(s, 0.6, 5.15, 12.15, 0.6, "Cảm ơn thầy cô và các bạn. Xin mời câu hỏi.", size=30, bold=True, color=NAVY,
     align=CENTER)
text(s, 0.6, 5.95, 12.15, 0.4, "Mỗi hạng mục một phiên; kết quả chỉ mang tính mô tả", size=18, color=SLATE,
     align=CENTER)

# ================================================================ Dự phòng: nghi lỗi
s = new_slide("b_defects", "Vikunja, chín nghi lỗi: một xác nhận, một bác, bảy chưa xác định",
              "Dấu * là ca chạm hành vi đã quan sát trước khi sinh test, không tính cho công cụ. APP: ứng dụng lệch đặc tả; KV: kỳ vọng sai. "
              "Chọn quy ước nguồn khác có thể chuyển một số ca thành xác nhận, ví dụ 002-D4 nếu coi trang trợ giúp không ghi phiên bản là áp dụng cho 2.7.0. "
              "001-D2: api-31 nghiêng KV. Toàn bộ do Claude quyết, kiểm lại bằng request tới một ứng dụng 2.7.0 riêng, không kiểm qua giao diện. "
              f"Chi tiết: docs/team/nghi-loi-001.md, nghi-loi-002.md. Nghi lỗi trên Gitea ở slide {NUM['g_defects']}, InvenTree ở slide {NUM['i_defects']}.", backup=True)
total = [sum(DEF[k][f] for k in ("qckit-001", "qckit-002")) for f in ("records", "confirmed", "rejected", "undecided")]
assert total == [9, 1, 1, 7]
hl = {(8, j): AMBER_TINT for j in range(5)}
table(s, 0.6, 1.4, [1.15, 2.85, 4.7, 0.9, 2.55], [
    ["Mã", "Nguồn của kỳ vọng", "Mong đợi / thực tế trên 2.7.0", "Nhóm", "Quyết định (Claude)"],
    ["001-D1*", "PRJ-R21", "Không lưu trữ được dự án mặc định: từ chối (3013) / 200", "(c)", "Chưa rõ, nghiêng APP"],
    ["001-D2*", "PRJ-R24, trang thùng rác", "Cấm xóa dự án mặc định: từ chối (3012) / 204", "(c)", "Chưa rõ (D2a, D2b)"],
    ["001-D3", "OpenAPI hex_color", "maxLength 7: lưu nguyên 7 ký tự / lưu 6", "(c)", "Bác (KV)"],
    ["001-D4", "PRJ-R28", "Bản sao gồm dự án con: có / không có", "(c)", "Chưa xác định"],
    ["001-D5*", "PRJ-R27", "403 kèm mã 3004 / 403 không có mã", "(c)", "Chưa xác định"],
    ["002-D1*", "mô tả percent_done", "-0.01, 1.01: bị từ chối / lưu nguyên", "(c)", "Chưa rõ, nghiêng APP"],
    ["002-D2", "mô tả hex_color", "Không có “#” / PATCH lưu kèm “#” (ca giả định)", "(a)", "Chưa rõ, nghiêng APP"],
    ["002-D3", "done_at, readOnly", "Bỏ qua giá trị client / tạo task đã xong thì lưu", "(c)", [("Xác nhận", {"bold": True})]],
    ["002-D4*", "trang trợ giúp: lặp tháng", "2030-02-28 / 2030-03-03", "(a)", "Chưa rõ, nghiêng APP"],
], row_h=[0.45] + [0.52] * 9, size=16, fills=hl, bold_first_col=True)
text(s, 0.6, 6.68, 12.15, 0.35,
     "* Chạm hành vi đã quan sát trước khi sinh test, không tính cho công cụ. (a) ứng viên; (c) fail cả hai bản",
     size=16, color=SLATE)

# ================================================================ Dự phòng: cài đặt, dùng, tái lập
s = new_slide("b_install", "Cài một lần, gõ bốn lệnh; chạy lại sẽ cho bộ test khác",
              "Cần Claude Code đã đăng nhập, không cần khóa API riêng. Mô hình không xác định nên chạy lại cho bộ test khác. Bộ test "
              "đóng băng, bản sau sửa và kết quả chạy, chấm của engine nằm trong thư mục ket-qua của từng ứng dụng dưới bench/; nhật "
              "ký phiên và nhật ký ứng dụng chỉ nằm trên máy người thực hiện. Câu thêm vào skill sinh test giữa chừng: xem mục 9.1 của "
              "báo cáo. Commit cục bộ, chưa đẩy lên remote. Kết quả Gitea ở commit 95cf205, InvenTree ở f86e8a5. Chỉ chạy trên môi trường "
              "kiểm thử.", backup=True)
text(s, 0.6, 1.34, 12.15, 1.1, [
    "Cần: Windows, Node ≥ 22, Claude Code, Playwright, Chromium; đo lại thêm graphify, Git, uv",
    "Bản ứng dụng: Vikunja 2.7.0, 2.8.0; Gitea 1.27.0, 1.27.3; InvenTree 1.7.0, 1.7.5",
    "Nhánh qc-kit-v1; engine c3b6c58 (đo dựng từ 1ad8601); B0 51d775c; Gitea 95cf205; InvenTree f86e8a5",
], size=16, bullet=True, space_after=2)
cmd = [
    "npm install && npx playwright install chromium",
    "node plugin/engine/qc.mjs doctor --project bench/vikunja",
    "node bench/vikunja/make-workspace.mjs <thư-mục> --pbi 001",
    "cd <thư-mục> && claude --plugin-dir ./plugin",
    "#   /qc:analyze 001  -> người duyệt plan.md (status: approved)",
    "#   /qc:generate 001    /qc:run-test 001    /qc:update-result 001",
    "# chấm bản đối chiếu, chạy ngoài phiên, từ kho mã",
    "node plugin/engine/qc.mjs score --project <thư-mục> --pbi 001 --variant 2.8.0 \\",
    "  --variant-config <đường dẫn tuyệt đối tới bench/vikunja/qc/qc.config.json> --repeat 3",
    "# Gitea: bench/gitea/make-workspace.mjs, --pbi 004, --variant 1.27.3",
    "# InvenTree: bench/inventree/make-workspace.mjs, --pbi 005, --variant 1.7.5",
    "#   --variant-config trỏ tới qc/qc.config.json của đúng ứng dụng",
]
box(s, 0.6, 2.52, 12.15, 3.85, cmd, fill=PANEL, pad=0.2, size=16, font=FONT_CODE)
text(s, 0.6, 6.5, 12.15, 0.4,
     "Kiểm chứng công cụ, không phải kết quả đo: bộ test của engine đạt 128/128 ở c3b6c58 (122/122 ở 1ad8601)",
     size=16, color=SLATE)

# ================================================================ Dự phòng: tài liệu tham khảo
s = new_slide("b_refs", "Tài liệu tham khảo chính",
              "Mức đọc: [3] toàn văn bản HTML, không xem hình; các bài khác đọc một phần, qua công cụ tóm tắt hoặc chỉ tóm tắt. "
              "Nơi đăng ghi theo trang bài, chưa đối chiếu kỷ yếu. Danh sách tác giả đầy đủ nằm trong báo cáo; số thứ tự trùng với báo cáo. "
              "[ĐIỀN: xác nhận đã tự đọc bản gốc các bài được trích số liệu trước khi nộp]", backup=True)
refs = [
    ('1', 'Kim và cs.', 'A Multi-Agent Approach for REST API Testing with Semantic Graphs … (AutoRestTest)', '2411.07098'),
    ('2', 'Sahin và cs.', 'Web Fuzzing Commons … Experimentation in REST API Fuzzing (WFC/WFD)', '2509.01612'),
    ('3', 'Banik và cs.', 'All Smoke, No Alarm: Oracle Signals in Agent-Authored Test Code', '2606.18168'),
    ('4', 'Dhulipala và cs.', 'Step-Aligned Script Generation … for Web Automation Testing (TESSARA)', '2610.25601'),
    ('5', 'Qi và cs.', 'Benchmarking LLM Agents for Behaviorally Adequate Test Generation …', '2610.36584'),
    ('6', 'Konstantinou và cs.', 'Do LLMs generate test oracles … the actual or the expected program behaviour? (v1)', '2410.21136v1'),
    ('7', 'Alonso và cs.', 'SATORI: Static Test Oracle Generation for REST APIs', '2508.16318'),
    ('8', 'Khan và cs.', 'Multi-Agent LLM-based Metamorphic Testing for REST APIs', '2605.28321'),
    ('9', 'Kogler và cs.', 'RESTestBench: A Benchmark … LLM-Generated REST API Test Cases …', '2604.25862'),
    ('10', 'Baltes và cs.', 'Guidelines for Empirical Studies … involving Large Language Models', '2508.15503'),
]
table(s, 0.45, 1.4, [0.65, 2.35, 7.85, 1.6], [["[ ]", "Tác giả", "Tên bài", "arXiv"]] + [
    [f"[{n}]", who, title, arx] for n, who, title, arx in refs
], row_h=[0.4] + [0.45] * 10, size=16)
text(s, 0.6, 6.4, 12.15, 0.65, [
    "Đối tượng đo: github.com/go-vikunja/vikunja · vikunja.io/docs · vikunja.io/help · dl.gitea.com/gitea",
    "docs.gitea.com/1.27 · github.com/inventree/InvenTree · docs.inventree.org/en/1.7.x",
], size=16, color=SLATE)

# ---------------------------------------------------------------- hoàn tất
assert len(prs.slides) == len(ORDER)
# liên kết tên tệp trong bảng tham khảo tới trang arXiv
ref_table = [sh for sh in prs.slides[NUM["b_refs"] - 1].shapes if sh.has_table][0].table
for i, (_, _, _, arx) in enumerate(refs, start=1):
    ref_table.cell(i, 3).text_frame.paragraphs[0].runs[0].hyperlink.address = "https://arxiv.org/abs/" + arx

for slide in prs.slides:
    for el in slide._element.iter(qn("a:rPr")):
        el.set("lang", "vi-VN")

cp = prs.core_properties
cp.title = "Sinh test API và test giao diện từ đặc tả bằng Claude Code (đề tài C2)"
cp.author = cp.last_modified_by = ""
cp.subject = cp.keywords = cp.comments = cp.category = ""
cp.revision = 1
import datetime as _dt  # noqa: E402

cp.created = cp.modified = _dt.datetime(2026, 12, 6)


# chữ trên slide không được dưới 16 pt
def _min_font():
    low = []
    for n, slide in enumerate(prs.slides, 1):
        for el in slide._element.iter(qn("a:rPr"), qn("a:defRPr")):
            sz = el.get("sz")
            if sz and int(sz) < 1600:
                low.append((n, int(sz) / 100))
        for sh in slide.shapes:
            if sh.has_chart:
                for el in sh.chart._chartSpace.iter(qn("a:rPr"), qn("a:defRPr")):
                    sz = el.get("sz")
                    if sz and int(sz) < 1600:
                        low.append((n, int(sz) / 100))
    return low


# không hình nào ra ngoài trang
def _outside():
    bad = []
    for n, slide in enumerate(prs.slides, 1):
        for sh in slide.shapes:
            if sh.left is None:
                continue
            if sh.left < 0 or sh.top < 0 or sh.left + sh.width > prs.slide_width + 10 or sh.top + sh.height > prs.slide_height + 10:
                bad.append((n, sh.name))
    return bad


assert not _min_font(), _min_font()
assert not _outside(), _outside()
# bỏ ảnh thu nhỏ có sẵn trong mẫu mặc định của python-pptx
pkg_rels = prs.part.package._rels
for rid in [r for r, rel in pkg_rels.items() if rel.reltype.endswith("/thumbnail")]:
    pkg_rels.pop(rid)
prs.save(OUT)
print(f"Đã ghi {OUT} ({len(prs.slides)} slide)")
