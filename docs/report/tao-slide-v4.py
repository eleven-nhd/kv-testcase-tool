# -*- coding: utf-8 -*-
"""Tạo bộ slide bảo vệ đề tài C2 (bản 4) trên mẫu HUST: docs/report/slide-C2-v4.pptx.

Số đo đọc từ so-lieu.json; phần chữ (nghi lỗi, công trình liên quan, ví dụ) lấy từ bao-cao.md.
File mẫu không nằm trong kho; truyền đường dẫn bằng --mau.
Chạy:  python docs/report/tao-slide-v4.py [--mau Slide.pptx] [--ra slide-C2-v4.pptx]
"""
import argparse
import io
import json
import re
import sys
import uuid
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, str(HERE / ".pylib"))

from lxml import etree  # noqa: E402
from pptx import Presentation  # noqa: E402
from pptx.chart.data import CategoryChartData  # noqa: E402
from pptx.dml.color import RGBColor  # noqa: E402
from pptx.enum.chart import XL_CHART_TYPE, XL_LABEL_POSITION, XL_LEGEND_POSITION  # noqa: E402
from pptx.enum.dml import MSO_THEME_COLOR as TC  # noqa: E402
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE  # noqa: E402
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN  # noqa: E402
from pptx.opc.constants import RELATIONSHIP_TYPE as RT  # noqa: E402
from pptx.oxml.ns import qn  # noqa: E402
from pptx.util import Emu, Inches, Pt  # noqa: E402

MAU = (r"C:\Users\Admin\AppData\Local\Temp\claude\c1f9cc83a3a8a6ae"
       r"\32d573d0-8013-484f-be5b-713fc57fe326\scratchpad\hust-mau\Slide.pptx")
_ap = argparse.ArgumentParser()
_ap.add_argument("--mau", default=MAU, help="file mẫu HUST (.pptx)")
_ap.add_argument("--ra", default=str(HERE / "slide-C2-v4.pptx"))
ARGS = _ap.parse_args()
OUT = Path(ARGS.ra)
D = json.loads((HERE / "so-lieu.json").read_text(encoding="utf-8"))

# ───────────────────────── số liệu ─────────────────────────
KEYS = ["qckit-001", "qckit-002", "qckit-004", "qckit-005"]
PBI = ["001", "002", "004", "005"]
APPS = ["Vikunja", "Vikunja", "Gitea", "InvenTree"]
CATS = [f"{p} {a}" for p, a in zip(PBI, APPS)]
RUN = D["runs"]
PLAN = D["plan"]
DEF = D["defects_delegated_claude"]
RQ6 = D["rq6_delegated_claude"]
SES = {s["key"]: s for s in D["sessions"]}


def val(key, when, layer, metric):
    return tuple(RUN[key][when][layer][metric])


def frac(t):
    return f"{t[0]}/{t[1]}"


def total(when, layer, metric):
    return (sum(val(k, when, layer, metric)[0] for k in KEYS),
            sum(val(k, when, layer, metric)[1] for k in KEYS))


def joined(items):
    return "  ·  ".join(str(i) for i in items)


N_PLAN = sum(PLAN[p]["cases"] for p in PBI)
N_GEN = sum(PLAN[p]["generated"] for p in PBI)
UI_MISSING = N_PLAN - N_GEN
EXE_B = total("before", "all", "executable")
EXE_A = total("after", "all", "executable")
API_B = total("before", "api", "executable")
UI_B = total("before", "ui", "executable")
CONF = [DEF[k]["confirmed"] for k in KEYS]
REJ = [DEF[k]["rejected"] for k in KEYS]
UND = [DEF[k]["undecided"] for k in KEYS]
REC = sum(DEF[k]["records"] for k in KEYS)
CAND = [RUN[k]["score"]["final"]["all"]["candidate"] for k in KEYS]
FLAKY_ONLY = DEF["qckit-005"]["flakyOnly"]


def rq6_sum(layer):
    c = sum(RQ6[k][layer]["correct"] for k in KEYS)
    x = sum(RQ6[k][layer]["contradict"] for k in KEYS)
    u = sum(RQ6[k][layer]["unchecked"] for k in KEYS)
    return c, x, u


R_ALL = rq6_sum("all")
R_RUN = rq6_sum("runnable")
STRICT = RQ6["qckit-005"]["strict"]
S_TOTAL = sum(STRICT.values())
S_JUDGED = STRICT["correct"] + STRICT["contradict"]

assert sum(CONF) == 6 and REC == sum(CONF) + sum(REJ) + sum(UND)

# ───────────────────────── mẫu HUST, màu theme, toạ độ ─────────────────────────
# Màu lấy từ nền của mẫu: đỏ thanh tiêu đề C02034, vàng đường kẻ E59C0A, đỏ chữ C00000.
PALETTE = {
    "dk1": "000000", "lt1": "FFFFFF", "dk2": "C00000", "lt2": "F3F3F3",
    "accent1": "C02034", "accent2": "E59C0A", "accent3": "595959", "accent4": "CFCFCF",
    "accent5": "FAEAEC", "accent6": "FDF2DC", "hlink": "C02034", "folHlink": "595959",
}
INK, WHITE, PRI, GOLD, MUTED = TC.DARK_1, TC.LIGHT_1, TC.ACCENT_1, TC.ACCENT_2, TC.ACCENT_3
ACC = TC.ACCENT_1  # chữ nhấn
LINE, TINT, GTINT, GREY = TC.ACCENT_4, TC.ACCENT_5, TC.ACCENT_6, TC.LIGHT_2
FONT = "+mn-lt"  # Lato, phông của mẫu
MONO = "Consolas"
NAV = ["Bài toán", "QC Kit", "Cách đo", "Kết quả", "Thảo luận", "Kết luận"]
LM = 0.6
CW = 13.333 - 2 * LM
KX, KY = 0.7665, 0.79


# Toạ độ nội dung viết trên lưới thiết kế 13,33 x 7,5; quy về vùng an toàn của mẫu 10 x 5,625 inch
# (dưới thanh tiêu đề, trên đường kẻ chân trang và logo).
def X(x):
    return Inches(0.35 + (x - 0.6) * KX)


def Y(y):
    return Inches(0.76 + (y - 1.62) * KY)


def W(w):
    return Inches(w * KX)


def H(h):
    return Inches(h * KY)


def S(pt):
    """Cỡ chữ trên lưới thiết kế -> cỡ trên trang 10 inch (18 -> 14, 14 -> 11)."""
    return Pt(max(11, round(pt * 0.78 * 2) / 2))


def D_(pt):
    """Ngược của S: muốn cỡ thật pt thì truyền D_(pt)."""
    return pt / 0.78


prs = Presentation(ARGS.mau)
assert (prs.slide_width, prs.slide_height) == (9144000, 5143500)


def set_theme():
    part = prs.slide_masters[0].part.part_related_by(RT.THEME)
    root = etree.fromstring(part.blob)
    a = "http://schemas.openxmlformats.org/drawingml/2006/main"
    scheme = root.find(f".//{{{a}}}clrScheme")
    scheme.set("name", "HUST")
    for child in scheme:
        key = etree.QName(child).localname
        if key not in PALETTE:
            continue
        for c in list(child):
            child.remove(c)
        etree.SubElement(child, f"{{{a}}}srgbClr", val=PALETTE[key])
    fs = root.find(f".//{{{a}}}fontScheme")
    fs.set("name", "HUST")
    for tag in ("majorFont", "minorFont"):
        fs.find(f"{{{a}}}{tag}/{{{a}}}latin").set("typeface", "Lato")
    part._blob = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)


def load_template():
    """Giữ nền, logo, layout, phông nhúng của mẫu; bỏ toàn bộ slide mẫu và dữ liệu đi kèm của chúng."""
    samples = list(prs.slides)
    pic = next(sh for sh in samples[1].shapes if sh.shape_type == 13)
    logo = (pic.image.blob, pic.left, pic.top, pic.width, pic.height)
    lst = prs.slides._sldIdLst
    for entry in list(lst):
        prs.part.drop_rel(entry.rId)
        lst.remove(entry)
    root = prs.part._element
    ext_lst = root.find(qn("p:extLst"))
    if ext_lst is not None:
        for ext in list(ext_lst):
            if ext.get("uri") in ("GoogleSlidesCustomDataVersion2", "{521415D9-36F7-43E2-AB2F-B90AF26B5E84}"):
                ext_lst.remove(ext)
    for rid, rel in list(prs.part.rels.items()):
        if not rel.is_external and str(rel.target_part.partname).startswith("/ppt/metadata"):
            prs.part.drop_rel(rid)
    pkg = prs.part.package
    for rid, rel in list(pkg._rels.items()):
        if "custom-properties" in rel.reltype or "thumbnail" in rel.reltype:
            pkg.drop_rel(rid)
        elif "extended-properties" in rel.reltype:
            rel.target_part._blob = (
                b'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
                b'<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">'
                b'<Application>Microsoft Office PowerPoint</Application></Properties>')
    return logo


set_theme()
LOGO = load_template()
_L = prs.slide_masters[0].slide_layouts
L_OPEN, L_TITLE, L_BODY, L_SIDE = _L[0], _L[1], _L[2], _L[3]
assert (L_OPEN.name, L_TITLE.name, L_BODY.name, L_SIDE.name) == (
    "Custom Layout", "Title and Content", "Comparison", "Content with Caption")


# ───────────────────────── hàm vẽ ─────────────────────────
def color_set(fmt, color):
    if isinstance(color, str):
        fmt.rgb = RGBColor.from_string(color)
    else:
        fmt.theme_color = color


def fill_runs(p, text, size, color, bold, font, italic=False):
    """**đậm**, [[nhấn]] trong chuỗi."""
    for tok in re.split(r"(\*\*.+?\*\*|\[\[.+?\]\])", text):
        if not tok:
            continue
        b, c, t = bold, color, tok
        if tok.startswith("**"):
            b, t = True, tok[2:-2]
        elif tok.startswith("[["):
            b, c, t = True, ACC, tok[2:-2]
        r = p.add_run()
        r.text = t
        f = r.font
        f.size, f.bold, f.italic, f.name = S(size), b, italic, font
        color_set(f.color, c)


def write(tf, paras, size=18, color=INK, bold=False, align=PP_ALIGN.LEFT, font=FONT,
          space=0, line=None, italic=False):
    if isinstance(paras, str):
        paras = paras.split("\n")
    tf.word_wrap = True
    tf.auto_size = MSO_AUTO_SIZE.NONE
    for i, item in enumerate(paras):
        o = {}
        if isinstance(item, tuple):
            item, o = item
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = o.get("align", align)
        p.space_after = Pt(o.get("space", space) * KY)
        if o.get("line", line):
            p.line_spacing = o.get("line", line)
        fill_runs(p, item, o.get("size", size), o.get("color", color), o.get("bold", bold),
                  o.get("font", font), o.get("italic", italic))
        if not item:
            p.font.size = S(o.get("size", size))


