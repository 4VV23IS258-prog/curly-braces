const DEFAULT_SETTINGS = {
  realtimeHighlight: true,
  protectionEnabled: true,
  customRegex: [],
  watermarkText: "For KYC only",
  aiSummaryEnabled: true,
  redactionStyle: "mask",
  geminiApiKey: ""
};

const state = {
  settings: { ...DEFAULT_SETTINGS },
  customRegexCompiled: [],
  bypassNextChange: false,
  ocrWorker: null,
  pdfTextWorker: null,
  pdfOcrWorker: null,
  pdfJsReady: false,
  initialized: false,
  wiredFileInputs: new WeakSet(),
  domObserver: null
};

const BASE_PATTERNS = [
  { key: "email", regex: /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi },
  { key: "phone", regex: /\b(?:\+91[-\s]?)?[6-9]\d{9}\b/g },
  { key: "pan", regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi },
  { key: "aadhaar", regex: /\b\d{4}\s\d{4}\s\d{4}\b/g }
];

const verhoeffD = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]
];

const verhoeffP = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8]
];

function isRuntimeAvailable() {
  try {
    return Boolean(chrome?.runtime?.id);
  } catch (_error) {
    return false;
  }
}

function isEditableTarget(target) {
  if (!target) {
    return false;
  }

  if (target.getAttribute && target.getAttribute("role") === "textbox") {
    return true;
  }

  const tag = (target.tagName || "").toLowerCase();
  if (tag === "textarea") {
    return true;
  }
  if (tag === "input") {
    const type = (target.type || "text").toLowerCase();
    const blockedTypes = new Set(["file", "checkbox", "radio", "submit", "reset", "button", "image", "range", "color", "date", "datetime-local", "month", "time", "week"]);
    return !blockedTypes.has(type);
  }
  return Boolean(target.isContentEditable);
}

function getDeepActiveElement() {
  let active = document.activeElement;
  while (active && active.shadowRoot && active.shadowRoot.activeElement) {
    active = active.shadowRoot.activeElement;
  }
  return active;
}

function resolveEditableTargetFromEvent(event) {
  const path = typeof event.composedPath === "function" ? event.composedPath() : [];
  for (const node of path) {
    if (node && isEditableTarget(node)) {
      return node;
    }
  }

  const deepActive = getDeepActiveElement();
  if (isEditableTarget(deepActive)) {
    return deepActive;
  }

  return isEditableTarget(event.target) ? event.target : null;
}

function isFileInput(target) {
  return target && target.tagName === "INPUT" && target.type === "file";
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

async function normalizeImageDataUrl(file) {
  const rawDataUrl = await readAsDataUrl(file);
  const image = new Image();

  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () => reject(new Error("Image decode failed"));
    image.src = rawDataUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL(file.type || "image/png", 1);
}

function readAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsArrayBuffer(file);
  });
}

function buildFindingFromMatch(match) {
  return {
    id: crypto.randomUUID(),
    label: match.label,
    text: match.text,
    enabled: true,
    bbox: { x0: 0, y0: 0, x1: 1, y1: 1 }
  };
}

