const defaults = {
  realtimeHighlight: true,
  protectionEnabled: true,
  customRegex: [],
  watermarkText: "For KYC only",
  aiSummaryEnabled: true,
  redactionStyle: "mask",
  geminiApiKey: ""
};

const realtimeToggle = document.getElementById("realtimeToggle");
const protectionEnabled = document.getElementById("protectionEnabled");
const aiSummaryEnabled = document.getElementById("aiSummaryEnabled");
const geminiApiKey = document.getElementById("geminiApiKey");
const redactionStyle = document.getElementById("redactionStyle");
const customRegex = document.getElementById("customRegex");
const watermarkText = document.getElementById("watermarkText");
const statusEl = document.getElementById("status");
const saveBtn = document.getElementById("saveBtn");

function showStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.style.color = isError ? "#ff4d4f" : "#7ee787";
}

function normalizeRegexLines(input) {
  const lines = input
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const normalizedLines = [];
  for (const pattern of lines) {
    let normalized = pattern;
    if (normalized.startsWith("/") && normalized.lastIndexOf("/") > 0) {///
      normalized = normalized.slice(1, normalized.lastIndexOf("/"));
    }
    normalized = normalized.replace(/\\\\/g, "\\");

    try {
      new RegExp(normalized, "gi");
    } catch (error) {
      throw new Error(`Invalid regex: ${pattern}`);
    }

    normalizedLines.push(normalized);
  }

  return normalizedLines;
}

async function load() {
  const config = await chrome.storage.local.get(defaults);
  realtimeToggle.checked = config.realtimeHighlight;
  protectionEnabled.checked = config.protectionEnabled;
  aiSummaryEnabled.checked = config.aiSummaryEnabled;
  geminiApiKey.value = config.geminiApiKey;
  redactionStyle.value = config.redactionStyle;
  customRegex.value = config.customRegex.join("\n");
  watermarkText.value = config.watermarkText;
}

saveBtn.addEventListener("click", async () => {
  try {
    const regexList = normalizeRegexLines(customRegex.value);
    await chrome.storage.local.set({
      realtimeHighlight: realtimeToggle.checked,
      protectionEnabled: protectionEnabled.checked,
      aiSummaryEnabled: aiSummaryEnabled.checked,
      geminiApiKey: geminiApiKey.value.trim(),
      redactionStyle: redactionStyle.value,
      customRegex: regexList,
      watermarkText: watermarkText.value.trim() || defaults.watermarkText
    });

    showStatus("Saved.");
  } catch (error) {
    showStatus(error.message, true);
  }
});

load().catch((error) => showStatus(error.message, true));
