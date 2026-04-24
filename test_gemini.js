// Test script to verify Gemini API functionality
// Run with: node test_gemini.js YOUR_API_KEY

const API_KEY = process.argv[2];

if (!API_KEY) {
  console.log('Usage: node test_gemini.js YOUR_API_KEY');
  process.exit(1);
}

async function testGeminiAPI(domain) {
  const prompt = `Analyze the privacy practices of "${domain}" and provide exactly 5 key privacy insights. Focus on:

1. What types of personal data they typically collect
2. How they use and share user data
3. Notable privacy practices or concerns
4. User control and rights available
5. Any known privacy incidents or reputation

Format as exactly 5 concise bullet points. Use ⚠️ for concerning practices. Base this on your knowledge of this company/service.

Domain: ${domain}`;

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEY}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: prompt
          }]
        }],
        generationConfig: {
          temperature: 0.2,
          topK: 1,
          topP: 0.8,
          maxOutputTokens: 400,
        },
        safetySettings: [
          {
            category: "HARM_CATEGORY_HARASSMENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_HATE_SPEECH", 
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_DANGEROUS_CONTENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          }
        ]
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Gemini API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    
    if (!generatedText) {
      throw new Error("Gemini returned empty response");
    }

    console.log(`\n=== Privacy Analysis for ${domain} ===`);
    console.log('Raw response:', generatedText);
    console.log('\n=== Parsed Bullets ===');

    // Parse bullet points from the response
    const bullets = generatedText
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.startsWith('•') || line.startsWith('-') || line.startsWith('*') || /^\d+\./.test(line))
      .map(line => line.replace(/^[•\-*]\s*/, '').replace(/^\d+\.\s*/, '').trim())
      .filter(line => line.length > 10)
      .slice(0, 5); // Exactly 5 points

    if (bullets.length === 0) {
      // Fallback: split by sentences if no bullet points found
      const fallbackBullets = generatedText
        .split(/[.!?]+/)
        .map(s => s.trim())
        .filter(s => s.length > 15)
        .slice(0, 5)
        .map(sentence => {
          let cleaned = sentence.charAt(0).toUpperCase() + sentence.slice(1);
          if (!cleaned.endsWith('.') && !cleaned.endsWith('!') && !cleaned.endsWith('?')) cleaned += '.';
          return cleaned;
        });
      
      console.log('Using fallback parsing:');
      fallbackBullets.forEach((bullet, i) => {
        console.log(`${i + 1}. ${bullet}`);
      });
      return fallbackBullets;
    }

    bullets.forEach((bullet, i) => {
      console.log(`${i + 1}. ${bullet}`);
    });

    return bullets;

  } catch (error) {
    console.error(`❌ Error testing ${domain}:`, error.message);
    return null;
  }
}

async function runTests() {
  console.log('🧪 Testing Gemini API Privacy Analysis...\n');
  
  const testDomains = [
    'google.com',
    'facebook.com',
    'amazon.com'
  ];

  for (const domain of testDomains) {
    const result = await testGeminiAPI(domain);
    if (result) {
      console.log(`✅ ${domain} - Success (${result.length} bullets)`);
    } else {
      console.log(`❌ ${domain} - Failed`);
    }
    console.log('\n' + '='.repeat(50) + '\n');
  }
}

runTests().catch(console.error);