function normalizeExtractedText(text) {
  return String(text || "")
    .replace(/\u0000/g, "")
    .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function getTextQualityScore(text) {
  const sample = normalizeExtractedText(text);
  if (!sample) {
    return 0;
  }

  const alphaNumCount = (sample.match(/[a-zA-Z0-9]/g) || []).length;
  const usefulWords = (sample.match(/[A-Za-z]{2,}|\d{2,}/g) || []).length;
  const punctuationNoise = (sample.match(/[^\w\s]/g) || []).length;
  return alphaNumCount + usefulWords * 4 - punctuationNoise * 0.5;
}

function chooseBestPdfText(ocrText, extractedText) {
  const cleanedOcr = normalizeExtractedText(ocrText);
  const cleanedExtracted = normalizeExtractedText(extractedText);

  const ocrScore = getTextQualityScore(cleanedOcr);
  const extractedScore = getTextQualityScore(cleanedExtracted);
  return extractedScore >= ocrScore ? cleanedExtracted : cleanedOcr;
}

function getBboxArea(bbox) {
  const width = Math.max(0, (bbox?.x1 || 0) - (bbox?.x0 || 0));
  const height = Math.max(0, (bbox?.y1 || 0) - (bbox?.y0 || 0));
  return width * height;
}

function getBboxIntersectionArea(a, b) {
  const x0 = Math.max(a?.x0 || 0, b?.x0 || 0);
  const y0 = Math.max(a?.y0 || 0, b?.y0 || 0);
  const x1 = Math.min(a?.x1 || 0, b?.x1 || 0);
  const y1 = Math.min(a?.y1 || 0, b?.y1 || 0);
  return Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
}

function getDuplicateFindingIndex(existingFindings, candidate) {
  const candidateText = normalizeExtractedText(candidate.text).toLowerCase();

  for (let i = 0; i < existingFindings.length; i += 1) {
    const existing = existingFindings[i];
    if (existing.label !== candidate.label) {
      continue;
    }

    const existingText = normalizeExtractedText(existing.text).toLowerCase();
    if (!existingText || existingText !== candidateText) {
      continue;
    }

    const overlap = getBboxIntersectionArea(existing.bbox, candidate.bbox);
    const smallerArea = Math.min(getBboxArea(existing.bbox), getBboxArea(candidate.bbox));
    const overlapRatio = smallerArea > 0 ? overlap / smallerArea : 0;

    // Merge same-value detections only when one box almost contains the other.
    // This removes OCR pass duplicates while keeping separate repeated instances.
    if (overlapRatio >= 0.85) {
      return i;
    }
  }

  return -1;
}

function mergeBboxes(a, b) {
  return {
    x0: Math.min(a?.x0 || 0, b?.x0 || 0),
    y0: Math.min(a?.y0 || 0, b?.y0 || 0),
    x1: Math.max(a?.x1 || 0, b?.x1 || 0),
    y1: Math.max(a?.y1 || 0, b?.y1 || 0)
  };
}

function ensurePdfJsLoaded() {
  if (state.pdfJsReady && window.pdfjsLib) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    if (window.pdfjsLib) {
      state.pdfJsReady = true;
      resolve();
      return;
    }

    const existing = document.querySelector('script[data-pii-pdfjs="1"]');
    if (existing) {
      existing.addEventListener("load", () => {
        state.pdfJsReady = true;
        resolve();
      }, { once: true });
      existing.addEventListener("error", () => reject(new Error("Failed to load PDF.js")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.js";
    script.async = true;
    script.dataset.piiPdfjs = "1";
    script.onload = () => {
      state.pdfJsReady = true;
      resolve();
    };
    script.onerror = () => reject(new Error("Failed to load PDF.js"));
    (document.head || document.documentElement).appendChild(script);
  });
}

function validateAadhaar(value) {
  const digits = value.replace(/\D/g, "");
  if (!/^\d{12}$/.test(digits)) {
    return false;
  }

  let c = 0;
  const reversed = digits.split("").reverse().map(Number);
  for (let i = 0; i < reversed.length; i += 1) {
    c = verhoeffD[c][verhoeffP[i % 8][reversed[i]]];
  }
  return c === 0;
}

function validatePAN(value) {
  return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test((value || "").toUpperCase());
}

function detectPIIInText(text) {
  const source = String(text || "");
  const found = [];

  for (const pattern of BASE_PATTERNS) {
    pattern.regex.lastIndex = 0;
    let match;
    while ((match = pattern.regex.exec(source)) !== null) {
      const value = match[0];
      if (pattern.key === "pan" && !validatePAN(value)) {
        continue;
      }
      found.push({
        label: pattern.key,
        text: value,
        start: match.index,
        end: match.index + value.length
      });
    }
  }

  for (const regex of state.customRegexCompiled) {
    regex.lastIndex = 0;
    let match;
    while ((match = regex.exec(source)) !== null) {
      found.push({
        label: "custom",
        text: match[0],
        start: match.index,
        end: match.index + match[0].length
      });
    }
  }

  return found;
}

function compileCustomRegex(patterns) {
  const compiled = [];
  for (const pattern of patterns || []) {
    try {
      let normalized = String(pattern || "").trim();
      if (!normalized) {
        continue;
      }

      // Accept /pattern/ syntax from users and convert double-escaped forms (e.g. \\d) to \d.
      if (normalized.startsWith("/") && normalized.lastIndexOf("/") > 0) {
        normalized = normalized.slice(1, normalized.lastIndexOf("/"));
      }
      normalized = normalized.replace(/\\\\/g, "\\");

      compiled.push(new RegExp(normalized, "gi"));
    } catch (_error) {
      // Skip invalid regex patterns and keep extension active.
    }
  }
  state.customRegexCompiled = compiled;
}

function applyRealtimeHighlight(target) {
  if (!state.settings.realtimeHighlight || !isEditableTarget(target)) {
    return;
  }

  const text = target.value || target.textContent || "";
  const hasPii = detectPIIInText(text).length > 0;
  target.style.textDecoration = hasPii ? "underline dotted #ff4d4f" : "none";
  target.style.textUnderlineOffset = hasPii ? "3px" : "0";
}

async function safeSendMessage(message) {
  console.log('safeSendMessage called with:', message);
  
  if (!isRuntimeAvailable()) {
    console.error('Chrome runtime not available');
    return null;
  }
  
  console.log('Chrome runtime available, sending message');
  
  try {
    // Add timeout to prevent infinite loading
    const response = await Promise.race([
      chrome.runtime.sendMessage(message),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Message timeout after 10 seconds')), 10000)
      )
    ]);
    
    console.log('Message sent successfully, response:', response);
    return response;
  } catch (error) {
    console.error('safeSendMessage error:', error);
    // Check if it's a context invalidated error
    if (error.message.includes('context invalidated') || error.message.includes('Extension context')) {
      console.error('Extension context invalidated - extension may need to be reloaded');
    }
    return null;
  }
}

function requestBadge(active) {
  safeSendMessage({ type: "SCAN_STATUS", active });
}

function ensureOcrWorker() {
  if (state.ocrWorker) {
    return state.ocrWorker;
  }

  const workerCode = `
    importScripts('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
    self.onmessage = async (event) => {
      const { jobId, imageDataUrl } = event.data;
      try {
        const result = await Tesseract.recognize(imageDataUrl, 'eng', {
          tessedit_pageseg_mode: '6',
          preserve_interword_spaces: '1'
        });
        self.postMessage({ jobId, ok: true, data: result.data });
      } catch (error) {
        self.postMessage({ jobId, ok: false, error: error.message || 'OCR failed' });
      }
    };
  `;

  const blob = new Blob([workerCode], { type: "application/javascript" });
  state.ocrWorker = new Worker(URL.createObjectURL(blob));
  return state.ocrWorker;
}

function ensurePdfTextWorker() {
  if (state.pdfTextWorker) {
    return state.pdfTextWorker;
  }

  const pdfScriptUrl = isRuntimeAvailable() ? chrome.runtime.getURL("vendor/pdf.min.js") : "";

  const workerCode = `
    self.onmessage = async (event) => {
      const { jobId, fileDataUrl, pdfScriptUrl } = event.data || {};

      try {
        if (!pdfScriptUrl) {
          throw new Error('PDF parser script not available');
        }

        importScripts(pdfScriptUrl);

        const encoded = String(fileDataUrl || '').split(',')[1] || '';
        const binary = atob(encoded);
        const bytes = new Uint8Array(binary.length);

        for (let index = 0; index < binary.length; index += 1) {
          bytes[index] = binary.charCodeAt(index);
        }

        const pdf = await pdfjsLib.getDocument({ data: bytes, disableWorker: true }).promise;
        let text = '';
        const pageCount = Math.min(pdf.numPages, 5);

        for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
          const page = await pdf.getPage(pageNumber);
          const content = await page.getTextContent({ normalizeWhitespace: true, disableCombineTextItems: false });
          const pageText = content.items.map((item) => item.str).join(' ').trim();
          if (pageText) {
            text += pageText + '\n';
          }
        }

        self.postMessage({ jobId, ok: true, text });
      } catch (error) {
        self.postMessage({ jobId, ok: false, error: error.message || 'PDF text extraction failed' });
      }
    };
  `;

  const blob = new Blob([workerCode], { type: "application/javascript" });
  state.pdfTextWorker = new Worker(URL.createObjectURL(blob));
  state.pdfTextWorker.__pdfScriptUrl = pdfScriptUrl;
  return state.pdfTextWorker;
}

function extractPdfText(file) {
  return new Promise(async (resolve, reject) => {
    try {
      const fileDataUrl = await readAsDataUrl(file);
      const worker = ensurePdfTextWorker();
      const jobId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const pdfScriptUrl = worker.__pdfScriptUrl || "";
      const timeoutMs = 15000;
      let timeoutId = null;

      const onMessage = (event) => {
        if (event.data?.jobId !== jobId) {
          return;
        }

        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        worker.removeEventListener("message", onMessage);
        worker.removeEventListener("error", onError);

        if (!event.data.ok) {
          reject(new Error(event.data.error || "PDF text extraction failed"));
          return;
        }

        resolve(event.data.text || "");
      };

      const onError = (event) => {
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        worker.removeEventListener("message", onMessage);
        worker.removeEventListener("error", onError);
        reject(new Error(event?.message || "PDF text worker crashed"));
      };

      worker.addEventListener("message", onMessage);
      worker.addEventListener("error", onError);
      timeoutId = window.setTimeout(() => {
        worker.removeEventListener("message", onMessage);
        worker.removeEventListener("error", onError);
        reject(new Error("PDF text extraction timed out"));
      }, timeoutMs);
      worker.postMessage({ jobId, fileDataUrl, pdfScriptUrl });
    } catch (error) {
      reject(error);
    }
  });
}

function ensurePdfOcrWorker() {
  if (state.pdfOcrWorker) {
    return state.pdfOcrWorker;
  }

  const workerCode = `
    self.onmessage = async (event) => {
      const { jobId, fileDataUrl } = event.data || {};

      try {
        importScripts('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.js');
        importScripts('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');

        const encoded = String(fileDataUrl || '').split(',')[1] || '';
        const binary = atob(encoded);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }

        const pdf = await pdfjsLib.getDocument({ data: bytes, disableWorker: true }).promise;
        const pageCount = Math.min(pdf.numPages, 5);
        let text = '';

        for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
          const page = await pdf.getPage(pageNumber);
          const viewport = page.getViewport({ scale: 1.8 });
          const canvas = new OffscreenCanvas(Math.max(1, Math.ceil(viewport.width)), Math.max(1, Math.ceil(viewport.height)));
          const context = canvas.getContext('2d', { alpha: false });
          await page.render({ canvasContext: context, viewport }).promise;

          const blob = await canvas.convertToBlob({ type: 'image/png' });
          const dataUrl = new FileReaderSync().readAsDataURL(blob);
          const ocr = await Tesseract.recognize(dataUrl, 'eng');
          text += (ocr?.data?.text || '') + '\n';
        }

        self.postMessage({ jobId, ok: true, text });
      } catch (error) {
        self.postMessage({ jobId, ok: false, error: error.message || 'PDF OCR failed' });
      }
    };
  `;

  const blob = new Blob([workerCode], { type: "application/javascript" });
  state.pdfOcrWorker = new Worker(URL.createObjectURL(blob));
  return state.pdfOcrWorker;
}

function runPdfOcr(file) {
  return new Promise(async (resolve, reject) => {
    try {
      await ensurePdfJsLoaded();
      const buffer = await readAsArrayBuffer(file);
      const bytes = new Uint8Array(buffer);

      const pdf = await window.pdfjsLib.getDocument({ data: bytes, disableWorker: true }).promise;
      const pageCount = Math.min(pdf.numPages, 5);
      const segments = [];

      for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 2.4 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.ceil(viewport.width));
        canvas.height = Math.max(1, Math.ceil(viewport.height));
        const context = canvas.getContext("2d");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: context, viewport }).promise;

        const blob = await new Promise((resolveBlob) => canvas.toBlob(resolveBlob, "image/png", 1));
        if (!blob) {
          continue;
        }

        const pageFile = new File([blob], `pdf_page_${pageNumber}.png`, { type: "image/png" });
        const ocr = await runOfflineOcr(pageFile);
        const rawText = normalizeExtractedText(ocr.rawText || "");
        if (rawText) {
          segments.push(`Page ${pageNumber}\n${rawText}`);
        }
      }

      resolve(normalizeExtractedText(segments.join("\n\n")));
    } catch (error) {
      reject(error);
    }
  });
}

async function extractLikelyTextFromBinary(file) {
  const buffer = await readAsArrayBuffer(file);
  const bytes = new Uint8Array(buffer);
  const limited = bytes.slice(0, Math.min(bytes.length, 2 * 1024 * 1024));
  const decoded = new TextDecoder("latin1").decode(limited);
  return decoded.replace(/[^\x20-\x7e\n\r\t]/g, " ");
}

