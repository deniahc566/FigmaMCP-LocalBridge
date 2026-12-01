# Content and UX writing

Words are part of the design: they decide layout, trust and whether users finish. Write the real copy while designing, never after. Examples are in Vietnamese because the apps are; the rules apply to any language.

## Contents
1. Principles
2. Voice, tone and address
3. Element by element
4. Numbers, money, dates and other formats
5. Vietnamese language specifics
6. Realistic sample data
7. Terminology

## 1. Principles

- **Purpose first:** every string answers "what is this / what happens if I tap / what do I do now".
- **Short, then shorter:** cut words that do not change the meaning. One idea per sentence.
- **Front-load:** the important word first ("Phí: 5.000 đ", not "Bạn sẽ phải trả một khoản phí là 5.000 đ").
- **Specific beats generic:** "Gửi hồ sơ bồi thường" beats "Xác nhận"; "Mã OTP không đúng. Bạn còn 2 lần thử" beats "Có lỗi xảy ra".
- **Consistent:** the same word for the same thing everywhere (one glossary per product).
- **Plain language:** no internal codes, abbreviations or jargon on screens. Legal terms only when legally required, with a plain explanation nearby.
- **Explanations live in help, not on task screens:** one line of hint at most; details in an info sheet.

## 2. Voice, tone and address

- **Voice** (stable): clear, calm, respectful, helpful. Never cute in money or claims contexts.
- **Tone** (adapts): neutral for routine steps, reassuring for errors and waiting, warm but brief for success, serious and direct for risk and legal.
- **Address:** pick one and keep it everywhere in the product.
  - Consumer apps: "bạn" (neutral, friendly). Formal banking contexts may use "Quý khách". Do not mix in one flow.
  - The app speaks as the product or the provider ("Chúng tôi") sparingly; prefer sentences that need no subject.
- **No blame:** "Số tài khoản chưa đúng" not "Bạn đã nhập sai số tài khoản".
- **No dark patterns:** no guilt copy on decline buttons, no false urgency, no hidden costs.

## 3. Element by element

| Element | Rule | Example |
|---|---|---|
| Screen title | The subject or task, 1–4 words, sentence case | "Chọn gói bảo hiểm" |
| Section header | Noun phrase naming the group | "Thông tin người được bảo hiểm" |
| Field label | Noun, what to enter; never a question unless one question per screen | "Số điện thoại" |
| Hint | Format or why we ask; one line | "Dùng để nhận giấy chứng nhận" |
| Placeholder | Example value only, never the label | "0912 345 678" |
| Primary button | Verb + object, names the outcome; amount when money moves | "Thanh toán 125.000 đ" |
| Secondary button | Verb; the alternative | "Để sau" |
| Destructive button | The exact action | "Hủy hợp đồng" |
| Link | Where it goes or what it shows | "Xem quyền lợi chi tiết" |
| Field error | What is wrong + how to fix | "Số điện thoại cần đủ 10 số" |
| Screen error | What happened + what to do | "Không tải được danh sách. Thử lại" |
| Confirmation dialog | Title = the question with the action; body = the consequence; buttons = the action and "Quay lại" | "Hủy hợp đồng này?" / "Bảo hiểm sẽ kết thúc ngày 15/12/2026. Bạn được hoàn 180.000 đ." |
| Success | What happened + key fact + next step | "Thanh toán thành công. Giấy chứng nhận đã gửi về email của bạn." |
| Pending | What is happening + how long + how they will know | "Hồ sơ đang được xét duyệt, thường trong 3 ngày làm việc. Chúng tôi sẽ báo khi có kết quả." |
| Empty state | What will appear + how to get it | "Chưa có hồ sơ bồi thường nào." + "Tạo yêu cầu bồi thường" |
| Toast | Result of the action, ≤ 1 line | "Đã lưu thay đổi" |
| Status chip | 1–2 words, state not action | "Hiệu lực", "Chờ duyệt", "Đã hủy" |
| Notification | Event + next step, opens the exact screen | "Hồ sơ #A123 cần bổ sung ảnh hóa đơn" |
| Consent | What the user agrees to, linked documents | "Tôi đã đọc và đồng ý với Quy tắc bảo hiểm và Điều khoản sử dụng" |
| Icon-only control | An accessibility label | "Đóng", "Sao chép mã giao dịch" |

**Error message structure:** problem (what), cause (only if it helps), solution (what to do). Put it next to where it happened. Keep the user's input.
- Empty required field → an instruction: "Nhập số điện thoại", "Chọn ngày sinh".
- Rule broken → describe the rule: "Số điện thoại cần đủ 10 số", "Họ tên không quá 50 ký tự".
- Specific per cause, not one generic message per field: a wrong-length card number and an expired card get different messages.
- Avoid "không hợp lệ" (invalid), "lỗi" alone, codes, "xin lỗi" on routine errors, and any humour.
- Use the same words as the field label, and the same text inline and in the error summary.
- Hints that show a date format use a day above 12 so the order is unambiguous ("Ví dụ: 27/03/1990").

