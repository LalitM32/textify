# Agent Mode Comprehensive Test Suite

This directory contains a comprehensive test suite for the Agent Mode feature, covering all aspects of the AI-powered image editing functionality.

## Overview

The test suite implements the requirements from task 10 of the agent mode specification:

- ✅ **Unit tests for AgentService methods and error handling**
- ✅ **Integration tests for edge function API endpoints**
- ✅ **Component tests for AgentSidebar user interactions**
- ✅ **End-to-end tests for complete editing workflows**
- ✅ **All requirements validation**

## Test Structure

### 1. Unit Tests (`agentService.comprehensive.test.ts`)

Comprehensive unit tests for the `AgentService` class covering:

- **Singleton Pattern**: Instance management and configuration
- **Image Upload**: File validation, compression, and storage
- **Image Processing**: AI processing with different modes
- **Error Handling**: All error types and recovery scenarios
- **Configuration Management**: Service configuration updates
- **Metrics and Monitoring**: Performance tracking and health checks
- **Session Management**: Session lifecycle and cleanup
- **Edge Cases**: Large files, concurrent requests, malformed data

### 2. Integration Tests (`edgeFunction.integration.test.ts`)

Integration tests for the Supabase Edge Function covering:

- **Health Check Endpoint**: Service availability monitoring
- **Metrics Endpoint**: Performance metrics collection
- **Main Processing Endpoint**: Image processing with Gemini API
- **Error Scenarios**: API failures, rate limiting, timeouts
- **CORS Handling**: Cross-origin request support
- **Security**: Authentication, input validation, error sanitization
- **Performance**: Caching, concurrent requests, load handling

### 3. Component Tests (`agentSidebar.component.test.tsx`)

Comprehensive component tests for the `AgentSidebar` React component:

- **Rendering and Visibility**: Component display states
- **Mode Selection**: Creative vs Precision mode switching
- **Image Handling**: Image conversion and session initialization
- **Chat Interface**: Message input, validation, and sending
- **Processing States**: Loading indicators and progress updates
- **Error Handling**: Error display and recovery options
- **Image Comparison**: Result display and user actions
- **Session Management**: Undo, new chat, and exit functionality
- **Accessibility**: Keyboard navigation and screen reader support
- **Performance**: Rapid interactions and resource cleanup

### 4. End-to-End Tests (`agentMode.e2e.test.tsx`)

Complete workflow tests covering real user scenarios:

- **Complete Creative Workflow**: Full creative editing process
- **Complete Precision Workflow**: Full precision editing process
- **Error Recovery Workflows**: Handling and recovering from failures
- **Session Management Workflows**: Complete session lifecycle
- **Export Workflows**: Image export functionality
- **Performance Under Load**: Multiple rapid interactions
- **Accessibility Workflows**: Complete keyboard navigation
- **Edge Case Workflows**: Missing data, interruptions, cleanup

## Running the Tests

### Quick Start

```bash
# Run all agent mode tests
npm run test:agent:run

# Run with coverage
npm run test:agent:coverage

# Run comprehensive test suite with detailed reporting
npm run test:agent:comprehensive
```

### Individual Test Suites

```bash
# Unit tests only
npx vitest run src/test/agent-mode/agentService.comprehensive.test.ts

# Integration tests only
npx vitest run src/test/agent-mode/edgeFunction.integration.test.ts

# Component tests only
npx vitest run src/test/agent-mode/agentSidebar.component.test.tsx

# E2E tests only
npx vitest run src/test/agent-mode/agentMode.e2e.test.tsx
```

### Watch Mode

```bash
# Run tests in watch mode
npm run test:agent

# Watch specific test file
npx vitest src/test/agent-mode/agentService.comprehensive.test.ts
```

## Test Configuration

The test suite uses a dedicated Vitest configuration (`vitest.agent-mode.config.ts`) with:

- **Environment**: jsdom for React component testing
- **Coverage**: v8 provider with 80% threshold requirements
- **Timeouts**: Extended timeouts for E2E tests (30s)
- **Concurrency**: Limited to 4 concurrent tests for stability
- **Reporters**: Verbose and JSON output for detailed reporting

## Coverage Requirements

The test suite maintains high coverage standards:

- **Statements**: 80% minimum
- **Branches**: 80% minimum
- **Functions**: 80% minimum
- **Lines**: 80% minimum

Coverage includes:
- `src/lib/agentService.ts`
- `src/lib/agentSessionManager.ts`
- `src/components/AgentSidebar.tsx`
- `supabase/functions/agent-image-edit/**/*.ts`

## Test Reports

The comprehensive test runner generates detailed reports:

- **JSON Report**: `test-reports/agent-mode-test-report.json`
- **Markdown Report**: `test-reports/agent-mode-test-report.md`
- **Coverage Report**: `coverage/` directory (HTML format)

## Mocking Strategy

The tests use comprehensive mocking for:

- **External APIs**: Supabase, Gemini API
- **Browser APIs**: Canvas, File, Blob
- **UI Libraries**: Toast notifications, error handlers
- **Performance Optimizations**: Cache, queue, retry mechanisms

## Test Data

Tests use realistic mock data including:

- **Images**: Various formats and sizes
- **Canvas Compositions**: Complex multi-layer compositions
- **API Responses**: Success and error scenarios
- **User Interactions**: Keyboard, mouse, touch events

## Debugging Tests

### Common Issues

1. **Canvas API Errors**: Ensure canvas mocking is properly set up
2. **Async Timing**: Use `waitFor` for async operations
3. **Mock Cleanup**: Clear mocks between tests
4. **Memory Leaks**: Properly unmount components

### Debug Commands

```bash
# Run with debug output
DEBUG=1 npm run test:agent:run

# Run single test with verbose output
npx vitest run --reporter=verbose src/test/agent-mode/agentService.comprehensive.test.ts

# Run with coverage and open HTML report
npm run test:agent:coverage && open coverage/index.html
```

## Contributing

When adding new tests:

1. **Follow Naming Conventions**: Use descriptive test names
2. **Group Related Tests**: Use `describe` blocks for organization
3. **Mock Dependencies**: Ensure proper isolation
4. **Test Edge Cases**: Include error scenarios and boundary conditions
5. **Update Documentation**: Keep this README current

## Requirements Validation

This test suite validates all requirements from the original task:

### ✅ Unit Tests for AgentService Methods and Error Handling
- Complete coverage of all AgentService methods
- All error types and recovery scenarios tested
- Edge cases and boundary conditions covered
- Performance and monitoring functionality validated

### ✅ Integration Tests for Edge Function API Endpoints
- All API endpoints tested (health, metrics, processing)
- Gemini API integration scenarios covered
- Error handling and recovery tested
- Security and performance aspects validated

### ✅ Component Tests for AgentSidebar User Interactions
- All user interactions tested (clicks, typing, navigation)
- State management and UI updates validated
- Accessibility features tested
- Error states and recovery flows covered

### ✅ End-to-End Tests for Complete Editing Workflows
- Full user workflows from start to finish
- Creative and precision mode workflows
- Error recovery and session management
- Performance under load scenarios

### ✅ All Requirements Validation
- Every requirement from the specification is covered
- Test coverage meets or exceeds 80% threshold
- Comprehensive error handling and edge cases
- Performance and accessibility requirements met

The test suite provides confidence that the Agent Mode feature works correctly across all scenarios and meets all specified requirements.