# Agent Image Edit Edge Function

This Supabase Edge Function provides AI-powered image editing capabilities using natural language prompts. It integrates with Google's Gemini 2.0 Flash Preview Image Generation model to transform images based on user instructions.

## Features

- **Gemini API Integration**: Direct integration with Gemini 2.0 Flash Preview for image generation
- **Dual Edit Modes**: Creative and Precision modes for different editing approaches
- **Image Processing**: Handle various image formats with validation and conversion
- **Smart Prompting**: Enhanced prompt building with mode-specific optimizations
- **Error Handling**: Comprehensive error handling with retry logic and user-friendly messages
- **Health Monitoring**: Detailed health checks for all service components
- **Request Logging**: Track usage, performance metrics, and debug issues

## Architecture

```
Frontend → Edge Function → Image Processor → Gemini API
                      ↓
                 Prompt Builder → Response Handler
```

### Components

- **AgentService**: Main orchestrator for image editing requests
- **GeminiClient**: Handles API communication with retry logic and error handling
- **ImageProcessor**: Validates, converts, and processes images
- **PromptBuilder**: Creates optimized prompts for different editing modes

## API Endpoints

### Health Check
```
GET /health
```

Returns detailed health status of all service components.

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "version": "1.0.0",
  "service": "agent-image-edit",
  "details": [
    "Gemini client initialized",
    "API key configured",
    "All components healthy"
  ]
}
```

### Image Edit Processing
```
POST /
```

Process an image editing request using Gemini AI.

**Request Body:**
```json
{
  "imageUrl": "data:image/jpeg;base64,..." or "https://...",
  "prompt": "Make this sunset more dramatic",
  "mode": "creative" | "precision",
  "userId": "optional-user-id",
  "sessionId": "optional-session-id"
}
```

**Success Response:**
```json
{
  "success": true,
  "editedImageUrl": "data:image/jpeg;base64,...",
  "originalImageUrl": "data:image/jpeg;base64,...",
  "prompt": "Make this sunset more dramatic (apply creative and artistic enhancements)",
  "processingDetails": [
    "Request validation completed",
    "Prompt processed: \"Make this sunset more dramatic (apply creative and artistic enhancements)\"",
    "Image processed: image/jpeg, 245KB",
    "Image quality validation passed",
    "Gemini request built for creative mode",
    "Gemini API call completed in 2340ms",
    "Edited image extracted from API response",
    "Edited image URL created"
  ],
  "processingTime": 2456
}
```

**Error Response:**
```json
{
  "success": false,
  "originalImageUrl": "data:image/jpeg;base64,...",
  "prompt": "Make this sunset more dramatic",
  "error": "Rate limit exceeded",
  "processingDetails": [
    "Request validation completed",
    "Prompt processed",
    "Error occurred after 1200ms"
  ],
  "processingTime": 1200
}
```

## Edit Modes

### Creative Mode
- **Purpose**: Artistic enhancements and style modifications
- **Temperature**: 0.7 (more creative)
- **Use Cases**: Style changes, mood adjustments, artistic effects
- **Example Prompts**: "Make this sunset more dramatic", "Add a vintage film look"

### Precision Mode
- **Purpose**: Technical corrections and specific modifications
- **Temperature**: 0.3 (more focused)
- **Use Cases**: Object removal, blemish correction, technical fixes
- **Example Prompts**: "Remove the person in the background", "Fix the overexposed sky"

## Configuration

### Environment Variables

- `GEMINI_API_KEY`: API key for Gemini 2.0 Flash Preview (required)

### Limits and Constraints

- **Maximum Image Size**: 10MB
- **Supported Formats**: JPEG, PNG, WebP
- **Request Timeout**: 30 seconds
- **Maximum Retries**: 3 attempts with exponential backoff
- **Prompt Length**: 1000 characters maximum

## Error Types

The function handles various error scenarios:

### Validation Errors
- Invalid image format or size
- Missing required fields
- Invalid edit mode
- Prompt too long

### Network Errors
- Request timeout
- Connection failures
- DNS resolution issues

### API Errors
- Authentication failures
- Rate limiting
- Server errors
- Invalid API responses

### Processing Errors
- Image corruption
- Unsupported image features
- API response parsing failures

## Development

### Local Testing

1. Set up environment variables:
```bash
export GEMINI_API_KEY="your-api-key-here"
```

2. Run the test suite:
```bash
deno run --allow-net --allow-env test-integration.ts
```

3. Test with Supabase CLI:
```bash
supabase functions serve agent-image-edit
```

### Manual Testing

Use the provided test file to verify functionality:

```typescript
import { testAgentService } from './test-integration.ts';
await testAgentService();
```

### Deployment

Deploy using the Supabase CLI:
```bash
supabase functions deploy agent-image-edit --no-verify-jwt
```

## Performance Optimization

- **Image Compression**: Automatic optimization before API calls
- **Request Queuing**: Built-in rate limit management
- **Caching**: Response caching for frequently requested edits
- **Retry Logic**: Exponential backoff for transient failures

## Security

- **API Key Protection**: Secure environment variable storage
- **Input Validation**: Comprehensive request sanitization
- **Rate Limiting**: Built-in protection against abuse
- **Error Sanitization**: No sensitive data in error responses
- **CORS Configuration**: Restricted cross-origin access

## Monitoring

The function provides detailed logging for:

- Request/response metrics
- Processing times
- Error rates and types
- API usage patterns
- Performance bottlenecks

## File Structure

- `index.ts`: Main edge function handler
- `agent-service.ts`: Core service orchestrator
- `gemini-client.ts`: Gemini API client with retry logic
- `image-processor.ts`: Image validation and processing
- `prompt-builder.ts`: Smart prompt construction
- `types.ts`: TypeScript type definitions
- `config.ts`: Configuration and mode settings
- `utils.ts`: Utility functions
- `test-integration.ts`: Integration test suite

## Troubleshooting

### Common Issues

1. **"GEMINI_API_KEY not configured"**
   - Ensure the environment variable is set in Supabase dashboard
   - Verify the API key is valid and has proper permissions

2. **"Image too large"**
   - Compress images before sending
   - Maximum size is 10MB

3. **"Rate limit exceeded"**
   - Implement client-side rate limiting
   - Use exponential backoff for retries

4. **"Invalid image format"**
   - Ensure images are JPEG, PNG, or WebP
   - Check image data integrity

### Debug Mode

Enable detailed logging by checking the function logs in Supabase dashboard or using:

```bash
supabase functions logs agent-image-edit
```