**Capitalization:** sentence case for titles, buttons, labels and chips ("Tải giấy chứng nhận", not "Tải Giấy Chứng Nhận"). ALL CAPS only for very short labels when the design system does it; never for sentences (diacritics crowd).

**Punctuation:** no full stop on titles, labels, buttons and chips; full stops on sentences in body text and messages. No exclamation marks except rare celebrations. No ellipsis in buttons except for actions that open a further step, if the platform uses that.

## 4. Numbers, money, dates and other formats

Pick the format once per product and apply it everywhere.

| Data | Vietnamese format | Notes |
|---|---|---|
| Integer | 1.250.000 | "." groups thousands |
| Decimal / percent | 87,4% | "," is the decimal separator |
| Money (app UI) | 125.000 đ or 125.000đ | Unit always after the amount, no decimals for VND. "đ" is the legal national symbol and the most common in apps; "₫" is the Unicode/CLDR symbol; "VND" for statements, contracts and when mixing currencies. Pick one per product |
| Money (large, compact) | 1,5 triệu đ; 200 triệu đ | Only where space is tight and precision is not needed (marketing, summaries), never on review or receipt screens |
| Date | 01/12/2026 | dd/mm/yyyy; leading zeros |
| Date (relative) | Hôm nay, Hôm qua, 3 ngày trước | For activity lists; exact date on detail |
| Time | 14:30 | 24-hour |
| Date + time | 14:30, 01/12/2026 | Time first, then date (the Vietnamese CLDR order); "14:30 ngày 01/12/2026" in sentences |
| Weekday | Thứ Hai, 01/12/2026 | Short: T2 … T7, CN |
| Formal date | ngày 01 tháng 12 năm 2026 | Contracts and letters |
| Period | 01/12/2026 – 30/11/2027 | En dash with spaces |
| Phone | 0912 345 678 | Group digits for reading; store without spaces |
| Card / account | •••• 1234 | Mask all but the last 4 |
| ID numbers | 0012 0300 1234 | Group in fours when long |
| Reference codes | #A1B2C3 | Copy button next to it |

- Align money in lists and tables to the right; use tabular figures so columns line up.
- Always show the currency next to amounts users act on.
- Never round money on review, confirm and receipt screens.

## 5. Vietnamese language specifics

- **Fonts must fully support Vietnamese**, including stacked diacritics (ễ, ổ, ự, Ằ). Check a test string such as "Ưu đãi Bảo hiểm Sức khỏe – Đặt lịch, Hủy, Tiếp tục" in every weight used. Missing glyphs fall back to another font and look broken.
- **Line height:** give Vietnamese text enough line height (≈ 1.4× for body, ≥ 1.2× for headings) so diacritics of adjacent lines do not collide, and check that tight containers do not clip accents on top.
- **Length:** Vietnamese strings are often longer than English mock copy; design components to wrap to 2 lines and test with the longest real string.
- **Spelling consistency:** choose one tone-mark placement style ("hóa đơn" or "hoá đơn", "thủy" or "thuỷ") and one "i/y" style ("quý"), and keep it across the product.
- **Abbreviations:** avoid on screens ("KH", "HĐ", "BH", "STK"). Write "Khách hàng", "Hợp đồng", "Bảo hiểm", "Số tài khoản". Common, unambiguous ones (OTP, CCCD, VND) are fine.
- **Names:** people's names in sentence case with diacritics in profiles ("Nguyễn Văn An"); bank account holder names in uppercase without diacritics when the bank returns them so ("NGUYEN VAN AN").
- **"Vui lòng":** polite, but heavy when repeated. Prefer the plain imperative in hints and field errors ("Nhập mã gồm 6 số"); keep "Vui lòng" for the rare message where politeness matters (a blocking problem the user must act on); never on buttons.
- **Separators:** prefer a line break or a comma over decorative separators between facts.

## 6. Realistic sample data

Placeholder data makes designs look fake and hides layout problems.
- **People:** varied Vietnamese names with diacritics ("Trần Thị Mai Anh", "Lê Minh Quân"), one long name to test wrapping ("Nguyễn Hoàng Bảo Ngọc Phương").
- **Amounts:** plausible and not all round (125.000 đ, 1.875.000 đ, 32.450.000 đ); include a large one to test width.
- **Dates:** around the current date, consistent within a flow (a policy bought today ends in a year).
- **IDs and codes:** realistic length and format, never "123456789".
- **Addresses:** real-looking format ("Số 12 Ngõ 34 Láng Hạ, Đống Đa, Hà Nội"), one long one.
- **Never real customer data** in designs or demos.

## 7. Terminology

- Keep a glossary per product (one term per concept, the definition, terms to avoid). Put it on the design-system page.
- Same action, same verb: if the button says "Gửi hồ sơ", the success message says "Đã gửi hồ sơ", the history says "Gửi hồ sơ".
- Status names are a closed set agreed with the business (e.g. a contract can be only "Hiệu lực", "Hết hiệu lực", "Đã hủy"); never invent a new status on one screen.