def text(slide, x, y, w, h, paras, anchor=MSO_ANCHOR.TOP, **kw):
    s = slide.shapes.add_textbox(X(x), Y(y), W(w), H(h))
    tf = s.text_frame
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    write(tf, paras, **kw)
    return s


def box(slide, x, y, w, h, paras="", fill=GREY, line=None, shape=MSO_SHAPE.ROUNDED_RECTANGLE,
        radius=0.08, anchor=MSO_ANCHOR.MIDDLE, pad=0.14, align=PP_ALIGN.CENTER, **kw):
    s = slide.shapes.add_shape(shape, X(x), Y(y), W(w), H(h))
    if shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        s.adjustments[0] = min(0.5, radius / min(w, h))
    style = s._element.find(qn("p:style"))
    if style is not None:
        s._element.remove(style)
    if fill is None:
        s.fill.background()
    else:
        s.fill.solid()
        color_set(s.fill.fore_color, fill)
    if line is None:
        s.line.fill.background()
    else:
        color_set(s.line.color, line)
        s.line.width = Pt(1.5)
    tf = s.text_frame
    tf.margin_left = tf.margin_right = W(pad)
    tf.margin_top = tf.margin_bottom = H(0.04)
    tf.vertical_anchor = anchor
    if paras:
        write(tf, paras, align=align, **kw)
    else:
        tf.word_wrap = True
    return s


def arrow(slide, x, y, w=0.36, h=0.3, shape=MSO_SHAPE.RIGHT_ARROW, fill=LINE):
    return box(slide, x, y, w, h, fill=fill, shape=shape)


def segment(slide, x1, y1, x2, y2, head=False, color=LINE):
    c = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, X(x1), Y(y1), X(x2), Y(y2))
    style = c._element.find(qn("p:style"))
    if style is not None:
        c._element.remove(style)
    color_set(c.line.color, color)
    c.line.width = Pt(3)
    if head:
        ln = c.line._get_or_add_ln()
        etree.SubElement(ln, qn("a:tailEnd"), type="triangle", w="med", len="med")
    return c


def delegated(slide, msg, x=LM, y=6.36, w=CW, h=0.5):
    """Nhãn trung thực: việc nào do Claude làm thay người (lặp lại một kiểu trên mọi slide liên quan)."""
    return box(slide, x, y, w, h, msg, fill=GTINT, line=GOLD, size=16, color=INK, align=PP_ALIGN.CENTER, pad=0.06)


def caption(slide, msg, y=6.45, h=0.45, x=LM, w=CW, **kw):
    kw.setdefault("size", 14)
    kw.setdefault("color", MUTED)
    return text(slide, x, y, w, h, msg, **kw)


def cell_border(cell, bottom_color="accent4", width=12700):
    tcPr = cell._tc.get_or_add_tcPr()
    for tag in ("a:lnL", "a:lnR", "a:lnT", "a:lnB"):
        old = tcPr.find(qn(tag))
        if old is not None:
            tcPr.remove(old)
    els = []
    for tag in ("a:lnL", "a:lnR", "a:lnT", "a:lnB"):
        ln = etree.Element(qn(tag))
        if tag in ("a:lnT", "a:lnB"):
            ln.set("w", str(width))
            sf = etree.SubElement(ln, qn("a:solidFill"))
            etree.SubElement(sf, qn("a:schemeClr"), val=bottom_color)
        else:
            ln.set("w", "0")
            etree.SubElement(ln, qn("a:noFill"))
        els.append(ln)
    for i, el in enumerate(els):
        tcPr.insert(i, el)


def table(slide, x, y, widths, rows, row_h=0.5, size=18, head_h=0.5, fills=None, bold_first=True,
          aligns=None, head_size=None):
    nr, nc = len(rows), len(widths)
    heights = [head_h] + (row_h if isinstance(row_h, list) else [row_h] * (nr - 1))
    gf = slide.shapes.add_table(nr, nc, X(x), Y(y), W(sum(widths)), H(sum(heights)))
    t = gf.table
    tblPr = t._tbl.tblPr
    for a in ("bandRow", "firstRow"):
        tblPr.set(a, "0")
    tblPr.set("firstRow", "1")
    sid = tblPr.find(qn("a:tableStyleId"))
    if sid is not None:
        sid.text = "{2D5ABB26-0587-4C30-8999-92F81FD0307C}"  # No Style, No Grid
    for j, w in enumerate(widths):
        t.columns[j].width = W(w)
    for i, h in enumerate(heights):
        t.rows[i].height = H(h)
    for i, row in enumerate(rows):
        for j, v in enumerate(row):
            c = t.cell(i, j)
            c.margin_left = c.margin_right = Inches(0.08)
            c.margin_top = c.margin_bottom = Inches(0.02)
            c.vertical_anchor = MSO_ANCHOR.MIDDLE
            al = aligns[j] if aligns else PP_ALIGN.LEFT
            tf = c.text_frame
            tf.text = ""
            if i == 0:
                write(tf, v, size=head_size or size - 2, color=WHITE, bold=True, align=al)
            else:
                write(tf, v, size=size, color=INK, bold=(bold_first and j == 0), align=al)
            tf.auto_size = None
            cell_border(c)
            f = PRI if i == 0 else None
            if fills and (i, j) in fills:
                f = fills[(i, j)]
            if f is None:
                c.fill.background()
            else:
                c.fill.solid()
                color_set(c.fill.fore_color, f)
    return gf


def style_chart(chart, legend=True, size=16):
    chart.font.size = S(size)
    chart.font.name = FONT
    color_set(chart.font.color, INK)
    chart.has_title = False
    chart.has_legend = legend
    if legend:
        chart.legend.position = XL_LEGEND_POSITION.TOP
        chart.legend.include_in_layout = False
        chart.legend.font.size = S(size)
        chart.legend.font.name = "Lato"
        rpr = chart.legend._element.find(qn("c:txPr")).find(f"{qn('a:p')}/{qn('a:pPr')}/{qn('a:defRPr')}")
        for tag in ("a:ea", "a:cs", "a:sym"):
            etree.SubElement(rpr, qn(tag) if tag != "a:sym" else qn("a:sym"), typeface="Lato")


def quiet_axis(ax, grid=False, line=True):
    ax.has_major_gridlines = grid
    ax.has_minor_gridlines = False
    if grid:
        color_set(ax.major_gridlines.format.line.color, LINE)
        ax.major_gridlines.format.line.width = Pt(0.75)
    if line:
        color_set(ax.format.line.color, LINE)
    else:
        ax.format.line.fill.background()


def paint(series, color):
    series.format.fill.solid()
    color_set(series.format.fill.fore_color, color)
    series.invert_if_negative = False


def label(point, msg, color=INK, size=16, pos=None, bold=False):
    dl = point.data_label
    tf = dl.text_frame
    tf.text = msg
    r = tf.paragraphs[0].runs[0]
    r.font.size, r.font.name, r.font.bold = S(size), FONT, bold
    color_set(r.font.color, color)
    if pos is not None:
        dl.position = pos


SLIDES = []  # (slide, tên gọi, nhóm section, giây, dự phòng?)


def add_sldnum(slide):
    """Ô số trang kế thừa vị trí và kiểu của layout mẫu."""
    n = len(prs.slides)
    nsd = ('xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" '
           'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"')
    found = [ph for ph in slide.slide_layout.placeholders if ph.placeholder_format.type.name == "SLIDE_NUMBER"]
    if not found:
        return
    idx = found[0].placeholder_format.idx
    xml = (f'<p:sp {nsd}><p:nvSpPr><p:cNvPr id="{900 + n}" name="So trang"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>'
           f'<p:nvPr><p:ph type="sldNum" idx="{idx}"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>'
           f'<a:p><a:fld id="{{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}}" type="slidenum"><a:rPr lang="vi-VN"/>'
           f'<a:t>{n}</a:t></a:fld></a:p></p:txBody></p:sp>')
    slide.shapes._spTree.append(etree.fromstring(xml))


def pill(slide, x_in, y_in, w_in, msg, on, fill=PRI):
    """Mục chỉ dẫn (toạ độ thật, inch)."""
    s = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x_in), Inches(y_in), Inches(w_in), Inches(0.24))
    s.adjustments[0] = 0.5
    s._element.remove(s._element.find(qn("p:style")))
    if on:
        s.fill.solid()
        color_set(s.fill.fore_color, fill)
    else:
        s.fill.background()
    s.line.fill.background()
    tf = s.text_frame
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    write(tf, msg, size=14, color=WHITE if on else MUTED, bold=on, align=PP_ALIGN.CENTER)
    tf.word_wrap = False


def nav(slide, idx):
    """Chỉ mục phần đang nói, nằm dưới đường kẻ chân trang của mẫu."""
    x = 0.75
    for i, (name, w) in enumerate(zip(NAV, [0.88, 0.74, 0.86, 0.82, 0.98, 0.88])):
        pill(slide, x, 5.32, w, name, i == idx)
        x += w + 0.1


def notes(slide, secs, body, backup=False):
    head = "[Dự phòng: chỉ mở khi được hỏi]" if backup else f"[Khoảng {secs} giây]"
    slide.notes_slide.notes_text_frame.text = head + "\n" + body


def register(slide, name, group, secs, note, backup=False):
    notes(slide, secs, note, backup)
    SLIDES.append((slide, name, group, 0 if backup else secs, backup))


def new(title, section, secs, note, backup=False, group=None):
    s = prs.slides.add_slide(L_BODY)
    for ph in list(s.placeholders):
        if ph.placeholder_format.type.name != "TITLE":
            ph._element.getparent().remove(ph._element)
    s.shapes.title.text = title
    if section is not None:
        nav(s, section)
    if backup:
        pill(s, 0.75, 5.32, 1.1, "Dự phòng", True, fill=MUTED)
    add_sldnum(s)
    register(s, title, group, secs, note, backup)
    return s


def bare(layout):
    s = prs.slides.add_slide(layout)
    for ph in list(s.placeholders):
        ph._element.getparent().remove(ph._element)
    return s


def raw_text(slide, x, y, w, h, paras, anchor=MSO_ANCHOR.TOP, **kw):
    """Hộp chữ theo toạ độ thật (inch), dùng cho các slide khung của mẫu."""
    s = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = s.text_frame
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    write(tf, paras, **kw)
    return s


