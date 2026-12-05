param([string]$Template, [string]$Out, [string]$Diagram)
$ErrorActionPreference = 'Stop'

function C([int]$r, [int]$g, [int]$b) { return $r + 256 * $g + 65536 * $b }
$RED = C 192 0 0; $DARK = C 34 34 34; $GREY = C 96 96 96; $WHITE = C 255 255 255
$TINT = C 251 236 236; $PALE = C 246 246 246; $LINE = C 214 214 214
$GREEN = C 46 125 50; $AMBER = C 191 120 0; $CODEBG = C 36 36 40; $CODEFG = C 230 230 230
$FONT = 'Lato'

function Txt($s, [string]$text, $l, $t, $w, $h, $size, $color, [bool]$bold = $false, [int]$align = 1) {
  $tb = $s.Shapes.AddTextbox(1, $l, $t, $w, $h)
  $tf = $tb.TextFrame; $tf.WordWrap = -1; $tf.AutoSize = 0
  $tf.MarginLeft = 0; $tf.MarginRight = 0; $tf.MarginTop = 0; $tf.MarginBottom = 0
  $r = $tf.TextRange; $r.Text = $text
  $r.Font.Name = $FONT; $r.Font.Size = [single]$size; $r.Font.Color.RGB = $color
  $r.Font.Bold = $(if ($bold) { -1 } else { 0 })
  $r.ParagraphFormat.Alignment = $align
  return $tb
}
function Bullets($tb, [double]$after = 4) {
  $r = $tb.TextFrame.TextRange
  $r.ParagraphFormat.Bullet.Visible = -1
  $r.ParagraphFormat.Bullet.Character = 8226
  $r.ParagraphFormat.SpaceAfter = [single]$after
  $tb.TextFrame.Ruler.Levels.Item(1).FirstMargin = 0
  $tb.TextFrame.Ruler.Levels.Item(1).LeftMargin = 12
}
function Box($s, $l, $t, $w, $h, $fill, $line = $null, [int]$shape = 5) {
  $b = $s.Shapes.AddShape($shape, $l, $t, $w, $h)
  if ($shape -eq 5) { $b.Adjustments.Item(1) = 0.06 }
  $b.Fill.ForeColor.RGB = $fill; $b.Fill.Solid()
  if ($null -ne $line) { $b.Line.ForeColor.RGB = $line; $b.Line.Weight = 0.75 } else { $b.Line.Visible = 0 }
  $b.Shadow.Visible = 0
  return $b
}
function Num($s, [string]$n, $l, $t, $d = 28) {
  $c = Box $s $l $t $d $d $RED $null 9
  $r = $c.TextFrame.TextRange; $r.Text = $n; $r.Font.Name = $FONT; $r.Font.Size = 14; $r.Font.Bold = -1; $r.Font.Color.RGB = $WHITE
  $c.TextFrame.MarginLeft = 0; $c.TextFrame.MarginRight = 0; $c.TextFrame.MarginTop = 0; $c.TextFrame.MarginBottom = 0
  $r.ParagraphFormat.Alignment = 2; $c.TextFrame.VerticalAnchor = 3
}
function Table($s, $data, $l, $t, $w, $colW, $size) {
  $rows = $data.Count; $cols = $data[0].Count
  $shp = $s.Shapes.AddTable($rows, $cols, $l, $t, $w, 20 * $rows)
  $tbl = $shp.Table
  for ($j = 1; $j -le $cols; $j++) { $tbl.Columns.Item($j).Width = $colW[$j - 1] }
  for ($i = 1; $i -le $rows; $i++) {
    for ($j = 1; $j -le $cols; $j++) {
      $cell = $tbl.Cell($i, $j); $tf = $cell.Shape.TextFrame
      $tf.MarginLeft = 5; $tf.MarginRight = 5; $tf.MarginTop = 3; $tf.MarginBottom = 3
      $r = $tf.TextRange; $r.Text = [string]$data[$i - 1][$j - 1]
      $r.Font.Name = $FONT; $r.Font.Size = [single]$size
      if ($i -eq 1) { $cell.Shape.Fill.ForeColor.RGB = $RED; $r.Font.Color.RGB = $WHITE; $r.Font.Bold = -1 }
      else { $cell.Shape.Fill.ForeColor.RGB = $(if ($i % 2 -eq 0) { $WHITE } else { $PALE }); $r.Font.Color.RGB = $DARK; $r.Font.Bold = 0 }
    }
  }
  for ($i = 1; $i -le $rows; $i++) { $tbl.Rows.Item($i).Height = 10 }
  return $shp
}
function Notes($s, [string]$text) {
  # notes body = placeholder of type ppPlaceholderBody (2); create a text box on the notes page if the master has none
  $np = $s.NotesPage.Item(1)
  foreach ($sh in $np.Shapes) {
    try { if ($sh.PlaceholderFormat.Type -eq 2) { $sh.TextFrame.TextRange.Text = $text; return } } catch {}
  }
  $tb = $np.Shapes.AddTextbox(1, 40, 420, 460, 200); $tb.TextFrame.TextRange.Text = $text
}

