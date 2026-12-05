"""Chuyển bao-cao.md thành bao-cao.docx (A4). Chạy: python docs/report/xuat-word.py

Chỉ cần Python và markdown-it-py (đã có trên máy); file .docx được ghi bằng thư viện chuẩn.
Chỗ [CHỜ SỐ...] và [ĐIỀN...] được tô vàng để dễ tìm.
"""
import re
import sys
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

from markdown_it import MarkdownIt

HERE = Path(__file__).resolve().parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "bao-cao.md"
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else SRC.with_suffix(".docx")

TEXT_WIDTH = 11906 - 2 * 1020  # A4, lề 1,8 cm (đơn vị twip)
PLACEHOLDER = re.compile(r"(\[(?:CHỜ SỐ|ĐIỀN)[^\]]*\])")
NS = ('xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"')


def run(text, bold=False, italic=False, code=False):
    out = []
    for i, part in enumerate(PLACEHOLDER.split(text)):
        if not part:
            continue
        props = ""
        if code:
            props += '<w:rStyle w:val="CodeChar"/>'
        if bold:
            props += "<w:b/>"
        if italic:
            props += "<w:i/>"
        if i % 2:
            props += '<w:highlight w:val="yellow"/>'
        out.append(f'<w:r><w:rPr>{props}</w:rPr><w:t xml:space="preserve">{escape(part)}</w:t></w:r>')
    return "".join(out)


def inline(token, bold=False):
    out, strong, em, buf = [], int(bold), 0, ""

    def flush():
        nonlocal buf
        if buf:
            out.append(run(buf, strong > 0, em > 0))
            buf = ""

    for c in token.children or []:
        if c.type in ("text", "text_special"):
            buf += c.content
        elif c.type == "softbreak":
            buf += " "
        elif c.type == "code_inline":
            flush()
            out.append(run(c.content, strong > 0, em > 0, code=True))
        elif c.type == "hardbreak":
            flush()
            out.append("<w:r><w:br/></w:r>")
        elif c.type in ("strong_open", "strong_close", "em_open", "em_close"):
            flush()
            step = 1 if c.type.endswith("open") else -1
            if c.type.startswith("strong"):
                strong += step
            else:
                em += step
    flush()
    return "".join(out)


def para(content, style=None, num=None, extra=""):
    props = f'<w:pStyle w:val="{style}"/>' if style else ""
    if num:
        props += f'<w:numPr><w:ilvl w:val="0"/><w:numId w:val="{num}"/></w:numPr>'
    return f"<w:p><w:pPr>{props}{extra}</w:pPr>{content}</w:p>"


def plain(token):
    return "".join(c.content for c in token.children or [] if c.type in ("text", "code_inline"))