function runOfflineOcr(file) {
  return new Promise(async (resolve, reject) => {
    try {
      const imageDataUrl = await normalizeImageDataUrl(file);
      const worker = ensureOcrWorker();
      const jobId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;

      const onMessage = (event) => {
        if (event.data?.jobId !== jobId) {
          return;
        }
        worker.removeEventListener("message", onMessage);

        if (!event.data.ok) {
          reject(new Error(event.data.error || "Offline OCR failed"));
          return;
        }

        const words = event.data.data?.words || [];
        const findings = [];

        const pushFinding = (text, label, bbox) => {
          const candidate = {
            id: crypto.randomUUID(),
            text,
            label,
            bbox,
            enabled: true
          };

          const duplicateIndex = getDuplicateFindingIndex(findings, candidate);
          if (duplicateIndex >= 0) {
            findings[duplicateIndex].bbox = mergeBboxes(findings[duplicateIndex].bbox, candidate.bbox);
            return;
          }
          findings.push(candidate);
        };

        for (const word of words) {
          const raw = (word.text || "").trim();
          if (!raw) {
            continue;
          }

          const normalized = raw.replace(/[^a-zA-Z0-9@.+_-]/g, "");
          const matches = detectPIIInText(raw).concat(detectPIIInText(normalized));
          if (matches.length) {
            pushFinding(raw, matches[0].label, {
              x0: word.bbox?.x0 || 0,
              y0: word.bbox?.y0 || 0,
              x1: word.bbox?.x1 || 0,
              y1: word.bbox?.y1 || 0
            });
          }
        }

        for (let start = 0; start < words.length; start += 1) {
          for (let span = 2; span <= 4 && start + span <= words.length; span += 1) {
            const chunk = words.slice(start, start + span);
            const chunkText = chunk.map((word) => (word.text || "").trim()).join(" ").trim();
            if (!chunkText) {
              continue;
            }

            const matches = detectPIIInText(chunkText);
            if (!matches.length) {
              continue;
            }

            const xs = chunk.flatMap((word) => [word.bbox?.x0 || 0, word.bbox?.x1 || 0]);
            const ys = chunk.flatMap((word) => [word.bbox?.y0 || 0, word.bbox?.y1 || 0]);
            pushFinding(matches[0].text, matches[0].label, {
              x0: Math.min(...xs),
              y0: Math.min(...ys),
              x1: Math.max(...xs),
              y1: Math.max(...ys)
            });
          }
        }

        const rawText = words.map((word) => (word.text || "").trim()).filter(Boolean).join(" ");
        resolve({ findings, imageDataUrl, rawText });
      };

      worker.addEventListener("message", onMessage);
      worker.postMessage({ jobId, imageDataUrl });
    } catch (error) {
      reject(error);
    }
  });
}

// Load steganography module
let steganographyLoaded = false;
let LSBSteganography = null;

// Embed steganography code directly to avoid loading issues
const STEGO_CONFIG = {
  MAGIC_HEADER: "PG_PII_",
  VERSION: "v1.0",
  BITS_PER_CHANNEL: 2,
  CHANNELS: ['r', 'g', 'b'],
};

class EmbeddedLSBSteganography {
  constructor() {
    console.log('🔧 DEBUG: EmbeddedLSBSteganography constructor called');
  }

  generateImageKey(imageData) {
    let hash = 0;
    const sample = imageData.slice(0, 1000);
    for (let i = 0; i < sample.length; i++) {
      const char = sample[i];
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36).padStart(8, '0');
  }

  stringToBinary(str) {
    console.log('🔧 DEBUG: stringToBinary called with string length:', str.length);
    const result = str.split('').map(char => {
      const code = char.charCodeAt(0);
      const binary = code.toString(2).padStart(8, '0');
      return binary;
    }).join('');
    console.log('🔧 DEBUG: stringToBinary result length:', result.length);
    return result;
  }

  binaryToString(binary) {
    const bytes = binary.match(/.{8}/g) || [];
    return bytes.map(byte => String.fromCharCode(parseInt(byte, 2))).join('');
  }

  preparePIIData(piiFindings) {
    console.log('🔧 DEBUG: preparePIIData called with', piiFindings.length, 'findings');
    
    const data = {
      header: STEGO_CONFIG.MAGIC_HEADER,
      version: STEGO_CONFIG.VERSION,
      timestamp: Date.now(),
      pii: piiFindings.map(finding => ({
        id: finding.id,
        text: finding.text,
        label: finding.label,
        bbox: finding.bbox,
        enabled: finding.enabled
      }))
    };

    console.log('🔧 DEBUG: Data object created:', data);
    
    const jsonString = JSON.stringify(data);
    console.log('🔧 DEBUG: JSON string created, length:', jsonString.length);
    console.log('🔧 DEBUG: JSON string (first 100 chars):', jsonString.substring(0, 100));
    
    const binaryData = this.stringToBinary(jsonString);
    console.log('🔧 DEBUG: Binary data created, length:', binaryData.length);
    
    const lengthBinary = jsonString.length.toString(2).padStart(32, '0');
    console.log('🔧 DEBUG: Length binary:', lengthBinary);
    console.log('🔧 DEBUG: Length value:', parseInt(lengthBinary, 2));
    
    const result = lengthBinary + binaryData;
    console.log('🔧 DEBUG: Prepared PII data:', {
      jsonLength: jsonString.length,
      binaryLength: binaryData.length,
      totalBits: result.length
    });
    
    return result;
  }

  async embedPIIIntoImage(canvas, piiFindings) {
    console.log('🔧 DEBUG: embedPIIIntoImage called with', piiFindings.length, 'findings');
    console.log('🔧 DEBUG: Canvas:', canvas);
    console.log('🔧 DEBUG: Canvas type:', typeof canvas);
    console.log('🔧 DEBUG: Canvas constructor:', canvas.constructor.name);
    
    try {
      console.log('🔧 DEBUG: Getting canvas context...');
      const ctx = canvas.getContext('2d');
      console.log('🔧 DEBUG: Context obtained:', !!ctx);
      
      if (!ctx) {
        throw new Error('Failed to get 2D context from canvas');
      }
      
      console.log('🔧 DEBUG: Getting image data...');
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      console.log('🔧 DEBUG: Image data obtained:', !!imageData);
      console.log('🔧 DEBUG: Image data size:', imageData.data.length);
      
      const pixels = imageData.data;
      
      const imageKey = this.generateImageKey(pixels);
      console.log('🔧 DEBUG: Generated Image Key:', imageKey);
      
      const binaryData = this.preparePIIData(piiFindings);
      console.log('🔧 DEBUG: Binary data length:', binaryData.length);
      
      const maxCapacity = Math.floor((pixels.length / 4) * STEGO_CONFIG.BITS_PER_CHANNEL * 3);
      console.log('🔧 DEBUG: Image capacity:', maxCapacity, 'bits');
      console.log('🔧 DEBUG: Data to embed:', binaryData.length, 'bits');
      console.log('🔧 DEBUG: Capacity check:', binaryData.length <= maxCapacity ? 'PASS' : 'FAIL');
      
      if (binaryData.length > maxCapacity) {
        throw new Error(`Image too small for PII data. Need ${binaryData.length} bits, have ${maxCapacity} bits capacity.`);
      }
      
      let dataIndex = 0;
      const bitsPerChannel = STEGO_CONFIG.BITS_PER_CHANNEL;
      const mask = (1 << bitsPerChannel) - 1;
      
      console.log('🔧 DEBUG: Starting embedding with mask:', mask);
      console.log('🔧 DEBUG: Bits per channel:', bitsPerChannel);
      
      for (let i = 0; i < pixels.length && dataIndex < binaryData.length; i += 4) {
        for (let channel = 0; channel < 3 && dataIndex < binaryData.length; channel++) {
          const pixelIndex = i + channel;
          
          if (dataIndex + bitsPerChannel <= binaryData.length) {
            const bitsToEmbed = binaryData.substring(dataIndex, dataIndex + bitsPerChannel);
            const bitsValue = parseInt(bitsToEmbed, 2);
            
            pixels[pixelIndex] = (pixels[pixelIndex] & ~mask) | bitsValue;
            dataIndex += bitsPerChannel;
          }
        }
      }
      
      console.log('🔧 DEBUG: Embedding loop completed, dataIndex:', dataIndex);
      console.log('🔧 DEBUG: Putting image data back to canvas...');
      ctx.putImageData(imageData, 0, 0);
      console.log('🔧 DEBUG: Image data put back successfully');
      
      console.log('🔧 DEBUG: Embedding completed, bits embedded:', dataIndex);
      
      const result = {
        success: true,
        imageKey: imageKey,
        bitsEmbedded: dataIndex,
        piiCount: piiFindings.length,
        message: `PII data hidden in image. Key: ${imageKey}`
      };
      
      console.log('🔧 DEBUG: Returning result:', result);
      return result;
      
    } catch (error) {
      console.error('🔧 DEBUG: Embedding failed:', error);
      console.error('🔧 DEBUG: Error message:', error.message);
      console.error('🔧 DEBUG: Error stack:', error.stack);
      throw error;
    }
  }