$pp = New-Object -ComObject PowerPoint.Application
try {
  $pres = $pp.Presentations.Open($Template, $false, $false, $true); try { $pres.Windows.Item(1).WindowState = 2 } catch {}
  $L_DIV = $pres.SlideMaster.CustomLayouts.Item(4)   # red, centred title
  $L_CON = $pres.SlideMaster.CustomLayouts.Item(7)   # title bar + footer logo
  $script:pos = $pres.Slides.Count                    # insert before the thank-you slide

  function NewContent([string]$title) {
    $s = $pres.Slides.AddSlide($script:pos, $L_CON); $script:pos++
    $s.Shapes.Placeholders.Item(1).TextFrame.TextRange.Text = $title
    $s.Shapes.Placeholders.Item(2).Delete()
    return $s
  }
  function NewDivider([string]$title) {
    $s = $pres.Slides.AddSlide($script:pos, $L_DIV); $script:pos++
    $s.Shapes.Placeholders.Item(1).TextFrame.TextRange.Text = $title
    return $s
  }

  # ---- slide 2: title (template text replaced) ----
  $s2 = $pres.Slides.Item(2)
  foreach ($sh in $s2.Shapes) {
    if ($sh.HasTextFrame -and $sh.TextFrame.HasText) {
      $t = $sh.TextFrame.TextRange.Text
      if ($t -like 'Tìm hiểu*') { $sh.TextFrame.TextRange.Text = 'Sinh test tự động từ đặc tả OpenAPI và kịch bản người dùng bằng LLM' }
      elseif ($t -like 'GVHD*') { $sh.TextFrame.TextRange.Text = "Đánh giá tỉ lệ chạy được và khả năng phát hiện lỗi`rPlaywright · Gemini · mutation testing" }
    }
  }
  Notes $s2 'Đề tài: công cụ sinh test Playwright từ đặc tả OpenAPI và từ kịch bản người dùng, kết hợp bộ sinh xác định với LLM, và đo cả tỉ lệ chạy được lẫn khả năng phát hiện lỗi.'

  # ---- agenda ----
  $s = NewContent 'Nội dung'
  $items = @(
    @('Bài toán và câu hỏi nghiên cứu', 'Vì sao test "chạy được" chưa đủ · 5 câu hỏi nghiên cứu'),
    @('Thiết kế công cụ và phương pháp đánh giá', 'Sinh xác định, LLM, hybrid · bộ chặn mã · vòng sửa · lỗi gieo và mutation'),
    @('Thực nghiệm và kết quả', '3 ứng dụng · 9 cấu hình · kết quả theo RQ1–RQ5'),
    @('Kết luận và hướng phát triển', 'LLM bổ sung, không thay thế · hạn chế · việc tiếp theo'))
  for ($i = 0; $i -lt 4; $i++) {
    $y = 62 + 66 * $i
    Num $s ([string]($i + 1)) 60 ($y + 2) 32
    $null = Txt $s $items[$i][0] 110 $y 560 24 20 $DARK $true
    $null = Txt $s $items[$i][1] 110 ($y + 26) 560 18 13 $GREY
  }
  Notes $s 'Bốn phần: bài toán, thiết kế và cách đo, kết quả thực nghiệm, kết luận.'

  # ---- section 1 ----
  $s = NewDivider '1. Bài toán và câu hỏi nghiên cứu'

  $s = NewContent 'Test chạy được chưa chắc bắt được lỗi'
  $null = Box $s 30 52 390 128 $TINT
  $null = Txt $s 'Công cụ dựa trên schema' 44 62 362 20 15 $RED $true
  $tb = Txt $s "RESTler, EvoMaster, Schemathesis phủ tốt kiểu dữ liệu, giới hạn, mã lỗi`rKhông đọc được quy tắc nghiệp vụ viết bằng chữ trong phần mô tả" 44 88 362 84 13 $DARK
  Bullets $tb
  $null = Box $s 30 192 390 128 $TINT
  $null = Txt $s 'Mô hình ngôn ngữ lớn (LLM)' 44 202 362 20 15 $RED $true
  $tb = Txt $s "Đọc được mô tả nghiệp vụ`rNhưng test có thể không chạy được, hoặc chạy được mà assertion quá yếu để bắt lỗi" 44 228 362 84 13 $DARK
  Bullets $tb
  $null = Txt $s '≥ 97,8%' 445 58 245 46 40 $RED $true
  $null = Txt $s 'test chạy được, ở mọi cấu hình đã thử' 445 106 245 18 12 $GREY
  $null = Txt $s '35–93%' 445 146 245 46 40 $DARK $true
  $null = Txt $s 'mutation score giữa các cấu hình' 445 194 245 18 12 $GREY
  $null = Txt $s 'Vì vậy đề tài đo khả năng phát hiện lỗi, không chỉ tỉ lệ pass.' 445 246 245 60 14 $DARK $true
  Notes $s 'Hai hướng có điểm mù khác nhau. Số liệu của chính đề tài cho thấy: mọi cấu hình đều chạy được gần 100%, nhưng mutation score dao động từ 35% đến 93%. Chạy được không nói lên chất lượng test.'

  $s = NewContent 'Năm câu hỏi nghiên cứu'
  $data = @(
    @('', 'Câu hỏi', 'Giả thuyết ban đầu'),
    @('RQ1', 'LLM có tăng khả năng phát hiện lỗi so với bộ sinh xác định từ schema?', 'Có, với lỗi cần hiểu quy tắc nghiệp vụ hoặc chuỗi nhiều bước'),
    @('RQ2', 'Chỉ dùng LLM có đủ không?', 'Không: mutation score thấp hơn, bỏ sót lỗi biên'),
    @('RQ3', 'Vòng tự sửa ảnh hưởng thế nào đến tỉ lệ chạy được?', 'Lớn với test UI, nhỏ với test API'),
    @('RQ4', 'Accessibility snapshot có giúp sinh test UI không?', 'Có: pass ngay lần đầu cao hơn'),
    @('RQ5', 'Thiết kế prompt có quan trọng không?', 'Prompt có quy tắc tốt hơn prompt trần'))
  $null = Table $s $data 30 60 660 @(60, 340, 260) 15
  $null = Txt $s 'Giả thuyết được ghi trong kế hoạch thực nghiệm trước khi có kết quả.' 30 312 660 18 11 $GREY
  Notes $s 'Năm câu hỏi, giả thuyết đặt trước khi chạy thực nghiệm. Phần kết quả sẽ trả lời lần lượt, kể cả giả thuyết không được ủng hộ.'

  # ---- section 2 ----
  $s = NewDivider '2. Thiết kế công cụ và phương pháp đánh giá'

  $s = NewContent 'Kiến trúc: sinh, chặn, chạy, sửa, rồi mới đo'
  $pic = $s.Shapes.AddPicture($Diagram, 0, -1, 30, 46, 396, 296)
  $pic.Line.Visible = -1; $pic.Line.ForeColor.RGB = $LINE; $pic.Line.Weight = 0.75
  $cards = @(
    @('Đầu vào', 'OpenAPI 3.0/3.1, Gherkin, hoặc văn bản tự do'),
    @('Công nghệ', 'TypeScript, Node 24, Playwright 1.65, Gemini qua REST'),
    @('Tái lập', 'Mọi lệnh gọi LLM được cache; manifest ghi model, token, lịch sử sửa'))
  for ($i = 0; $i -lt 3; $i++) {
    $y = 50 + 98 * $i
    $null = Box $s 446 $y 244 86 $TINT
    $null = Txt $s $cards[$i][0] 458 ($y + 10) 222 18 14 $RED $true
    $null = Txt $s $cards[$i][1] 458 ($y + 32) 222 48 12.5 $DARK
  }
  Notes $s 'Đường ống năm bước. Test fail trên ứng dụng sạch được gửi lại cho Gemini sửa, tối đa 2 vòng, rồi mới được đo.'

  $s = NewContent 'Ba chế độ sinh test API và sinh test UI từ kịch bản'
  $modes = @(
    @('Bộ sinh xác định (không LLM)', "Ca hợp lệ, thiếu trường, sai kiểu, giá trị biên`rVòng đời CRUD: tạo, đọc, sửa, xoá, rồi 404`rKhông tốn lệnh gọi LLM"),
    @('LLM một mình', "Gemini đọc mô tả nghiệp vụ trong đặc tả`rMỗi nhóm endpoint một lệnh gọi`rBiến thể prompt trần dùng cho ablation"),
    @('Hybrid: xác định + LLM', "LLM được biết các test đã có`rTập trung vào quy tắc trong mô tả và luồng nhiều bước"),
    @('Test UI từ kịch bản', "Gherkin hoặc văn bản tự do thành mô hình Scenario`rAccessibility snapshot của giao diện thật trong prompt`rMỗi bước Then thành một assertion"))
  for ($i = 0; $i -lt 4; $i++) {
    $x = 30 + 338 * ($i % 2); $y = 50 + 148 * [math]::Floor($i / 2)
    $null = Box $s $x $y 322 136 $(if ($i -eq 2) { $TINT } else { $PALE })
    $null = Txt $s $modes[$i][0] ($x + 14) ($y + 12) 294 20 15 $RED $true
    $tb = Txt $s $modes[$i][1] ($x + 14) ($y + 40) 294 90 12.5 $DARK
    Bullets $tb 3
  }
  Notes $s 'Ba chế độ cho API: xác định, LLM một mình, và hybrid. Hybrid là cấu hình chính: LLM được biết test xác định đã phủ gì để tập trung vào nghiệp vụ. Bên phải dưới là nhánh UI từ kịch bản.'

  $s = NewContent 'Bộ chặn mã và vòng tự sửa'
  $null = Box $s 30 50 300 290 $TINT
  $null = Txt $s 'Bộ chặn mã (trước khi chạy)' 44 62 272 20 15 $RED $true
  $tb = Txt $s "Chỉ import @playwright/test và helper của công cụ`rCấm fs, child_process, eval, process`rCấm fetch toàn cục`rCấm URL tới host thật; chỉ example.com được làm dữ liệu`rPhải có ít nhất một test()" 44 92 272 240 13 $DARK
  Bullets $tb 6
  $null = Txt $s 'Vòng tự sửa (tối đa 2 vòng)' 352 56 338 20 15 $RED $true
  $steps = @('Biên dịch (tsc) và chạy test trên ứng dụng sạch', 'Gửi lỗi biên dịch, test fail và snapshot trang lúc fail cho Gemini', 'Gemini sửa file, qua bộ chặn, ghi đè rồi lặp lại')
  for ($i = 0; $i -lt 3; $i++) {
    $y = 86 + 72 * $i
    $null = Box $s 352 $y 338 52 $WHITE $LINE
    Num $s ([string]($i + 1)) 362 ($y + 12) 28
    $null = Txt $s $steps[$i] 400 ($y + 9) 280 36 13 $DARK
    if ($i -lt 2) { $ln = $s.Shapes.AddLine(521, $y + 54, 521, $y + 70); $ln.Line.ForeColor.RGB = $GREY; $ln.Line.Weight = 1.25; $ln.Line.EndArrowheadStyle = 2 }
  }
  $null = Txt $s 'Với test UI, prompt sửa cấm làm yếu hoặc xoá assertion "Then".' 352 306 338 30 11 $GREY
  Notes $s 'Test do LLM sinh được chạy trên máy, nên mọi file phải qua bộ chặn trước. Vòng sửa dùng thông báo lỗi và snapshot trang lúc fail.'

  $s = NewContent 'Đo bằng lỗi thật, không chỉ bằng tỉ lệ pass'
  $cb = Box $s 30 50 660 56 $RED
  $r = $cb.TextFrame.TextRange; $r.Text = 'Phát hiện lỗi = test PASS trên app sạch và FAIL trên biến thể có lỗi'
  $r.Font.Name = $FONT; $r.Font.Size = 18; $r.Font.Bold = -1; $r.Font.Color.RGB = $WHITE; $r.ParagraphFormat.Alignment = 2
  $cols3 = @(
    @('18', 'lỗi gieo có chủ đích', 'Bookshelf: 5 API + 2 UI. Shop: 11, đa số là quy tắc nghiệp vụ.'),
    @('223', 'mutant tự động', '8 loại toán tử, mẫu có seed. RealWorld được sửa tại chỗ rồi khôi phục từ git.'),
    @('Schemathesis', 'baseline bên ngoài', 'Cùng ground truth. Phát hiện = chữ ký lỗi mới so với nhiễu nền trên app sạch.'))
  for ($i = 0; $i -lt 3; $i++) {
    $x = 30 + 226 * $i
    $null = Box $s $x 122 208 162 $PALE
    $null = Txt $s $cols3[$i][0] ($x + 14) 132 180 38 $(if ($i -eq 2) { 22 } else { 32 }) $RED $true
    $null = Txt $s $cols3[$i][1] ($x + 14) 172 180 18 13 $DARK $true
    $null = Txt $s $cols3[$i][2] ($x + 14) 196 180 80 12 $GREY
  }
  $null = Txt $s 'Chỉ số: biên dịch được · chạy được · pass ổn định (2 lần) · lỗi gieo phát hiện · mutation score (cận dưới)' 30 300 660 30 12 $DARK
  Notes $s 'Quy tắc đo quan trọng nhất: một test fail ngay trên ứng dụng sạch là test sai, không bao giờ tính là bắt được lỗi. Hai nguồn lỗi độc lập: lỗi gieo và mutant tự động.'

  # ---- section 3 ----
  $s = NewDivider '3. Thực nghiệm và kết quả'

  $s = NewContent 'Thiết lập: 3 ứng dụng, 9 cấu hình, 3 mẫu mỗi cấu hình'
  $data = @(
    @('Ứng dụng', 'Nguồn', 'Quy mô', 'Ground truth'),
    @('Bookshelf', 'Tự viết (Express)', '5 thao tác + giao diện, 11 kịch bản UI', '7 lỗi gieo, 67 mutant'),
    @('Shop', 'Tự viết (Express)', '12 thao tác: sản phẩm, đơn hàng, tồn kho', '11 lỗi gieo, 80 mutant'),
    @('RealWorld', 'Mã nguồn mở (Nitro + Prisma)', '19 thao tác, 12 cần JWT', '76 mutant sửa tại chỗ'))
  $null = Table $s $data 30 54 660 @(100, 170, 230, 160) 12.5
  $chips = @(@('9', 'cấu hình so sánh'), @('3', 'mẫu cho mỗi cấu hình LLM'), @('20', 'yêu cầu Gemini mỗi ngày'))
  for ($i = 0; $i -lt 3; $i++) {
    $x = 30 + 226 * $i
    $null = Box $s $x 190 208 82 $TINT
    $null = Txt $s $chips[$i][0] ($x + 14) 198 180 38 32 $RED $true
    $null = Txt $s $chips[$i][1] ($x + 14) 242 180 18 12.5 $DARK
  }
  $null = Txt $s 'Gemini gemini-3.6-flash (gemini-4-* có hạn mức 0) · nhiệt độ 0,2 · chạy dần từ 19/11 đến 05/12/2026 · Schemathesis 4.33.4' 30 292 660 36 11 $GREY
  Notes $s 'Hai ứng dụng tự viết có lỗi gieo, một ứng dụng mã nguồn mở chỉ đo bằng mutation. Hạn mức miễn phí 20 yêu cầu/ngày nên thực nghiệm chạy dần mỗi ngày bằng script có thể tiếp tục.'

  $s = NewContent 'Hybrid có mutation score cao nhất trên Shop'
  $cs = $s.Shapes.AddChart2(-1, 57, 30, 44, 660, 274, $true)
  $ch = $cs.Chart
  $wb = $null
  for ($try = 0; $try -lt 20 -and $null -eq $wb; $try++) {
    try { $ch.ChartData.Activate() } catch {}
    Start-Sleep -Milliseconds 500
    try { $wb = $ch.ChartData.Workbook } catch { $wb = $null }
  }
  if ($null -eq $wb) { throw 'chart workbook did not open' }
  try { $wb.Application.WindowState = -4140 } catch {}
  $ws = $wb.Worksheets.Item(1)
  $sep = [string]$wb.Application.International(3)
  $ws.Cells.Clear()
  $rowsData = @(
    @('', 'Bookshelf', 'Shop', 'RealWorld'),
    @('Hybrid (xác định + LLM)', 92.5, 92.9, $null),
    @('Bộ sinh xác định', 92.5, 77.5, $null),
    @('LLM một mình', 67.2, 53.1, 52.0),
    @('Prompt trần', 65.7, 55.6, $null),
    @('Schemathesis (mọi check)', 86.1, 69.2, 35.1))
  for ($i = 0; $i -lt $rowsData.Count; $i++) { for ($j = 0; $j -lt 4; $j++) { $v = $rowsData[$i][$j]; if ($null -ne $v) { $addr = [string][char](65 + $j) + [string]($i + 1); $txt = [string]$v; if ($v -is [double]) { $txt = $txt.Replace('.', $sep) }; $ws.Range($addr).FormulaLocal = $txt } } }
  $ch.SetSourceData("='" + $ws.Name + "'!`$A`$1:`$D`$6")
  $wb.Close()
  $ch.HasTitle = $false
  $ch.HasLegend = $true; $ch.Legend.Position = -4107
  $ch.Axes(1).ReversePlotOrder = $true; $ch.Axes(1).Crosses = 2
  $ch.Axes(2).MinimumScale = 0; $ch.Axes(2).MaximumScale = 100
  $ch.Axes(2).MajorGridlines.Format.Line.ForeColor.RGB = (C 230 230 230)
  $colors = @((C 160 160 160), $RED, (C 233 162 26))
  for ($k = 1; $k -le 3; $k++) {
    $ser = $ch.SeriesCollection($k)
    $ser.Format.Fill.ForeColor.RGB = $colors[$k - 1]
    $ser.HasDataLabels = $true
    $ser.DataLabels().NumberFormat = '0.0'
    $ser.DataLabels().Font.Size = 9
  }
  $ch.ChartGroups(1).GapWidth = 60
  $ch.ChartArea.Format.TextFrame2.TextRange.Font.Name = $FONT
  $ch.ChartArea.Format.TextFrame2.TextRange.Font.Size = 11
  $ch.ChartArea.Format.Line.Visible = 0
  $null = Txt $s 'Mutation score (%), trung bình n = 2–3. Không có cột = không áp dụng (bộ sinh xác định không dùng được trên RealWorld).' 30 322 660 18 10.5 $GREY
  Notes $s 'Trên Shop, hybrid 92,9% so với 77,5% của bộ sinh xác định và 69,2% của Schemathesis. Trên Bookshelf hybrid và xác định cùng 92,5%. LLM một mình thấp nhất trên cả hai ứng dụng có lỗi gieo.'

  $s = NewContent 'RQ1: hybrid bắt 6/11 lỗi nghiệp vụ của Shop'
  $null = Txt $s '6 ± 1' 30 54 180 44 40 $RED $true
  $null = Txt $s 'trên 11 lỗi của Shop, cấu hình hybrid' 30 100 180 32 12 $GREY
  $null = Txt $s '1' 30 146 180 44 40 $DARK $true
  $null = Txt $s 'trên 11, bộ sinh xác định và Schemathesis' 30 192 180 32 12 $GREY
  $null = Txt $s '92,9%' 30 238 180 34 28 $RED $true
  $null = Txt $s 'mutation score hybrid (xác định 77,5%)' 30 274 180 32 12 $GREY
  $data = @(
    @('Cấu hình', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11'),
    @('Hybrid', '·', '·', '3/3', '2/3', '3/3', '3/3', '3/3', '3/3', '·', '2/3', '·'),
    @('Xác định', '·', '·', '·', '·', '·', '·', '1/1', '·', '·', '·', '·'),
    @('LLM một mình', '·', '·', '·', '·', '·', '·', '1/2', '2/2', '·', '2/2', '·'),
    @('Prompt trần', '·', '·', '·', '·', '·', '·', '2/2', '1/2', '·', '2/2', '·'),
    @('Schemathesis', '·', '·', '·', '·', '·', '·', '·', '·', '·', '3/3', '·'))
  $tshp = Table $s $data 222 56 468 @(94, 34, 34, 34, 34, 34, 34, 34, 34, 34, 34, 34) 10.5
  $tbl = $tshp.Table
  for ($i = 2; $i -le 6; $i++) { for ($j = 2; $j -le 12; $j++) { $c = $tbl.Cell($i, $j); $c.Shape.TextFrame.TextRange.ParagraphFormat.Alignment = 2; if ($c.Shape.TextFrame.TextRange.Text -ne '·') { $c.Shape.TextFrame.TextRange.Font.Bold = -1; $c.Shape.TextFrame.TextRange.Font.Color.RGB = $RED } } }
  for ($j = 2; $j -le 12; $j++) { $tbl.Cell(1, $j).Shape.TextFrame.TextRange.ParagraphFormat.Alignment = 2 }
  $null = Txt $s 'Ô = số mẫu phát hiện / số mẫu. S3 hoàn kho · S4, S5 máy trạng thái · S6 bán vượt tồn kho · S7 giá âm · S8 bộ lọc giá · S10 lỗi 500.' 222 232 468 34 10.5 $GREY
  $null = Txt $s 'Lỗi cần chuỗi sản phẩm → đơn hàng → thao tác chỉ hybrid bắt được. Không cấu hình nào bắt được S1 (tổng tiền), S2 (tồn kho giảm), S9 và S11.' 222 272 468 50 12.5 $DARK
  Notes $s 'Bảng cho thấy rõ: các lỗi máy trạng thái và tồn kho chỉ hybrid bắt được. Bốn lỗi không cấu hình nào bắt được, kể cả hai quy tắc được nêu rõ trong mô tả.'

  $s = NewContent 'RQ2: LLM một mình không đủ, và hybrid có phụ thuộc ngầm'
  $data = @(@('Mutation score', 'Bookshelf', 'Shop'), @('LLM một mình', '67,2%', '53,1%'), @('Bộ sinh xác định', '92,5%', '77,5%'))
  $null = Table $s $data 30 56 300 @(140, 80, 80) 13
  $tb = Txt $s "Trên Shop chỉ 67% test LLM pass trên app sạch`rVòng sửa không cải thiện được qua 2 vòng`rCả 3 mẫu trên Bookshelf bỏ sót lỗi biên year = 2100" 30 160 300 150 13 $DARK
  Bullets $tb 6
  $null = Txt $s 'Vì sao? Hàm tạo đơn hàng do Gemini viết' 352 54 338 20 14 $RED $true
  $code = @'
async function createTestOrder(request, quantity = 1) {
  for (let productId = 1; productId <= 500; productId++) {
    const res = await request.post('/orders',
      { data: { productId, quantity } });
    if (res.status() === 201) return res;
  }
  throw new Error('no product available');
}
'@
  $cbx = Box $s 352 80 338 122 $CODEBG
  $r = $cbx.TextFrame.TextRange; $r.Text = ($code.Trim() -replace "`r`n", "`r")
  $r.Font.Name = 'Consolas'; $r.Font.Size = 9.5; $r.Font.Color.RGB = $CODEFG; $r.ParagraphFormat.Alignment = 1
  $cbx.TextFrame.MarginLeft = 10; $cbx.TextFrame.MarginTop = 8; $cbx.TextFrame.VerticalAnchor = 1; $cbx.TextFrame.WordWrap = 0
  $tb = Txt $s "Hybrid: test xác định đã tạo sản phẩm trước, nên hàm luôn tìm được`rLLM một mình: không có sản phẩm, mọi test đơn hàng hỏng`rHệ quả: kết quả hybrid phụ thuộc thứ tự chạy test" 352 214 338 110 12.5 $DARK
  Bullets $tb 5
  Notes $s 'Phát hiện quan trọng khi đọc mã: Gemini không tự tạo sản phẩm mà dò productId từ 1 đến 500. Trong hybrid điều này chạy được nhờ dữ liệu do test xác định tạo ra. Đây vừa là lời giải thích vừa là một mối đe doạ tính hợp lệ.'

  $s = NewContent 'RQ3, RQ4: vòng sửa và snapshot giao diện'
  $data = @(
    @('Cấu hình', 'Pass lần đầu', 'Sau sửa'),
    @('Hybrid, Shop (n = 3)', '56,0%', '98,4%'),
    @('LLM một mình, Shop (n = 2)', '67,3%', '67,3%'),
    @('UI có snapshot (n = 2)', '72,7%', '100%'),
    @('UI không snapshot (n = 2)', '36,4%', '100%'))
  $tshp = Table $s $data 30 56 390 @(210, 90, 90) 13
  for ($i = 1; $i -le 5; $i++) { for ($j = 2; $j -le 3; $j++) { $tshp.Table.Cell($i, $j).Shape.TextFrame.TextRange.ParagraphFormat.Alignment = 3 } }
  $null = Txt $s 'Vòng sửa giúp khi lỗi nằm ở chính test; không giúp khi thiếu bối cảnh như dữ liệu khởi tạo.' 30 214 390 40 13 $DARK
  $null = Txt $s 'Tỉ lệ pass tính riêng trên test do LLM sinh.' 30 300 390 18 11 $GREY
  $null = Box $s 446 52 244 268 $TINT
  $null = Txt $s '2×' 462 64 212 50 44 $RED $true
  $null = Txt $s 'tỉ lệ pass lần đầu của test UI nhờ snapshot (72,7% so với 36,4%)' 462 116 212 36 12.5 $DARK
  $null = Txt $s '16 vs 21' 462 168 212 36 30 $DARK $true
  $null = Txt $s 'lệnh gọi LLM mỗi mẫu UI (có / không snapshot)' 462 206 212 34 12.5 $DARK
  $null = Txt $s 'Kết quả cuối giống nhau: 11/11 test, bắt 2/2 lỗi UI ở mọi mẫu.' 462 256 212 50 12.5 $GREY
  Notes $s 'RQ3 ủng hộ một phần: vòng sửa đưa hybrid Shop từ 56% lên 98%, UI lên 100%, nhưng không giúp LLM một mình trên Shop. RQ4: snapshot gấp đôi tỉ lệ pass lần đầu và tốn ít lệnh gọi hơn.'

  $s = NewContent 'RQ5: thiết kế prompt không tạo khác biệt đo được'
  $pairs = @(@('Prompt có quy tắc + 2 vòng sửa', '67,2%', '53,1%', $PALE), @('Prompt trần, không sửa', '65,7%', '55,6%', $PALE))
  for ($i = 0; $i -lt 2; $i++) {
    $x = 30 + 338 * $i
    $null = Box $s $x 52 322 172 $pairs[$i][3]
    $null = Txt $s $pairs[$i][0] ($x + 16) 64 290 20 15 $RED $true
    $null = Txt $s 'Bookshelf' ($x + 16) 110 140 20 14 $GREY
    $null = Txt $s $pairs[$i][1] ($x + 160) 98 146 40 32 $DARK $true 3
    $null = Txt $s 'Shop' ($x + 16) 166 140 20 14 $GREY
    $null = Txt $s $pairs[$i][2] ($x + 160) 154 146 40 32 $DARK $true 3
  }
  $nb = Box $s 30 240 660 80 $TINT
  $null = Txt $s 'Chênh lệch nằm trong độ lệch chuẩn (khoảng ± 8–10 điểm): giả thuyết RQ5 không được ủng hộ. Giá trị đến từ việc kết hợp với bộ sinh xác định, không từ câu chữ của prompt.' 46 254 628 56 14 $DARK
  Notes $s 'Đây là giả thuyết sai của đề tài và cần trình bày thẳng thắn: prompt trần, không có vòng sửa, cho mutation score ngang prompt có quy tắc.'

  $s = NewContent 'Hạn chế và mối đe doạ tính hợp lệ'
  $lims = @(
    @('Số mẫu nhỏ', 'n = 2–3 mỗi cấu hình, một model (gemini-3.6-flash); không kiểm định ý nghĩa thống kê'),
    @('Benchmark', 'Hai trên ba ứng dụng và toàn bộ lỗi gieo do tác giả viết; chỉ RealWorld là bên thứ ba'),
    @('Mutation', 'Là cận dưới vì mutant tương đương; chỉ áp dụng cho mã server, chưa cho mã giao diện'),
    @('Thứ tự test', 'Test LLM trong hybrid dùng dữ liệu do test xác định tạo; vòng sửa coi ứng dụng sạch là đúng'))
  for ($i = 0; $i -lt 4; $i++) {
    $y = 58 + 68 * $i
    $null = Txt $s $lims[$i][0] 30 ($y + 4) 170 22 16 $RED $true
    $null = Txt $s $lims[$i][1] 210 $y 480 40 13.5 $DARK
    if ($i -lt 3) { $ln = $s.Shapes.AddLine(30, $y + 56, 690, $y + 56); $ln.Line.ForeColor.RGB = $LINE; $ln.Line.Weight = 0.75 }
  }
  Notes $s 'Bốn hạn chế chính. Kết quả nên đọc như bằng chứng ban đầu, không phải kết luận thống kê.'

  # ---- section 4 ----
  $s = NewDivider '4. Kết luận và hướng phát triển'

  $s = NewContent 'Kết luận: LLM bổ sung, không thay thế'
  $data = @(
    @('', 'Kết quả', 'Giả thuyết'),
    @('RQ1', 'Hybrid bắt 6 ± 1/11 lỗi Shop (xác định 1/11), mutation 92,9% so với 77,5%', 'Được ủng hộ'),
    @('RQ2', 'LLM một mình thấp hơn bộ sinh xác định trên cả hai ứng dụng có lỗi gieo', 'Được ủng hộ'),
    @('RQ3', 'Sửa nâng hybrid Shop 56% → 98%, UI → 100%; không giúp LLM một mình', 'Ủng hộ một phần'),
    @('RQ4', 'Snapshot gấp đôi pass lần đầu, ít lệnh gọi hơn, cùng kết quả cuối', 'Được ủng hộ'),
    @('RQ5', 'Prompt trần ngang prompt có quy tắc', 'Không được ủng hộ'))
  $tshp = Table $s $data 30 56 660 @(56, 444, 160) 14
  $vc = @($GREEN, $GREEN, $AMBER, $GREEN, $RED)
  for ($i = 2; $i -le 6; $i++) { $r = $tshp.Table.Cell($i, 3).Shape.TextFrame.TextRange; $r.Font.Bold = -1; $r.Font.Color.RGB = $vc[$i - 2] }
  $cb = Box $s 30 272 660 50 $RED
  $r = $cb.TextFrame.TextRange; $r.Text = 'Đánh giá test sinh tự động bằng khả năng phát hiện lỗi, không chỉ bằng việc chạy được'
  $r.Font.Name = $FONT; $r.Font.Size = 15; $r.Font.Bold = -1; $r.Font.Color.RGB = $WHITE; $r.ParagraphFormat.Alignment = 2
  Notes $s 'Tổng kết năm câu hỏi: ba được ủng hộ, một ủng hộ một phần, một không được ủng hộ. Thông điệp chính: LLM có giá trị khi bổ sung cho kỹ thuật dựa trên đặc tả.'

  $s = NewContent 'Hướng phát triển'
  $fut = @(
    @('Dữ liệu khởi tạo tường minh', 'Cho LLM hàm tạo dữ liệu, bỏ phụ thuộc ngầm, rồi đo lại RQ1–RQ2'),
    @('Vòng sửa có bằng chứng', 'Đưa thân phản hồi vào thông báo lỗi; dừng sớm khi không tiến triển'),
    @('Bộ sinh xác định mạnh hơn', 'Chuỗi phụ thuộc, endpoint hành động, xác thực; so với RESTler, EvoMaster'),
    @('Mở rộng thực nghiệm', 'Thêm ứng dụng thật, model khác, đủ mẫu để kiểm định thống kê'))
  for ($i = 0; $i -lt 4; $i++) {
    $x = 30 + 168 * $i
    $null = Box $s $x 56 156 176 $PALE
    Num $s ([string]($i + 1)) ($x + 14) 70 30
    $null = Txt $s $fut[$i][0] ($x + 14) 112 130 40 14 $RED $true
    $null = Txt $s $fut[$i][1] ($x + 14) 160 130 100 12 $DARK
  }
  $null = Txt $s 'Công cụ đã dùng được qua CLI: gen-api · gen-ui · eval · eval-external · report' 30 254 660 20 13 $GREY
  Notes $s 'Bốn hướng tiếp theo, ưu tiên đầu tiên là bỏ phụ thuộc ngầm giữa test LLM và test xác định rồi đo lại.'

  foreach ($sl in $pres.Slides) { try { $sl.HeadersFooters.SlideNumber.Visible = -1 } catch {} }
  $pres.SaveAs($Out)
  "slides: $($pres.Slides.Count)"
  $pres.Close()
} finally {
  $pp.Quit()
}