def title_box(slide, shape):
    """Đánh dấu một hộp chữ là tiêu đề slide (layout khung của mẫu không có sẵn ô tiêu đề)."""
    nvpr = shape._element.find(qn("p:nvSpPr")).find(qn("p:nvPr"))
    etree.SubElement(nvpr, qn("p:ph"), type="title")
    shape.line.fill.background()


# ═════════════════════════ 1. Bìa thương hiệu (nguyên của mẫu) ═════════════════════════
s = bare(L_OPEN)
register(s, "Bìa HUST (nền thương hiệu của mẫu)", "Mở đầu", 5, "Kính chào thầy cô và các bạn.")

# ═════════════════════════ 2. Bìa đề tài ═════════════════════════
s = bare(L_TITLE)
s.shapes.add_picture(io.BytesIO(LOGO[0]), *LOGO[1:]).name = "Logo Dai hoc Bach khoa Ha Noi"
raw_text(s, 0.7, 1.22, 6.8, 1.15, "Sinh test API và test giao diện\ntừ đặc tả bằng Claude Code",
         size=D_(27), bold=True, color=TC.DARK_2, anchor=MSO_ANCHOR.BOTTOM)
raw_text(s, 0.7, 2.52, 6.7, 0.62, ["Đề tài môn học C2",
                                   "QC Kit: công cụ và số đo trên Vikunja, Gitea, InvenTree"],
         size=D_(14), color=TC.DARK_2)
raw_text(s, 0.7, 3.34, 6.2, 1.38,
         ["Đại học Bách khoa Hà Nội · Khoa/Viện: [ĐIỀN]",
          "Người thực hiện: [ĐIỀN: họ tên, mã số]",
          "Lớp, môn học: [ĐIỀN]",
          "Giảng viên: [ĐIỀN]",
          "Ngày nộp: 2026-12-06"], size=D_(14), color=INK, space=1)
register(s, "Bìa đề tài: Sinh test API và test giao diện từ đặc tả bằng Claude Code", "Mở đầu", 12,
         "Em trình bày đề tài C2: sinh test API và test giao diện từ đặc tả. Công cụ em xây dựng tên là QC Kit, "
         "một gói cài thêm cho Claude Code.")

# ═════════════════════════ 3. Nội dung ═════════════════════════
s = bare(L_SIDE)
raw_text(s, 3.95, 0.42, 5.6, 0.5, "Nội dung trình bày", size=D_(24), bold=True, color=TC.DARK_2)
parts = [("Bài toán", "Đề bài, câu hỏi, công trình liên quan"),
         ("QC Kit", "Thành phần, luồng làm việc, ví dụ thật"),
         ("Cách đo", "Ba ứng dụng, các độ đo"),
         ("Kết quả", "Trả lời từng câu hỏi nghiên cứu"),
         ("Thảo luận", "Cách đọc số, hạn chế"),
         ("Kết luận", "Câu trả lời, hướng làm tiếp")]