def column_widths(rows):
    count = len(rows[0])
    low, want = [], []
    for col in range(count):
        texts = [plain(r[col]) for r in rows]
        word = max((len(w) for t in texts for w in t.split()), default=1)
        longest = max(len(t) for t in texts)
        low.append(min(word, 16) * 100 + 170)
        want.append(max(min(longest, 220) ** 0.75, 1))
    spare = TEXT_WIDTH - sum(low)
    if spare < 0:
        return [w * TEXT_WIDTH // sum(low) for w in low]
    return [int(l + spare * w / sum(want)) for l, w in zip(low, want)]


def table(rows):
    widths = column_widths(rows)
    border = "".join(f'<w:{s} w:val="single" w:sz="4" w:color="808080"/>'
                     for s in ("top", "left", "bottom", "right", "insideH", "insideV"))
    xml = [f'<w:tbl><w:tblPr><w:tblW w:w="{sum(widths)}" w:type="dxa"/><w:tblBorders>{border}</w:tblBorders>'
           '<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="70" w:type="dxa"/>'
           '<w:right w:w="70" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>']
    xml += [f'<w:gridCol w:w="{w}"/>' for w in widths]
    xml.append("</w:tblGrid>")
    for index, row in enumerate(rows):
        head = index == 0
        xml.append("<w:tr><w:trPr><w:cantSplit/>" + ("<w:tblHeader/>" if head else "") + "</w:trPr>")
        for cell, width in zip(row, widths):
            shade = '<w:shd w:val="clear" w:color="auto" w:fill="D9E2F3"/>' if head else ""
            xml.append(f'<w:tc><w:tcPr><w:tcW w:w="{width}" w:type="dxa"/>{shade}</w:tcPr>'
                       f'{para(inline(cell, bold=head), "TableText")}</w:tc>')
        xml.append("</w:tr>")
    xml.append("</w:tbl>")
    return "".join(xml) + para("", "Gap")


def convert(markdown):
    tokens = MarkdownIt("commonmark").enable("table").parse(markdown)
    body, lists, ordered = [], [], []
    rows, quote, heading, item_open = None, 0, 0, False
    for t in tokens:
        if t.type == "heading_open":
            heading = int(t.tag[1])
        elif t.type == "heading_close":
            heading = 0
        elif t.type == "blockquote_open":
            quote += 1
        elif t.type == "blockquote_close":
            quote -= 1
        elif t.type == "bullet_list_open":
            lists.append(1)
        elif t.type == "ordered_list_open":
            ordered.append(len(ordered) + 2)  # mỗi danh sách số đánh lại từ 1
            lists.append(ordered[-1])
        elif t.type in ("bullet_list_close", "ordered_list_close"):
            lists.pop()
        elif t.type == "list_item_open":
            item_open = True
        elif t.type == "table_open":
            rows = []
        elif t.type == "tr_open":
            rows.append([])
        elif t.type == "table_close":
            body.append(table(rows))
            rows = None
        elif t.type == "fence":
            body += [para(run(line), "Code") for line in t.content.rstrip("\n").split("\n")]
        elif t.type == "inline":
            if rows is not None:
                rows[-1].append(t)
            elif heading:
                style = {1: "Title", 2: "Heading1"}.get(heading, "Heading2")
                body.append(para(inline(t), style))
            elif lists and item_open:
                body.append(para(inline(t), "ListText", num=lists[-1]))
                item_open = False
            else:
                body.append(para(inline(t), "Quote" if quote else None))
    return "".join(body), ordered


def style(sid, name, size, bold=False, before=0, after=80, font=None, color=None, ppr="", kind="paragraph"):
    rpr = f'<w:sz w:val="{size}"/><w:szCs w:val="{size}"/>'
    if font:
        rpr = f'<w:rFonts w:ascii="{font}" w:hAnsi="{font}" w:cs="{font}"/>' + rpr
    if bold:
        rpr = "<w:b/>" + rpr
    if color:
        rpr += f'<w:color w:val="{color}"/>'
    if kind == "character":
        return f'<w:style w:type="character" w:styleId="{sid}"><w:name w:val="{name}"/><w:rPr>{rpr}</w:rPr></w:style>'
    default = ' w:default="1"' if sid == "Normal" else ""
    base = "" if sid == "Normal" else '<w:basedOn w:val="Normal"/>'
    return (f'<w:style w:type="paragraph" w:styleId="{sid}"{default}><w:name w:val="{name}"/>{base}'
            f'<w:pPr>{ppr}<w:spacing w:before="{before}" w:after="{after}" w:line="240" w:lineRule="auto"/></w:pPr>'
            f"<w:rPr>{rpr}</w:rPr></w:style>")


def styles():
    keep = "<w:keepNext/>"
    items = [
        style("Normal", "Normal", 21, after=80, font="Times New Roman"),
        style("Title", "Title", 30, True, after=120, color="1F3864", ppr=keep),
        style("Heading1", "heading 1", 25, True, 160, 80, color="1F3864", ppr=keep + '<w:outlineLvl w:val="0"/>'),
        style("Heading2", "heading 2", 22, True, 100, 60, color="1F3864", ppr=keep + '<w:outlineLvl w:val="1"/>'),
        style("TableText", "Table Text", 17, after=0),
        style("ListText", "List Text", 21, after=30),
        style("Quote", "Quote", 20, after=80, ppr='<w:ind w:left="340"/>'),
        style("Code", "Code", 15, after=0, font="Consolas", ppr='<w:shd w:val="clear" w:color="auto" w:fill="F2F2F2"/>'),
        style("Gap", "Table Gap", 8, after=0),
        style("CodeChar", "Code Char", 18, font="Consolas", kind="character"),
    ]
    return f"<w:styles {NS}>{''.join(items)}</w:styles>"


def numbering(ordered):
    def abstract(i, fmt, text):
        return (f'<w:abstractNum w:abstractNumId="{i}"><w:lvl w:ilvl="0"><w:start w:val="1"/>'
                f'<w:numFmt w:val="{fmt}"/><w:lvlText w:val="{text}"/>'
                '<w:pPr><w:ind w:left="567" w:hanging="340"/></w:pPr></w:lvl></w:abstractNum>')

    xml = [abstract(0, "bullet", "•"), abstract(1, "decimal", "%1."),
           '<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>']
    xml += [f'<w:num w:numId="{n}"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0">'
            '<w:startOverride w:val="1"/></w:lvlOverride></w:num>' for n in ordered]
    return f"<w:numbering {NS}>{''.join(xml)}</w:numbering>"


def main():
    body, ordered = convert(SRC.read_text(encoding="utf-8"))
    section = ('<w:sectPr><w:footerReference w:type="default" r:id="rId3"/><w:pgSz w:w="11906" w:h="16838"/>'
               '<w:pgMar w:top="1020" w:right="1020" w:bottom="1020" w:left="1020" w:header="500" '
               'w:footer="500" w:gutter="0"/></w:sectPr>')
    footer = (f'<w:ftr {NS}><w:p><w:pPr><w:jc w:val="center"/></w:pPr>'
              '<w:fldSimple w:instr="PAGE"><w:r><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>')
    ct = "application/vnd.openxmlformats-officedocument.wordprocessingml"
    rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    parts = {
        "[Content_Types].xml":
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            + "".join(f'<Override PartName="/word/{n}.xml" ContentType="{ct}.{k}+xml"/>' for n, k in
                      (("document", "document.main"), ("styles", "styles"),
                       ("numbering", "numbering"), ("footer", "footer")))
            + "</Types>",
        "_rels/.rels":
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            f'<Relationship Id="rId1" Type="{rel}/officeDocument" Target="word/document.xml"/></Relationships>',
        "word/_rels/document.xml.rels":
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            + "".join(f'<Relationship Id="rId{i}" Type="{rel}/{n}" Target="{n}.xml"/>'
                      for i, n in enumerate(("styles", "numbering", "footer"), 1))
            + "</Relationships>",
        "word/document.xml": f"<w:document {NS}><w:body>{body}{section}</w:body></w:document>",
        "word/styles.xml": styles(),
        "word/numbering.xml": numbering(ordered),
        "word/footer.xml": footer,
    }
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as z:
        for name, xml in parts.items():
            z.writestr(name, '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + xml)
    print(f"Đã ghi {OUT}")


if __name__ == "__main__":
    main()
