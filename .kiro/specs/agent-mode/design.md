# Design Document

## Overview

The Agent Mode feature integrates Gemini 2.0 Flash Preview Image Generation into the existing image editor through a Supabase Edge Function. The system allows users to edit images using natural language prompts by sending the current image and text instructions to the Gemini API, which returns an edited version. The architecture leverages the existing AgentSidebar UI component and extends it with real API integration.

## Architecture

### High-Level Flow
```
User Input → AgentSidebar → Frontend Service → Supabase Edge Function → Gemini API → Response Chain
```

### Component Architecture
```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   AgentSidebar  │───▶│  AgentService    │───▶│  Edge Function  │
│   (UI Layer)    │    │  (Client Layer)  │    │  (Server Layer) │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                                        │
                                                        ▼
                                               ┌─────────────────┐
                                               │   Gemini API    │
                                               │ (External API)  │
                                               └─────────────────┘
```

## Components and Interfaces

### 1. Frontend Components

#### AgentSidebar Enhancement
- **Location**: `src/components/AgentSidebar.tsx` (existing)
- **Enhancements**: 
  - Replace mock AI responses with real API calls
  - Add image upload/context handling
  - Implement loading states and error handling
  - Add result comparison UI

#### AgentService
- **Location**: `src/lib/agentService.ts` (new)
- **Purpose**: Handle communication between frontend and edge function
- **Key Methods**:
  - `processImageWithPrompt(image: File, prompt: string, mode: EditMode)`
  - `uploadImageToStorage(image: File)`
  - `handleAgentResponse(response: AgentResponse)`

### 2. Backend Components

#### Supabase Edge Function
- **Location**: `supabase/functions/agent-image-edit/index.ts` (new)
- **Purpose**: Secure API gateway to Gemini 2.0 Flash Preview
- **Key Features**:
  - Image preprocessing and validation
  - Gemini API integration with proper authentication
  - Response processing and optimization
  - Error handling and rate limiting

#### System Prompt Design
- **Location**: `supabase/functions/agent-image-edit/prompts.ts` (new)
- **Purpose**: Structured prompts for different editing modes
- **Modes**:
  - Creative: Style enhancement, mood adjustment, artistic effects
  - Precision: Object removal, specific corrections, technical edits

## Data Models

### AgentRequest Interface
```typescript
interface AgentRequest {
  imageUrl: string;           // Base64 or storage URL
  prompt: string;             // User's editing instruction
  mode: 'creative' | 'precision';
  userId?: string;            // For authentication
  sessionId?: string;         // For tracking
}
```

### AgentResponse Interface
```typescript
interface AgentResponse {
  success: boolean;
  editedImageUrl?: string;    // URL to edited image
  originalImageUrl: string;   // Reference to original
  prompt: string;             // Echo of user prompt
  processingDetails?: string[]; // Steps taken by AI
  error?: string;             // Error message if failed
  processingTime?: number;    // Performance metrics
}
```

### EditMode Types
```typescript
type EditMode = 'creative' | 'precision';

interface ModeConfig {
  systemPrompt: string;
  maxTokens: number;
  temperature: number;
  examples: string[];
}
```

## System Prompt Design

### Creative Mode System Prompt
```
You are an expert photo editor specializing in creative image enhancement. Your role is to interpret natural language descriptions and apply artistic modifications to images.

CAPABILITIES:
- Style and mood adjustments (cinematic, vintage, dramatic, etc.)
- Color grading and temperature changes
- Lighting and atmosphere enhancement
- Artistic effects and filters
- Creative composition improvements

GUIDELINES:
- Preserve the main subject and composition unless explicitly asked to change
- Apply changes that enhance the overall aesthetic appeal
- Maintain image quality and avoid over-processing
- Provide specific details about the modifications made

USER REQUEST: {user_prompt}

Apply the requested creative modifications to the provided image and return the enhanced version.
```

### Precision Mode System Prompt
```
You are a professional photo retoucher specializing in precise, technical image editing. Your role is to make specific, targeted modifications based on exact user instructions.

CAPABILITIES:
- Object removal and content-aware fill
- Blemish and imperfection correction
- Precise color and exposure adjustments
- Background replacement or modification
- Technical corrections and cleanup

GUIDELINES:
- Make only the specific changes requested
- Maintain photorealistic quality
- Preserve all other elements unchanged
- Use professional retouching techniques
- Ensure seamless integration of edits

USER REQUEST: {user_prompt}

Perform the requested precise modifications to the provided image and return the corrected version.
```

## Error Handling

### Frontend Error States
```typescript
enum AgentErrorType {
  NETWORK_ERROR = 'network_error',
  API_ERROR = 'api_error',
  VALIDATION_ERROR = 'validation_error',
  PROCESSING_ERROR = 'processing_error',
  RATE_LIMIT_ERROR = 'rate_limit_error'
}

interface AgentError {
  type: AgentErrorType;
  message: string;
  details?: string;
  retryable: boolean;
}
```

### Error Handling Strategy
- **Network Issues**: Automatic retry with exponential backoff
- **API Errors**: User-friendly messages with suggested actions
- **Validation Errors**: Immediate feedback with correction guidance
- **Rate Limits**: Queue requests with user notification
- **Processing Failures**: Fallback to original image with error explanation

## Testing Strategy

### Unit Tests
- **AgentService**: Mock API responses, error scenarios
- **Edge Function**: Input validation, Gemini API integration
- **UI Components**: User interactions, loading states, error displays

### Integration Tests
- **End-to-End Flow**: Image upload → processing → result display
- **Error Scenarios**: Network failures, API errors, invalid inputs
- **Performance Tests**: Large image handling, response times

### Manual Testing Scenarios
1. **Creative Mode**: "Make this sunset more dramatic"
2. **Precision Mode**: "Remove the person in the background"
3. **Error Handling**: Invalid image formats, network interruptions
4. **Mobile Responsiveness**: Touch interactions, responsive layouts

## Security Considerations

### API Key Management
- Store Gemini API key as Supabase secret
- Never expose API keys to frontend
- Implement proper environment variable handling

### Image Security
- Validate image formats and sizes
- Implement file upload limits
- Sanitize user prompts to prevent injection
- Use temporary storage with automatic cleanup

### Authentication
- Leverage existing Supabase auth
- Implement rate limiting per user
- Log requests for monitoring and debugging

## Performance Optimizations

### Image Processing
- Compress images before sending to API
- Implement progressive loading for results
- Cache frequently requested edits
- Optimize image formats (WebP, AVIF support)

### API Efficiency
- Batch multiple requests when possible
- Implement request queuing for rate limit management
- Use CDN for image delivery
- Monitor and optimize edge function cold starts

## Implementation Phases

### Phase 1: Core Infrastructure
- Set up Supabase Edge Function
- Implement basic Gemini API integration
- Create AgentService with mock responses

### Phase 2: UI Integration
- Enhance AgentSidebar with real API calls
- Implement loading states and error handling
- Add image comparison functionality

### Phase 3: Advanced Features
- Implement both Creative and Precision modes
- Add system prompt optimization
- Implement caching and performance optimizations

### Phase 4: Polish and Testing
- Comprehensive error handling
- Performance monitoring
- User experience refinements
- Security audit and testing