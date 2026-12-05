# -*- coding: utf-8 -*-
"""Sinh docs/report/slide-C2.pptx từ docs/report/so-lieu.json và nội dung báo cáo.

Chạy từ gốc kho:  python docs/report/tao-slide.py
Thư viện: python-pptx trong docs/report/.pylib (không cần cài thêm).
Biểu đồ là biểu đồ gốc của PowerPoint; số trong biểu đồ đọc từ so-lieu.json.
"""
import json
import re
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
from pptx.enum.dml import MSO_THEME_COLOR as TC  # noqa: E402
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE  # noqa: E402
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN  # noqa: E402
from pptx.opc.constants import RELATIONSHIP_TYPE as RT  # noqa: E402
from pptx.oxml.ns import qn  # noqa: E402
from pptx.util import Emu, Inches, Pt  # noqa: E402

OUT = HERE / "slide-C2.pptx"
DATA = json.loads((HERE / "so-lieu.json").read_text(encoding="utf-8"))
SPEC_002 = ROOT / "bench/vikunja/ket-qua/qckit-002/test-goc/api/task-done-repeat.spec.ts"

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

FONT_CODE = "Consolas"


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
        for text, opt in runs:
            r = p.add_run()
            r.text = text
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
            from pptx.enum.dml import MSO_LINE
            s.line.dash_style = MSO_LINE.DASH
    s.shadow.inherit = False
    tf = s.text_frame
    set_margins(tf, pad, pad, 0.05, 0.05)
    tf.vertical_anchor = anchor
    if paras is not None:
        fill_tf(tf, paras, **kw)
    return s


def arrow(slide, x1, y1, x2, y2, color=SLATE, width=2.0):
    c = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    set_color(c.line.color, color)
    c.line.width = Pt(width)
    ln = c.line._get_or_add_ln()
    end = etree.SubElement(ln, qn("a:tailEnd"))
    end.set("type", "triangle")
    end.set("w", "med")
    end.set("len", "med")
    return c


def slide_number(slide):
    tb = slide.shapes.add_textbox(Inches(12.35), Inches(7.02), Inches(0.65), Inches(0.32))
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


def new_slide(title, note, backup=False):
    slide = prs.slides.add_slide(prs.slide_layouts[5])  # Title Only
    t = slide.shapes.title
    t.left, t.top, t.width, t.height = Inches(0.55), Inches(0.28), Inches(12.25), Inches(1.0)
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
        text(slide, 0.55, 7.02, 3.0, 0.32, "Slide dự phòng", size=16, color=SLATE)
    slide_number(slide)
    notes(slide, note)
    return slide


def table(slide, x, y, widths, rows, row_h=0.45, size=16, header_fill=NAVY, fills=None,
          aligns=None, bold_first_col=False):
    """rows[0] là tiêu đề cột. Ô là chuỗi hoặc danh sách run."""
    n_r, n_c = len(rows), len(widths)
    heights = row_h if isinstance(row_h, list) else [row_h] * n_r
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
          vmax=1.1, unit=0.25, fmt="0%", gap=70, overlap=-8, reverse=False):
    """series: danh sách (tên, [(tử, mẫu)], màu). percent: giá trị = tử/mẫu; count: giá trị = tử."""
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
    ch.has_legend = True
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
            tf.text = f"{a}/{b}"
            style_run(tf.paragraphs[0].runs[0], 16, INK)
    return ch


def pair(v):
    return (v[0], v[1])


def frac(v):
    return f"{v[0]}/{v[1]}"


# ---------------------------------------------------------------- số liệu
R = DATA["runs"]
Q1, Q2, B0 = R["qckit-001"], R["qckit-002"], R["b0-001"]
PLAN = DATA["plan"]
DEF = DATA["defects_delegated_claude"]
RQ6 = DATA["rq6_delegated_claude"]


def exe(run, when, layer="all"):
    return pair(run[when][layer]["executable"])


def rq6_ok(keys, scope):
    a = sum(RQ6[k][scope]["correct"] for k in keys)
    n = sum(sum(RQ6[k][scope].values()) for k in keys)
    return (a, n)


def rq6_wrong(keys, scope):
    a = sum(RQ6[k][scope]["contradict"] for k in keys)
    n = sum(RQ6[k][scope]["correct"] + RQ6[k][scope]["contradict"] for k in keys)
    return (a, n)


S1 = Q1["score_2_8_0"]["scoreId"]
cand1 = Q1["score_2_8_0"]["original"]["all"]["candidate"]
cand2 = Q2["score_2_8_0"]["original"]["all"]["candidate"]
confirmed_qc = DEF["qckit-001"]["confirmed"] + DEF["qckit-002"]["confirmed"]
BOTH = ["qckit-001", "qckit-002"]
ok_all, ok_run = rq6_ok(BOTH, "all"), rq6_ok(BOTH, "runnable")

# Các câu chữ trên slide có nêu số: dừng nếu số liệu đổi để người sửa lại câu chữ.
assert (cand1, cand2, confirmed_qc) == (0, 2, 1)
assert (ok_all, ok_run) == ((20, 20), (19, 20))
assert (Q1["changedBodies"], Q2["changedBodies"], Q1["repairRounds"], Q2["repairRounds"]) == (1, 2, 1, 1)
for run in (Q1, Q2):
    e = exe(run, "after")
    assert e[0] == e[1]
    assert exe(run, "before", "api")[0] == exe(run, "before", "api")[1]

apply_theme()

# ================================================================ 1. Bìa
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
text(s, 0.9, 3.45, 11.5, 0.5, "Thiết kế QC Kit và cách đo trên Vikunja  ·  Báo cáo đề tài C2",
     size=22, color=(TC.ACCENT_1, 0.7))
text(s, 0.9, 5.0, 7.5, 1.7, [
    "Người thực hiện: [ĐIỀN: họ tên, mã học viên]",
    "Lớp, môn học: [ĐIỀN: lớp, môn]",
    "Giảng viên: [ĐIỀN: họ tên giảng viên]",
], size=20, space_after=8)
text(s, 8.9, 5.0, 3.55, 0.4, "Ngày nộp: 2026-12-06", size=20, align=PP_ALIGN.RIGHT)
slide_number(s)
notes(s, "Khoảng 15 giây. Giới thiệu đề tài C2: sinh test API và test giao diện từ đặc tả; công cụ tự xây là QC Kit, "
         "đo trên ứng dụng mã nguồn mở Vikunja. Nói ngay: nhiều bước quyết định trong lần đo này do Claude làm theo uỷ quyền, "
         "sẽ nêu rõ từng chỗ.")

