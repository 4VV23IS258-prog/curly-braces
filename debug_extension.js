// Debug script to help troubleshoot extension issues
// Run this in the browser console (F12) on any page

console.log('🔍 Privacy Guard Extension Debug');
console.log('================================');

// Check if extension is loaded
function checkExtensionStatus() {
  console.log('\n1. Extension Runtime Check:');
  
  try {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id) {
      console.log('✅ Chrome runtime available');
      console.log('   Extension ID:', chrome.runtime.id);
    } else {
      console.log('❌ Chrome runtime not available');
      console.log('   - Extension may not be loaded');
      console.log('   - Check chrome://extensions/');
    }
  } catch (error) {
    console.log('❌ Chrome runtime error:', error.message);
  }
}

// Check content script injection
function checkContentScript() {
  console.log('\n2. Content Script Check:');
  
  // Look for privacy overlay
  const overlay = document.querySelector('#__privacy-guard-overlay__');
  if (overlay) {
    console.log('✅ Privacy overlay found');
  } else {
    console.log('❌ Privacy overlay not found');
    console.log('   - Content script may not be injected');
    console.log('   - Check if extension has activeTab permission');
  }
  
  // Check for extension-specific elements
  const fileInputs = document.querySelectorAll('input[type="file"]');
  console.log(`📁 Found ${fileInputs.length} file input(s) on page`);
}

// Test message passing
async function testMessagePassing() {
  console.log('\n3. Message Passing Test:');
  
  try {
    if (typeof chrome !== 'undefined' && chrome.runtime) {
      const response = await chrome.runtime.sendMessage({ 
        type: 'FETCH_PRIVACY_POLICY', 
        url: window.location.href 
      });
      
      if (response) {
        console.log('✅ Message passing works');
        console.log('   Response:', response);
      } else {
        console.log('❌ No response from background script');
      }
    } else {
      console.log('❌ Cannot test - Chrome runtime not available');
    }
  } catch (error) {
    console.log('❌ Message passing failed:', error.message);
    
    if (error.message.includes('context invalidated')) {
      console.log('   🔄 Extension context invalidated - reload extension');
    }
  }
}

// Check extension settings
async function checkSettings() {
  console.log('\n4. Extension Settings Check:');
  
  try {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      const settings = await chrome.storage.local.get([
        'aiSummaryEnabled',
        'protectionEnabled', 
        'geminiApiKey'
      ]);
      
      console.log('📋 Current settings:');
      console.log('   AI Summary Enabled:', settings.aiSummaryEnabled);
      console.log('   Protection Enabled:', settings.protectionEnabled);
      console.log('   API Key Configured:', settings.geminiApiKey ? '✅ Yes' : '❌ No');
      
      if (!settings.geminiApiKey) {
        console.log('   ⚠️  Add API key in extension popup');
      }
    } else {
      console.log('❌ Cannot check settings - Chrome storage not available');
    }
  } catch (error) {
    console.log('❌ Settings check failed:', error.message);
  }
}

// Check page compatibility
function checkPageCompatibility() {
  console.log('\n5. Page Compatibility Check:');
  
  const url = window.location.href;
  console.log('📍 Current URL:', url);
  
  if (url.startsWith('chrome://') || url.startsWith('chrome-extension://')) {
    console.log('❌ Extension pages not supported');
    console.log('   Try a regular website like google.com');
  } else if (url.startsWith('file://')) {
    console.log('⚠️  Local files may have limited functionality');
  } else {
    console.log('✅ Regular webpage - should work normally');
  }
}

// Manual trigger test
function triggerPrivacyAnalysis() {
  console.log('\n6. Manual Privacy Analysis Trigger:');
  
  // Dispatch a custom event to trigger analysis
  window.dispatchEvent(new Event('__privacyguard_urlchange__'));
  console.log('🚀 Triggered privacy analysis manually');
  console.log('   Check for overlay in bottom-right corner');
}

// Run all checks
async function runAllChecks() {
  checkExtensionStatus();
  checkContentScript();
  await testMessagePassing();
  await checkSettings();
  checkPageCompatibility();
  
  console.log('\n🔧 Manual Actions:');
  console.log('   - Run triggerPrivacyAnalysis() to manually trigger analysis');
  console.log('   - Check chrome://extensions/ to reload extension');
  console.log('   - Open extension popup to configure API key');
}

// Auto-run checks
runAllChecks();

// Make functions available globally for manual testing
window.debugPrivacyGuard = {
  checkExtensionStatus,
  checkContentScript,
  testMessagePassing,
  checkSettings,
  checkPageCompatibility,
  triggerPrivacyAnalysis,
  runAllChecks
};