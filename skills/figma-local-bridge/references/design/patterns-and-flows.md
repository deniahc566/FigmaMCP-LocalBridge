# Patterns and flows

Proven structures for common end-to-end tasks, from generic app flows to finance and insurance. Each flow lists the screens, what each must contain, and the mistakes to avoid. The catalogue of individual UI patterns (navigation, overlays, lists, feedback, forms, search, onboarding, AI, deceptive patterns) is in [ui-patterns.md](ui-patterns.md); component specs in [components.md](components.md); copy rules in [content-and-ux-writing.md](content-and-ux-writing.md).

## Contents
1. Flow anatomy (applies to every flow)
2. Navigation structure
3. Onboarding and permissions
4. Sign-in, OTP, PIN and biometrics
5. Forms and multi-step data entry
6. Search, filter and sort
7. Lists, detail and management screens
8. Review → confirm → result
9. Payments and money movement
10. Insurance: sell, buy, manage, claim
11. Embedded offers and cross-sell
12. Notifications, inbox and status tracking
13. Errors, empty states and recovery
14. Settings and profile

## 1. Flow anatomy

Every flow has:
- **An entry** with context: where the user came from decides what they already know (from a notification, a home banner, a product page).
- **A clear goal per screen:** one main question or decision.
- **Orientation:** title, step indicator for flows of 3+ steps ("Bước 2/4" or a stepper), the object being worked on (product, amount) visible.
- **A primary action** at the bottom (sticky above the home indicator on mobile), disabled only when the reason is obvious; otherwise enabled and validated on press.
- **A safe way back** that keeps entered data, and an exit (close) for modal flows with a "discard?" confirmation when data would be lost.
- **A result** screen that states the outcome, the key numbers, what happens next, and where to find it later.
- **Unhappy paths:** validation, rejection, network failure, timeout, duplicate submission, session expiry, permission missing. Each has its own state or screen.

Design the flow on the canvas left to right in step order; branches below their source; screen codes in frame names ([flows-documentation-handoff.md](flows-documentation-handoff.md)).

## 2. Navigation structure