# ================================================================ 2. Nội dung
s = new_slide("Nội dung: từ đề bài đến số đo và giới hạn của chúng",
              "Khoảng 15 giây. Đi nhanh qua sáu phần; phần chính là thiết kế công cụ, cách đo và kết quả.")
items = [("Bài toán và câu hỏi nghiên cứu", "đề bài C2, RQ1–RQ6"),
         ("Công trình liên quan", "vì sao test pass chưa đủ"),
         ("Công cụ QC Kit", "Claude, engine, người; chống rò đáp án"),
         ("Cách đo", "đối tượng, quy trình một phiên, độ đo"),
         ("Kết quả", "khả năng chạy, lỗi, so đối chứng, độ khớp đặc tả"),
         ("Hạn chế, kết luận, hướng tiếp", "đọc số đến mức nào")]
for i, (head, sub) in enumerate(items):
    y = 1.6 + i * 0.85
    box(s, 0.9, y, 0.62, 0.62, str(i + 1), fill=BLUE_DARK, shape=MSO_SHAPE.OVAL, pad=0, size=20,
        color=WHITE, bold=True, align=PP_ALIGN.CENTER)
    text(s, 1.8, y, 5.2, 0.62, head, anchor=MSO_ANCHOR.MIDDLE, size=22, bold=True)
    text(s, 7.1, y, 5.4, 0.62, sub, anchor=MSO_ANCHOR.MIDDLE, size=18, color=SLATE)

# ================================================================ 3. Bài toán
s = new_slide("Test chạy được hay pass chưa chắc đã kiểm đúng đặc tả",
              "Khoảng 35 giây. Đọc nguyên văn đề bài. Nhấn mạnh hai số đề bài yêu cầu, rồi nói cái khó: mô hình có thể bịa kỳ vọng, "
              "hoặc viết kỳ vọng theo hành vi hiện tại khiến lỗi sẵn có được coi là đúng. Vì vậy thêm RQ6 về độ khớp đặc tả.")
box(s, 0.6, 1.55, 12.15, 1.45, [
    [("Đề bài C2", {"bold": True, "color": BLUE_DARK, "size": 18})],
    "“Sinh test API và test giao diện từ đặc tả. Sinh test từ đặc tả OpenAPI hoặc kịch bản người dùng (Playwright); "
    "đo tỉ lệ chạy được và số lỗi phát hiện.”",
], fill=BLUE_TINT, size=20, pad=0.25)
cols = [("Đầu vào", ["Đặc tả OpenAPI (mô tả các endpoint của API)", "Tài liệu nghiệp vụ", "Kịch bản người dùng"], PANEL, NAVY),
        ("Phải trả lời", ["Test sinh ra có chạy được không?", "Phát hiện được bao nhiêu lỗi?"], PANEL, NAVY),
        ("Cái khó", ["Mô hình có thể bịa kỳ vọng", "Hoặc viết kỳ vọng theo hành vi hiện tại: lỗi sẵn có được coi là đúng"],
         AMBER_TINT, AMBER)]
for i, (head, body, fill, hc) in enumerate(cols):
    x = 0.6 + i * 4.13
    box(s, x, 3.3, 3.9, 3.35, fill=fill)
    text(s, x + 0.25, 3.5, 3.45, 0.4, head, size=22, bold=True, color=hc)
    text(s, x + 0.25, 4.15, 3.45, 2.4, body, size=19, bullet=True, space_after=10)

# ================================================================ 4. Câu hỏi nghiên cứu
s = new_slide("Đề bài hỏi hai số; đề tài hỏi thêm so sánh, vòng sửa, độ khớp đặc tả",
              "Khoảng 40 giây. RQ1, RQ2 là hai số đề bài yêu cầu. RQ5 không thực hiện. Thiết kế ban đầu là 3 hạng mục, "
              "2 cấu hình, 3 lần lặp (khoảng 18 phiên); do hạn nộp và hạn mức gói Claude Pro nên không lặp, không kiểm H1 "
              "(dùng plugin phát hiện nhiều lỗi hơn) và H2 (vòng sửa tăng tỉ lệ chạy được mà ít mất khả năng bắt lỗi), "
              "không có người chấm, cách chấm chưa chốt qua pilot riêng. PBI 003 không thực hiện.")
no = {(5, 0): AMBER_TINT, (5, 1): AMBER_TINT, (5, 2): AMBER_TINT}
table(s, 0.6, 1.5, [0.9, 6.6, 4.65], [
    ["Mã", "Câu hỏi", "Trạng thái trong lần đo này"],
    ["RQ1", "Test API và giao diện sinh bằng QC Kit có tỉ lệ chạy được bao nhiêu?", "Đo, mỗi hạng mục một phiên"],
    ["RQ2", "Các bộ test đó phát hiện bao nhiêu lỗi?", "Đo; nghi lỗi do phiên Claude quyết theo uỷ quyền"],
    ["RQ3", "So với Claude Code không dùng plugin, cùng đầu vào, hai số trên đổi thế nào?", "Một phiên đối chứng (B0), chỉ PBI 001"],
    ["RQ4", "Vòng sửa test tăng tỉ lệ chạy được bao nhiêu, đổi lại điều gì?", "Mô tả từ chính các phiên đã chạy"],
    ["RQ5", "Phần API: QC Kit bắt được gì khác Schemathesis (không dùng mô hình ngôn ngữ)?", [("Không thực hiện", {"bold": True})]],
    ["RQ6", "Test sinh ra khớp đặc tả đến mức nào?", "Mẫu nhỏ, phiên Claude chấm; không có người chấm"],
], row_h=[0.45] + [0.64] * 6, size=17, fills=no, bold_first_col=True)
box(s, 0.6, 6.05, 12.15, 0.75,
    "Mỗi hạng mục chỉ một phiên, không lặp, không kiểm giả thuyết H1, H2: mọi kết quả chỉ mang tính mô tả",
    fill=AMBER_TINT, size=19, bold=True, align=PP_ALIGN.CENTER)

# ================================================================ 5. Công trình liên quan
s = new_slide("Nghiên cứu trước gợi ý phải xét cả chất lượng của phép kiểm",
              "Khoảng 35 giây. Chỉ nói hai ý: test do mô hình viết có thể pass mà kiểm yếu; kỳ vọng có thể chạy theo mã. "
              "[3] là phân tích tĩnh, không chạy test, không xét kỳ vọng đúng sai. Số của [5] là cấu hình có tỉ lệ pass cao nhất của họ. "
              "Chỉ [3] được đọc toàn văn (bản HTML, không xem hình, do một phiên Claude đọc). Không bài nào đã kiểm đo đúng trường hợp của đề tài.")