for i, (h, d) in enumerate(parts):
    y = 1.12 + i * 0.66
    c = s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(3.95), Inches(y + 0.03), Inches(0.46), Inches(0.46))
    c._element.remove(c._element.find(qn("p:style")))
    c.fill.solid()
    color_set(c.fill.fore_color, PRI)
    c.line.fill.background()
    tf = c.text_frame
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    write(tf, str(i + 1), size=D_(15), bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    raw_text(s, 4.62, y, 5.0, 0.28, h, size=D_(16), bold=True)
    raw_text(s, 4.62, y + 0.28, 5.0, 0.26, d, size=D_(14), color=MUTED)
add_sldnum(s)
register(s, "Nội dung trình bày", "Mở đầu", 18,
         "Bài trình bày gồm sáu phần: bài toán, công cụ QC Kit, cách đo, kết quả theo từng câu hỏi nghiên cứu, "
         "thảo luận hạn chế, và kết luận.")

# ═════════════════════════ 3. Bài toán ═════════════════════════
s = new("Test chạy được chưa chắc đã kiểm đúng đặc tả", 0, 55,
        "Đầu vào là đặc tả: file OpenAPI mô tả các lời gọi API, và kịch bản người dùng viết bằng chữ. Để mô hình ngôn ngữ "
        "viết test thì nhanh, nhưng khó tin. Mô hình có thể bịa kết quả mong đợi; có thể lấy chính hành vi hiện tại của "
        "ứng dụng làm chuẩn, khi đó lỗi có sẵn được coi là đúng; có thể sửa test cho đến khi đạt; hoặc tự báo con số đẹp. "
        "Đề tài thiết kế công cụ quanh bốn nguy cơ này.", group="Bài toán")
flow = [("**Đặc tả**\nOpenAPI (file mô tả API),\nkịch bản", GREY),
        ("**Mô hình ngôn ngữ**\nviết test tự động", TINT),
        ("**Test chạy**\nvà báo “đạt”", GREY)]
for i, (t_, f_) in enumerate(flow):
    x = LM + i * 4.22
    box(s, x, 1.85, 3.69, 1.25, t_, fill=f_, size=18)
    if i < 2:
        arrow(s, x + 3.76, 2.32)
text(s, LM, 3.55, CW, 0.4, "Bốn cách một bộ test trông đẹp mà vẫn sai", size=22, bold=True, color=PRI)
risks = [("Bịa", "kết quả mong đợi"), ("Chép", "hành vi hiện tại, nên lỗi thành “đúng”"),
         ("Sửa", "test cho đến khi đạt"), ("Tự khen", "bằng số do chính mô hình đếm")]
for i, (h, d) in enumerate(risks):
    x = LM + i * 3.08
    box(s, x, 4.15, 2.89, 2.05, [(h, {"size": 30, "bold": True, "color": ACC, "space": 8}), (d, {"size": 18})],
        fill=GTINT, anchor=MSO_ANCHOR.TOP).text_frame.margin_top = Inches(0.28)

# ═════════════════════════ 4. Yêu cầu đề ═════════════════════════
s = new("Đề tài đáp ứng đề C2, yếu nhất ở số lỗi phát hiện", 0, 45,
        "Đề C2 yêu cầu sinh test API và test giao diện từ đặc tả OpenAPI hoặc kịch bản người dùng, dùng Playwright, rồi đo "
        "tỉ lệ chạy được và số lỗi. Bốn số trong bảng ứng với bốn hạng mục yêu cầu đã đo. Hai phần yếu: test giao diện có "
        "chín ca không sinh được, và số lỗi nhỏ, do phiên Claude xác nhận chứ không phải người.", group="Bài toán")
rows = [["Đề C2 yêu cầu", "Kết quả ở hạng mục 001 · 002 · 004 · 005", "Đáp ứng"],
        ["Sinh test API", joined(val(k, "after", "api", "executable")[1] for k in KEYS) + "  test", "Có"],
        ["Sinh test giao diện", joined(val(k, "after", "ui", "executable")[1] for k in KEYS) +
         f"  test; thiếu {UI_MISSING} ca", "Có, yếu hơn"],
        ["Từ đặc tả, bằng Playwright", "OpenAPI, tài liệu, kịch bản; 3 ứng dụng", "Có"],
        ["Đo tỉ lệ chạy được", joined(frac(val(k, "before", "all", "executable")) for k in KEYS) + "  (trước sửa)",
         "Có"],
        ["Đo số lỗi phát hiện", joined(CONF) + "  lỗi được xác nhận", "[[Có, yếu]]"]]
table(s, LM, 1.72, [3.85, 6.08, 2.2], rows, row_h=0.62, size=18, head_h=0.52)
caption(s, "PBI: hạng mục yêu cầu. 001, 002: Vikunja; 004: Gitea; 005: InvenTree.\nPlaywright: thư viện tự động hoá kiểm thử.",
        y=5.52, h=0.68)
delegated(s, "Lỗi do phiên Claude xác nhận theo uỷ quyền, không phải người")

# ═════════════════════════ 5. Câu hỏi nghiên cứu ═════════════════════════
s = new("Sáu câu hỏi nghiên cứu: năm câu có số liệu, một câu bỏ", 0, 40,
        "Em đặt sáu câu hỏi. RQ1 và RQ2 là hai số đề bài yêu cầu. RQ3 so với dùng Claude Code không có plugin. RQ4 hỏi về "
        "vòng sửa test. RQ5, so với công cụ Schemathesis, không thực hiện. RQ6 hỏi test có khớp đặc tả không. Hai giả "
        "thuyết H1 và H2 không được kiểm vì mỗi hạng mục chỉ chạy một phiên.", group="Bài toán")
rows = [["Mã", "Câu hỏi", "Trong đề tài"],
        ["RQ1", "Test sinh ra chạy được bao nhiêu?", "Đo"],
        ["RQ2", "Phát hiện được bao nhiêu lỗi?", "Đo; Claude quyết lỗi"],
        ["RQ3", "So với Claude Code không dùng plugin thì sao?", "Một phiên đối chứng"],
        ["RQ4", "Vòng sửa test giúp gì, đổi lại gì?", "Mô tả"],
        ["RQ5", "Khác gì Schemathesis (công cụ test API không dùng mô hình)?", "[[Không thực hiện]]"],
        ["RQ6", "Test khớp đặc tả đến đâu?", "Mẫu nhỏ; Claude chấm"]]
table(s, LM, 1.72, [1.0, 7.93, 3.2], rows, row_h=0.55, size=18, head_h=0.5,
      fills={(5, 0): GREY, (5, 1): GREY, (5, 2): GREY})
box(s, LM, 5.75, CW, 0.9,
    "**Không kiểm hai giả thuyết** H1 (có plugin tìm nhiều lỗi hơn) và H2 (vòng sửa tăng tỉ lệ chạy được mà ít mất lỗi): "
    "mỗi hạng mục chỉ một phiên.", fill=GREY, size=18, align=PP_ALIGN.LEFT, pad=0.2)

# ═════════════════════════ 6. Công trình liên quan ═════════════════════════
s = new("Nghiên cứu trước: test đạt chưa nói lên chất lượng", 0, 35,
        "Vài công trình định hướng đề tài. Một nghiên cứu thấy phần lớn bản vá test do agent viết có tín hiệu kiểm tra yếu. "
        "Một nghiên cứu khác thấy tỉ lệ đạt cao hơn nhiều so với khả năng bắt lỗi cấy, tức lỗi cố ý chèn vào mã. Khi thấy mã "
        "nguồn (đo trên GPT-3.5 với Java), mô hình dễ lấy hành vi hiện tại làm kỳ vọng. Từ đó đề tài không coi đạt là bằng chứng, và đo thêm độ khớp đặc tả.",
        group="Bài toán")
rows = [["Công trình", "Điều họ báo cáo", "Với đề tài"],
        ["Banik và cs. [8]", "80,2% trong 86.156 bản vá test của agent: tín hiệu kiểm yếu hoặc không có",
         "“Đạt” chưa là bằng chứng"],
        ["Qi và cs. [4]", "Cấu hình tốt nhất: 82,8% đạt; chỉ 33,8% đạt và bắt đủ lỗi cấy",
         "Đo thêm độ khớp đặc tả"],
        ["Konstantinou và cs. [5]", "Được xem mã nguồn, mô hình dễ lấy hành vi thực làm kỳ vọng",
         "Kỳ vọng từ tài liệu"],
        ["Khan [3]; RESTestBench [9]", "Fail do lỗi thật hay do test sai: khó tách tự động",
         "Đọc từng nghi lỗi"],
        ["Baltes và cs. [1]", "Nên ghi phiên bản mô hình, lặp lại, có mốc so sánh",
         "Có đối chứng, không lặp"]]
table(s, LM, 1.68, [3.15, 5.65, 3.33], rows, row_h=0.74, size=18, head_h=0.5)
caption(s, "Cũng trích [2], [6], [7], [10]. Chỉ [8] được đọc toàn văn; bài khác đọc một phần.\n"
           "Không bài nào đo đúng trường hợp của đề tài.", y=6.22, h=0.68)

# ═════════════════════════ 7. Thành phần ═════════════════════════
s = new("QC Kit: Claude đọc và viết, engine chạy và đếm", 1, 55,
        "QC Kit là plugin cho Claude Code. Phía trên là phần cần suy luận: bốn skill, tức bốn lệnh người dùng gõ, và ba "
        "subagent, là các lượt Claude phụ chỉ được đọc. Phía dưới là engine: một chương trình thường, không gọi mô hình, nên "
        "cùng dữ liệu thì ra cùng kết quả. Engine đóng băng bộ test, chạy, phân loại và đếm. Mọi trao đổi đi qua file nên "
        "người kiểm lại được.", group="QC Kit")
text(s, LM, 1.7, 2.45, 0.35, "Đầu vào", size=20, bold=True, color=PRI)
for i, t_ in enumerate(["Yêu cầu (PBI)", "Đặc tả OpenAPI", "Kịch bản người dùng", "Wiki quy tắc"]):
    box(s, LM, 2.17 + i * 1.12, 2.45, 0.98, t_, fill=GREY, size=18)
arrow(s, 3.15, 3.8)
box(s, 3.6, 1.7, 6.2, 3.15, fill=TINT)
text(s, 3.8, 1.84, 5.8, 0.35, "Claude Code + QC Kit (suy luận)", size=20, bold=True, color=PRI)
text(s, 3.8, 2.35, 2.8, 0.35, "4 skill: lệnh gõ", size=18, color=MUTED)
for i, t_ in enumerate(["/qc:analyze", "/qc:generate", "/qc:run-test", "/qc:update-result"]):
    box(s, 3.8, 2.8 + i * 0.48, 2.6, 0.4, t_, fill=WHITE, size=18, bold=True, pad=0.02)
text(s, 6.7, 2.35, 2.95, 0.35, "3 subagent: Claude phụ", size=18, color=MUTED)
for i, (n_, d_) in enumerate([("pbi-analyst", "phân tích"), ("spec-reviewer", "phản biện"),
                              ("result-evaluator", "nhận xét")]):
    box(s, 6.7, 2.8 + i * 0.64, 2.9, 0.58, [(f"**{n_}**", {"size": 16}), (d_, {"size": 14, "color": MUTED})],
        fill=WHITE, pad=0.04)
arrow(s, 6.55, 4.9, 0.3, 0.47, shape=MSO_SHAPE.UP_DOWN_ARROW)
box(s, 3.6, 5.42, 6.2, 1.2,
    [("Engine: không gọi mô hình", {"size": 20, "bold": True, "color": WHITE, "space": 4}),
     ("đóng băng  ·  chạy  ·  phân loại  ·  đếm", {"size": 18, "color": WHITE})], fill=PRI)
arrow(s, 9.9, 3.8)
text(s, 10.35, 1.7, 2.38, 0.35, "Đầu ra", size=20, bold=True, color=PRI)
for i, t_ in enumerate(["Kế hoạch test", "Test Playwright", "Kết quả chạy", "Nghi lỗi", "Báo cáo"]):
    box(s, 10.35, 2.17 + i * 0.9, 2.38, 0.76, t_, fill=GREY, size=18, pad=0.06)

# ═════════════════════════ 8. Luồng ═════════════════════════
s = new("Bốn lệnh, và hai chỗ thiết kế dành cho người quyết", 1, 50,
        "Một vòng làm việc: lệnh analyze đề xuất kế hoạch test; người duyệt; generate viết test theo kế hoạch đã duyệt; "
        "run-test đóng băng bộ test, chạy ít nhất hai lượt và sửa tối đa hai vòng; người xác nhận hoặc bác từng nghi lỗi; "
        "update-result lập báo cáo theo tiêu chí; cuối cùng chấm lại trên bản mới hơn, ngoài phiên. Lưu ý trung thực: trong "
        "lần đo, phần lớn việc của người đã do Claude làm theo uỷ quyền.", group="QC Kit")


def step(x, y, w, head, body, human=False):
    box(s, x, y, w, 1.45, [(head, {"size": 20, "bold": True, "color": ACC if human else PRI, "space": 4}),
                           (body, {"size": 18})],
        fill=GTINT if human else GREY, line=ACC if human else None, pad=0.1)


W_, G_ = 2.65, 0.51
xs = [LM + i * (W_ + G_) for i in range(4)]
step(xs[0], 1.8, W_, "/qc:analyze", "đề xuất plan")
step(xs[1], 1.8, W_, "NGƯỜI duyệt", "kế hoạch test", True)
step(xs[2], 1.8, W_, "/qc:generate", "viết test")
step(xs[3], 1.8, W_, "/qc:run-test", "đóng băng, chạy, sửa")
for i in range(3):
    arrow(s, xs[i] + W_ + 0.07, 2.38)
mid = xs[3] + W_ / 2
segment(s, mid, 3.25, mid, 3.55)
segment(s, mid, 3.55, xs[0] + W_ / 2, 3.55)
segment(s, xs[0] + W_ / 2, 3.55, xs[0] + W_ / 2, 3.88, head=True)
step(xs[0], 3.9, W_, "NGƯỜI quyết", "từng nghi lỗi", True)
step(xs[1], 3.9, W_, "/qc:update-result", "lập báo cáo")
step(xs[2], 3.9, W_, "Chấm bản mới", "ngoài phiên")
for i in range(2):
    arrow(s, xs[i] + W_ + 0.07, 4.48)
caption(s, "Nghi lỗi: test fail do phép kiểm, chờ quyết.", x=xs[3], y=4.3, w=W_, h=0.7)
delegated(s, "Lần đo này người chỉ duyệt kịch bản Vikunja và plan 001. Plan 002, PBI và plan 004, 005,\n"
             "mọi quyết định lỗi: phiên Claude theo uỷ quyền, không phải người.",
          y=5.75, h=0.95)

# ═════════════════════════ 9. Ví dụ (1) ═════════════════════════
s = new("Ví dụ thật: từ một câu trong đặc tả đến một test", 1, 45,
        "Đây là ca 002-api-16, trên Vikunja, ứng dụng quản lý công việc. Đặc tả nói trường done_at, ngày hoàn thành, do máy chủ "
        "đặt và bị bỏ qua khi ghi. Kế hoạch có một ca: tạo công việc đã xong và tự gửi ngày năm 2000; mong đợi ngày lưu phải "
        "khác. Bên phải là mã Playwright sinh ra; dòng chú thích spec ghi nguồn của phép kiểm. Kế hoạch này do phiên Claude duyệt.",
        group="QC Kit")


def numbered(x, y, n, head):
    box(s, x, y, 0.46, 0.46, str(n), fill=PRI, shape=MSO_SHAPE.OVAL, pad=0, size=18, color=WHITE, bold=True)
    text(s, x + 0.6, y + 0.05, 4.2, 0.4, head, size=20, bold=True, color=PRI)


numbered(LM, 1.68, 1, "Đặc tả Vikunja 2.7.0")
box(s, LM, 2.33, 4.55, 1.55,
    [("done_at (ngày hoàn thành)", {"size": 18, "color": MUTED}),
     ("“Set by the server; ignored on write.”", {"size": 18, "bold": True, "space": 4}),
     ("Gửi lên thì bị bỏ qua.", {"size": 18})], fill=GREY, align=PP_ALIGN.LEFT)
numbered(LM, 4.1, 2, "Ca trong kế hoạch")
box(s, LM, 4.68, 4.55, 1.5,
    "Tạo việc đã xong, tự gửi ngày năm 2000.\n**Mong đợi:** ngày lưu phải khác.",
    fill=GREY, align=PP_ALIGN.LEFT, size=18)
numbered(5.5, 1.68, 3, "Test được sinh (rút gọn)")
code = ["const create = await owner.post(",
        "  `/api/v2/projects/${dp1}/tasks`, {",
        "  data: { title: 'KB done_at', done: true,",
        "    done_at: '2000-01-01T00:00:00Z' } });",
        "// spec: TSK-R10; tasks-create 201",
        "expect(create.status()).toBe(201);",
        "const created = await getTask(owner,",
        "  (await create.json()).id);",
        "// spec: TSK-R10",
        "expect(Date.parse(created.done_at))",
        "  .not.toBe(Date.parse(",
        "    '2000-01-01T00:00:00Z'));"]
box(s, 5.5, 2.33, 7.23, 3.85,
    [(c, {"font": MONO, "size": 18, "color": GTINT if c.startswith("//") else WHITE}) for c in code],
    fill=INK, align=PP_ALIGN.LEFT, pad=0.25).fill.fore_color.brightness = 0.15
caption(s, "TSK-R10: mã quy tắc trong wiki. Đã lược phần đầu của ca (phần đó đạt).", y=6.42, h=0.3)
caption(s, "[[Plan do phiên Claude duyệt theo uỷ quyền, không phải người.]]", y=6.72, h=0.28)

# ═════════════════════════ 10. Ví dụ (2) ═════════════════════════
s = new("Test fail ở cả hai bản, kiểm lại thấy ứng dụng làm sai", 1, 50,
        "Chạy trên bản đo 2.7.0, ca này fail cả bốn lượt; trên bản mới 2.8.0 fail cả ba lượt. Vì fail ở cả hai nên cách so "
        "phiên bản không bắt được. Kiểm lại bằng request trực tiếp: sửa thì đúng, nhưng tạo công việc đã xong kèm ngày năm "
        "2000 thì ngày đó được lưu. Phiên Claude xác nhận là lỗi. Lý lẽ ngược: đường tạo có thể cố ý giữ ngày để nhập dữ liệu "
        "cũ. Chưa có người kiểm quyết định này.", group="QC Kit")
numbered_y = 1.72
for i, (big, small) in enumerate([("4/4", "lượt fail trên bản đo 2.7.0"), ("3/3", "lượt fail trên bản mới 2.8.0"),
                                  ("0", "tín hiệu khi so hai bản")]):
    x = LM + i * 4.1
    box(s, x, numbered_y, 3.93, 1.45,
        [(big, {"size": 40, "bold": True, "color": ACC if i == 2 else INK}), (small, {"size": 18})], fill=GREY)
text(s, LM, 3.42, CW, 0.36, "Kiểm lại trên bản 2.7.0 bằng request trực tiếp", size=20, bold=True, color=PRI)
rows = [["Gửi lên", "Ngày hoàn thành đọc lại", "So với đặc tả"],
        ["Sửa (PATCH), chỉ gửi ngày năm 2000", "để trống", "Đúng"],
        ["Tạo mới (POST) việc đã xong, kèm ngày 2000", "2000-01-01", "[[Sai]]"],
        ["Sửa thành đã xong, kèm ngày 2000", "giờ của máy chủ", "Đúng"]]
table(s, LM, 3.9, [6.2, 3.7, 2.23], rows, row_h=0.46, size=18, head_h=0.44, bold_first=False,
      fills={(2, 0): GTINT, (2, 1): GTINT, (2, 2): GTINT})
delegated(s, "Phiên Claude xác nhận theo uỷ quyền, chưa có người kiểm.\nLý lẽ ngược: đường tạo có thể cố ý giữ ngày.",
          y=6.12, h=0.65)

# ═════════════════════════ 11. Chống tự lừa ═════════════════════════
s = new("Bốn rào chắn để bộ test không tự lừa mình", 1, 55,
        "Một: đóng băng. Trước khi chạy, engine lưu bản gốc kèm mã băm; số test đó là mẫu số cố định, bỏ test khó không làm "
        "tỉ lệ đẹp lên. Hai: quy tắc nguồn, kết quả mong đợi chỉ lấy từ văn bản, không chép hành vi ứng dụng. Ba: guard, kiểm "
        "tĩnh mã, cấm bỏ qua test hay nuốt lỗi. Bốn: sửa tối đa hai vòng, chỉ sửa lỗi kịch bản; phép kiểm không đạt là kết "
        "quả. Các rào này còn kẽ hở: phép kiểm yếu vẫn được tính, còn quy tắc nguồn và cổng duyệt chỉ là chỉ dẫn, không cưỡng chế hoàn toàn.", group="QC Kit")
cards = [("Đóng băng làm mẫu số", "Bỏ test khó không làm số đẹp lên."),
         ("Kỳ vọng phải có nguồn", "Lấy từ tài liệu, không chép từ app."),
         ("Guard: soát mã test", "Cấm bỏ qua test, nuốt lỗi."),
         ("Sửa có giới hạn", "Tối đa 2 vòng; không sửa phép kiểm fail.")]
for i, (h, d) in enumerate(cards):
    row, col = divmod(i, 2)
    x, y = LM + col * 6.17, 1.75 + row * 2.1
    box(s, x, y, 5.96, 1.9, fill=GREY)
    box(s, x + 0.25, y + 0.25, 0.55, 0.55, str(i + 1), fill=PRI, shape=MSO_SHAPE.OVAL, pad=0, size=20, color=WHITE, bold=True)
    text(s, x + 1.05, y + 0.32, 4.7, 0.4, h, size=22, bold=True, color=PRI)
    text(s, x + 1.05, y + 0.95, 4.75, 0.8, d, size=20)
box(s, LM, 6.06, CW, 0.74,
    "[[Còn kẽ hở:]] phép kiểm yếu vẫn được tính.",
    fill=None, line=ACC, size=18)

# ═════════════════════════ 12. Thiết kế đo ═════════════════════════
s = new("Đo trên ba ứng dụng thật, bốn hạng mục, mỗi mục một phiên", 2, 45,
        "Ba ứng dụng mã nguồn mở chạy thật. Bộ test sinh trên bản đo, rồi chạy lại trên một bản mới hơn. Vikunja có hai hạng "
        "mục. Gitea và InvenTree được thêm sau, ngoài thiết kế ban đầu; InvenTree được chọn vì nhiều trạng thái và ràng buộc "
        "hơn, đó là nhận định chứ không phải đại lượng đo được. Thiết kế ban đầu có lặp ba lần, nhưng vì hạn nộp nên không lặp.",
        group="Cách đo")
rows = [["Ứng dụng", "Bản đo → mới", "Hạng mục (PBI)", "Ca → test"]]
desc = [("Vikunja (công việc)", "001: dự án, phân quyền"),
        ("Vikunja", "002: công việc"),
        ("Gitea (mã nguồn)", "004: issue, nhãn, quyền"),
        ("InvenTree (kho)", "005: đơn mua, tồn kho")]
for k, p, (a, d) in zip(KEYS, PBI, desc):
    rows.append([a, f"{SES[k]['base']} → {SES[k]['variant']}", d, f"{PLAN[p]['cases']} → {PLAN[p]['generated']}"])
table(s, LM, 1.7, [3.35, 2.85, 4.28, 1.65], rows, row_h=0.64, size=18, head_h=0.5,
      aligns=[PP_ALIGN.LEFT, PP_ALIGN.CENTER, PP_ALIGN.LEFT, PP_ALIGN.CENTER])
text(s, LM, 5.07, CW, 0.7,
     ["Thiết kế ban đầu: 3 hạng mục × 2 cấu hình × 3 lần lặp.",
      "Thực tế: **không lặp**; bỏ hạng mục 003; thêm Gitea, InvenTree."], size=18, space=4)
caption(s, "Issue: phiếu việc hoặc báo lỗi. Mô hình claude-sonnet-5-5, Claude Code 2.1.334.",
        y=5.93, h=0.3)
delegated(s, "Duyệt kế hoạch: người ở 001; phiên Claude theo uỷ quyền ở 002, 004, 005")

# ═════════════════════════ 13. Độ đo ═════════════════════════
s = new("Ba độ đo: chạy được, lỗi tìm ra, khớp đặc tả", 2, 55,
        "Chạy được nghĩa là test đi tới được phép kiểm: đạt, hoặc fail vì phép kiểm; chia cho số test trong bản đóng băng. Về "
        "lỗi: test fail ở bản đo mà đạt ở bản mới là ứng viên, nhóm a; fail cả hai là nhóm c. Cả hai nhóm chỉ thành lỗi khi "
        "đọc tài liệu và quyết là ứng dụng sai. Độ khớp đặc tả chấm trên mười quy tắc mỗi hạng mục, chọn theo công thức chốt trước.",
        group="Cách đo")
cx = [LM, LM + 4.1, LM + 8.2]
for x, h, q in zip(cx, ["Tỉ lệ chạy được", "Lỗi", "Khớp đặc tả"], ["RQ1, RQ4", "RQ2", "RQ6"]):
    box(s, x, 1.72, 3.93, 4.6, fill=GREY)
    text(s, x + 0.2, 1.9, 2.5, 0.4, h, size=22, bold=True, color=PRI)
    text(s, x + 2.5, 1.95, 1.23, 0.35, q, size=16, color=MUTED, align=PP_ALIGN.RIGHT)
x = cx[0]
box(s, x + 0.2, 2.6, 3.53, 1.35, ["đạt + fail do phép kiểm", ("────────────", {"color": MUTED}), "N test đóng băng"],
    fill=WHITE, size=18, line=None)
text(s, x + 0.2, 4.25, 3.55, 1.9,
     ["**Chạy được ≠ kiểm đúng.**"], size=18, space=10)
x = cx[1]
rows = [["Đo → mới", "Nhóm"],
        ["fail → đạt", "**(a)** ứng viên"],
        ["fail → fail", "**(c)** cần đọc"]]
table(s, x + 0.14, 2.6, [1.6, 2.05], rows, row_h=0.45, size=16, head_h=0.45, bold_first=False, head_size=14,
      fills={(1, 0): WHITE, (1, 1): WHITE, (2, 0): WHITE, (2, 1): WHITE})
text(s, x + 0.2, 4.25, 3.55, 1.9,
     ["**Lỗi xác nhận:** đối chiếu tài liệu thấy app sai.",
      "[[Lần này do phiên Claude quyết.]]"], size=18, space=10)
x = cx[2]
box(s, x + 0.2, 2.6, 3.53, 1.35, ["**Được kiểm đúng**", "quy tắc kiểm đúng", "÷ quy tắc mẫu"],
    fill=WHITE, size=18)
box(s, x + 0.2, 4.1, 3.53, 1.35, ["**Kỳ vọng sai**", "quy tắc kiểm sai", "÷ quy tắc đã kiểm"],
    fill=WHITE, size=18)
text(s, x + 0.2, 5.62, 3.55, 0.6, "Mẫu: 10 quy tắc/hạng mục", size=18)
caption(s, "Flaky (chập chờn): test đổi kết quả giữa các lượt.",
        y=6.46)

# ═════════════════════════ 14. RQ1 ═════════════════════════
s = new(f"RQ1: trước khi sửa, {EXE_B[0]}/{EXE_B[1]} test đã chạy được", 3, 50,
        f"Trước mọi sửa chữa, test API chạy được {API_B[0]} trên {API_B[1]}; test giao diện {UI_B[0]} trên {UI_B[1]}. Giao diện "
        f"yếu hơn. Cần đọc kèm mẫu số: đây là trên test đã sinh ra. Còn {UI_MISSING} ca giao diện không sinh được; nếu tính "
        f"trên ca trong kế hoạch thì là {EXE_B[0]} trên {N_PLAN}.", group="Kết quả")
cd = CategoryChartData()
cd.categories = CATS
for name, layer in (("Test API", "api"), ("Test giao diện", "ui")):
    cd.add_series(name, [val(k, "before", layer, "executable")[0] / val(k, "before", layer, "executable")[1] for k in KEYS])
ch = s.shapes.add_chart(XL_CHART_TYPE.COLUMN_CLUSTERED, X(LM), Y(1.65), W(8.9), H(4.7), cd).chart
style_chart(ch)
va = ch.value_axis
va.minimum_scale, va.maximum_scale, va.major_unit = 0, 1.15, 0.25
va.visible = True
va.tick_labels.number_format, va.tick_labels.number_format_is_linked = '[<=1]0%;""', False
quiet_axis(va, grid=True, line=False)
quiet_axis(ch.category_axis)
pl = ch.plots[0]
pl.gap_width, pl.overlap = 70, -5
for ser, layer, col in zip(pl.series, ("api", "ui"), (PRI, GOLD)):
    paint(ser, col)
    for i, k in enumerate(KEYS):
        label(ser.points[i], frac(val(k, "before", layer, "executable")), pos=XL_LABEL_POSITION.OUTSIDE_END)
for i, (big, small) in enumerate([(frac(API_B), "test API"), (frac(UI_B), "test giao diện")]):
    box(s, 9.75, 1.85 + i * 1.75, 2.98, 1.55,
        [(big, {"size": 36, "bold": True, "color": PRI if i == 0 else INK}), (small, {"size": 18})], fill=GREY)
text(s, 9.75, 5.4, 2.98, 0.8, "chạy được, gộp bốn hạng mục", size=16, color=MUTED, align=PP_ALIGN.CENTER)
caption(s, f"Mẫu số là test đã sinh; {UI_MISSING} ca giao diện không sinh được nằm ngoài.\nTính trên {N_PLAN} ca kế hoạch: {EXE_B[0]}/{N_PLAN}.",
        y=6.3, h=0.65)

# ═════════════════════════ 15. RQ2 ═════════════════════════
s = new(f"RQ2: {sum(CONF)} lỗi được xác nhận, không lỗi nào nhờ so phiên bản", 3, 45,
        f"Phiên chạy test ghi {REC} bản ghi nghi lỗi. Sau khi kiểm lại: {sum(CONF)} được xác nhận, {sum(REJ)} bị bác, "
        f"{sum(UND)} chưa xác định, trong đó {FLAKY_ONLY} bản ghi chỉ đến từ test chập chờn. So hai phiên bản chỉ cho "
        f"{sum(CAND)} ứng viên, đều ở hạng mục 002, chưa cái nào xác nhận được. Cả sáu lỗi nằm ở nhóm fail cả hai bản. Quyết "
        "định là của phiên Claude.", group="Kết quả")
cd = CategoryChartData()
cd.categories = CATS
cd.add_series("Xác nhận", CONF)
cd.add_series("Bác", REJ)
cd.add_series("Chưa xác định", UND)
ch = s.shapes.add_chart(XL_CHART_TYPE.COLUMN_STACKED, X(LM), Y(1.95), W(7.6), H(4.3), cd).chart
style_chart(ch)
text(s, LM, 1.62, 7.6, 0.32, "Số bản ghi nghi lỗi theo hạng mục", size=16, color=MUTED, align=PP_ALIGN.CENTER)
va = ch.value_axis
va.minimum_scale, va.maximum_scale, va.major_unit = 0, 10, 2
quiet_axis(va, grid=True, line=False)
quiet_axis(ch.category_axis)
pl = ch.plots[0]
pl.gap_width, pl.overlap = 60, 100
for ser, vals, col, fc in zip(pl.series, (CONF, REJ, UND), (PRI, GOLD, LINE), (WHITE, INK, INK)):
    paint(ser, col)
    for i, v in enumerate(vals):
        if v:
            label(ser.points[i], str(v), color=fc, pos=XL_LABEL_POSITION.CENTER, bold=True)
        else:
            label(ser.points[i], " ")
box(s, 8.55, 1.75, 4.18, 2.05,
    [(f"{sum(CONF)} / {REC}", {"size": 44, "bold": True, "color": ACC}),
     ("nghi lỗi được xác nhận", {"size": 18})], fill=GTINT)
box(s, 8.55, 4.0, 4.18, 2.1,
    [(f"{joined(CAND)}", {"size": 32, "bold": True, "color": PRI}),
     ("ứng viên (a) mỗi hạng mục; chưa cái nào xác nhận", {"size": 18})], fill=GREY, pad=0.2)
delegated(s, "Quyết bởi phiên Claude theo uỷ quyền, không phải người (004, 005: đã biết kết quả chấm)")

# ═════════════════════════ 16. Sáu lỗi ═════════════════════════
s = new("Sáu lỗi được xác nhận: ứng dụng làm khác điều đã viết", 3, 75,
        "Sáu lỗi, nói bằng lời thường. Vikunja: ngày hoàn thành do người gửi vẫn được lưu khi tạo. Gitea: lọc hai nhãn đáng ra "
        "lấy phiếu có một trong hai, lại chỉ lấy phiếu có cả hai; và tạo được phiếu mang hai nhãn loại trừ nhau. InvenTree: sửa "
        "vài trường của dòng đơn mua bị từ chối; hàng nhận về không vào vị trí ghi ở dòng; đếm tồn ra đúng số cũ thì không ghi "
        "ngày kiểm kê. Ba lỗi có dấu sao còn cách hiểu khác, em để ở slide dự phòng.", group="Kết quả")
rows = [["Ứng dụng", "Đặc tả, tài liệu nói", "Ứng dụng thực tế làm"],
        ["Vikunja", "Ngày hoàn thành do máy chủ đặt", "Tạo việc đã xong: lưu ngày người gọi gửi"],
        ["Gitea *", "Lọc nhãn: lấy issue có bất kỳ nhãn nào", "Chỉ trả issue mang đủ mọi nhãn"],
        ["Gitea", "Mỗi nhóm nhãn loại trừ: nhiều nhất một nhãn", "Tạo issue kèm hai nhãn cùng nhóm: giữ cả hai"],
        ["InvenTree", "Được sửa riêng vài trường của dòng đơn mua", "Từ chối nếu không gửi lại mã đơn, mã hàng"],
        ["InvenTree *", "Nhận hàng: vị trí ghi ở dòng thắng vị trí của đơn", "Gọi API không nêu vị trí: vào vị trí của đơn"],
        ["InvenTree *", "“Last Stocktake”: ngày món tồn được đếm gần nhất", "Đếm ra đúng số đang có: không ghi ngày"]]
table(s, LM, 1.6, [2.25, 4.98, 4.9], rows, row_h=0.69, size=18, head_h=0.42)
caption(s, "* Có giới hạn: còn cách hiểu khác. Nhãn loại trừ: dạng “nhóm/giá trị”. Cả sáu còn ở bản mới.", y=6.2, h=0.28)
delegated(s, "Phiên Claude xác nhận theo uỷ quyền; chưa có người kiểm", y=6.55, h=0.42)

# ═════════════════════════ 17. RQ3 ═════════════════════════
b0 = "b0-001"
q1 = "qckit-001"
s = new("RQ3: chưa đo được lợi thế so với không dùng plugin", 3, 45,
        "Đối chứng B0 là Claude Code không có plugin, cùng đầu vào, chỉ trên hạng mục 001. B0 sinh nhiều test hơn và chạy được "
        "hết. Hai bên lộ cùng năm hành vi fail, đều không có ứng viên và không có lỗi xác nhận. Chênh một quy tắc ở độ khớp "
        "không có ý nghĩa vì phụ thuộc một cách diễn giải. Mỗi bên chỉ một phiên, nên không kết luận bên nào tốt hơn.",
        group="Kết quả")
def sc(k):
    a = RUN[k]["score"]["final"]["all"]
    return f"{a['candidate']}  ·  {DEF[k]['confirmed']}"


rows = [["Hạng mục 001 (Vikunja)", "QC Kit", "B0: không plugin"],
        ["Số test sinh ra", str(val(q1, "before", "all", "executable")[1]), str(val(b0, "before", "all", "executable")[1])],
        ["Chạy được, trước sửa", frac(val(q1, "before", "all", "executable")), frac(val(b0, "before", "all", "executable"))],
        ["Đạt, sau sửa", frac(val(q1, "after", "all", "pass")), frac(val(b0, "after", "all", "pass"))],
        ["Nghi lỗi (cùng 5 hành vi)", str(DEF[q1]["records"]), str(DEF[b0]["records"])],
        ["Ứng viên (a)  ·  lỗi xác nhận", sc(q1), sc(b0)],
        ["Quy tắc mẫu được kiểm đúng", f"{RQ6[q1]['all']['correct']}/10", f"{RQ6[b0]['all']['correct']}/10"]]
table(s, LM, 1.68, [5.53, 3.3, 3.3], rows, row_h=0.52, size=18, head_h=0.48,
      aligns=[PP_ALIGN.LEFT, PP_ALIGN.CENTER, PP_ALIGN.CENTER])
caption(s, "Một phiên mỗi bên. Lời nhắc cho B0 viết sau khi đã thấy kết quả QC Kit.\nChênh 10/10 và 9/10 không có ý nghĩa.",
        y=5.46, h=0.68)
delegated(s, "Phiên Claude quyết lỗi và chấm; lỗi của B0 không được kiểm riêng")

# ═════════════════════════ 18. RQ4 ═════════════════════════
GAIN = EXE_A[0] - EXE_B[0]
s = new(f"RQ4: vòng sửa chỉ giúp thêm {GAIN} test chạy được", 3, 35,
        "Vòng sửa chỉ xảy ra ở hai hạng mục của Vikunja, mỗi hạng mục một vòng, thêm tổng cộng ba test chạy được. Thay đổi chỉ "
        "là cách chờ hoặc cách định vị phần tử trên trang, không phép kiểm nào bị đổi. InvenTree còn ba test không chạy được "
        "nhưng phiên không sửa. Số quá nhỏ để nói vòng sửa đáng giá bao nhiêu.", group="Kết quả")
rows = [["Hạng mục", "Trước", "Sau", "Vòng sửa", "Test đổi"]]
for k, c in zip(KEYS, CATS):
    rows.append([c, frac(val(k, "before", "all", "executable")), frac(val(k, "after", "all", "executable")),
                 str(RUN[k]["repairRounds"]), str(RUN[k]["changedBodies"])])
table(s, LM, 1.75, [2.95, 1.45, 1.45, 1.65, 1.5], rows, row_h=0.66, size=18, head_h=0.52,
      aligns=[PP_ALIGN.LEFT] + [PP_ALIGN.CENTER] * 4)
box(s, 9.95, 1.8, 2.78, 3.16,
    [(f"+{GAIN}", {"size": 66, "bold": True, "color": PRI}), ("test chạy được, cả bốn hạng mục", {"size": 18})],
    fill=GREY)
text(s, LM, 5.35, CW, 0.9,
     ["Chỉ đổi cách chờ hoặc **locator** (cách chỉ ra phần tử); không đổi phép kiểm.",
      "InvenTree còn 3 test không chạy được, 2 chập chờn."], size=18, space=8)
caption(s, "Số chạy được tính trên test đã sinh. H2 không được kiểm.", y=6.45)

# ═════════════════════════ 19. RQ6 ═════════════════════════
s = new(f"RQ6: kiểm đúng {R_ALL[0]}/40 quy tắc mẫu, nhưng tuỳ người đọc", 3, 55,
        f"Trên bốn mươi quy tắc mẫu, bộ test kiểm đúng {R_ALL[0]}, không thấy kỳ vọng sai; chỉ tính test chạy được thì {R_RUN[0]}. "
        "Hai quy tắc chưa kiểm của Gitea nằm ở ca giao diện bị bỏ. Nhưng người chấm InvenTree ghi rõ: nếu hiểu chặt theo câu "
        f"trích thì chỉ {STRICT['correct']} trên {S_TOTAL}, và {STRICT['contradict']} trên {S_JUDGED} quy tắc có kỳ vọng sai. Vì "
        "vậy đây không phải số đo khách quan. Người chấm là phiên Claude, cùng họ mô hình đã viết test.", group="Kết quả")
cd = CategoryChartData()
labels6 = CATS + ["005 đọc chặt"]
data6 = [RQ6[k]["all"] for k in KEYS] + [STRICT]
cd.categories = labels6
for name, key in (("Kiểm đúng", "correct"), ("Có kiểm sai", "contradict"), ("Chưa kiểm", "unchecked")):
    cd.add_series(name, [d[key] for d in data6])
ch = s.shapes.add_chart(XL_CHART_TYPE.BAR_STACKED, X(LM), Y(1.95), W(8.2), H(4.3), cd).chart
style_chart(ch)
text(s, LM, 1.62, 8.2, 0.32, "10 quy tắc mẫu mỗi hạng mục", size=16, color=MUTED, align=PP_ALIGN.CENTER)
ca = ch.category_axis
ca.reverse_order = True
quiet_axis(ca)
va = ch.value_axis
va.minimum_scale, va.maximum_scale, va.major_unit = 0, 10, 2
quiet_axis(va, grid=True, line=False)
va.visible = False
pl = ch.plots[0]
pl.gap_width, pl.overlap = 45, 100
for ser, key, col, fc in zip(pl.series, ("correct", "contradict", "unchecked"), (MUTED, PRI, LINE), (WHITE, WHITE, INK)):
    paint(ser, col)
    for i, d in enumerate(data6):
        if d[key]:
            label(ser.points[i], str(d[key]), color=fc, pos=XL_LABEL_POSITION.CENTER, bold=True)
        else:
            label(ser.points[i], " ")
box(s, 9.15, 1.75, 3.58, 2.1,
    [(f"{R_ALL[0]}/40", {"size": 36, "bold": True, "color": INK}),
     (f"kiểm đúng; kỳ vọng sai {R_ALL[1]}/{R_ALL[0] + R_ALL[1]}", {"size": 18}),
     (f"chỉ test chạy được: {R_RUN[0]}/40", {"size": 16, "color": MUTED})], fill=GREY)
box(s, 9.15, 4.05, 3.58, 2.1,
    [(f"{STRICT['correct']}/{S_TOTAL}", {"size": 36, "bold": True, "color": ACC}),
     (f"InvenTree nếu đọc chặt; kỳ vọng sai {STRICT['contradict']}/{S_JUDGED}", {"size": 18})], fill=GTINT)
delegated(s, "Chấm bởi các phiên Claude theo uỷ quyền, không có người chấm")

# ═════════════════════════ 20. Vì sao cao ═════════════════════════
s = new("Số cao chưa chứng minh test tốt, hay nhờ QC Kit", 4, 50,
        "Vì sao tỉ lệ cao? Gần như cao ngay từ đầu, còn nhờ đâu thì đề tài chưa tách được; bên trái chỉ là giả thuyết. Bên phải "
        "là lý do phải đọc thận trọng: đối chứng không plugin cũng chạy được hết. Hai test InvenTree đòi yêu cầu sai phải bị từ "
        "chối; ứng dụng có từ chối, nhưng vì thiếu trường khác, nên phép kiểm đạt vì lý do sai. Một phép kiểm ở Gitea thì đạt "
        "dù ứng dụng hiểu quy tắc thế nào.", group="Thảo luận")
text(s, LM, 1.72, 5.9, 0.4, "Có thể làm số cao (giả thuyết)", size=22, bold=True, color=PRI)
for i, t_ in enumerate([f"Đa số là test API: {API_B[1]}/{API_B[1] + UI_B[1]}",
                        "Wiki, dữ liệu chuẩn bị riêng",
                        "Mô hình có thể đã biết ứng dụng",
                        "Wiki do cùng họ mô hình viết"]):
    box(s, LM, 2.3 + i * 1.02, 5.8, 0.86, t_, fill=GREY, size=18, align=PP_ALIGN.LEFT, pad=0.22)
text(s, 6.9, 1.72, 5.8, 0.4, "Vì sao phải đọc thận trọng", size=22, bold=True, color=ACC)
for i, (h, d) in enumerate([("Không plugin cũng cao", f"B0 chạy được {frac(val(b0, 'before', 'all', 'executable'))}"),
                            ("Đạt vì lý do sai", "005-api-03, 06: bị chặn do thiếu trường"),
                            ("Phép kiểm luôn đạt", "một phép kiểm trong 004-api-23")]):
    box(s, 6.9, 2.3 + i * 1.36, 5.83, 1.2, [(h, {"size": 20, "bold": True}), (d, {"size": 18})],
        fill=GTINT, align=PP_ALIGN.LEFT, pad=0.22)
caption(s, "005-api-03: hạng mục 005, ca API số 03. Phiên Claude phát hiện khi kiểm nghi lỗi.", y=6.45)

# ═════════════════════════ 21. Hạn chế ═════════════════════════
s = new("Hạn chế lớn nhất: không có người chấm và không lặp", 4, 50,
        "Các hạn chế chính. Cùng họ mô hình viết wiki, viết test, rồi duyệt, quyết lỗi và chấm, nên hiểu sai có thể lặp lại. "
        "Mỗi hạng mục một phiên nên không biết độ dao động. Độ khớp phụ thuộc người chấm. Ba ứng dụng mã nguồn mở mà mô hình có "
        "thể đã biết. Không có danh sách lỗi biết trước nên không biết bỏ sót bao nhiêu. Thư mục tách riêng không phải sandbox, "
        "phải soát nhật ký.", group="Thảo luận")
rows = [["Hạn chế, mối đe doạ tính đúng đắn", "Hệ quả"],
        ["Không người chấm: Claude duyệt (trừ 001), quyết, chấm", "Hiểu sai có thể không bị lộ"],
        ["Mỗi hạng mục chỉ một phiên", "Không biết độ dao động; chỉ mô tả"],
        [f"Độ khớp tuỳ người chấm: InvenTree {RQ6['qckit-005']['all']['correct']}/10 hoặc {STRICT['correct']}/10",
         "Không phải số đo khách quan"],
        ["3 ứng dụng mã nguồn mở, 4 nhóm chức năng", "Không khái quát được"],
        ["Không có danh sách lỗi biết trước", "Không biết đã bỏ sót bao nhiêu"],
        ["Thư mục đo không phải sandbox (cô lập)", "Phải soát nhật ký phiên"]]
table(s, LM, 1.7, [7.55, 4.58], rows, row_h=0.68, size=18, head_h=0.5, bold_first=False)
caption(s, "Sự cố ở B0: phiên nối lại thấy tên file có số bản mới; nhật ký: không mở file.",
        y=6.52)

# ═════════════════════════ 22. Kết luận ═════════════════════════
s = new("Quy trình đi trọn; bằng chứng về chất lượng còn yếu", 5, 40,
        "Tóm lại: test chạy được với tỉ lệ cao ngay trước khi sửa. Sáu lỗi được xác nhận, không lỗi nào nhờ so phiên bản. Chưa "
        "đo được lợi thế so với không dùng plugin. Vòng sửa giúp ít. RQ5 chưa làm. Độ khớp cao trên mẫu nhỏ nhưng phụ thuộc người "
        "chấm. Khác biệt của QC Kit là kế hoạch để duyệt, nguồn truy được và số do engine tính; giá trị của chúng chưa được đo.",
        group="Kết luận")
rows = [["Câu hỏi", "Trả lời (hạng mục 001 · 002 · 004 · 005)"],
        ["RQ1 Chạy được", joined(frac(val(k, "before", "all", "executable")) for k in KEYS) + "  trước sửa"],
        ["RQ2 Lỗi", f"{joined(CONF)}  lỗi xác nhận (Claude quyết)"],
        ["RQ3 So B0", "Không đo được lợi thế (mỗi bên một phiên, chỉ 001)"],
        ["RQ4 Vòng sửa", f"Thêm {GAIN} test chạy được; chỉ đổi cách chờ, locator"],
        ["RQ5 Schemathesis", "Không thực hiện"],
        ["RQ6 Khớp đặc tả", f"{R_ALL[0]}/40 quy tắc mẫu; InvenTree đọc chặt {STRICT['correct']}/10"]]
table(s, LM, 1.68, [3.45, 8.68], rows, row_h=0.62, size=18, head_h=0.5,
      fills={(5, 0): GREY, (5, 1): GREY})
delegated(s, "Duyệt plan (trừ 001), quyết lỗi, chấm RQ6: phiên Claude theo uỷ quyền,\nkhông phải người.",
          y=6.14, h=0.62)

# ═════════════════════════ Hướng phát triển ═════════════════════════
s = new("Việc tiếp theo: cho người chấm lại, rồi mới so sánh", 5, 25,
        "Việc cần làm trước nhất là để người quyết lại nghi lỗi và chấm lại độ khớp, có người chấm thứ hai. Sau đó chạy đủ thiết "
        "kế lặp để kiểm hai giả thuyết, đóng các kẽ hở của công cụ, và đo riêng đóng góp của wiki.", group="Kết luận")
for i, (h, d) in enumerate([("Người chấm", "quyết lại nghi lỗi, chấm lại; hai người"),
                            ("Lặp lại", "≥ 3 lần mỗi cấu hình; kiểm H1, H2; làm RQ5"),
                            ("Siết công cụ", "kiểm cấu trúc phản hồi, đóng kẽ hở, sandbox"),
                            ("Đo thêm", "đóng góp của wiki; thêm đối chứng; lỗi cấy")]):
    y = 1.8 + i * 1.22
    box(s, LM, y, 12.13, 1.02, fill=GREY)
    box(s, LM + 0.25, y + 0.2, 0.62, 0.62, str(i + 1), fill=PRI, shape=MSO_SHAPE.OVAL, pad=0, size=20, color=WHITE, bold=True)
    text(s, LM + 1.15, y, 2.8, 1.02, h, size=22, bold=True, color=PRI, anchor=MSO_ANCHOR.MIDDLE)
    text(s, LM + 4.1, y, 7.9, 1.02, d, size=18, anchor=MSO_ANCHOR.MIDDLE)

s = bare(L_SIDE)
title_box(s, raw_text(s, 3.9, 1.75, 5.85, 0.9, "XIN CẢM ƠN!", size=D_(44), bold=True, color=TC.DARK_2,
                      align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.BOTTOM))
raw_text(s, 3.9, 2.95, 5.85, 0.5, "Hỏi đáp", size=D_(24), color=INK, align=PP_ALIGN.CENTER)
add_sldnum(s)
register(s, "Xin cảm ơn! Hỏi đáp (trang kết của mẫu)", "Kết luận", 8,
         "Em xin hết. Cảm ơn thầy cô và các bạn đã lắng nghe, em xin nhận câu hỏi.")

MAIN = len(prs.slides)

# ═════════════════════════ Dự phòng ═════════════════════════
s = new("Ba lỗi “có giới hạn” và lý lẽ ngược của từng lỗi", None, 0,
        "Nếu được hỏi lỗi có chắc không: đây là lý lẽ ngược mạnh nhất đã ghi cho từng lỗi. Chi tiết và bằng chứng tái hiện nằm "
        "trong các phiếu nghi lỗi ở docs/team.", backup=True, group="Dự phòng")
rows = [["Lỗi", "Lý lẽ ngược, giới hạn của bằng chứng"],
        ["004-D1  lọc nhiều nhãn (Gitea)", "Tài liệu giao diện lại viết “mọi nhãn”: lỗi có thể ở câu mô tả"],
        ["005-D4  vị trí nhận hàng", "Câu tài liệu thuộc phần giao diện; form điền đúng vị trí của dòng"],
        ["005-D5  ngày kiểm kê", "Có thể cố ý bỏ qua món không đổi; tài liệu không nói vậy"],
        ["002-D3  ngày hoàn thành", "Có thể cố ý giữ để nhập dữ liệu cũ; 2.8.0 vẫn thế"]]
table(s, LM, 1.75, [4.25, 7.88], rows, row_h=0.86, size=18, head_h=0.52)
delegated(s, "Mọi quyết định do phiên Claude theo uỷ quyền, chưa có người kiểm")

s = new(f"{sum(REJ) + sum(UND)} nghi lỗi còn lại: {sum(REJ)} bị bác, {sum(UND)} chưa xác định", None, 0,
        "Phần lớn nghi lỗi không được xác nhận. Lý do thường gặp: nguồn mâu thuẫn nhau, nguồn chỉ mô tả mà không nói ứng dụng "
        "phải phản ứng ra sao, hành vi đã quan sát từ trước nên không tính cho công cụ, hoặc chỉ đến từ test chập chờn.",
        backup=True, group="Dự phòng")
rows = [["Nhóm", "Ví dụ"],
        ["Bác: kỳ vọng sai", "001-D3: không nguồn nào đòi lưu đủ 7 ký tự mã màu"],
        ["Bác: lỗi ở test", "005-D7: phép kiểm không đọc được giá trị trong ô nhập"],
        ["Nguồn không nói rõ", "004-D2: người chỉ đọc vẫn được gán vào issue"],
        ["Ứng viên (a), chưa xác định", "002-D2: sửa mã màu (PATCH) vẫn lưu kèm dấu #"],
        ["Hành vi đã thấy từ trước", "001-D1, D2, D5, 002-D1, D4: không tính cho công cụ"],
        ["Chỉ từ test chập chờn", "005-D8, D9"]]
table(s, LM, 1.7, [4.25, 7.88], rows, row_h=0.64, size=18, head_h=0.5)
delegated(s, "Phân loại do phiên Claude theo uỷ quyền, không phải người")

s = new("InvenTree: giao thức đo có những khác biệt phải nêu", None, 0,
        "InvenTree phải dựng khác hai ứng dụng kia. Điểm quan trọng nhất là mẫu số giao diện không được tạo cùng cách với Gitea.",
        backup=True, group="Dự phòng")
rows = [["Khác biệt", "Ảnh hưởng"],
        ["Cần lớp bọc để đưa dữ liệu về sạch", "Không đo tiến trình nền, plugin"],
        ["Phiên phân tích đầu dừng ở trang đăng nhập", "Đổi đường dẫn, chạy phiên mới"],
        ["Đủ 17 ca giao diện dù bản chụp thiếu form", "Mẫu số khác cách với Gitea"],
        ["Phiên chạy dừng vì lệnh bị từ chối, được bảo “tiếp tục”", "Không test nào bị đổi"],
        ["Phiên lập wiki có thấy nhãn hai phiên bản", "Không mù hoàn toàn"],
        ["Plan do Claude duyệt, không trả lời câu hỏi mở", "Giả định có thể vào test"]]
table(s, LM, 1.68, [7.4, 4.73], rows, row_h=0.68, size=18, head_h=0.5, bold_first=False)
delegated(s, "Duyệt PBI, plan, quyết lỗi, chấm RQ6 của InvenTree: các phiên Claude, không có người", y=6.42)

s = new("Số đầy đủ theo lớp API và giao diện", None, 0,
        "Bảng đầy đủ từ engine. Đổi thân chỉ xảy ra ở giao diện của Vikunja.", backup=True, group="Dự phòng")
rows = [["Hạng mục, lớp", "Chạy trước", "Chạy sau", "Đạt trước", "Đạt sau", "Flaky sau"]]
for k, c in zip(KEYS, CATS):
    for layer, ln in (("api", "API"), ("ui", "giao diện")):
        rows.append([f"{c}, {ln}", frac(val(k, "before", layer, "executable")), frac(val(k, "after", layer, "executable")),
                     frac(val(k, "before", layer, "pass")), frac(val(k, "after", layer, "pass")),
                     frac(val(k, "after", layer, "flaky"))])
table(s, LM, 1.62, [3.93, 1.7, 1.6, 1.65, 1.55, 1.7], rows, row_h=0.52, size=18, head_h=0.52,
      aligns=[PP_ALIGN.LEFT] + [PP_ALIGN.CENTER] * 5)
caption(s, "004, 005 không có vòng sửa nên “sau” trùng “trước”.", y=6.46)

s = new("Chấm trên bản mới hơn: phân nhóm bộ test sau sửa", None, 0,
        "Số lấy từ lệnh score, ba lượt trên bản mới hơn. Đạt cũ fail mới ở Vikunja chủ yếu do thao tác xoá đổi mã trả về ở "
        "2.8.0; giải thích đó là diễn giải của Claude, engine chỉ so loại kết quả.", backup=True, group="Dự phòng")
rows = [["Bản đo → bản mới"] + CATS]
for name, key in (("(a) fail → đạt", "candidate"), ("(c) fail → fail", "failBoth"), ("đạt → đạt", "passBoth"),
                  ("đạt → fail", "passBaseFailVariant"), ("chập chờn", "flaky"), ("không chạy được", "notRunnable"),
                  ("Tổng N", "declared")):
    rows.append([name] + [str(RUN[k]["score"]["final"]["all"][key]) for k in KEYS])
table(s, LM, 1.75, [3.33, 2.2, 2.2, 2.2, 2.2], rows, row_h=0.56, size=18, head_h=0.52,
      aligns=[PP_ALIGN.LEFT] + [PP_ALIGN.CENTER] * 4, fills={(1, j): GTINT for j in range(5)})
caption(s, "Bản đối chiếu: Vikunja 2.8.0, Gitea 1.27.3, InvenTree 1.7.5.", y=6.46)

s = new("Cách tái lập phép đo", None, 0,
        "Mã nằm ở nhánh qc-kit-v1, commit cục bộ chưa đẩy lên remote. Chạy lại sẽ không ra đúng cùng bộ test vì mô hình không "
        "xác định; bộ test đã sinh và kết quả được lưu trong thư mục bench.", backup=True, group="Dự phòng")
code = ["node bench/vikunja/make-workspace.mjs <thư-mục> --pbi 001",
        "cd <thư-mục> && claude --plugin-dir ./plugin",
        "  /qc:analyze 001        # rồi duyệt plan.md",
        "  /qc:generate 001",
        "  /qc:run-test 001",
        "  /qc:update-result 001",
        "# chấm trên bản mới, ngoài phiên Claude, từ kho mã",
        "node plugin/engine/qc.mjs score --project <thư-mục> --pbi 001",
        "  --variant 2.8.0 --variant-config <cấu hình gốc> --repeat 3"]
box(s, LM, 1.75, CW, 3.55, [(c, {"font": MONO, "size": 18, "color": GTINT if c.startswith("#") else WHITE}) for c in code],
    fill=INK, align=PP_ALIGN.LEFT, pad=0.3).fill.fore_color.brightness = 0.15
text(s, LM, 5.55, CW, 1.1,
     ["Nhánh qc-kit-v1; commit c3b6c58, 95cf205, f86e8a5.",
      "Kết quả: bench/<ứng dụng>/ket-qua/; phiếu: docs/team/."], size=18, space=6)


# ───────────────────────── mục (section) của PowerPoint ─────────────────────────
def add_sections():
    p14 = "http://schemas.microsoft.com/office/powerpoint/2010/main"
    ids = [e.get("id") for e in prs.slides._sldIdLst]
    groups = []
    for sid, (_, _, g, _, _) in zip(ids, SLIDES):
        if not groups or groups[-1][0] != g:
            groups.append((g, []))
        groups[-1][1].append(sid)
    root = prs.part._element
    ext_lst = root.find(qn("p:extLst"))
    if ext_lst is None:
        ext_lst = etree.SubElement(root, qn("p:extLst"))
    ext = etree.SubElement(ext_lst, qn("p:ext"), uri="{521415D9-36F7-43E2-AB2F-B90AF26B5E84}")
    lst = etree.SubElement(ext, f"{{{p14}}}sectionLst", nsmap={"p14": p14})
    for name, members in groups:
        sec = etree.SubElement(lst, f"{{{p14}}}section", name=name,
                               id="{%s}" % str(uuid.uuid5(uuid.NAMESPACE_URL, "qc-" + name)).upper())
        inner = etree.SubElement(sec, f"{{{p14}}}sldIdLst")
        for m in members:
            etree.SubElement(inner, f"{{{p14}}}sldId", id=m)


add_sections()
prs.core_properties.title = "Sinh test API và test giao diện từ đặc tả bằng Claude Code (đề tài C2)"
prs.core_properties.author = ""
prs.core_properties.last_modified_by = ""
prs.core_properties.subject = ""
prs.core_properties.comments = ""
prs.core_properties.revision = 1
prs.core_properties.created = prs.core_properties.modified = datetime(2026, 12, 6)
prs.core_properties.keywords = ""
prs.core_properties.category = ""
prs.save(OUT)

secs = sum(x[3] for x in SLIDES)
print(f"Đã ghi {OUT}")
print(f"Slide chính: {MAIN}; dự phòng: {len(prs.slides) - MAIN}; thời lượng: {secs} giây = {secs // 60} phút {secs % 60} giây")
for i, x in enumerate(SLIDES, 1):
    print(f"{i:2d}. [{x[3]:>3}s] {x[1]}")
