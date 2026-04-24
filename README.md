FEATURES IMPLEMENTED
- Automatic file interception in browser pages
Implemented. The extension hooks into upload/drop/paste style flows and routes supported files through the scan pipeline.

- OCR-based sensitive data detection
Implemented. Offline OCR is used to extract text from images and run PII pattern matching.

- Built-in PII detection rules
Implemented. Core detectors include email, phone-style numbers, PAN/Aadhaar-style patterns, plus configurable custom regex.

- User review modal before redaction
Implemented. A modal appears when detections are found, and each finding can be toggled on/off before applying masking.

- Per-row masking control
Implemented. Each detected item can be enabled/disabled (Masking ON/OFF) before final output.

- Visual masking/redaction on detected regions
Implemented. Redaction is currently blur-based (with safety margin), replacing the earlier black box style.

- Watermarking of sanitized output
Implemented. Watermark text support is present in the render pipeline.

- OCR transparency in UI
Implemented. Extracted Text Preview is shown in the modal so you can verify OCR output.

- Duplicate detection handling improvements
Implemented. Duplicate/overlapping detections are consolidated to reduce repeated rows and improve mask coverage.

- Custom regex support from popup settings
Implemented. Regex normalization was added so escaped patterns (like EMP\d{2}) work more reliably.

- Clipboard/paste protection behavior
Implemented. Paste-related interception flow was stabilized compared to earlier versions.

- Backend/API mode (from your earliest hybrid request)
Implemented earlier, then intentionally removed based on your direction to go extension-only/offline.

- PDF pipeline (from earlier exploration phase)
- Partially explored/implemented historically, then intentionally de-scoped in the active flow when you chose image-only for stability.
TO IMPLEMENT
- Full PDF support in active pipeline
Status: Remaining
Notes: We explored it, but it was intentionally de-scoped for stability. Current flow is image-only.

- Physical backend folder cleanup from workspace
Status: Remaining (operational cleanup)
Notes: Backend logic was removed from active extension behavior, but deleting the folder failed due to Windows file lock.

- Production-grade masking controls in UI (optional enhancement)
Status: Remaining
Notes: Blur is implemented, but no user-facing slider/toggle yet for blur strength or tight vs safe masking profile.

- Final packaging hardening (optional)
Status: Remaining
Notes: If you want release-ready build quality, the next step is a cleanup pass for legacy/dead code paths and manifest/resource minimization.

- Broad cross-site regression test pass (optional but recommended)
Status: Remaining
Notes: Core flows work, but a final compatibility sweep across varied websites/editors is still pending.