table(s, 0.6, 1.5, [2.75, 9.4], [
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
text(s, 0.6, 6.5, 12.15, 0.4,
     "Chỉ [3] được đọc toàn văn, các bài khác đọc một phần hoặc tóm tắt; đây không phải tổng quan hệ thống",
     size=16, color=SLATE)

# ================================================================ 6. Kiến trúc
s = new_slide("Claude viết test, engine tính số, người quyết định (theo thiết kế)",
              "Khoảng 60 giây. Đi theo mũi tên: phân tích, người duyệt plan, sinh test, engine đóng băng rồi chạy, sửa lỗi script có giới hạn, "
              "báo cáo. Engine viết bằng Node, không gọi mô hình. Ba agent phụ chỉ đọc: phân tích PBI, phản biện plan (tối đa một vòng sửa), "
              "đánh giá kết quả chạy. Nói rõ ô vàng: lần đo này khác thiết kế. Claude còn hỗ trợ viết plugin và engine, soạn wiki và kịch bản, tra tài liệu, phản biện thiết kế, viết bản nháp báo cáo và slide này.")
lanes = [("Người", "theo thiết kế", 1.5, 0.95, AMBER_TINT, AMBER),
         ("Claude", "Claude Code + plugin", 2.75, 1.25, BLUE_TINT, BLUE_DARK),
         ("Engine", "Node, không gọi mô hình", 4.3, 1.25, SLATE_TINT, SLATE)]
for name, sub, y, h, fill, hc in lanes:
    box(s, 0.45, y, 12.55, h, fill=fill)
    text(s, 0.6, y, 1.6, h, [[(name, {"bold": True, "size": 20, "color": hc})], [(sub, {"size": 16})]],
         anchor=MSO_ANCHOR.MIDDLE)
CX = [2.3 + i * 2.16 for i in range(5)]
BW = 1.98


def node(col, y, h, head, sub, line):
    box(s, CX[col], y, BW, h, [[(head, {"bold": True})], sub], fill=WHITE, line=line,
        shape=MSO_SHAPE.ROUNDED_RECTANGLE, pad=0.04, size=16, align=PP_ALIGN.CENTER)


node(1, 1.6, 0.75, "Duyệt plan", "Claude không tự đặt", AMBER)
node(4, 1.6, 0.75, "Quyết nghi lỗi", "xác nhận hoặc bác", AMBER)
node(0, 2.86, 1.03, "/qc:analyze", "đề xuất ca test, nguồn kỳ vọng", BLUE_DARK)
node(2, 2.86, 1.03, "/qc:generate", "viết test Playwright", BLUE_DARK)
node(3, 2.86, 1.03, "/qc:run-test", "sửa lỗi script, tối đa 2 vòng", BLUE_DARK)
node(4, 2.86, 1.03, "/qc:update-result", "báo cáo theo từng AC", BLUE_DARK)
node(0, 4.41, 1.03, "doctor", "app sạch, dữ liệu mẫu", SLATE)
node(2, 4.41, 1.03, "guard", "cấm thủ thuật làm test xanh giả", SLATE)
node(3, 4.41, 1.03, "freeze, run", "đóng băng, chạy, phân loại", SLATE)
node(4, 4.41, 1.03, "report, score", "tính số; chấm bản khác", SLATE)
arrow(s, CX[0] + BW / 2, 2.86, CX[1], 1.98)
arrow(s, CX[1] + BW, 1.98, CX[2] + BW / 2, 2.86)
arrow(s, CX[2] + BW, 3.38, CX[3], 3.38)
arrow(s, CX[3] + BW, 3.38, CX[4], 3.38)
arrow(s, CX[0] + BW / 2, 4.41, CX[0] + BW / 2, 3.89)
arrow(s, CX[2] + BW / 2, 3.89, CX[2] + BW / 2, 4.41)
arrow(s, CX[3] + BW / 2, 3.89, CX[3] + BW / 2, 4.41)
arrow(s, CX[4] + BW / 2, 4.41, CX[4] + BW / 2, 3.89)
arrow(s, CX[4] + BW / 2, 2.86, CX[4] + BW / 2, 2.35)
box(s, 0.45, 5.75, 12.55, 1.12, [
    [("Lần đo này khác thiết kế: ", {"bold": True, "color": AMBER}),
     ("người thực hiện tự duyệt PBI, kịch bản và plan PBI 001.", {})],
    [("Duyệt plan PBI 002, quyết nghi lỗi và chấm RQ6 do các phiên Claude làm theo uỷ quyền, không phải người.", {"bold": True})],
], fill=WHITE, line=AMBER, size=18, pad=0.2)

# ================================================================ 7. Chống chép hành vi, rò đáp án
s = new_slide("Kỳ vọng chỉ lấy từ nguồn viết; đáp án để ngoài phiên sinh test",
              "Khoảng 50 giây. Ba nhãn của wiki: chỉ mục Tài liệu (có mã quy tắc, URL, câu trích) được làm kỳ vọng. "
              "Mỗi assertion nghiệp vụ phải có chú thích // spec. Nói thật mức bảo đảm: có chỗ chỉ là quy tắc trong chỉ dẫn. "
              "Kẽ hở: phép kiểm yếu vẫn được tính; test lỗi định vị hoặc lỗi script có thể được viết lại thành phép kiểm khác rồi pass "
              "(có bảng cảnh báo, người phải đọc).")
chips = [("Tài liệu", "được làm kỳ vọng: mã quy tắc, URL, câu trích", BLUE_TINT, BLUE_DARK),
         ("Quan sát (app 2.7.0)", "chỉ để thao tác, định vị, chuẩn bị dữ liệu", SLATE_TINT, SLATE),
         ("Chưa rõ", "không làm kỳ vọng; chuyển thành câu hỏi", AMBER_TINT, AMBER)]
for i, (head, sub, fill, hc) in enumerate(chips):
    box(s, 0.6 + i * 4.13, 1.45, 3.9, 0.98, [[("Wiki · " + head, {"bold": True, "color": hc, "size": 18})], sub],
        fill=fill, size=16, align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.TOP)
    set_margins(s.shapes[-1].text_frame, 0.12, 0.12, 0.12, 0.05)
table(s, 0.6, 2.65, [3.0, 6.35, 2.8], [
    ["Nguy cơ", "Biện pháp", "Mức bảo đảm"],
    ["Kỳ vọng chép theo hành vi app", "Kỳ vọng chỉ từ PBI, OpenAPI, quy tắc nhãn Tài liệu", "Chỉ dẫn, không cưỡng chế hết"],
    ["Sửa test cho xanh", "Phép kiểm fail là kết quả; test đã pass hoặc fail do phép kiểm ở lần chạy đầy đủ đầu (không chập chờn) mà đổi thân thì bị loại", "Engine, còn kẽ hở"],
    ["Mất test khó khỏi mẫu số", "Mẫu số lấy từ bản đóng băng; đóng băng nhiều lần bị cảnh báo", "Engine"],
    ["Biết trước lỗi đã sửa", "Viết wiki: cấm đọc changelog, issue, commit, mã nguồn, test có sẵn, phiên bản khác", "Quy tắc"],
    ["Phiên sinh test thấy đáp án", "Thư mục tách ngoài kho mã: chỉ có file chạy 2.7.0, không có mã nguồn app; chấm 2.8.0 ngoài phiên", "Không phải sandbox; phải kiểm nhật ký"],
], row_h=[0.45, 0.68, 0.76, 0.68, 0.68, 0.68], size=16, bold_first_col=True)

# ================================================================ 8. Thiết kế thực nghiệm
s = new_slide("Một ứng dụng, mỗi hạng mục một phiên: số đo chỉ để mô tả",
              "Khoảng 50 giây. Vikunja 2.7.0 là bản đo, 2.8.0 để tìm ứng viên lỗi; API v2, đặc tả OpenAPI 3.1 do chính bản 2.7.0 cung cấp, "
              "138 đường dẫn, 204 thao tác. Mô hình claude-sonnet-5-5, Claude Code 2.1.334, effort high, ngày 2026-12-05. "
              "B0 là Claude Code không plugin, cùng engine, OpenAPI, wiki, PBI. Chạy được không có nghĩa là kiểm đúng.")
steps = ["Phân tích", "Duyệt plan", "Sinh test", "Đóng băng, chạy 2.7.0", "Sửa tối đa 2 vòng", "Chấm 2.8.0, 3 lượt", "Đọc từng ca"]
for i, label in enumerate(steps):
    x = 0.6 + i * 1.755
    box(s, x, 1.45, 1.74, 0.78, label, fill=BLUE_DARK if i < 5 else SLATE,
        shape=MSO_SHAPE.PENTAGON if i == 0 else MSO_SHAPE.CHEVRON, pad=0.0, size=16, color=WHITE, align=PP_ALIGN.CENTER)
    tf = s.shapes[-1].text_frame
    set_margins(tf, 0.0 if i else 0.04, 0.0, 0.0, 0.0)
    s.shapes[-1].adjustments[0] = 0.25
text(s, 0.6, 2.55, 5.4, 0.4, "Đối tượng: Vikunja (quản lý công việc)", size=20, bold=True, color=NAVY)
table(s, 0.6, 3.05, [1.15, 2.95, 1.3], [
    ["PBI", "Nội dung", "Số AC"],
    ["001", "Vòng đời dự án và phân quyền", "12"],
    ["002", "Công việc: tạo, sửa, hoàn thành, ngày, lặp, xóa", "11"],
    ["003", "Nhãn, lọc, tìm: không thực hiện", "11"],
], row_h=[0.45, 0.65, 0.65, 0.65], size=16, bold_first_col=True,
    fills={(3, 0): AMBER_TINT, (3, 1): AMBER_TINT, (3, 2): AMBER_TINT})
text(s, 0.6, 5.65, 5.4, 1.2, [
    "Bản đo 2.7.0, bản đối chiếu 2.8.0; API v2",
    "Đối chứng B0: không plugin, một phiên, chỉ PBI 001",
], size=17, bullet=True, space_after=4)
text(s, 6.45, 2.55, 6.3, 0.4, "Độ đo", size=20, bold=True, color=NAVY)
metrics = [("Tỉ lệ chạy được", "(pass + fail do phép kiểm) / N; N = số test trong bản đóng băng"),
           ("Ứng viên lỗi (a)", "Fail ổn định ở 2.7.0, pass ổn định ở 2.8.0; chưa phải lỗi"),
           ("Lỗi đã xác nhận", "Đối chiếu tài liệu, quyết app sai (thiết kế: người; lần này: Claude)"),
           ("Được kiểm đúng (RQ6)", "Đúng / (Đúng + Sai + Mâu thuẫn + Chưa kiểm), trên mẫu quy tắc")]
for i, (head, body) in enumerate(metrics):
    box(s, 6.45, 3.05 + i * 0.96, 6.3, 0.86, [[(head, {"bold": True, "color": BLUE_DARK, "size": 17})], body],
        fill=PANEL, size=16, pad=0.15)

# ================================================================ 9. RQ1 / RQ4
s = new_slide("Chạy được: trước sửa chỉ hụt ở giao diện, sau một vòng sửa đạt đủ",
              "Khoảng 55 giây. Đọc hai số gộp. Ba test không chạy được lần đầu: 001-ui-07 (lỗi khung chạy ERR_ABORTED, chập chờn; thêm hai lệnh chờ, "
              "nguyên nhân là suy đoán, lần sau đạt chưa chứng minh được), 002-ui-02 và ui-04 (lỗi định vị; đổi hai dòng locator). "
              "Mức tăng quá nhỏ để nói về giá trị của vòng sửa. Test chập chờn 002-api-28 do bước chuẩn bị trả 500, không sửa. "
              "PBI 002: plan 45 ca, sinh 43; thiếu 002-ui-05 và ui-06 nên AC4 không còn test giao diện.")
layers = [("001 API", Q1, "api"), ("001 giao diện", Q1, "ui"), ("002 API", Q2, "api"), ("002 giao diện", Q2, "ui")]
chart(s, 0.45, 1.4, 8.45, 4.75, [l[0] for l in layers], [
    ("Chạy được, trước sửa", [exe(r, "before", k) for _, r, k in layers], BLUE_LIGHT),
    ("Chạy được, sau sửa", [exe(r, "after", k) for _, r, k in layers], BLUE_DARK),
], gap=55)
for i, (name, run) in enumerate((("PBI 001", Q1), ("PBI 002", Q2))):
    y = 1.5 + i * 1.5
    box(s, 9.2, y, 3.55, 1.35, [
        [(name + ", gộp hai lớp", {"size": 17, "color": SLATE})],
        [(f"{frac(exe(run, 'before'))} → {frac(exe(run, 'after'))}", {"size": 28, "bold": True, "color": BLUE_DARK})],
        [(f"pass {frac(pair(run['before']['all']['pass']))} → {frac(pair(run['after']['all']['pass']))}", {"size": 17})],
    ], fill=PANEL, align=PP_ALIGN.CENTER)
text(s, 9.2, 4.6, 3.55, 1.6, [
    "Mỗi PBI 1 vòng sửa",
    f"Đổi thân {Q1['changedBodies']} và {Q2['changedBodies']} test; giữ lại đủ",
    "Chỉ đổi cách chờ, locator; không đổi phép kiểm",
], size=17, bullet=True, space_after=6)
box(s, 0.6, 6.28, 12.15, 0.66, [
    [("Chạy được không có nghĩa là kiểm đúng. ", {"bold": True}),
     (f"PBI 002: plan {PLAN['002']['cases']} ca, sinh {PLAN['002']['generated']}; 2 ca giao diện không sinh được, nằm ngoài N", {})],
], fill=AMBER_TINT, size=17, align=PP_ALIGN.CENTER)

# ================================================================ 10. RQ2
s = new_slide(f"So 2.7.0 với 2.8.0: {cand1} và {cand2} ứng viên lỗi, chưa ứng viên nào được xác nhận",
              "Khoảng 60 giây. Biểu đồ là bộ gốc (đóng băng). Bộ sau sửa chấm riêng, số ứng viên không đổi. "
              "Pass cũ, fail mới: PBI 001 đều là thao tác xóa; PBI 002 là api-31 (mã lỗi sau khi xóa) và api-13 (hex_color 7 ký tự bị 422). "
              "Giải thích bằng thùng rác hay việc 2.8.0 siết kiểm tra là diễn giải của Claude, engine chỉ so loại kết quả. "
              "Không chạy được ở PBI 002: ui-02, ui-04 (bộ gốc, locator hỏng) và ui-12 (2.8.0 bỏ hộp xác nhận xóa).")
groups = [("(a) Ứng viên lỗi", "candidate"), ("(c) Fail cả hai", "failBoth"), ("Pass cả hai", "passBoth"),
          ("Pass cũ, fail mới", "passBaseFailVariant"), ("Chập chờn", "flaky"), ("Không chạy được", "notRunnable")]
o1, o2 = Q1["score_2_8_0"]["original"]["all"], Q2["score_2_8_0"]["original"]["all"]
text(s, 0.6, 1.4, 7.7, 0.35, "Số test theo nhóm, bộ gốc (đóng băng)", size=17, color=SLATE)
chart(s, 0.45, 1.72, 7.95, 4.45, [g[0] for g in groups], [
    ("PBI 001", [(o1[k], o1["declared"]) for _, k in groups], GREEN),
    ("PBI 002", [(o2[k], o2["declared"]) for _, k in groups], VIOLET),
], kind=XL_CHART_TYPE.BAR_CLUSTERED, vmax=55, unit=10, fmt="0", gap=45, overlap=0, reverse=True)
text(s, 8.75, 1.45, 4.0, 0.9, [[("Nghi lỗi, kiểm lại trên 2.7.0", {"bold": True, "size": 19, "color": NAVY})],
                               [("Claude quyết theo uỷ quyền, không phải người", {"size": 16, "color": AMBER, "bold": True})]])
table(s, 8.75, 2.45, [2.0, 1.0, 1.0], [
    ["Quyết định", "001", "002"],
    ["Xác nhận", str(DEF["qckit-001"]["confirmed"]), str(DEF["qckit-002"]["confirmed"])],
    ["Bác", str(DEF["qckit-001"]["rejected"]), str(DEF["qckit-002"]["rejected"])],
    ["Chưa xác định", str(DEF["qckit-001"]["undecided"]), str(DEF["qckit-002"]["undecided"])],
], row_h=0.46, size=17, aligns=[PP_ALIGN.LEFT, PP_ALIGN.CENTER, PP_ALIGN.CENTER],
    fills={(1, 0): BLUE_TINT, (1, 1): BLUE_TINT, (1, 2): BLUE_TINT})
text(s, 8.75, 4.55, 4.0, 1.65, [
    "Lỗi xác nhận duy nhất nằm ở nhóm (c), không phải ứng viên (a)",
    f"Bộ sau sửa: (a) vẫn là {Q1['score_2_8_0']['final']['all']['candidate']} và {Q2['score_2_8_0']['final']['all']['candidate']}",
], size=17, bullet=True, space_after=8)
box(s, 0.6, 6.28, 12.15, 0.66,
    "Engine chỉ so loại kết quả, không so nguyên nhân: phải đọc từng ca; pass cũ, fail mới cho thấy 2.8.0 đổi hành vi",
    fill=PANEL, size=17, align=PP_ALIGN.CENTER)

# ================================================================ 11. Lỗi được xác nhận
code_lines = SPEC_002.read_text(encoding="utf-8").splitlines()
start = next(i for i, l in enumerate(code_lines) if l.startswith("test('002-api-16"))
first = next(i for i in range(start, len(code_lines)) if "const create = await owner.post" in code_lines[i])
last = next(i for i in range(first, len(code_lines)) if code_lines[i].startswith("});"))
snippet = code_lines[first:last]
assert len(snippet) == 8 and "not.toBe" in snippet[-1]
s = new_slide("Lỗi được xác nhận: tạo task đã xong, ngày hoàn thành client gửi bị lưu",
              "Khoảng 60 giây. Mã 002-D3, test 002-api-16. Tiêu đề ca hẹp hơn chỗ fail: phần chỉ gửi done_at bằng PATCH đạt, "
              "phần fail là tạo task kèm done true và done_at. Lặp lại với một giá trị năm 1999 cũng lưu nguyên. "
              "Đặc tả v1 của 2.7.0 cũng nói trường này do hệ thống quản lý. Lý lẽ ngược mạnh nhất: đường tạo có thể cố ý giữ giá trị để nhập dữ liệu; "
              "2.8.0 vẫn fail nên không có dấu hiệu phía phát triển coi là lỗi. Quyết định do Claude đưa ra, chưa có người kiểm.")
box(s, 0.6, 1.45, 5.95, 1.6, [
    [("Mong đợi · đặc tả 2.7.0, trường done_at", {"bold": True, "color": BLUE_DARK})],
    "“Set by the server; ignored on write.”",
    "readOnly: true → giá trị client gửi bị bỏ qua",
], fill=BLUE_TINT, size=18, pad=0.2)
box(s, 6.8, 1.45, 5.95, 1.6, [
    [("Thực tế · Vikunja 2.7.0 (API v2 và v1)", {"bold": True, "color": AMBER})],
    "POST tạo task: done = true, done_at = năm 2000",
    "→ 201; đọc lại đúng giá trị năm 2000",
], fill=AMBER_TINT, size=18, pad=0.2)
text(s, 0.6, 3.2, 12.15, 0.35, "Trích nguyên văn test 002-api-16, bộ đóng băng gốc (phần tạo task)", size=16, color=SLATE)
box(s, 0.6, 3.58, 12.15, 2.3, snippet, fill=PANEL, anchor=MSO_ANCHOR.MIDDLE, pad=0.15, size=16, font=FONT_CODE)
foot = [("Claude quyết theo uỷ quyền", "không phải người"),
        ("Fail ở cả 2.7.0 và 2.8.0", "so hai phiên bản không bắt được"),
        ("Lý lẽ ngược mạnh nhất", "đường tạo có thể cố ý giữ để nhập dữ liệu")]
for i, (head, body) in enumerate(foot):
    box(s, 0.6 + i * 4.13, 6.05, 3.9, 0.85, [[(head, {"bold": True})], body], fill=WHITE, line=AMBER, size=16,
        align=PP_ALIGN.CENTER)

# ================================================================ 12. RQ3
s = new_slide("Mỗi bên một phiên: không đo được lợi thế của QC Kit so với B0",
              "Khoảng 60 giây. B0 chạy được 81/81 và làm lộ cùng 5 hành vi fail; 5 nghi lỗi ứng một-một với 001-D1 đến D5, "
              "quyết định áp từ phiên kiểm của QC Kit, không kiểm riêng. Số test khác nhau nên tỉ lệ không so trực tiếp được; "
              "số liệu không cho phép kết luận cấu hình nào tốt hơn. Chênh 10/10 và 9/10 không có ý nghĩa. "
              "Plan có người duyệt và truy vết nguồn là đặc điểm thiết kế, không phải kết quả đo. "
              "Phiên chạy B0 bị ngắt vì hạn mức rồi nối lại.")
cats = ["Chạy được, trước sửa", "Chạy được, sau sửa", "Pass, sau sửa", "Quy tắc mẫu kiểm đúng"]


def rq3(run, key):
    return [exe(run, "before"), exe(run, "after"), pair(run["after"]["all"]["pass"]), rq6_ok([key], "all")]


chart(s, 0.45, 1.4, 8.0, 4.15, cats, [
    ("QC Kit", rq3(Q1, "qckit-001"), BLUE),
    ("B0 (không plugin)", rq3(B0, "b0-001"), ORANGE),
], gap=55, overlap=-12)
f1, fb = Q1["score_2_8_0"]["final"]["all"], B0["score_2_8_0"]["final"]["all"]
d1, db = DEF["qckit-001"], DEF["b0-001"]
table(s, 8.75, 1.55, [2.2, 0.9, 0.9], [
    ["PBI 001", "QC Kit", "B0"],
    ["Test khai báo N", str(Q1["after"]["all"]["totals"]["declared"]), str(B0["after"]["all"]["totals"]["declared"])],
    ["Vòng sửa", str(Q1["repairRounds"]), str(B0["repairRounds"])],
    ["Ứng viên (a)", str(f1["candidate"]), str(fb["candidate"])],
    ["Fail cả hai (c)", str(f1["failBoth"]), str(fb["failBoth"])],
    ["Nghi lỗi", str(d1["records"]), str(db["records"])],
    ["Lỗi xác nhận", str(d1["confirmed"]), str(db["confirmed"])],
    ["Bác / chờ xem", f"{d1['rejected']} / {d1['undecided']}", f"{db['rejected']} / {db['undecided']}"],
], row_h=0.48, size=16, aligns=[PP_ALIGN.LEFT, PP_ALIGN.CENTER, PP_ALIGN.CENTER])
box(s, 0.6, 5.7, 12.15, 1.2, fill=AMBER_TINT)
text(s, 0.8, 5.8, 5.85, 1.0, [
    [("Prompt B0 được viết sau khi đã thấy kết quả QC Kit", {"bold": True})],
    "Số test khác nhau: tỉ lệ không so trực tiếp được",
    "Chênh 10/10 và 9/10 quy tắc không có ý nghĩa",
], size=16, bullet=True, space_after=4, anchor=MSO_ANCHOR.MIDDLE)
text(s, 6.85, 5.8, 5.75, 1.0, [
    "Phiên B0 nối lại đã thấy tên file chứa “2.8.0”; theo nhật ký không mở file",
    "Quyết định nghi lỗi không kiểm riêng cho B0",
], size=16, bullet=True, space_after=4, anchor=MSO_ANCHOR.MIDDLE)

# ================================================================ 13. RQ6
s = new_slide(f"Mẫu {ok_all[1]} quy tắc: bộ test QC Kit được kiểm đúng {frac(ok_all)} (Claude chấm)",
              "Khoảng 45 giây. Mỗi PBI lấy 10 trong 28 quy tắc nhãn Tài liệu theo thứ tự băm, chốt trước khi có plan và test. "
              "Chỉ tính test chạy được lần đầu: 19/20, vì quy tắc TSK-R08 chỉ có ui-04 kiểm. B0 mâu thuẫn ở PRJ-R17. "
              "Mẫu 3 test mỗi bộ: 0/3 có kỳ vọng trái hoặc không căn cứ ở cả ba bộ. Mẫu không thấy hết: kỳ vọng bị bác ở 001-D3 nằm ngoài "
              "10 quy tắc. Đo mức trung thành với wiki và kịch bản, không đo ý định thật của sản phẩm.")
sets = [("QC Kit · 001", ["qckit-001"]), ("QC Kit · 002", ["qckit-002"]), ("QC Kit · gộp", BOTH), ("B0 · 001", ["b0-001"])]
text(s, 0.6, 1.4, 7.9, 0.35, "Quy tắc mẫu được kiểm đúng", size=17, color=SLATE)
chart(s, 0.45, 1.72, 8.2, 4.4, [n for n, _ in sets], [
    ("Toàn bộ test gốc", [rq6_ok(k, "all") for _, k in sets], BLUE_DARK),
    ("Chỉ test chạy được", [rq6_ok(k, "runnable") for _, k in sets], BLUE_LIGHT),
], gap=55)
text(s, 8.95, 1.45, 3.8, 0.35, "Kỳ vọng sai (toàn bộ test gốc)", size=18, bold=True, color=NAVY)
table(s, 8.95, 1.9, [2.45, 1.35], [
    ["Bộ", "Số quy tắc"],
    ["QC Kit, gộp", frac(rq6_wrong(BOTH, "all"))],
    ["QC Kit, chỉ chạy được", frac(rq6_wrong(BOTH, "runnable"))],
    ["B0, 001", frac(rq6_wrong(["b0-001"], "all"))],
], row_h=0.44, size=16, aligns=[PP_ALIGN.LEFT, PP_ALIGN.CENTER])
text(s, 8.95, 3.9, 3.8, 2.3, [
    "Chênh QC Kit và B0 không có ý nghĩa: đổi một diễn giải thì QC Kit ở 001 cũng 9/10",
    "Hai phiên Claude đánh giá ngược nhau về một kỳ vọng (001-api-11)",
], size=17, bullet=True, space_after=10)
box(s, 0.6, 6.28, 12.15, 0.66, [
    [("Người chấm là các phiên Claude theo uỷ quyền, không phải người; ", {"bold": True}),
     ("cùng họ mô hình đã sinh test", {})],
], fill=AMBER_TINT, size=18, align=PP_ALIGN.CENTER)

# ================================================================ 14. Hạn chế
s = new_slide("Hạn chế lớn: không có người chấm, không lặp, chỉ một ứng dụng",
              "Khoảng 45 giây. Nói thẳng, không bào chữa. Thêm nếu được hỏi: phiên điều phối đã mở trang changelog, người viết wiki đã chạy thử app; "
              "hành vi đã quan sát từ trước không tính cho công cụ. Tài liệu trực tuyến không đánh phiên bản. Đồ thị Graphify được thêm trước khi "
              "sinh test đo, chưa có phép đo nó có cải thiện kết quả hay không.")
cards = [
    ("Không có người chấm", "Cùng họ mô hình viết wiki, kịch bản, test, duyệt plan 002, quyết nghi lỗi, chấm RQ6 (theo uỷ quyền)"),
    ("Không lặp", "Mỗi hạng mục một phiên: không biết độ dao động; không kiểm H1, H2; PBI 003 và RQ5 không thực hiện"),
    ("Khó khái quát", "Một ứng dụng, hai nhóm chức năng; mô hình có thể đã học Vikunja"),
    ("Cách chấm, truy vết", "Chưa chốt qua pilot riêng; mỗi plan 5 ca giả định; PBI 001 có 134 cảnh báo thiếu chú thích nguồn"),
    ("Công cụ đổi giữa chừng", "Thêm một câu vào skill sinh test, có lần chạy bị bỏ; tái lập phải ghép hai commit"),
    ("Đối chứng và cô lập", "Prompt B0 viết sau khi thấy kết quả; phiên B0 thấy tên file chứa “2.8.0”; thư mục tách riêng không phải sandbox"),
]
for i, (head, body) in enumerate(cards):
    x, y = 0.6 + (i % 3) * 4.13, 1.55 + (i // 3) * 2.68
    first_card = i == 0
    box(s, x, y, 3.9, 2.48, fill=AMBER_TINT if first_card else PANEL)
    text(s, x + 0.22, y + 0.22, 3.46, 0.4, head, size=20, bold=True, color=AMBER if first_card else NAVY)
    text(s, x + 0.22, y + 0.82, 3.46, 1.55, body, size=18)

# ================================================================ 15. Kết luận
s = new_slide("Quy trình đi trọn hai hạng mục, chưa phải bằng chứng về chất lượng test",
              "Khoảng 40 giây. Đọc lại từng câu hỏi bằng một dòng. Nhắc lại: các bước quyết định theo thiết kế của người phần lớn do Claude làm thay. "
              "Việc cần làm đầu tiên là cho người quyết lại nghi lỗi và chấm lại mẫu RQ6.")
table(s, 0.6, 1.5, [0.9, 6.85], [
    ["RQ", "Trả lời (mô tả, mỗi hạng mục một phiên)"],
    ["RQ1", f"Chạy được trước sửa {frac(exe(Q1, 'before'))} (PBI 001) và {frac(exe(Q2, 'before'))} (PBI 002)"],
    ["RQ2", f"Ứng viên {cand1} và {cand2}; lỗi xác nhận {DEF['qckit-001']['confirmed']} và {DEF['qckit-002']['confirmed']} (Claude quyết); lỗi đó không bắt được bằng so phiên bản"],
    ["RQ3", "So một phiên B0 trên PBI 001: không đo được lợi thế của QC Kit; không kết luận bên nào tốt hơn"],
    ["RQ4", f"Một vòng sửa mỗi PBI: {frac(exe(Q1, 'after'))} và {frac(exe(Q2, 'after'))}; đổi thân {Q1['changedBodies']} và {Q2['changedBodies']} test"],
    ["RQ6", f"Kiểm đúng {frac(ok_all)}, kỳ vọng sai {frac(rq6_wrong(BOTH, 'all'))} trên mẫu (chỉ chạy được: {frac(ok_run)} và {frac(rq6_wrong(BOTH, 'runnable'))}); Claude chấm"],
    ["RQ5", "Không thực hiện"],
], row_h=[0.45, 0.72, 0.72, 0.72, 0.72, 0.72, 0.5], size=17, bold_first_col=True)
text(s, 8.65, 1.5, 4.1, 0.4, "Hướng làm tiếp", size=20, bold=True, color=NAVY)
nexts = ["Người quyết lại nghi lỗi, chấm lại RQ6; thêm người chấm thứ hai; pilot",
         "Lặp ít nhất 3 lần rồi mới kiểm H1, H2; làm RQ5 với Schemathesis",
         "Kiểm schema phản hồi; đóng kẽ hở; sandbox",
         "Đo riêng wiki, Graphify; ứng dụng thứ hai, lỗi cấy"]
for i, body in enumerate(nexts):
    y = 2.05 + i * 1.18
    box(s, 8.65, y, 0.5, 0.5, str(i + 1), fill=BLUE_DARK, shape=MSO_SHAPE.OVAL, pad=0, size=17, color=WHITE,
        bold=True, align=PP_ALIGN.CENTER)
    text(s, 9.3, y - 0.02, 3.45, 1.05, body, size=17)

# ================================================================ 16. Hỏi đáp
s = new_slide("Hỏi đáp: chạy được cao, một lỗi xác nhận, chưa thấy lợi thế so B0",
              "Giữ slide này khi trả lời câu hỏi. Slide dự phòng phía sau: danh sách nghi lỗi, cách tái lập, tài liệu tham khảo.")
stats = [(f"{frac(exe(Q1, 'before'))}  ·  {frac(exe(Q2, 'before'))}", "chạy được trước sửa, PBI 001 và 002", BLUE_DARK),
         (str(confirmed_qc), "lỗi được xác nhận (002-D3), Claude quyết theo uỷ quyền", AMBER),
         (frac(ok_all), "quy tắc mẫu được kiểm đúng, Claude chấm", BLUE_DARK)]
for i, (big, small, color) in enumerate(stats):
    x = 0.6 + i * 4.13
    box(s, x, 1.8, 3.9, 2.7, fill=PANEL)
    text(s, x + 0.1, 2.15, 3.7, 0.9, big, size=34 if i == 0 else 54, bold=True, color=color,
         align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE)
    text(s, x + 0.3, 3.3, 3.3, 0.9, small, size=18, align=PP_ALIGN.CENTER)
text(s, 0.6, 5.1, 12.15, 0.6, "Cảm ơn thầy cô và các bạn. Xin mời câu hỏi.", size=30, bold=True, color=NAVY,
     align=PP_ALIGN.CENTER)
text(s, 0.6, 5.95, 12.15, 0.4, "Mỗi hạng mục một phiên; kết quả chỉ mang tính mô tả", size=18, color=SLATE,
     align=PP_ALIGN.CENTER)

# ================================================================ 17. Dự phòng: nghi lỗi
s = new_slide("Chín nghi lỗi: một xác nhận, một bác, bảy chưa xác định",
              "Dấu * là ca chạm hành vi đã quan sát trước khi sinh test, không tính cho công cụ. APP: ứng dụng lệch đặc tả; KV: kỳ vọng sai. "
              "Chọn quy ước nguồn khác có thể chuyển một số ca thành xác nhận, ví dụ 002-D4 nếu coi trang trợ giúp không ghi phiên bản là áp dụng cho 2.7.0. "
              "001-D2: api-31 nghiêng KV. Toàn bộ do Claude quyết, kiểm lại bằng request tới một ứng dụng 2.7.0 riêng, không kiểm qua giao diện. "
              "Chi tiết: docs/team/nghi-loi-001.md, nghi-loi-002.md.", backup=True)
total = [sum(DEF[k][f] for k in BOTH) for f in ("records", "confirmed", "rejected", "undecided")]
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
], row_h=[0.45] + [0.49] * 9, size=16, fills=hl, bold_first_col=True)
text(s, 0.6, 6.45, 12.15, 0.4,
     "* Chạm hành vi đã quan sát trước khi sinh test, không tính cho công cụ. (a) ứng viên; (c) fail cả hai bản",
     size=16, color=SLATE)

# ================================================================ 18. Dự phòng: tái lập
s = new_slide("Cách tái lập: chạy lại quy trình sẽ không cho đúng cùng bộ test",
              "Mô hình không xác định nên chạy lại cho bộ test khác. Bộ test đóng băng, bản sau sửa và kết quả chạy, chấm của engine nằm trong "
              "bench/vikunja/ket-qua/; nhật ký phiên và nhật ký ứng dụng chỉ nằm trên máy người thực hiện. Câu thêm vào skill sinh test giữa chừng: "
              "xem mục 6.1 của báo cáo. Commit cục bộ, chưa đẩy lên remote.", backup=True)
text(s, 0.6, 1.4, 12.15, 0.75, [
    "Cần: Windows, Node ≥ 22, Claude Code đã đăng nhập, Playwright, Chromium, graphify, Vikunja 2.7.0 và 2.8.0",
    "Nhánh qc-kit-v1, commit c3b6c58; engine dùng để đo dựng từ 1ad8601; prompt B0 và phiếu chấm: 51d775c",
], size=17, bullet=True, space_after=4)
cmd = [
    "npm install && npx playwright install chromium",
    "(cd plugin/engine && npm install && npm test && npm run typecheck)",
    "node plugin/engine/qc.mjs doctor --project bench/vikunja",
    "node plugin/engine/qc.mjs doctor --project bench/vikunja --variant 2.8.0",
    "# thư mục làm việc tách riêng, nằm ngoài kho mã",
    "node bench/vikunja/make-workspace.mjs <thư-mục> --pbi 001",
    "cd <thư-mục> && claude --plugin-dir ./plugin",
    "#   /qc:analyze 001  -> người duyệt plan.md",
    "#   /qc:generate 001    /qc:run-test 001    /qc:update-result 001",
    "# chấm trên 2.8.0, chạy ngoài phiên, từ kho mã",
    "node plugin/engine/qc.mjs score --project <thư-mục> --pbi 001 --variant 2.8.0 \\",
    "  --variant-config <đường dẫn tuyệt đối tới bench/vikunja/qc/qc.config.json> --repeat 3",
]
box(s, 0.6, 2.35, 12.15, 3.8, cmd, fill=PANEL, pad=0.2, size=16, font=FONT_CODE)
text(s, 0.6, 6.3, 12.15, 0.6,
     "Kiểm chứng công cụ, không phải kết quả đo: bộ test của engine đạt 128/128 ở c3b6c58 (122/122 ở 1ad8601)",
     size=16, color=SLATE)

# ================================================================ 19. Dự phòng: tài liệu tham khảo
s = new_slide("Tài liệu tham khảo chính",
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
], row_h=[0.4] + [0.47] * 10, size=16)
text(s, 0.6, 6.55, 12.15, 0.35, "Đối tượng đo: github.com/go-vikunja/vikunja · vikunja.io/docs · vikunja.io/help",
     size=16, color=SLATE)

# ---------------------------------------------------------------- hoàn tất
# liên kết tên tệp trong bảng tham khảo tới trang arXiv
ref_table = [sh for sh in prs.slides[len(prs.slides) - 1].shapes if sh.has_table][0].table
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

cp.created = cp.modified = _dt.datetime(2026, 12, 5)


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


assert not _min_font(), _min_font()
# bỏ ảnh thu nhỏ có sẵn trong mẫu mặc định của python-pptx
pkg_rels = prs.part.package._rels
for rid in [r for r, rel in pkg_rels.items() if rel.reltype.endswith("/thumbnail")]:
    pkg_rels.pop(rid)
prs.save(OUT)
print(f"Đã ghi {OUT} ({len(prs.slides)} slide)")