- **Bottom tab bar** for 3–5 top-level destinations used often (Home, Products, Activity, Account). Labels always visible. The current tab is highlighted. Tabs never trigger actions.
- **Top bar** with a back button (left), a title (short, the screen's subject), and at most 1–2 actions (right). On iOS large titles for top-level screens, standard titles inside flows.
- **Hierarchical push** for drilling into details (list → detail). **Modal presentation** (sheet or full-screen) for self-contained tasks with a clear end (add, buy, claim); modal flows have Close, not Back, on their first screen.
- **Depth:** keep important tasks within 2–3 taps of home. Deep features get shortcuts (home quick actions, search).
- **Never** use a hamburger menu as the main navigation in a mobile app with ≤ 5 main destinations.
- **Consistency:** the same back behaviour on every screen; Android system back must do what the on-screen back does.

## 3. Onboarding and permissions

- Prefer **no tour**. Teach in context: an empty state that explains, a coach mark at the moment of use (one at a time, dismissible).
- If an intro is needed: max 3 screens, skippable, one benefit each, with a real visual of the product.
- **Permissions:** ask at the moment of need, after a pre-permission screen that explains the benefit ("Bật thông báo để biết khi hồ sơ bồi thường được duyệt"), with "Not now". Handle "denied" with a path to Settings.
- **Account creation:** ask only what is needed now; defer profile completion. Show progress if KYC has several steps.

## 4. Sign-in, OTP, PIN and biometrics

- **Phone number entry:** numeric keypad, country code fixed or selectable (+84), format while typing (`0912 345 678`), validate length on submit.
- **One-time code (OTP):**
  - **One numeric input** (it may be styled to look like 6 segments), not N separate inputs: separate inputs break OS one-time-code autofill, paste and screen readers. Length follows the backend (6 is common).
  - Numeric keypad, OS autofill from SMS, accept a pasted code with spaces or hyphens.
  - Say where the code was sent, masked ("Mã đã gửi tới 0912 *** 678"), with a way to change the number during sign-up (not during sign-in, where revealing the number is a risk).
  - Resend: disabled with a visible countdown (≈ 30–60 s, driven by the server), then a "Gửi lại mã" link. Show how long the code stays valid and what happens when it expires.
  - Limit attempts and say how many remain after an error; explain the lockout and how to unlock.
  - Error: highlight the field, clear it, message below ("Mã OTP chưa đúng. Bạn còn 2 lần thử"); expired: "Mã đã hết hạn. Chúng tôi đã gửi mã mới."; do not navigate away.
  - Auto-submit when the last digit is entered is fine; keep a visible button when the flow needs an explicit confirm.
  - Backend note for the SMS: code first in a human sentence, and a last line `@domain #123456` for origin-bound autofill.
- **PIN:** custom numeric keypad (keys ≥ 44 pt / 48 dp), dots for entered digits, "Quên mã PIN?" link with a real recovery path, attempts remaining, lockout message with the wait time.
- **Biometrics:** name the method on the button ("Đăng nhập bằng Face ID" or "vân tay", only the one the device has); offer after the first successful sign-in, never as the only method; fallback to PIN/password always visible; use the OS prompt, not a custom fake one.
- **Session expiry:** warn before it happens with enough time to extend (≥ 20 s), keep the user's place, sign back in and return to the same screen.
- **Vietnam: strong authentication for transfers** (Decision 2345/QĐ-NHNN and Circular 50/2024/TT-NHNN, per legal summaries; confirm with the bank's compliance team): online transfers above 10 million đ per transaction, or above 20 million đ per day in total, need biometric verification matched to the chip ID card, plus a second factor (OTP or equivalent). Design this step into payment flows above the thresholds, and explain it in one line when it first appears.

## 5. Forms and multi-step data entry

- **One column.** Labels above fields, always visible (never placeholder-only). Placeholder only for an example format.
- **Ask less:** remove fields you can derive, defer or skip; prefill what you know (profile, previous purchase, the host app); never ask for the same thing twice in one process. Most checkouts need about 8 fields; every extra field costs completions.
- **Required and optional:** mark them in the label, never only in a page note ([components.md](components.md#3-text-inputs-and-specialised-inputs)).
- **Right control for the data:** date → date picker (birth dates: typing or a year-first picker; dates copied from a document mirror the document); 2–5 options → radio/segmented (radios rather than a dropdown for 2–3); many options → searchable list/sheet; yes/no → switch only for settings that apply immediately, otherwise radio; amounts → numeric keypad with grouping.
- **Group related fields** with a section title; one topic per step in long forms. **One question per screen** works well for complex or high-stakes inputs: the question is the screen title, with "Tiếp tục" as the button.
- **Validation:** validate a field when the user leaves it (fixed-length fields such as phone or ID: when the length is reached); never while they are still typing; remove the error on the keystroke that fixes it. Message under the field, in the error colour plus an icon, specific to the cause (not one generic message per field). On submit with errors: an error summary at the top listing each problem (linking to the field), focus moved there, and the inline messages kept.
- **Input masks:** format as the user types (grouping digits) but accept other formats and pasted values; never block input.
- **Keep all input** after an error, including sensitive fields.
- **Input help:** hint text under the label for format or why we ask ("Dùng để gửi giấy chứng nhận bảo hiểm"). Show the keyboard type that fits (numeric, email, phone).
- **Keep data:** going back never clears; long forms save drafts.
- **Sticky primary button** at the bottom; when the keyboard is open, the button sits above it or the form scrolls so the focused field and the button stay visible.
- **Documents and photos:** show what is needed with an example, accept camera and gallery, show upload progress, allow retake and delete, state size and format limits up front.

## 6. Search, filter and sort

- Search field at the top of the list it searches, with a clear button; recent searches and suggestions on focus; results update as you type when fast, otherwise on submit.
- **No results:** say so with the query, suggest fixes (spelling, fewer filters), offer a way forward.
- **Filters:** a sheet with grouped options and a live result count on the apply button ("Xem 24 kết quả"); applied filters shown as removable chips above the list; "Xóa bộ lọc".
- **Sort:** one control showing the current sort; default to what users most often need (newest first for activity).

## 7. Lists, detail and management screens

- **List item:** the identifying line (name), the key value (amount, status), secondary detail in a smaller grey line; one tap target per row; chevron when it navigates.
- **Status:** a chip with text and colour by meaning (active, pending, expired, cancelled); never colour alone.
- **Grouping:** by date ("Hôm nay", "Tháng 11/2026") or by type; sticky group headers in long lists.
- **Detail screen:** summary block at the top (what it is, status, key number), then sections (details, documents, history), then actions. Primary action at the bottom; secondary actions in an overflow menu or as outline buttons; destructive actions last and visually distinct.
- **Pagination:** load more on scroll with a loading row; pull to refresh for live data.
- **Management actions** (cancel, renew, change): show consequences before confirming (refund amount, end date, what stops).

## 8. Review → confirm → result

The backbone of every transaction (payment, purchase, claim submission):
1. **Review screen:** the title names the task ("Kiểm tra thông tin trước khi thanh toán"); every value the user entered or chose, grouped under section headings, each with "Sửa" (edit) that returns straight back here after editing; skipped optional answers shown as "Chưa cung cấp"; totals and fees broken down and impossible to miss; the counterparty; legal text and consent where required; it is clear that nothing happens until the user confirms; primary button that names the action and amount ("Thanh toán 125.000 đ"), not "OK" or "Đồng ý".
2. **Authorize:** OTP / PIN / biometric when required.
3. **Processing:** a short blocking state with what is happening; prevent double submission.
4. **Result:** success, pending or failure as distinct designs.
   - Success: clear headline, amount, reference number, date/time, what happens next, actions (view details, share/save receipt, done → back to the starting context).
   - Pending: what is still happening, how long it usually takes, how the user will be notified.
   - Failure: what happened in plain words, whether money moved, what to do (retry, change method, contact support); never a code alone.

## 9. Payments and money movement

- **Amount entry:** large numeric display, currency shown as a suffix, thousand separators applied as typed, no decimals for VND, quick amounts when useful, balance and min/max/daily limits shown below before the user hits an error, the amount in words under the field ("Một triệu hai trăm năm mươi nghìn đồng"), a live fee preview.
- **Source of funds:** default to the last used; show balance; let the user change in a sheet.
- **Fees:** show every fee and the total before the confirm step, never only on the receipt. Total = amount + fee, labelled. Unexpected extra costs are the top reason people abandon a checkout (about 40 % in Baymard's research), and hiding fees until the end is a deceptive pattern.
- **Recipient:** name verification shown before sending ("Tên người nhận: NGUYEN VAN A") so the user can catch mistakes.
- **Receipts:** a dedicated screen and a shareable image/PDF; transaction ID copyable.
- **Trust signals:** the bank/insurer logo and legal name, contact options, sensitive inputs (card, PIN, OTP) in a visually distinct secure block, polished states (typos and broken states read as untrustworthy), no surprise steps.
- **Recurring payments and free periods:** state frequency, first charge date, the amount after any free period and how to stop, at setup and in management ("Miễn phí tháng đầu, sau đó 8.000 đ/tháng từ 01/01/2027").
- **Review page as a safeguard:** transfers can rarely be undone, so the review/confirm step is required (WCAG 3.3.4 asks that financial submissions be reversible, checked or confirmed). For reversible operations (scheduled payments) offer cancel/undo instead of extra dialogs.

## 10. Insurance: sell, buy, manage, claim

**Product discovery and choice**
- Lead with the protection in plain words (what is covered, for how much, for what price per period), then details.
- **Plan comparison:** 3–4 plans work best (5 at most); on phones about 2 side by side, or swipeable plan cards with a compare view. Plans as columns, attributes as rows in the same order (premium, sum insured, waiting period, key benefits, key exclusions) in plain language; sticky plan header; "Chỉ xem điểm khác nhau"; checkmarks always with row labels. Recommend one with a text tag ("Phổ biến") only when there is a real basis; let users expand full benefits (one level down, never three).
- Show the premium per period the user thinks in (per month and per year if both exist) and the total per term, with what is included.
- Waiting periods, exclusions and conditions must be findable before purchase, in plain language, not hidden in a PDF only.

**Quote and purchase**
- Steps: choose plan → enter insured/asset details → (health/survey questions if any) → review → consent → pay → certificate.
- Prefill from the user's profile and from the host app (bank account holder, vehicle from previous policy).
- **Survey/health questions:** one topic per card, yes/no as clear radios, follow-up fields appear only when needed; explain why if a "yes" changes eligibility.
- **Consent:** see [Consent and personal data](#consent-and-personal-data) below.
- **Certificate/policy screen:** policy number, insured, coverage, period (start–end), premium, how to claim, documents to download.

**Policy management**
- Policies list with status chips (active, expiring soon, expired, cancelled), the next premium date and amount.
- Detail: coverage summary, benefits with remaining limits if relevant, payment history, documents, actions (renew, change payment method, cancel, claim).
- **Cancellation:** findable in the app (not buried in policy text); reasons (optional); consequences (coverage ends on date X, refund Y and when it arrives); a confirmation dialog only on the final, irreversible step ("Hủy hợp đồng" / "Giữ hợp đồng"); a completion message. Offer an alternative only once and make declining easy.
- **Cooling-off (Vietnam):** contracts longer than 1 year have a 21-day consideration period ("thời gian cân nhắc", Law on Insurance Business 2022, Art. 35, per legal summaries) with a refund of premium minus reasonable costs; reflect it in copy and refund amounts.
- **Renewal:** reminders before expiry, the new premium and any change, one-tap renew with the same details, and an obvious way to turn off auto-renewal.

**Claims**
- Start from the policy or from a home entry. Before the first step, say what the user will need (documents, about how long it takes).
- First ask what happened (event type) to tailor the rest; one question per screen for incident details.
- Steps: event → details (date, place, description) → documents (checklist by event type, with examples; camera and files; types, size and count stated up front; reuse documents uploaded before) → payout method → review with a declaration → submit → confirmation with the claim reference and what happens next.
- Long or multi-session claims: save and resume, or a task list with statuses (Hoàn thành / Chưa xong / Chưa thể bắt đầu).
- After submission: a tracking timeline (received → reviewing → need more info → approved/rejected → paid), latest status first with dates, what the user must do now, the expected wait per stage, the reference number; notify on every change and during long waits.
- **Request for more information:** say exactly which document and why, with a deadline; let the user upload in place.
- **Rejection:** reason in plain words, what is covered vs not, how to appeal or contact support.

## 11. Embedded offers and cross-sell

When an insurance or partner offer appears inside another task (after a payment, inside a bill payment, on a receipt):
- **Never block or slow the main task.** The offer comes after the primary result, or as an optional, collapsed element inside the flow.
- **Opt-in, not opt-out:** unchecked by default; the price impact shown at the point of choice. In Vietnam, pre-ticked or default consent is prohibited (see below).
- **Short:** one-line value, price, a "Tìm hiểu thêm" sheet for details, one action to add.
- **Easy to decline** with no guilt copy ("Để sau", not "Không, tôi không muốn được bảo vệ").
- Do not repeat the same offer within the same session after a decline.

### Consent and personal data

Vietnam's Personal Data Protection Law (91/2025/QH15) and Decree 356/2025/NĐ-CP apply from 1 January 2026 (per legal summaries; confirm details with the legal team):
- **No pre-ticked boxes, no default consent, no silence-as-consent.** Each purpose gets its own unticked checkbox (product terms, data processing, marketing); never bundle them.
- **Accept and decline have equal visual weight**; no design that blurs consent and refusal.
- Consent is recorded (when, how, for what purpose); finance products disclose profiling, scoring and retention.
- Withdrawing consent is possible in the app as easily as giving it.
- Checkbox labels are short and specific, with documents opening in an in-place sheet ("Tôi đã đọc và đồng ý với Quy tắc bảo hiểm và Điều khoản sử dụng"); an error for an unchecked required box says exactly what is needed.

## 12. Notifications, inbox and status tracking

- Push: the event and the next step in one line ("Hồ sơ bồi thường #A123 cần bổ sung ảnh hóa đơn"); tapping opens the exact screen.
- In-app inbox: grouped by date, unread marked, swipe or menu to mark read.
- **Status timelines:** latest update first (or the current step highlighted in a vertical tracker) with dates, the next expected step and its usual wait, what the user must do, and the reference number; the same status wording in the app, SMS, email and the call centre.
- Banners for system-wide issues (maintenance) at the top, dismissible when not critical.

## 13. Errors, empty states and recovery

- **Field errors:** next to the field ([section 5](#5-forms-and-multi-step-data-entry)).
- **Screen errors (load failed):** a short message, a retry button, keep what loaded.
- **Blocking errors (cannot continue):** explain, give the next step (contact, try later with a time), keep the user's data.
- **Network/offline:** a non-blocking banner; queue actions if possible; never lose input.
- **Empty states:** never a blank area; say why it is empty and what will appear here, with one action ("Bạn chưa có hợp đồng nào." + "Xem các gói bảo hiểm"); an illustration only if the DS has them. Never show "no results" while still loading.
- **Loading:** skeletons for content with known layout; spinner for short, unknown waits; progress for long operations; avoid layout jumps when content arrives.
- **Confirmation dialogs** only for destructive or irreversible actions (overuse trains people to tap through); the button names the action ("Hủy hợp đồng"), the dialog states the consequence; never "Bạn có chắc không?" alone.
- **Ineligibility and service failures** get their own screen, not a field error.

## 14. Settings and profile

- Grouped list: account, security (PIN, biometrics, devices), notifications, language, help, legal, sign out (last, separate).
- Switches apply immediately with feedback; items that need input open a sub-screen.
- Show the current value on the row (language: Tiếng Việt) so users need not open it.