  async extractPIIFromImage(canvas, imageKey) {
    console.log('🔧 DEBUG: extractPIIFromImage called');
    return null; // Not implemented yet
  }
}

async function loadSteganographyModule() {
  console.log('🔧 DEBUG: loadSteganographyModule called - using embedded version');
  
  // Use embedded version instead of loading external file
  if (!LSBSteganography) {
    LSBSteganography = EmbeddedLSBSteganography;
    steganographyLoaded = true;
    console.log('🔧 DEBUG: Using embedded steganography module');
  }
  
  return LSBSteganography;
}

function generateMaskedText(originalText) {
  const text = String(originalText || "").trim();
  if (text.length <= 3) {
    // If text is 3 chars or less, mask everything
    return "x".repeat(text.length);
  }
  
  // Show last 3 characters, mask the rest
  const lastThree = text.slice(-3);
  const maskLength = Math.max(1, text.length - 3);
  return "x".repeat(maskLength) + lastThree;
}

async function redactImageFile(file, findings, sourceDataUrl = "") {
  const dataUrl = sourceDataUrl || (await normalizeImageDataUrl(file));
  const img = new Image();
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = () => reject(new Error("Image decode failed"));
    img.src = dataUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0);

  const useBlur = state.settings.redactionStyle === "blur";

  // ─── Step 1: Apply visual redaction ─────────────────────────────────────────
  for (const finding of findings) {
    if (!finding.enabled) {
      continue;
    }
    const { x0, y0, x1, y1 } = finding.bbox;
    const padding = useBlur ? 4 : 2;
    const left = Math.max(0, Math.floor(Math.min(x0, x1) - padding));
    const top = Math.max(0, Math.floor(Math.min(y0, y1) - padding));
    const right = Math.min(canvas.width, Math.ceil(Math.max(x0, x1) + padding));
    const bottom = Math.min(canvas.height, Math.ceil(Math.max(y0, y1) + padding));
    const width = Math.max(8, right - left);
    const height = Math.max(8, bottom - top);

    if (useBlur) {
      // Original blur method
      ctx.save();
      ctx.filter = "blur(9px)";
      ctx.drawImage(img, left, top, width, height, left, top, width, height);
      ctx.restore();

      // Add a subtle dark tint so blurred text remains unreadable.
      ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
      ctx.fillRect(left, top, width, height);
    } else {
      // New text mask method with adaptive background color
      
      // Sample background color from surrounding area
      const sampleRadius = 20;
      const samples = [];
      
      // Sample pixels around the PII area (outside the bounding box)
      for (let sampleY = Math.max(0, top - sampleRadius); sampleY < Math.min(canvas.height, bottom + sampleRadius); sampleY += 5) {
        for (let sampleX = Math.max(0, left - sampleRadius); sampleX < Math.min(canvas.width, right + sampleRadius); sampleX += 5) {
          // Skip pixels inside the PII bounding box
          if (sampleX >= left && sampleX <= right && sampleY >= top && sampleY <= bottom) {
            continue;
          }
          
          const sampleData = ctx.getImageData(sampleX, sampleY, 1, 1).data;
          samples.push({
            r: sampleData[0],
            g: sampleData[1], 
            b: sampleData[2]
          });
        }
      }
      
      // Calculate average background color
      let avgColor = { r: 248, g: 249, b: 250 }; // Default fallback color
      if (samples.length > 0) {
        const sum = samples.reduce((acc, sample) => ({
          r: acc.r + sample.r,
          g: acc.g + sample.g,
          b: acc.b + sample.b
        }), { r: 0, g: 0, b: 0 });
        
        avgColor = {
          r: Math.round(sum.r / samples.length),
          g: Math.round(sum.g / samples.length),
          b: Math.round(sum.b / samples.length)
        };
      }
      
      console.log('🎨 DEBUG: Sampled background color:', avgColor, 'from', samples.length, 'samples');
      
      // Fill the region with the sampled background color
      ctx.fillStyle = `rgb(${avgColor.r}, ${avgColor.g}, ${avgColor.b})`;
      ctx.fillRect(left, top, width, height);
      
      // Add a subtle border that's slightly darker than the background
      const borderColor = {
        r: Math.max(0, avgColor.r - 20),
        g: Math.max(0, avgColor.g - 20),
        b: Math.max(0, avgColor.b - 20)
      };
      ctx.strokeStyle = `rgb(${borderColor.r}, ${borderColor.g}, ${borderColor.b})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(left, top, width, height);

      // Generate masked text
      const maskedText = generateMaskedText(finding.text);
      
      // Calculate font size based on the bounding box
      const fontSize = Math.max(10, Math.min(height * 0.6, width / maskedText.length * 1.2));
      
      // Choose text color that contrasts with background
      const brightness = (avgColor.r * 299 + avgColor.g * 587 + avgColor.b * 114) / 1000;
      const textColor = brightness > 128 ? 'rgb(60, 60, 60)' : 'rgb(200, 200, 200)';
      
      // Draw the masked text
      ctx.save();
      ctx.fillStyle = textColor;
      ctx.font = `${fontSize}px monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      
      // Center the text in the bounding box
      const centerX = left + width / 2;
      const centerY = top + height / 2;
      
      ctx.fillText(maskedText, centerX, centerY);
      ctx.restore();
    }
  }

  // ─── Step 2: Apply steganography to hide original PII ───────────────────────
  let steganographyApplied = false;
  try {
    console.log('🔒 DEBUG: Starting steganography process...');
    console.log('🔒 DEBUG: Total findings:', findings.length);
    console.log('🔒 DEBUG: Findings details:', findings.map(f => ({id: f.id, text: f.text, enabled: f.enabled})));
    
    // Load steganography module
    console.log('🔒 DEBUG: Loading steganography module...');
    const SteganographyClass = await loadSteganographyModule();
    console.log('🔒 DEBUG: Steganography module loaded:', !!SteganographyClass);
    console.log('🔒 DEBUG: SteganographyClass type:', typeof SteganographyClass);
    console.log('🔒 DEBUG: SteganographyClass name:', SteganographyClass.name);
    
    const steganography = new SteganographyClass();
    console.log('🔒 DEBUG: Steganography instance created');
    console.log('🔒 DEBUG: Instance type:', typeof steganography);
    console.log('🔒 DEBUG: Instance methods:', Object.getOwnPropertyNames(Object.getPrototypeOf(steganography)));
    
    // Filter enabled findings for steganography
    const enabledFindings = findings.filter(f => f.enabled);
    console.log('🔒 DEBUG: Enabled findings count:', enabledFindings.length);
    console.log('🔒 DEBUG: Enabled findings:', enabledFindings.map(f => ({text: f.text, label: f.label})));
    
    if (enabledFindings.length > 0) {
      console.log(`🔒 DEBUG: Embedding ${enabledFindings.length} PII findings using steganography`);
      
      // Embed PII data into the image
      console.log('🔒 DEBUG: Calling embedPIIIntoImage...');
      console.log('🔒 DEBUG: Canvas dimensions:', canvas.width, 'x', canvas.height);
      
      let stegoResult;
      try {
        stegoResult = await steganography.embedPIIIntoImage(canvas, enabledFindings);
        console.log('🔒 DEBUG: embedPIIIntoImage returned:', stegoResult);
      } catch (embedError) {
        console.error('❌ DEBUG: embedPIIIntoImage threw error:', embedError);
        console.error('❌ DEBUG: Error message:', embedError.message);
        console.error('❌ DEBUG: Error stack:', embedError.stack);
        throw embedError;
      }
      
      console.log('🔒 DEBUG: Steganography result:', stegoResult);
      console.log('🔒 DEBUG: Result type:', typeof stegoResult);
      console.log('🔒 DEBUG: Result keys:', stegoResult ? Object.keys(stegoResult) : 'null');
      
      if (stegoResult && stegoResult.success) {
        console.log('✅ DEBUG: Steganography embedding successful:', {
          imageKey: stegoResult.imageKey,
          bitsEmbedded: stegoResult.bitsEmbedded,
          piiCount: stegoResult.piiCount
        });
        
        steganographyApplied = true;
        console.log('🔒 DEBUG: steganographyApplied set to TRUE');
        
        // Store steganography info in the canvas for future reference
        canvas.steganographyInfo = {
          imageKey: stegoResult.imageKey,
          embedded: true,
          timestamp: Date.now(),
          message: stegoResult.message
        };
      } else {
        console.warn('⚠️ DEBUG: Steganography embedding failed, result:', stegoResult);
        console.warn('⚠️ DEBUG: Result success flag:', stegoResult ? stegoResult.success : 'undefined');
        console.warn('⚠️ DEBUG: Continuing without steganography');
      }
    } else {
      console.log('🔒 DEBUG: No enabled PII findings to embed (all findings disabled)');
    }
    
  } catch (stegoError) {
    console.error('❌ DEBUG: Steganography process failed with error:', stegoError);
    console.error('❌ DEBUG: Error message:', stegoError.message);
    console.error('❌ DEBUG: Error stack:', stegoError.stack);
    console.error('❌ DEBUG: Error type:', stegoError.constructor.name);
    console.log('🔒 DEBUG: Continuing with regular redaction without steganography');
  }

  console.log('🔒 DEBUG: Final steganographyApplied value:', steganographyApplied);

  // ─── Step 3: Add watermark ──────────────────────────────────────────────────
  if (state.settings.watermarkText) {
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((-25 * Math.PI) / 180);
    ctx.fillStyle = "#58a6ff";
    ctx.font = `${Math.max(24, Math.floor(canvas.width / 16))}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(state.settings.watermarkText, 0, 0);
    ctx.restore();
  }

  const blob = await new Promise((resolve) => {
    // Always use PNG for steganographic images to preserve LSB data
    if (steganographyApplied) {
      console.log('🔧 DEBUG: Using PNG format to preserve steganographic data');
      canvas.toBlob(resolve, "image/png", 1.0);
    } else {
      // Use original format for non-steganographic images
      canvas.toBlob(resolve, file.type || "image/png", 0.95);
    }
  });
  if (!blob) {
    throw new Error("Failed to generate sanitized image");
  }

  // Use PNG for steganographic images, original format otherwise
  const fileType = steganographyApplied ? "image/png" : (file.type || "image/png");
  const sanitizedFile = new File([blob], `clean_${file.name}`, { type: fileType });
  
  // Attach steganography info to the file object for future reference
  if (canvas.steganographyInfo) {
    sanitizedFile.steganographyInfo = canvas.steganographyInfo;
  }

  // ─── Step 4: Notify page about processing completion ────────────────────────
  try {
    console.log('📤 DEBUG: Preparing to send completion message...');
    console.log('📤 DEBUG: steganographyApplied value:', steganographyApplied);
    console.log('📤 DEBUG: findings.filter(f => f.enabled).length:', findings.filter(f => f.enabled).length);
    
    // Convert sanitized file to data URL for transmission
    const reader = new FileReader();
    const dataUrl = await new Promise((resolve, reject) => {
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Failed to read sanitized file"));
      reader.readAsDataURL(sanitizedFile);
    });

    console.log('📤 DEBUG: File converted to data URL, length:', dataUrl.length);

    // Send message to page
    const messageData = {
      type: 'EXTENSION_FILE_PROCESSED',
      hasSteganography: steganographyApplied,
      processedFile: {
        name: sanitizedFile.name,
        type: sanitizedFile.type,
        size: sanitizedFile.size,
        dataUrl: dataUrl
      },
      originalFile: {
        name: file.name,
        type: file.type,
        size: file.size
      },
      findingsCount: findings.filter(f => f.enabled).length
    };

    console.log('📤 DEBUG: Sending message:', messageData);
    
    window.postMessage(messageData, '*');

    console.log('📤 DEBUG: Sent file processing completion message to page');
    
  } catch (messageError) {
    console.error('❌ DEBUG: Failed to send processing completion message:', messageError);
  }

  return sanitizedFile;
}

function createShadowModal(findings, options = {}) {
  const extractedText = String(options.extractedText || "").trim();

  return new Promise((resolve) => {
    const host = document.createElement("div");
    host.style.position = "fixed";
    host.style.inset = "0";
    host.style.zIndex = "2147483647";
    document.documentElement.appendChild(host);

    const root = host.attachShadow({ mode: "open" });
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `
      <style>
        :host, * { box-sizing: border-box; }
        .overlay {
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(5, 8, 12, 0.72);
          animation: fadeIn 0.2s ease;
        }
        .modal {
          width: min(720px, 92vw);
          max-height: 84vh;
          overflow: auto;
          border: 1px solid #30363d;
          border-radius: 14px;
          padding: 16px;
          background: #0d1117;
          color: #c9d1d9;
          box-shadow: 0 18px 45px rgba(0, 0, 0, 0.45);
          animation: popIn 0.22s ease;
          font-family: "JetBrains Mono", "Segoe UI", sans-serif;
        }
        h2 { margin: 0 0 8px; color: #58a6ff; }
        p { margin: 0 0 12px; color: #8b949e; font-size: 12px; }
        .grid { border: 1px solid #30363d; border-radius: 10px; overflow: hidden; }
        .text-preview {
          margin: 0 0 12px;
          border: 1px solid #30363d;
          border-radius: 10px;
          background: #0b1320;
          padding: 10px;
        }
        .text-preview strong {
          display: block;
          margin: 0 0 8px;
          color: #58a6ff;
          font-size: 12px;
          font-weight: 700;
        }
        .text-preview pre {
          margin: 0;
          max-height: 180px;
          overflow: auto;
          white-space: pre-wrap;
          word-break: break-word;
          font-size: 12px;
          line-height: 1.45;
          color: #c9d1d9;
        }
        .item {
          display: grid;
          grid-template-columns: 1fr auto auto;
          gap: 10px;
          align-items: center;
          padding: 10px;
          border-top: 1px solid #21262d;
          background: #111723;
          cursor: pointer;
        }
        .item:first-child { border-top: 0; }
        .item strong { color: #ff7b72; }
        .pill { padding: 2px 8px; border-radius: 999px; border: 1px solid #30363d; color: #8b949e; font-size: 11px; }
        .toggle {
          width: auto;
          border: 1px solid #30363d;
          border-radius: 7px;
          background: transparent;
          color: #c9d1d9;
          padding: 5px 8px;
          cursor: pointer;
        }
        .actions { margin-top: 14px; display: flex; gap: 10px; justify-content: flex-end; }
        button {
          width: auto;
          border-radius: 9px;
          border: 1px solid #30363d;
          background: #161b22;
          color: #c9d1d9;
          padding: 8px 12px;
          cursor: pointer;
        }
        .primary {
          border-color: rgba(88, 166, 255, 0.7);
          background: linear-gradient(135deg, #1f6feb, #58a6ff);
          color: #f0f6fc;
          font-weight: 700;
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes popIn {
          from { opacity: 0; transform: translateY(8px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      </style>
      <div class="overlay">
        <div class="modal">
          <h2>Sensitive Data Found</h2>
          <p>Click each row to toggle masking. Enabled rows will be redacted.</p>
          <div class="text-preview" id="ocrPreviewWrap" style="display:none;">
            <strong>Extracted Text Preview</strong>
            <pre id="ocrPreviewText"></pre>
          </div>
          <div class="grid" id="grid"></div>
          <div class="actions">
            <button id="cancelBtn">Cancel Upload</button>
            <button id="confirmBtn" class="primary">Mask and Continue</button>
          </div>
        </div>
      </div>
    `;

    root.appendChild(wrapper);

    const grid = root.getElementById("grid");
    const confirmBtn = root.getElementById("confirmBtn");
    const cancelBtn = root.getElementById("cancelBtn");
    const ocrPreviewWrap = root.getElementById("ocrPreviewWrap");
    const ocrPreviewText = root.getElementById("ocrPreviewText");

    if (extractedText) {
      ocrPreviewText.textContent = extractedText.slice(0, 6000);
      ocrPreviewWrap.style.display = "block";
    }

    const render = () => {
      grid.innerHTML = "";
      findings.forEach((item) => {
        const row = document.createElement("div");
        row.className = "item";
        row.innerHTML = `
          <div><strong>${item.text}</strong></div>
          <span class="pill">${item.label}</span>
          <button class="toggle">${item.enabled ? "Masking ON" : "Masking OFF"}</button>
        `;

        row.addEventListener("click", () => {
          item.enabled = !item.enabled;
          render();
        });

        row.querySelector(".toggle").addEventListener("click", (event) => {
          event.stopPropagation();
          item.enabled = !item.enabled;
          render();
        });

        grid.appendChild(row);
      });
    };

    render();

    cancelBtn.addEventListener("click", () => {
      host.remove();
      resolve({ proceed: false, findings });
    });

    confirmBtn.addEventListener("click", () => {
      host.remove();
      resolve({ proceed: true, findings });
    });
  });
}

function createPdfTextPreviewModal(options) {
  const fileName = options?.fileName || "document.pdf";
  let matchCount = Number(options?.matchCount || 0);
  let previewText = String(options?.text || "Extracting PDF text...").trim() || "Extracting PDF text...";

  let resolvePromise;
  const promise = new Promise((resolve) => {
    resolvePromise = resolve;
  });

  const api = {
    promise,
    setText(text) {
      previewText = String(text || "No extractable text found in this PDF.").trim() || "No extractable text found in this PDF.";
      if (preNode) {
        preNode.textContent = previewText.slice(0, 12000);
      }
    },
    setMatchCount(count) {
      matchCount = Number(count || 0);
      if (summaryNode) {
        summaryNode.textContent = `Detected sensitive matches: ${matchCount}`;
      }
    }
  };

  let preNode = null;
  let summaryNode = null;

  (async () => {
    const host = document.createElement("div");
    host.style.position = "fixed";
    host.style.inset = "0";
    host.style.zIndex = "2147483647";
    document.documentElement.appendChild(host);

    const root = host.attachShadow({ mode: "open" });
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `
      <style>
        :host, * { box-sizing: border-box; }
        .overlay {
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(5, 8, 12, 0.72);
        }
        .modal {
          width: min(900px, 94vw);
          max-height: 88vh;
          overflow: auto;
          border: 1px solid #30363d;
          border-radius: 14px;
          padding: 16px;
          background: #0d1117;
          color: #c9d1d9;
          box-shadow: 0 18px 45px rgba(0, 0, 0, 0.45);
          font-family: "JetBrains Mono", "Segoe UI", sans-serif;
        }
        h2 { margin: 0 0 6px; color: #58a6ff; }
        .meta { margin: 0 0 10px; color: #8b949e; font-size: 12px; }
        .summary {
          margin: 0 0 10px;
          padding: 8px 10px;
          border: 1px solid #30363d;
          border-radius: 8px;
          background: #111723;
          font-size: 12px;
          color: #c9d1d9;
        }
        pre {
          margin: 0;
          padding: 12px;
          border: 1px solid #30363d;
          border-radius: 10px;
          background: #05080c;
          color: #c9d1d9;
          max-height: 58vh;
          overflow: auto;
          white-space: pre-wrap;
          word-break: break-word;
          line-height: 1.5;
          font-size: 12px;
        }
        .actions {
          margin-top: 12px;
          display: flex;
          justify-content: flex-end;
          gap: 10px;
        }
        button {
          width: auto;
          border-radius: 9px;
          border: 1px solid #30363d;
          background: #161b22;
          color: #c9d1d9;
          padding: 8px 12px;
          cursor: pointer;
        }
        .primary {
          border-color: rgba(88, 166, 255, 0.7);
          background: linear-gradient(135deg, #1f6feb, #58a6ff);
          color: #f0f6fc;
          font-weight: 700;
        }
      </style>
      <div class="overlay">
        <div class="modal">
          <h2>PDF Text Preview</h2>
          <p class="meta">${fileName}</p>
          <div class="summary">Detected sensitive matches: ${matchCount}</div>
          <pre>${previewText.slice(0, 12000)}</pre>
          <div class="actions">
            <button id="cancelBtn">Cancel Upload</button>
            <button id="continueBtn" class="primary">Continue</button>
          </div>
        </div>
      </div>
    `;

    root.appendChild(wrapper);

    preNode = root.querySelector("pre");
    summaryNode = root.querySelector(".summary");

    root.getElementById("cancelBtn").addEventListener("click", () => {
      host.remove();
      resolvePromise({ proceed: false });
    });

    root.getElementById("continueBtn").addEventListener("click", () => {
      host.remove();
      resolvePromise({ proceed: true });
    });
  })();

  return api;
}

function replaceFileInInput(input, file) {
  const dt = new DataTransfer();
  dt.items.add(file);

  const verifyReplaced = () => {
    const assigned = input.files?.[0];
    return Boolean(
      assigned &&
        assigned.name === file.name &&
        assigned.size === file.size &&
        assigned.type === file.type
    );
  };

  try {
    input.files = dt.files;
    if (verifyReplaced()) {
      return true;
    }
  } catch (_) {
    // ignore and try descriptor setter fallback
  }

  try {
    const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "files");
    descriptor?.set?.call(input, dt.files);
    if (verifyReplaced()) {
      return true;
    }
  } catch (_) {
    // ignore and let caller handle failure
  }

  return false;
}

function replayInputChange(input) {
  state.bypassNextChange = true;
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function findNearestFileInput(target) {
  if (isFileInput(target)) {
    return target;
  }
  if (target?.closest) {
    const scoped = target.closest("form")?.querySelector('input[type="file"]');
    if (scoped) {
      return scoped;
    }
  }
  return document.querySelector('input[type="file"]');
}

function showPasteConfirmationTooltip(event, onAllow) {
  if (!document.body) {
    if (window.confirm("PII detected in clipboard text. Paste anyway?")) {
      onAllow();
    }
    return;
  }

  const tooltip = document.createElement("div");
  tooltip.className = "pii-tooltip";

  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = isRuntimeAvailable() ? chrome.runtime.getURL("styles.css") : "";
  tooltip.appendChild(style);

  const content = document.createElement("div");
  content.innerHTML = `
    <p>PII detected in clipboard text. Paste anyway?</p>
    <div class="actions">
      <button class="cancel">Cancel</button>
      <button class="allow">Allow Paste</button>
    </div>
  `;
  tooltip.appendChild(content);

  const anchorX = Number.isFinite(event.clientX) ? event.clientX : window.innerWidth / 2;
  const anchorY = Number.isFinite(event.clientY) ? event.clientY : window.innerHeight / 2;
  tooltip.style.top = `${Math.min(window.innerHeight - 120, anchorY + 10)}px`;
  tooltip.style.left = `${Math.min(window.innerWidth - 280, anchorX + 10)}px`;

  const remove = () => {
    if (tooltip.parentNode) {
      tooltip.parentNode.removeChild(tooltip);
    }
  };

  content.querySelector(".cancel").addEventListener("click", remove);
  content.querySelector(".allow").addEventListener("click", () => {
    remove();
    onAllow();
  });

  document.body.appendChild(tooltip);
}

function insertTextAtCursor(target, text) {
  if (target.isContentEditable) {
    document.execCommand("insertText", false, text);
    return;
  }

  const start = target.selectionStart ?? target.value.length;
  const end = target.selectionEnd ?? target.value.length;
  const current = target.value;
  target.value = `${current.slice(0, start)}${text}${current.slice(end)}`;
  const cursor = start + text.length;
  target.setSelectionRange(cursor, cursor);
  target.dispatchEvent(new Event("input", { bubbles: true }));
}

async function scanFile(file) {
  if (!file.type.startsWith("image/")) {
    return { sanitizedFile: file, findings: [] };
  }

  const ocr = await runOfflineOcr(file);
  if (!ocr.findings.length) {
    const infoModal = await createShadowModal([
      {
        id: crypto.randomUUID(),
        label: "scan-info",
        text: "No strong PII match found. Continue upload?",
        enabled: false,
        bbox: { x0: 0, y0: 0, x1: 1, y1: 1 }
      }
    ], {
      extractedText: ocr.rawText
    });

    if (!infoModal.proceed) {
      throw new Error("Upload canceled by user");
    }

    return { sanitizedFile: file, findings: [] };
  }

  const modalResult = await createShadowModal(ocr.findings, {
    extractedText: ocr.rawText
  });
  if (!modalResult.proceed) {
    throw new Error("Upload canceled by user");
  }

  const sanitizedFile = await redactImageFile(file, modalResult.findings, ocr.imageDataUrl);
  return { sanitizedFile, findings: modalResult.findings.filter((f) => f.enabled) };
}

async function protectFileInput(input) {
  const file = input.files?.[0];
  if (!file) {
    return;
  }

  requestBadge(true);
  try {
    const { sanitizedFile } = await scanFile(file);
    if (sanitizedFile !== file) {
      const replaced = replaceFileInInput(input, sanitizedFile);
      if (!replaced) {
        // Fail closed to avoid accidentally uploading original sensitive file.
        input.value = "";
        input.dispatchEvent(new Event("change", { bubbles: true }));
        throw new Error("Sanitized file could not replace original input selection");
      }
      replayInputChange(input);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
  } catch (error) {
    console.warn("Protection scan failed; allowing original upload", error);
  } finally {
    requestBadge(false);
  }
}

async function handleFileInputChange(event) {
  if (event.__piiHandled) {
    return;
  }
  event.__piiHandled = true;

  if (!state.settings.protectionEnabled) {
    return;
  }

  if (!isRuntimeAvailable()) {
    return;
  }

  if (!isFileInput(event.target)) {
    return;
  }

  if (state.bypassNextChange) {
    state.bypassNextChange = false;
    return;
  }

  try {
    await protectFileInput(event.target);
  } catch (error) {
    console.warn("File input handling fallback", error);
  }
}

async function onChangeCapture(event) {
  await handleFileInputChange(event);
}

async function onDirectFileInputChange(event) {
  await handleFileInputChange(event);
}

function wireFileInput(input) {
  if (!isFileInput(input)) {
    return;
  }
  if (state.wiredFileInputs.has(input)) {
    return;
  }
  state.wiredFileInputs.add(input);
  input.addEventListener("change", onDirectFileInputChange, true);
}

function wireFileInputsInRoot(root) {
  if (!root || typeof root.querySelectorAll !== "function") {
    return;
  }

  const inputs = root.querySelectorAll('input[type="file"]');
  for (const input of inputs) {
    wireFileInput(input);
  }

  const allNodes = root.querySelectorAll("*");
  for (const node of allNodes) {
    if (node.shadowRoot) {
      wireFileInputsInRoot(node.shadowRoot);
    }
  }
}

function installDynamicInputObserver() {
  if (state.domObserver) {
    return;
  }

  const root = document.documentElement || document.body;
  if (!(root instanceof Node)) {
    return;
  }

  state.domObserver = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (!(node instanceof Element)) {
          continue;
        }
        if (isFileInput(node)) {
          wireFileInput(node);
        }
        wireFileInputsInRoot(node);
      }
    }
  });

  state.domObserver.observe(root, { childList: true, subtree: true });
}

function hookAttachShadow() {
  const originalAttachShadow = Element.prototype.attachShadow;
  if (originalAttachShadow.__piiWrapped) {
    return;
  }

  Element.prototype.attachShadow = function patchedAttachShadow(init) {
    const root = originalAttachShadow.call(this, init);
    queueMicrotask(() => wireFileInputsInRoot(root));
    return root;
  };
  Element.prototype.attachShadow.__piiWrapped = true;
}

async function onDropCapture(event) {
  if (!state.settings.protectionEnabled) {
    return;
  }

  if (!isRuntimeAvailable()) {
    return;
  }

  const files = event.dataTransfer?.files;
  if (!files || !files.length) {
    return;
  }

  event.preventDefault();
  event.stopImmediatePropagation();

  const input = findNearestFileInput(event.target);
  if (!input) {
    return;
  }

  requestBadge(true);
  try {
    const { sanitizedFile } = await scanFile(files[0]);
    if (sanitizedFile !== files[0]) {
      replaceFileInInput(input, sanitizedFile);
    }
    replayInputChange(input);
  } catch (error) {
    console.warn("Drop protection failed; allowing original file", error);
    replaceFileInInput(input, files[0]);
    replayInputChange(input);
  } finally {
    requestBadge(false);
  }
}

function onPasteCapture(event) {
  if (!state.settings.protectionEnabled) {
    return;
  }

  if (!isRuntimeAvailable()) {
    return;
  }

  const target = resolveEditableTargetFromEvent(event);
  if (!target) {
    return;
  }

  const text = event.clipboardData?.getData("text/plain") || "";
  if (!text) {
    return;
  }

  const findings = detectPIIInText(text);
  if (!findings.length) {
    return;
  }

  event.preventDefault();
  event.stopImmediatePropagation();

  showPasteConfirmationTooltip(event, () => {
    insertTextAtCursor(target, text);
  });
}

function onInputCapture(event) {
  if (!state.settings.protectionEnabled) {
    return;
  }
  applyRealtimeHighlight(event.target);
}

async function loadSettings() {
  const settings = await chrome.storage.local.get(DEFAULT_SETTINGS);
  state.settings = { ...DEFAULT_SETTINGS, ...settings };
  compileCustomRegex(state.settings.customRegex);
}

function attachHooks() {
  if (state.initialized) {
    return;
  }
  state.initialized = true;

  document.addEventListener("change", onChangeCapture, true);
  document.addEventListener("drop", onDropCapture, true);
  document.addEventListener("dragover", (event) => {
    if (state.settings.protectionEnabled) {
      event.preventDefault();
    }
  }, true);
  document.addEventListener("paste", onPasteCapture, true);
  document.addEventListener("input", onInputCapture, true);

  wireFileInputsInRoot(document);
  installDynamicInputObserver();
  hookAttachShadow();
}

if (isRuntimeAvailable()) {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") {
      return;
    }

    for (const [key, value] of Object.entries(changes)) {
      state.settings[key] = value.newValue;
    }

    if (changes.customRegex) {
      compileCustomRegex(state.settings.customRegex);
    }
  });
}

(async function init() {
  if (!isRuntimeAvailable()) {
    return;
  }

  try {
    await loadSettings();
    attachHooks();
    initPrivacyPolicyMonitor();
  } catch (error) {
    console.error("PII extension init failed", error);
  }
})();

// ─── Privacy Policy Monitor ──────────────────────────────────────────────────

const privacyOverlayState = {
  currentHost: "",
  overlayHost: null,
  collapsed: false,
  loading: false
};

/**
 * Create or update the privacy policy overlay.
 * The overlay is rendered inside a shadow root to avoid style conflicts.
 */
function renderPrivacyOverlay({ status, bullets = [], policyUrl = "", error = "", isDomainInsights = false }) {
  // Remove any existing overlay.
  if (privacyOverlayState.overlayHost) {
    privacyOverlayState.overlayHost.remove();
    privacyOverlayState.overlayHost = null;
  }

  const host = document.createElement("div");
  host.id = "__privacy-guard-overlay__";
  host.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    z-index: 2147483646;
    font-family: "JetBrains Mono", "Segoe UI", sans-serif;
  `;
  document.documentElement.appendChild(host);
  privacyOverlayState.overlayHost = host;

  const shadow = host.attachShadow({ mode: "open" });

  const isCollapsed = privacyOverlayState.collapsed;
  const isLoading = status === "loading";
  const isError = status === "error";

  const bulletHtml = bullets.map((b) => {
    const isWarning = b.startsWith("⚠️");
    const isAI = b.startsWith("🤖");
    const className = isWarning ? "warn" : isAI ? "ai" : "";
    return `<li class="${className}">${escapeHtml(b)}</li>`;
  }).join("");

  const policyLinkHtml = policyUrl
    ? `<div class="policy-actions">
         <a class="policy-link" href="${escapeHtml(policyUrl)}" target="_blank" rel="noopener noreferrer">View full policy ↗</a>
         <button class="view-policy-btn" onclick="window.open('${escapeHtml(policyUrl)}', '_blank')">View Policy</button>
       </div>`
    : "";

  const footerBadgeText = isDomainInsights ? "AI insights" : `${bullets.length} point${bullets.length !== 1 ? "s" : ""}`;
  const showFooter = !isLoading && !isError && (policyUrl || isDomainInsights);

  shadow.innerHTML = `
    <style>
      *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

      .card {
        width: 340px;
        border: 1px solid #30363d;
        border-radius: 14px;
        background: #0d1117;
        color: #c9d1d9;
        box-shadow: 0 12px 40px rgba(0,0,0,0.55), 0 0 0 1px rgba(88,166,255,0.08);
        overflow: hidden;
        transition: box-shadow 0.2s ease;
        font-family: "JetBrains Mono", "Segoe UI", sans-serif;
        font-size: 13px;
      }
      .card:hover {
        box-shadow: 0 16px 48px rgba(0,0,0,0.65), 0 0 0 1px rgba(88,166,255,0.18);
      }

      /* ── Header ── */
      .header {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 10px 12px;
        background: linear-gradient(135deg, #111723, #161b22);
        border-bottom: 1px solid #21262d;
        cursor: pointer;
        user-select: none;
      }
      .header:hover { background: #1a2030; }

      .shield {
        flex-shrink: 0;
        width: 22px;
        height: 22px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 6px;
        background: rgba(88,166,255,0.12);
        font-size: 13px;
      }

      .title {
        flex: 1;
        font-size: 12px;
        font-weight: 700;
        color: #58a6ff;
        letter-spacing: 0.02em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .chevron {
        flex-shrink: 0;
        font-size: 11px;
        color: #8b949e;
        transition: transform 0.22s ease;
      }
      .chevron.up { transform: rotate(180deg); }

      .close-btn {
        flex-shrink: 0;
        background: none;
        border: none;
        color: #8b949e;
        cursor: pointer;
        font-size: 14px;
        line-height: 1;
        padding: 2px 4px;
        border-radius: 4px;
        transition: color 0.15s, background 0.15s;
      }
      .close-btn:hover { color: #ff7b72; background: rgba(255,77,79,0.1); }

      /* ── Body ── */
      .body {
        overflow: hidden;
        transition: max-height 0.28s cubic-bezier(0.4,0,0.2,1),
                    opacity 0.22s ease,
                    padding 0.22s ease;
        max-height: 420px;
        opacity: 1;
        padding: 12px;
      }
      .body.collapsed {
        max-height: 0;
        opacity: 0;
        padding-top: 0;
        padding-bottom: 0;
      }

      /* ── Loading ── */
      .loading-wrap {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        padding: 8px 0;
        color: #8b949e;
        font-size: 12px;
      }
      .spinner {
        width: 22px;
        height: 22px;
        border: 2px solid #30363d;
        border-top-color: #58a6ff;
        border-radius: 50%;
        animation: spin 0.7s linear infinite;
      }
      @keyframes spin { to { transform: rotate(360deg); } }

      /* ── Error ── */
      .error-msg {
        color: #ff7b72;
        font-size: 12px;
        line-height: 1.5;
        padding: 4px 0;
      }

      /* ── Bullets ── */
      .bullets {
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 320px;
        overflow-y: auto;
        padding-right: 2px;
        scrollbar-width: thin;
        scrollbar-color: #30363d transparent;
      }
      .bullets::-webkit-scrollbar { width: 4px; }
      .bullets::-webkit-scrollbar-track { background: transparent; }
      .bullets::-webkit-scrollbar-thumb { background: #30363d; border-radius: 4px; }

      .bullets li {
        display: flex;
        align-items: flex-start;
        gap: 7px;
        font-size: 12px;
        line-height: 1.5;
        color: #c9d1d9;
        padding: 7px 9px;
        border-radius: 8px;
        background: #111723;
        border: 1px solid #21262d;
        transition: border-color 0.15s;
      }
      .bullets li:hover { border-color: #30363d; }
      .bullets li::before {
        content: "•";
        color: #58a6ff;
        font-size: 14px;
        line-height: 1.3;
        flex-shrink: 0;
      }
      .bullets li.warn { border-color: rgba(255,77,79,0.3); background: rgba(255,77,79,0.06); }
      .bullets li.warn::before { content: "⚠"; color: #ff7b72; }
      .bullets li.ai { border-color: rgba(126,231,135,0.3); background: rgba(126,231,135,0.06); }
      .bullets li.ai::before { content: "🤖"; }

      /* ── Footer ── */
      .footer {
        padding: 8px 12px;
        border-top: 1px solid #21262d;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .policy-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .policy-link {
        font-size: 11px;
        color: #58a6ff;
        text-decoration: none;
        opacity: 0.8;
        transition: opacity 0.15s;
      }
      .policy-link:hover { opacity: 1; text-decoration: underline; }
      .view-policy-btn {
        background: linear-gradient(135deg, #1f6feb, #58a6ff);
        border: 1px solid rgba(88,166,255,0.3);
        border-radius: 6px;
        color: #f0f6fc;
        font-size: 11px;
        font-weight: 600;
        padding: 4px 10px;
        cursor: pointer;
        transition: all 0.15s ease;
        text-decoration: none;
        display: inline-block;
      }
      .view-policy-btn:hover {
        background: linear-gradient(135deg, #2563eb, #60a5fa);
        border-color: rgba(88,166,255,0.5);
        transform: translateY(-1px);
        box-shadow: 0 2px 8px rgba(88,166,255,0.3);
      }
      .badge {
        font-size: 10px;
        padding: 2px 7px;
        border-radius: 999px;
        background: rgba(88,166,255,0.1);
        border: 1px solid rgba(88,166,255,0.25);
        color: #58a6ff;
        white-space: nowrap;
      }
    </style>

    <div class="card">
      <div class="header" id="headerBtn">
        <div class="shield">🛡</div>
        <div class="title">Privacy Policy Finder</div>
        <div class="chevron ${isCollapsed ? "" : "up"}" id="chevron">▲</div>
        <button class="close-btn" id="closeBtn" title="Dismiss">✕</button>
      </div>

      <div class="body ${isCollapsed ? "collapsed" : ""}" id="body">
        ${isLoading ? `
          <div class="loading-wrap">
            <div class="spinner"></div>
            <span>Fetching privacy policy…</span>
          </div>
        ` : isError ? `
          <p class="error-msg">${escapeHtml(error)}</p>
        ` : `
          <ul class="bullets">${bulletHtml}</ul>
        `}
      </div>

      ${showFooter ? `
        <div class="footer">
          ${policyLinkHtml}
          <span class="badge">${footerBadgeText}</span>
        </div>
      ` : ""}
    </div>
  `;

  // Toggle collapse on header click.
  shadow.getElementById("headerBtn").addEventListener("click", (e) => {
    if (e.target.id === "closeBtn") return;
    privacyOverlayState.collapsed = !privacyOverlayState.collapsed;
    const body = shadow.getElementById("body");
    const chevron = shadow.getElementById("chevron");
    body.classList.toggle("collapsed", privacyOverlayState.collapsed);
    chevron.classList.toggle("up", !privacyOverlayState.collapsed);
  });

  // Close button.
  shadow.getElementById("closeBtn").addEventListener("click", () => {
    host.remove();
    privacyOverlayState.overlayHost = null;
    // Remember the host so we don't re-show for this session on this domain.
    privacyOverlayState.currentHost = "__dismissed__";
  });
}

/** Minimal HTML escape for overlay content. */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Trigger a privacy policy fetch for the current page URL.
 * Shows a loading overlay immediately, then updates with results.
 */
async function fetchAndShowPrivacyPolicy(url) {
  console.log('fetchAndShowPrivacyPolicy called with:', url);
  
  if (!isRuntimeAvailable()) {
    console.error('Extension runtime not available');
    return;
  }
  if (privacyOverlayState.loading) {
    console.log('Already loading, skipping');
    return;
  }

  privacyOverlayState.loading = true;
  privacyOverlayState.collapsed = false;

  console.log('Showing loading overlay');
  // Show loading state immediately.
  renderPrivacyOverlay({ status: "loading" });

  try {
    console.log('Sending message to background script');
    const response = await safeSendMessage({ type: "FETCH_PRIVACY_POLICY", url });
    console.log('Received response:', response);

    if (!response) {
      console.error('No response from background script');
      renderPrivacyOverlay({ 
        status: "error", 
        error: "Extension context unavailable. Try reloading the extension at chrome://extensions/" 
      });
      return;
    }

    if (!response.ok) {
      console.error('Response not ok:', response.error);
      renderPrivacyOverlay({ status: "error", error: response.error || "Could not retrieve domain info." });
      return;
    }

    console.log('Rendering success overlay with bullets:', response.bullets);
    renderPrivacyOverlay({
      status: "ok",
      bullets: response.bullets,
      policyUrl: response.policyUrl,
      isDomainInsights: response.isDomainInsights
    });
  } catch (err) {
    console.error('Privacy policy fetch error:', err);
    renderPrivacyOverlay({ 
      status: "error", 
      error: "Extension error. Try reloading the extension at chrome://extensions/" 
    });
  } finally {
    console.log('Setting loading to false');
    privacyOverlayState.loading = false;
  }
}

/**
 * Called whenever the visible URL changes (full navigation or SPA pushState).
 * Only triggers when the hostname actually changes to avoid spamming on
 * hash/query-string-only changes within the same site.
 */
function onUrlChange(newUrl) {
  if (!state.settings.protectionEnabled) return;

  let host;
  try {
    host = new URL(newUrl).hostname;
  } catch (_) {
    return;
  }

  // Skip extension pages, blank pages, and previously dismissed hosts.
  if (!host || host === privacyOverlayState.currentHost) return;
  if (newUrl.startsWith("chrome") || newUrl.startsWith("about:") || newUrl.startsWith("moz-extension:")) return;

  console.log('URL changed to:', newUrl, 'Domain:', host);
  privacyOverlayState.currentHost = host;
  fetchAndShowPrivacyPolicy(newUrl);
}

/**
 * Install URL change monitoring.
 * Covers both traditional navigations and SPA history API changes.
 */
function initPrivacyPolicyMonitor() {
  // Patch history.pushState and history.replaceState to detect SPA navigations.
  const patchHistoryMethod = (method) => {
    const original = history[method];
    history[method] = function (...args) {
      const result = original.apply(this, args);
      window.dispatchEvent(new Event("__privacyguard_urlchange__"));
      return result;
    };
  };

  patchHistoryMethod("pushState");
  patchHistoryMethod("replaceState");

  window.addEventListener("popstate", () => {
    window.dispatchEvent(new Event("__privacyguard_urlchange__"));
  });

  window.addEventListener("__privacyguard_urlchange__", () => {
    onUrlChange(window.location.href);
  });

  // Trigger once for the initial page load.
  // Small delay so the page DOM is ready and the extension context is stable.
  setTimeout(() => onUrlChange(window.location.href), 1200);
}
