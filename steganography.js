// ─── Simplified Steganography Implementation ────────────────────────────────────

// Steganography Configuration
const STEGO_CONFIG = {
  MAGIC_HEADER: "PG_PII_", // Magic header to identify our data
  VERSION: "v1.0",
  BITS_PER_CHANNEL: 2, // Use 2 LSBs for better capacity
  CHANNELS: ['r', 'g', 'b'], // Use RGB channels (skip alpha for compatibility)
};

/**
 * Simplified LSB Steganography Implementation
 */
class LSBSteganography {
  constructor() {
    // No Firebase needed - everything is self-contained
  }

  /**
   * Generate a simple secret key based on image content
   */
  generateImageKey(imageData) {
    // Create a simple hash of the image data for consistency
    let hash = 0;
    const sample = imageData.slice(0, 1000); // Sample first 1000 bytes
    for (let i = 0; i < sample.length; i++) {
      const char = sample[i];
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36).padStart(8, '0');
  }

  /**
   * Convert string to binary
   */
  stringToBinary(str) {
    return str.split('').map(char => 
      char.charCodeAt(0).toString(2).padStart(8, '0')
    ).join('');
  }

  /**
   * Convert binary to string
   */
  binaryToString(binary) {
    const bytes = binary.match(/.{8}/g) || [];
    return bytes.map(byte => String.fromCharCode(parseInt(byte, 2))).join('');
  }

  /**
   * Prepare PII data for embedding (simplified)
   */
  preparePIIData(piiFindings) {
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

    const jsonString = JSON.stringify(data);
    const binaryData = this.stringToBinary(jsonString);
    
    // Add length prefix (32 bits for data length)
    const lengthBinary = jsonString.length.toString(2).padStart(32, '0');
    
    return lengthBinary + binaryData;
  }

  /**
   * Embed data into image using LSB steganography
   */
  async embedPIIIntoImage(canvas, piiFindings) {
    console.log('🔒 Starting LSB steganography embedding...');
    
    try {
      const ctx = canvas.getContext('2d');
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const pixels = imageData.data;
      
      // Generate simple image key for reference
      const imageKey = this.generateImageKey(pixels);
      
      console.log('🔑 Generated Image Key:', imageKey);
      
      // Prepare PII data for embedding
      const binaryData = this.preparePIIData(piiFindings);
      
      console.log('📦 PII data prepared:', {
        originalFindings: piiFindings.length,
        binaryLength: binaryData.length,
        estimatedPixelsNeeded: Math.ceil(binaryData.length / (STEGO_CONFIG.BITS_PER_CHANNEL * 3))
      });
      
      // Check if image has enough capacity
      const maxCapacity = Math.floor((pixels.length / 4) * STEGO_CONFIG.BITS_PER_CHANNEL * 3);
      if (binaryData.length > maxCapacity) {
        throw new Error(`Image too small for PII data. Need ${binaryData.length} bits, have ${maxCapacity} bits capacity.`);
      }
      
      // Embed data using LSB
      let dataIndex = 0;
      const bitsPerChannel = STEGO_CONFIG.BITS_PER_CHANNEL;
      const mask = (1 << bitsPerChannel) - 1; // Create mask for LSBs
      
      for (let i = 0; i < pixels.length && dataIndex < binaryData.length; i += 4) {
        // Process RGB channels (skip alpha channel at i+3)
        for (let channel = 0; channel < 3 && dataIndex < binaryData.length; channel++) {
          const pixelIndex = i + channel;
          
          if (dataIndex + bitsPerChannel <= binaryData.length) {
            // Extract bits to embed
            const bitsToEmbed = binaryData.substring(dataIndex, dataIndex + bitsPerChannel);
            const bitsValue = parseInt(bitsToEmbed, 2);
            
            // Clear LSBs and set new value
            pixels[pixelIndex] = (pixels[pixelIndex] & ~mask) | bitsValue;
            
            dataIndex += bitsPerChannel;
          }
        }
      }
      
      // Update canvas with modified image data
      ctx.putImageData(imageData, 0, 0);
      
      console.log('✅ LSB steganography embedding completed successfully');
      
      return {
        success: true,
        imageKey: imageKey,
        bitsEmbedded: dataIndex,
        piiCount: piiFindings.length,
        message: `PII data hidden in image. Key: ${imageKey}`
      };
      
    } catch (error) {
      console.error('❌ LSB steganography embedding failed:', error);
      throw error;
    }
  }

  /**
   * Extract PII data from image (for future implementation)
   */
  async extractPIIFromImage(canvas, imageKey) {
    console.log('🔍 PII extraction will be implemented in next phase');
    console.log('🔑 Image Key for extraction:', imageKey);
    return null;
  }
}

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { LSBSteganography };
} else {
  window.LSBSteganography = LSBSteganography;
}