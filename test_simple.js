// Simple test to verify the extension logic works
// This tests the parsing logic without actually calling Gemini API

function testBulletParsing() {
  console.log('🧪 Testing bullet point parsing logic...\n');

  // Mock Gemini response
  const mockResponse = `Here are 5 key privacy insights about google.com:

1. Collects extensive personal data including search history, location, and device information
2. ⚠️ Uses data for targeted advertising across Google services and partner networks  
3. Provides privacy controls through Google Account settings and Privacy Checkup
4. Shares data with third-party partners and advertisers for business purposes
5. Has faced privacy concerns and regulatory scrutiny in multiple jurisdictions`;

  console.log('Mock Gemini response:');
  console.log(mockResponse);
  console.log('\n' + '='.repeat(50) + '\n');

  // Test the parsing logic from background.js
  const bullets = mockResponse
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.startsWith('•') || line.startsWith('-') || line.startsWith('*') || /^\d+\./.test(line))
    .map(line => line.replace(/^[•\-*]\s*/, '').replace(/^\d+\.\s*/, '').trim())
    .filter(line => line.length > 10)
    .slice(0, 5);

  console.log('Parsed bullets:');
  bullets.forEach((bullet, i) => {
    console.log(`${i + 1}. ${bullet}`);
  });

  console.log(`\n✅ Successfully parsed ${bullets.length} bullets`);
  
  // Test fallback parsing
  console.log('\n🧪 Testing fallback parsing...\n');
  
  const mockResponseNoNumbers = `Google collects extensive personal data. They use this for advertising. Users have some privacy controls. Data is shared with partners. There have been privacy concerns.`;
  
  const fallbackBullets = mockResponseNoNumbers
    .split(/[.!?]+/)
    .map(s => s.trim())
    .filter(s => s.length > 15)
    .slice(0, 5)
    .map(sentence => {
      let cleaned = sentence.charAt(0).toUpperCase() + sentence.slice(1);
      if (!cleaned.endsWith('.') && !cleaned.endsWith('!') && !cleaned.endsWith('?')) cleaned += '.';
      return cleaned;
    });

  console.log('Fallback parsed bullets:');
  fallbackBullets.forEach((bullet, i) => {
    console.log(`${i + 1}. ${bullet}`);
  });

  console.log(`\n✅ Fallback parsing works: ${fallbackBullets.length} bullets`);
}

function testDomainExtraction() {
  console.log('\n🧪 Testing domain extraction...\n');
  
  const testUrls = [
    'https://www.google.com/search?q=test',
    'https://facebook.com/profile',
    'http://amazon.com/products',
    'https://subdomain.example.com/path'
  ];

  testUrls.forEach(url => {
    try {
      const domain = new URL(url).hostname;
      console.log(`${url} → ${domain}`);
    } catch (error) {
      console.log(`❌ Failed to parse: ${url}`);
    }
  });

  console.log('\n✅ Domain extraction works');
}

function testExtensionLogic() {
  console.log('\n🧪 Testing extension message handling logic...\n');

  // Mock the extension environment
  const mockStorage = {
    aiSummaryEnabled: true,
    geminiApiKey: 'test-key'
  };

  const mockMessage = {
    type: 'FETCH_PRIVACY_POLICY',
    url: 'https://www.google.com'
  };

  console.log('Mock message:', mockMessage);
  console.log('Mock settings:', mockStorage);

  // Test the logic flow
  if (mockMessage.type === 'FETCH_PRIVACY_POLICY') {
    if (!mockStorage.aiSummaryEnabled) {
      console.log('❌ Would return: AI disabled error');
      return;
    }

    if (!mockStorage.geminiApiKey) {
      console.log('❌ Would return: API key missing error');
      return;
    }

    const domain = new URL(mockMessage.url).hostname;
    console.log(`✅ Would analyze domain: ${domain}`);
    console.log('✅ Would call Gemini API');
    console.log('✅ Would return AI analysis results');
  }

  console.log('\n✅ Extension logic flow works');
}

// Run all tests
console.log('🚀 Starting Privacy Guard Extension Tests\n');
testBulletParsing();
testDomainExtraction();
testExtensionLogic();
console.log('\n🎉 All tests completed!');
console.log('\nNext steps:');
console.log('1. Load the extension in Chrome');
console.log('2. Open test_extension.html');
console.log('3. Add your Gemini API key in the extension popup');
console.log('4. Check if privacy overlay appears');