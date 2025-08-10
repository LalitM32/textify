// Test file for manual testing of the Gemini API integration
// This file is not meant to be deployed, but used for local testing

import { AgentService } from './agent-service.ts';
import { AgentRequest } from './types.ts';

// Sample base64 image data (1x1 pixel PNG for testing)
const SAMPLE_IMAGE_BASE64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

async function testAgentService() {
  console.log('🧪 Testing Agent Service Integration...\n');

  try {
    const agentService = new AgentService();
    
    // Test 1: Health Check
    console.log('1️⃣ Testing health check...');
    const healthCheck = await agentService.healthCheck();
    console.log('Health check result:', healthCheck);
    console.log('✅ Health check completed\n');

    // Test 2: Creative Mode Request
    console.log('2️⃣ Testing creative mode request...');
    const creativeRequest: AgentRequest = {
      imageUrl: SAMPLE_IMAGE_BASE64,
      prompt: 'Make this image more vibrant and artistic',
      mode: 'creative',
      userId: 'test-user',
      sessionId: 'test-session-1'
    };

    const creativeResponse = await agentService.processImageEdit(creativeRequest);
    console.log('Creative response:', {
      success: creativeResponse.success,
      hasEditedImage: !!creativeResponse.editedImageUrl,
      processingTime: creativeResponse.processingTime,
      processingDetails: creativeResponse.processingDetails,
      error: creativeResponse.error
    });
    console.log('✅ Creative mode test completed\n');

    // Test 3: Precision Mode Request
    console.log('3️⃣ Testing precision mode request...');
    const precisionRequest: AgentRequest = {
      imageUrl: SAMPLE_IMAGE_BASE64,
      prompt: 'Remove any noise and sharpen the image',
      mode: 'precision',
      userId: 'test-user',
      sessionId: 'test-session-2'
    };

    const precisionResponse = await agentService.processImageEdit(precisionRequest);
    console.log('Precision response:', {
      success: precisionResponse.success,
      hasEditedImage: !!precisionResponse.editedImageUrl,
      processingTime: precisionResponse.processingTime,
      processingDetails: precisionResponse.processingDetails,
      error: precisionResponse.error
    });
    console.log('✅ Precision mode test completed\n');

    // Test 4: Error Handling - Invalid Request
    console.log('4️⃣ Testing error handling...');
    const invalidRequest: AgentRequest = {
      imageUrl: '',
      prompt: '',
      mode: 'creative'
    };

    const errorResponse = await agentService.processImageEdit(invalidRequest);
    console.log('Error response:', {
      success: errorResponse.success,
      error: errorResponse.error,
      processingDetails: errorResponse.processingDetails
    });
    console.log('✅ Error handling test completed\n');

    console.log('🎉 All tests completed successfully!');

  } catch (error) {
    console.error('❌ Test failed:', error);
    
    if (error.message?.includes('GEMINI_API_KEY')) {
      console.log('\n💡 Tip: Make sure to set the GEMINI_API_KEY environment variable');
      console.log('   You can get an API key from: https://makersuite.google.com/app/apikey');
    }
  }
}

// Run tests if this file is executed directly
if (import.meta.main) {
  testAgentService();
}

export { testAgentService };