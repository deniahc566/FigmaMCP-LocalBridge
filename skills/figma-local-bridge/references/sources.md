# Sources

Compiled 2026-12-01. The rules in this skill summarize these sources and the bridge's own code and tests (`plugin/code.js`, `src/`, `test/e2e.test.mjs`). Where a platform no longer publishes a number (several iOS bar heights), the value is a community measurement and marked "typical". Vietnamese regulations are taken from legal summaries, not the official texts: confirm with the product's legal or compliance team before relying on details.

## Figma: agent skills and Plugin API
- https://github.com/figma/mcp-server-guide (skills: figma-use, figma-generate-design, figma-generate-library, figma-design-to-code, figma-code-connect; commit b87e166, 2026-11-30)
- https://github.com/figma/mcp-server-guide/blob/main/skills-figquery/figma-use/references/critical-rules-deep.md
- https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts
- https://developers.figma.com/docs/plugins/migrating-to-dynamic-loading/
- https://developers.figma.com/docs/plugins/api/properties/figma-skipinvisibleinstancechildren/
- https://developers.figma.com/docs/plugins/api/properties/nodes-findallwithcriteria/
- https://developers.figma.com/docs/plugins/working-with-text/
- https://developers.figma.com/docs/plugins/working-with-variables/
- https://developers.figma.com/docs/plugins/api/properties/nodes-setboundvariable/
- https://developers.figma.com/docs/plugins/api/properties/nodes-layoutsizinghorizontal/
- https://developers.figma.com/docs/plugins/api/properties/figma-createimage/
- https://developers.figma.com/docs/plugins/api/figma-clientStorage/
- https://developers.figma.com/docs/plugins/api/properties/nodes-setplugindata/
- https://github.com/figma/plugin-typings/blob/master/plugin-api.d.ts
- https://help.figma.com/hc/en-us/articles/360040451373-Guide-to-auto-layout
- https://help.figma.com/hc/en-us/articles/15023124644247-Guide-to-Dev-Mode
- https://help.figma.com/hc/en-us/articles/360040328273 (plans: variable modes)

## Platforms
- Apple HIG: https://developer.apple.com/design/human-interface-guidelines/ (layout, typography, accessibility, materials/Liquid Glass, tab bars, toolbars, sheets, alerts, action sheets, buttons, lists, toggles, pickers, text fields, playing haptics, SF Symbols, managing accounts, Apple Pay, motion, writing)
- iPhone logical sizes and safe areas: https://useyourloaf.com/blog/iphone-17-screen-sizes/ (community)
- Material 3 tokens (Compose): https://github.com/androidx/androidx/tree/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens
- Material Components Android docs (motion, components): https://github.com/material-components/material-components-android/tree/master/docs
- Material 3 site (client-rendered; used via the token files above): https://m3.material.io/

## Usability research and patterns
- Nielsen Norman Group: https://www.nngroup.com/articles/ten-usability-heuristics/ ; web-form-design ; mobile-input-checklist ; errors-forms-design-guidelines ; error-message-guidelines ; empty-state-interface-design ; progressive-disclosure ; confirmation-dialog ; touch-target-size ; bottom-sheet ; progress-indicators ; visual-hierarchy-ux-definition ; minimize-cognitive-load ; working-memory-external-memory ; fitts-law ; trustworthy-design ; sneaking ; comparison-tables ; status-tracker-progress-update ; animation-duration (all under https://www.nngroup.com/articles/)
- Baymard Institute: https://baymard.com/lists/cart-abandonment-rate ; https://baymard.com/blog/checkout-flow-average-form-fields ; required-optional-form-fields ; inline-form-validation ; adaptive-validation-error-messages ; mobile-forms-avoid-inline-labels ; input-masking-form-field ; credit-card-field-auto-format-spaces ; perceived-security-of-payment-form (under https://baymard.com/blog/)
- GOV.UK Design System: https://design-system.service.gov.uk/patterns/ (question pages, check answers, confirmation pages, dates, start a service, complete multiple tasks, bank details, confirm a phone number) and /components/ (error summary, error message, text input, file upload); HMRC currency input: https://design.tax.service.gov.uk/hmrc-design-patterns/currency-input/
- One-time codes: https://web.dev/articles/sms-otp-form ; https://developer.chrome.com/docs/modern-web-guidance/guides/forms/sms-otp-form
- Pattern libraries: Jenifer Tidwell, Charles Brewer, Aynne Valencia, *Designing Interfaces* (3rd ed., O'Reilly, 2020) ; https://ui-patterns.com/patterns ; *Shape of AI* https://www.shapeof.ai (AI interaction patterns) ; https://www.deceptive.design (deceptive patterns)
- Design write-ups: https://www.figma.com/blog/the-designers-handbook-for-developer-handoff/ ; https://www.figma.com/blog/4-ways-were-using-our-mcp-server-at-figma/

## Accessibility
- https://www.w3.org/TR/WCAG22/
- https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html
- https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html

## Vietnamese locale and regulation
- Unicode CLDR 49, locale `vi` (numbers, currencies, dates): https://github.com/unicode-org/cldr-json
- Phone numbers: https://en.wikipedia.org/wiki/Telephone_numbers_in_Vietnam
- Decision 2345/QĐ-NHNN (biometrics above 10 million đ per transaction / 20 million đ per day): https://luatvietnam.vn/tin-van-ban-moi/tu-2024-chuyen-khoan-tren-10-trieu-dong-phai-xac-thuc-sinh-trac-hoc-186-96491-article.html (summary)
- Circular 50/2024/TT-NHNN (two-factor above the thresholds): https://hoatieu.vn/phap-luat/tu-2025-chuyen-khoan-tren-10-trieu-can-xac-thuc-them-hinh-thuc-nay-ben-canh-sinh-trac-hoc-227186 (summary)
- Personal Data Protection Law 91/2025/QH15 and Decree 356/2025/NĐ-CP (consent rules from 2026-01-01): https://www.vietnam-briefing.com/news/vietnam-personal-data-protection-regulation-decree-356.html ; https://www.tilleke.com/insights/new-decree-provides-guidance-for-vietnams-personal-data-protection-law/ (summaries)
- Law on Insurance Business 08/2022/QH15, Art. 35 (21-day cooling-off): https://hethongphapluat.com/luat-kinh-doanh-bao-hiem-2022.html (summary)

## Community reports
- https://forum.figma.com/share-your-feedback-26/mcp-loadfontasync-fails-for-locally-installed-fonts-52313
- https://forum.figma.com/report-a-problem-6/figma-mcp-can-t-get-good-results-have-tried-many-things-41861

Full research notes behind this skill (kept outside the repository): `figma-best-practices.md` and `uiux-guideline-research.md` in the author's research folder.
