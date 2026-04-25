const defaults = {
  realtimeHighlight: true,
  protectionEnabled: true,
  customRegex: [],
  watermarkText: "For KYC only",
  aiSummaryEnabled: true,
  redactionStyle: "mask",
  geminiApiKey: ""
};

const geminiApiKey = document.getElementById("geminiApiKey");
const customRegex = document.getElementById("customRegex");
const statusEl = document.getElementById("status");
const saveBtn = document.getElementById("saveBtn");

function showStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.style.color = isError ? "#ff4d4f" : "#7ee787";
  
  // Clear status after 3 seconds
  setTimeout(() => {
    statusEl.textContent = "";
  }, 3000);
}

function normalizeRegexLines(input) {
  if (!input.trim()) return [];
  
  const lines = input
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const normalizedLines = [];
  for (const pattern of lines) {
    let normalized = pattern;
    
    // Handle /pattern/ syntax
    if (normalized.startsWith("/") && normalized.lastIndexOf("/") > 0) {
      normalized = normalized.slice(1, normalized.lastIndexOf("/"));
    }
    
    // Convert double-escaped to single-escaped
    normalized = normalized.replace(/\\\\/g, "\\");

    // Test if regex is valid
    try {
      new RegExp(normalized, "gi");
    } catch (error) {
      throw new Error(`Invalid regex pattern: ${pattern}`);
    }

    normalizedLines.push(normalized);
  }

  return normalizedLines;
}

async function load() {
  try {
    const config = await chrome.storage.local.get(defaults);
    
    // Load only the visible fields
    geminiApiKey.value = config.geminiApiKey || "";
    customRegex.value = config.customRegex.join("\n");
    
    console.log('Loaded settings:', {
      geminiApiKey: config.geminiApiKey ? '[SET]' : '[EMPTY]',
      customRegexCount: config.customRegex.length
    });
  } catch (error) {
    showStatus("Failed to load settings: " + error.message, true);
  }
}

saveBtn.addEventListener("click", async () => {
  try {
    // Validate and normalize custom regex
    const regexList = normalizeRegexLines(customRegex.value);
    
    // Validate API key
    const apiKey = geminiApiKey.value.trim();
    if (apiKey && !apiKey.startsWith('AIza')) {
      showStatus("Warning: Gemini API keys typically start with 'AIza'", true);
      return;
    }
    
    // Save settings (including hidden defaults)
    await chrome.storage.local.set({
      // Visible settings
      geminiApiKey: apiKey,
      customRegex: regexList,
      
      // Hidden settings with good defaults
      realtimeHighlight: true,
      protectionEnabled: true,
      aiSummaryEnabled: true,
      redactionStyle: "mask",
      watermarkText: "For KYC only"
    });

    showStatus(`✅ Settings saved! (${regexList.length} custom patterns)`);
    
    console.log('Saved settings:', {
      geminiApiKey: apiKey ? '[SET]' : '[EMPTY]',
      customRegexCount: regexList.length,
      customPatterns: regexList
    });
    
  } catch (error) {
    showStatus("❌ " + error.message, true);
  }
});

// Load settings when popup opens
load().catch((error) => showStatus("Failed to initialize: " + error.message, true));
