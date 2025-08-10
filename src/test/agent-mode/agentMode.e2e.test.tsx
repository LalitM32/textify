/**
 * End-to-end tests for complete agent mode editing workflows
 * Tests the full user journey from image upload to final export
 */

import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AgentSidebar } from '@/components/AgentSidebar';
import { EditMode, ProcessingStatus, AgentErrorType } from '@/types/agent';

// Mock all dependencies for E2E testing
vi.mock('@/lib/agentService', () => ({
  AgentService: {
    getInstance: vi.fn(() => ({
      processImageWithPrompt: vi.fn(),
      uploadImageToStorage: vi.fn(),
      handleAgentError: vi.fn(),
      cleanupImage: vi.fn(),
      getMetrics: vi.fn(() => ({
        totalRequests: 0,
        successfulRequests: 0,
        failedRequests: 0,
        averageProcessingTime: 0
      })),
      healthCheck: vi.fn(() => Promise.resolve(true)),
      getServiceStatus: vi.fn(() => ({
        healthy: true,
        metrics: { totalRequests: 0 },
        queueLength: 0,
        circuitBreakerState: 'CLOSED'
      }))
    }))
  }
}));

vi.mock('@/lib/agentSessionManager', () => ({
  AgentSessionManager: {
    getInstance: vi.fn(() => ({
      startSession: vi.fn(() => ({
        id: 'test-session',
        startTime: new Date(),
        mode: 'creative',
        editHistory: []
      })),
      endSession: vi.fn(() => ({
        id: 'test-session',
        endTime: new Date(),
        totalEdits: 3,
        successfulEdits: 2
      })),
      addEdit: vi.fn(() => ({
        id: 'test-edit',
        timestamp: new Date(),
        success: true
      })),
      canUndo: vi.fn(() => false),
      undoLastEdit: vi.fn(),
      getBaseImageUrl: vi.fn(() => 'https://example.com/base.jpg'),
      hasSuccessfulEdits: vi.fn(() => false),
      getCurrentSession: vi.fn(() => ({
        id: 'test-session',
        editHistory: []
      })),
      getSessionStats: vi.fn(() => ({
        successfulEdits: 0,
        totalEdits: 0
      }))
    }))
  }
}));

vi.mock('@/lib/errorHandler', () => ({
  showToast: vi.fn(),
  showSuccessToast: vi.fn(),
  showErrorToast: vi.fn(),
  validatePromptWithFeedback: vi.fn(() => ({ valid: true })),
  showSessionStats: vi.fn()
}));

vi.mock('@/components/ImageComparison', () => ({
  ImageComparison: ({ originalImageUrl, editedImageUrl, onKeepChanges, onDiscardChanges, onExportImage }: any) => (
    <div data-testid="image-comparison">
      <img data-testid="original-image" src={originalImageUrl} alt="Original" />
      <img data-testid="edited-image" src={editedImageUrl} alt="Edited" />
      <button onClick={() => onKeepChanges(editedImageUrl)}>Keep Changes</button>
      <button onClick={() => onDiscardChanges()}>Discard Changes</button>
      <button onClick={() => onExportImage(editedImageUrl, 'edited-image.jpg')}>Export Image</button>
    </div>
  )
}));

// Mock canvas operations
const mockCanvas = {
  getContext: vi.fn(() => ({
    drawImage: vi.fn(),
  })),
  toBlob: vi.fn((callback) => {
    const blob = new Blob(['test'], { type: 'image/png' });
    callback(blob);
  }),
  width: 800,
  height: 600
};

vi.spyOn(document, 'createElement').mockImplementation((tagName) => {
  if (tagName === 'canvas') {
    return mockCanvas as any;
  }
  return document.createElement(tagName);
});

// Mock fetch for API calls
global.fetch = vi.fn();

describe('Agent Mode - End-to-End Workflows', () => {
  const defaultProps = {
    isOpen: true,
    onClose: vi.fn(),
    currentImage: null,
    onImageUpdate: vi.fn(),
    onExportImage: vi.fn(),
    onExitAgentMode: vi.fn()
  };

  const mockImage = {
    naturalWidth: 800,
    naturalHeight: 600,
    width: 800,
    height: 600,
    src: 'https://example.com/test-image.jpg'
  } as HTMLImageElement;

  const mockCanvasComposition = {
    dimensions: { width: 800, height: 600 },
    layers: [
      { type: 'background', description: 'Sunset landscape' },
      { type: 'text', description: 'Inspirational quote overlay' }
    ],
    hasBackground: true,
    hasText: true,
    hasSubject: false,
    hasEffects: false,
    compositeImageUrl: 'data:image/png;base64,test',
    suggestions: [
      'Make the sunset more dramatic',
      'Enhance the text visibility',
      'Add depth to the composition',
      'Improve color contrast'
    ]
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Complete Creative Workflow', () => {
    it('should complete full creative editing workflow', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const { AgentSessionManager } = await import('@/lib/agentSessionManager');
      const mockAgentService = AgentService.getInstance();
      const mockSessionManager = AgentSessionManager.getInstance();

      // Mock successful processing
      vi.mocked(mockAgentService.processImageWithPrompt).mockResolvedValue({
        success: true,
        editedImageUrl: 'https://example.com/edited-dramatic.jpg',
        originalImageUrl: 'https://example.com/test-image.jpg',
        prompt: 'Make this sunset more dramatic',
        processingDetails: [
          'Enhanced color saturation',
          'Increased contrast',
          'Applied dramatic lighting effects',
          'Improved sky gradients'
        ],
        processingTime: 4500
      });

      // Mock session updates
      vi.mocked(mockSessionManager.hasSuccessfulEdits).mockReturnValue(true);
      vi.mocked(mockSessionManager.canUndo).mockReturnValue(true);
      vi.mocked(mockSessionManager.getSessionStats).mockReturnValue({
        successfulEdits: 1,
        totalEdits: 1
      });

      render(
        <AgentSidebar 
          {...defaultProps} 
          currentImage={mockImage}
          canvasComposition={mockCanvasComposition}
        />
      );

      // Step 1: Verify initial state and composition analysis
      expect(screen.getByText("Let's Create")).toBeInTheDocument();
      expect(screen.getByText('Current Composition')).toBeInTheDocument();
      expect(screen.getByText('AI Suggestions')).toBeInTheDocument();

      // Step 2: Select creative mode (should be default)
      const creativeMode = screen.getByText('Creative Flow');
      expect(creativeMode.closest('div')).toHaveClass('border-[#20B2AA]');

      // Step 3: Use AI suggestion
      const suggestionButton = screen.getByText('• Make the sunset more dramatic');
      await user.click(suggestionButton);

      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toHaveValue('Make the sunset more dramatic');
      });

      // Step 4: Send the prompt
      const sendButton = screen.getByLabelText('Send message');
      await user.click(sendButton);

      // Step 5: Verify processing states
      await waitFor(() => {
        expect(screen.getByText(/Preparing image/)).toBeInTheDocument();
      });

      await waitFor(() => {
        expect(screen.getByText(/AI is editing/)).toBeInTheDocument();
      }, { timeout: 1000 });

      // Step 6: Verify successful processing
      await waitFor(() => {
        expect(screen.getByTestId('image-comparison')).toBeInTheDocument();
        expect(screen.getByTestId('original-image')).toHaveAttribute('src', 'https://example.com/test-image.jpg');
        expect(screen.getByTestId('edited-image')).toHaveAttribute('src', 'https://example.com/edited-dramatic.jpg');
      }, { timeout: 2000 });

      // Step 7: Verify AI response details
      expect(screen.getByText(/Perfect! I've enhanced your image/)).toBeInTheDocument();
      expect(screen.getByText('Enhanced color saturation')).toBeInTheDocument();
      expect(screen.getByText('Applied dramatic lighting effects')).toBeInTheDocument();

      // Step 8: Keep changes
      const keepButton = screen.getByText('Keep Changes');
      await user.click(keepButton);

      expect(defaultProps.onImageUpdate).toHaveBeenCalledWith('https://example.com/edited-dramatic.jpg');

      // Step 9: Verify session state updated
      expect(mockSessionManager.addEdit).toHaveBeenCalledWith(expect.objectContaining({
        prompt: 'Make the sunset more dramatic',
        mode: 'creative',
        success: true
      }));

      // Step 10: Verify undo is now available
      await waitFor(() => {
        const undoButton = screen.getByText('Undo');
        expect(undoButton).not.toBeDisabled();
      });
    });

    it('should handle iterative creative editing', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const { AgentSessionManager } = await import('@/lib/agentSessionManager');
      const mockAgentService = AgentService.getInstance();
      const mockSessionManager = AgentSessionManager.getInstance();

      // Mock first edit
      vi.mocked(mockAgentService.processImageWithPrompt)
        .mockResolvedValueOnce({
          success: true,
          editedImageUrl: 'https://example.com/edited-1.jpg',
          originalImageUrl: 'https://example.com/test-image.jpg',
          prompt: 'Make this more dramatic',
          processingDetails: ['Enhanced drama'],
          processingTime: 3000
        })
        .mockResolvedValueOnce({
          success: true,
          editedImageUrl: 'https://example.com/edited-2.jpg',
          originalImageUrl: 'https://example.com/edited-1.jpg',
          prompt: 'Add vintage film look',
          processingDetails: ['Applied vintage filter', 'Added film grain'],
          processingTime: 3500
        });

      // Mock session progression
      vi.mocked(mockSessionManager.hasSuccessfulEdits)
        .mockReturnValueOnce(false)
        .mockReturnValue(true);
      
      vi.mocked(mockSessionManager.getBaseImageUrl)
        .mockReturnValueOnce('https://example.com/test-image.jpg')
        .mockReturnValue('https://example.com/edited-1.jpg');

      vi.mocked(mockSessionManager.getSessionStats)
        .mockReturnValueOnce({ successfulEdits: 0, totalEdits: 0 })
        .mockReturnValueOnce({ successfulEdits: 1, totalEdits: 1 })
        .mockReturnValue({ successfulEdits: 2, totalEdits: 2 });

      render(
        <AgentSidebar 
          {...defaultProps} 
          currentImage={mockImage}
          canvasComposition={mockCanvasComposition}
        />
      );

      // First edit
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });

      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');

      await user.type(textarea, 'Make this more dramatic');
      await user.click(sendButton);

      await waitFor(() => {
        expect(screen.getByTestId('image-comparison')).toBeInTheDocument();
      }, { timeout: 2000 });

      const keepButton = screen.getByText('Keep Changes');
      await user.click(keepButton);

      // Second edit (iterative)
      await user.clear(textarea);
      await user.type(textarea, 'Add vintage film look');
      await user.click(sendButton);

      await waitFor(() => {
        expect(screen.getByTestId('image-comparison')).toBeInTheDocument();
      }, { timeout: 2000 });

      // Verify second edit used first edit as base
      expect(mockAgentService.processImageWithPrompt).toHaveBeenCalledTimes(2);
      expect(mockSessionManager.getBaseImageUrl).toHaveBeenCalled();

      // Keep second edit
      const keepButton2 = screen.getByText('Keep Changes');
      await user.click(keepButton2);

      expect(defaultProps.onImageUpdate).toHaveBeenCalledWith('https://example.com/edited-2.jpg');
    });
  });

  describe('Complete Precision Workflow', () => {
    it('should complete full precision editing workflow', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();

      vi.mocked(mockAgentService.processImageWithPrompt).mockResolvedValue({
        success: true,
        editedImageUrl: 'https://example.com/edited-precision.jpg',
        originalImageUrl: 'https://example.com/test-image.jpg',
        prompt: 'Remove the person in the background',
        processingDetails: [
          'Identified background person',
          'Applied content-aware fill',
          'Blended surrounding textures',
          'Maintained image quality'
        ],
        processingTime: 6200
      });

      render(
        <AgentSidebar 
          {...defaultProps} 
          currentImage={mockImage}
          canvasComposition={mockCanvasComposition}
        />
      );

      // Step 1: Switch to precision mode
      const precisionMode = screen.getByText('Precision Edit');
      await user.click(precisionMode);

      expect(precisionMode.closest('div')).toHaveClass('border-[#20B2AA]');
      expect(screen.getByText(/Give specific instructions for a targeted result/)).toBeInTheDocument();

      // Step 2: Enter precise instruction
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });

      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');

      await user.type(textarea, 'Remove the person in the background');
      await user.click(sendButton);

      // Step 3: Verify processing with precision mode
      await waitFor(() => {
        expect(screen.getByText(/AI is editing/)).toBeInTheDocument();
      });

      // Step 4: Verify successful precision edit
      await waitFor(() => {
        expect(screen.getByTestId('image-comparison')).toBeInTheDocument();
      }, { timeout: 3000 });

      expect(screen.getByText(/Task complete. I've made the precise edits/)).toBeInTheDocument();
      expect(screen.getByText('Identified background person')).toBeInTheDocument();
      expect(screen.getByText('Applied content-aware fill')).toBeInTheDocument();

      // Step 5: Verify mode was passed correctly
      expect(mockAgentService.processImageWithPrompt).toHaveBeenCalledWith(
        expect.any(File),
        expect.stringContaining('Remove the person in the background'),
        'precision'
      );

      // Step 6: Keep changes
      const keepButton = screen.getByText('Keep Changes');
      await user.click(keepButton);

      expect(defaultProps.onImageUpdate).toHaveBeenCalledWith('https://example.com/edited-precision.jpg');
    });
  });

  describe('Error Recovery Workflows', () => {
    it('should handle and recover from processing errors', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();

      // Mock initial failure then success
      vi.mocked(mockAgentService.processImageWithPrompt)
        .mockRejectedValueOnce({
          type: AgentErrorType.NETWORK_ERROR,
          message: 'Network timeout',
          userMessage: 'Network connection failed',
          retryable: true
        })
        .mockResolvedValueOnce({
          success: true,
          editedImageUrl: 'https://example.com/edited-retry.jpg',
          originalImageUrl: 'https://example.com/test-image.jpg',
          prompt: 'Make this more vibrant',
          processingDetails: ['Enhanced colors after retry'],
          processingTime: 4000
        });

      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);

      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });

      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');

      // First attempt (fails)
      await user.type(textarea, 'Make this more vibrant');
      await user.click(sendButton);

      // Verify error message
      await waitFor(() => {
        expect(screen.getByText('I encountered an issue processing your image.')).toBeInTheDocument();
        expect(screen.getByText(/This appears to be a temporary issue/)).toBeInTheDocument();
      });

      // Retry (succeeds)
      await user.click(sendButton);

      await waitFor(() => {
        expect(screen.getByTestId('image-comparison')).toBeInTheDocument();
      }, { timeout: 2000 });

      expect(screen.getByText('Enhanced colors after retry')).toBeInTheDocument();
    });

    it('should handle validation errors gracefully', async () => {
      const user = userEvent.setup();
      const { validatePromptWithFeedback } = await import('@/lib/errorHandler');

      vi.mocked(validatePromptWithFeedback)
        .mockReturnValueOnce({ valid: false, error: 'Prompt is too short' })
        .mockReturnValue({ valid: true });

      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);

      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });

      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');

      // Try with invalid prompt
      await user.type(textarea, 'hi');
      await user.click(sendButton);

      // Should not proceed
      expect(validatePromptWithFeedback).toHaveBeenCalledWith('hi');

      // Fix prompt and retry
      await user.clear(textarea);
      await user.type(textarea, 'Make this image more colorful and vibrant');
      await user.click(sendButton);

      // Should proceed now
      expect(validatePromptWithFeedback).toHaveBeenCalledWith('Make this image more colorful and vibrant');
    });
  });

  describe('Session Management Workflows', () => {
    it('should handle complete session lifecycle', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const { AgentSessionManager } = await import('@/lib/agentSessionManager');
      const mockAgentService = AgentService.getInstance();
      const mockSessionManager = AgentSessionManager.getInstance();

      // Mock successful edits
      vi.mocked(mockAgentService.processImageWithPrompt).mockResolvedValue({
        success: true,
        editedImageUrl: 'https://example.com/edited.jpg',
        originalImageUrl: 'https://example.com/test-image.jpg',
        prompt: 'Test edit',
        processingDetails: ['Applied test edit'],
        processingTime: 3000
      });

      vi.mocked(mockSessionManager.canUndo).mockReturnValue(true);
      vi.mocked(mockSessionManager.getSessionStats).mockReturnValue({
        successfulEdits: 2,
        totalEdits: 3
      });

      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);

      // Verify session started
      expect(mockSessionManager.startSession).toHaveBeenCalledWith('creative', mockImage.src);

      // Make an edit
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });

      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');

      await user.type(textarea, 'Test edit');
      await user.click(sendButton);

      await waitFor(() => {
        const keepButton = screen.getByText('Keep Changes');
        expect(keepButton).toBeInTheDocument();
      }, { timeout: 2000 });

      const keepButton = screen.getByText('Keep Changes');
      await user.click(keepButton);

      // Test undo functionality
      await waitFor(() => {
        const undoButton = screen.getByText('Undo');
        expect(undoButton).not.toBeDisabled();
      });

      const undoButton = screen.getByText('Undo');
      await user.click(undoButton);

      expect(mockSessionManager.undoLastEdit).toHaveBeenCalled();

      // Test session exit
      const exitButton = screen.getByText('Exit');
      await user.click(exitButton);

      expect(mockSessionManager.endSession).toHaveBeenCalled();
      expect(defaultProps.onExitAgentMode).toHaveBeenCalled();

      // Verify session stats were shown
      const { showSessionStats } = await import('@/lib/errorHandler');
      expect(showSessionStats).toHaveBeenCalledWith({
        edits: 2,
        successRate: expect.any(Number),
        totalTime: expect.any(Number)
      });
    });

    it('should handle new chat workflow', async () => {
      const user = userEvent.setup();
      const { AgentSessionManager } = await import('@/lib/agentSessionManager');
      const mockSessionManager = AgentSessionManager.getInstance();

      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);

      // Start new chat
      const newChatButton = screen.getByText('New Chat');
      await user.click(newChatButton);

      // Should end current session and start new one
      expect(mockSessionManager.endSession).toHaveBeenCalled();
      expect(mockSessionManager.startSession).toHaveBeenCalledTimes(2); // Initial + new chat

      // Should reset to initial state
      expect(screen.getByText("Let's Create")).toBeInTheDocument();
    });
  });

  describe('Export Workflows', () => {
    it('should handle image export workflow', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();

      vi.mocked(mockAgentService.processImageWithPrompt).mockResolvedValue({
        success: true,
        editedImageUrl: 'https://example.com/edited-export.jpg',
        originalImageUrl: 'https://example.com/test-image.jpg',
        prompt: 'Prepare for export',
        processingDetails: ['Optimized for export'],
        processingTime: 2500
      });

      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);

      // Process image
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });

      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');

      await user.type(textarea, 'Prepare for export');
      await user.click(sendButton);

      await waitFor(() => {
        const exportButton = screen.getByText('Export Image');
        expect(exportButton).toBeInTheDocument();
      }, { timeout: 2000 });

      // Export image
      const exportButton = screen.getByText('Export Image');
      await user.click(exportButton);

      expect(defaultProps.onExportImage).toHaveBeenCalledWith(
        'https://example.com/edited-export.jpg',
        'edited-image.jpg'
      );
    });
  });

  describe('Performance Under Load', () => {
    it('should handle multiple rapid interactions', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();

      vi.mocked(mockAgentService.processImageWithPrompt).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          editedImageUrl: 'https://example.com/edited.jpg',
          originalImageUrl: 'https://example.com/test-image.jpg',
          prompt: 'test',
          processingDetails: ['test'],
          processingTime: 1000
        }), 100))
      );

      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);

      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });

      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');

      // Rapid mode switching
      const creativeMode = screen.getByText('Creative Flow');
      const precisionMode = screen.getByText('Precision Edit');

      await user.click(precisionMode);
      await user.click(creativeMode);
      await user.click(precisionMode);

      // Rapid typing
      await user.type(textarea, 'Quick test message');

      // Multiple rapid clicks (should be prevented by disabled state)
      await user.click(sendButton);
      await user.click(sendButton);
      await user.click(sendButton);

      // Should only process once
      await waitFor(() => {
        expect(mockAgentService.processImageWithPrompt).toHaveBeenCalledTimes(1);
      });
    });

    it('should handle large canvas compositions efficiently', async () => {
      const largeComposition = {
        dimensions: { width: 4000, height: 3000 },
        layers: Array.from({ length: 20 }, (_, i) => ({
          type: 'layer',
          description: `Layer ${i + 1}`
        })),
        hasBackground: true,
        hasText: true,
        hasSubject: true,
        hasEffects: true,
        compositeImageUrl: 'data:image/png;base64,' + 'x'.repeat(10000),
        suggestions: Array.from({ length: 10 }, (_, i) => `Suggestion ${i + 1}`)
      };

      render(
        <AgentSidebar 
          {...defaultProps} 
          currentImage={mockImage}
          canvasComposition={largeComposition}
        />
      );

      // Should render without performance issues
      expect(screen.getByText('Current Composition')).toBeInTheDocument();
      expect(screen.getByText('4000×3000')).toBeInTheDocument();
      expect(screen.getByText('20')).toBeInTheDocument(); // Layer count
    });
  });

  describe('Accessibility Workflows', () => {
    it('should support complete keyboard navigation workflow', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();

      vi.mocked(mockAgentService.processImageWithPrompt).mockResolvedValue({
        success: true,
        editedImageUrl: 'https://example.com/edited-keyboard.jpg',
        originalImageUrl: 'https://example.com/test-image.jpg',
        prompt: 'Keyboard navigation test',
        processingDetails: ['Processed via keyboard'],
        processingTime: 2000
      });

      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);

      // Navigate using keyboard
      await user.tab(); // Focus textarea
      
      const textarea = screen.getByRole('textbox');
      expect(textarea).toHaveFocus();

      await user.type(textarea, 'Keyboard navigation test');
      await user.keyboard('{Enter}'); // Send message

      await waitFor(() => {
        expect(screen.getByTestId('image-comparison')).toBeInTheDocument();
      }, { timeout: 2000 });

      // Navigate to keep button using keyboard
      await user.tab();
      await user.tab();
      
      const keepButton = screen.getByText('Keep Changes');
      expect(keepButton).toHaveFocus();

      await user.keyboard('{Enter}'); // Activate button

      expect(defaultProps.onImageUpdate).toHaveBeenCalledWith('https://example.com/edited-keyboard.jpg');
    });

    it('should provide proper screen reader announcements', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();

      vi.mocked(mockAgentService.processImageWithPrompt).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          editedImageUrl: 'https://example.com/edited-sr.jpg',
          originalImageUrl: 'https://example.com/test-image.jpg',
          prompt: 'Screen reader test',
          processingDetails: ['Processed for accessibility'],
          processingTime: 1500
        }), 200))
      );

      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);

      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });

      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');

      await user.type(textarea, 'Screen reader test');
      await user.click(sendButton);

      // Should have status updates for screen readers
      await waitFor(() => {
        const statusElement = screen.getByText(/Preparing image/);
        expect(statusElement).toBeInTheDocument();
      });

      await waitFor(() => {
        const processingElement = screen.getByText(/AI is editing/);
        expect(processingElement).toBeInTheDocument();
      });
    });
  });

  describe('Edge Case Workflows', () => {
    it('should handle workflow with missing canvas composition', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();

      vi.mocked(mockAgentService.processImageWithPrompt).mockResolvedValue({
        success: true,
        editedImageUrl: 'https://example.com/edited-no-canvas.jpg',
        originalImageUrl: 'https://example.com/test-image.jpg',
        prompt: 'No canvas test',
        processingDetails: ['Processed without canvas composition'],
        processingTime: 3000
      });

      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);

      // Should work without canvas composition
      expect(screen.getByText("Let's Create")).toBeInTheDocument();
      expect(screen.queryByText('Current Composition')).not.toBeInTheDocument();

      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });

      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');

      await user.type(textarea, 'No canvas test');
      await user.click(sendButton);

      await waitFor(() => {
        expect(screen.getByTestId('image-comparison')).toBeInTheDocument();
      }, { timeout: 2000 });

      expect(screen.getByText('Processed without canvas composition')).toBeInTheDocument();
    });

    it('should handle workflow interruption and cleanup', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const { AgentSessionManager } = await import('@/lib/agentSessionManager');
      const mockAgentService = AgentService.getInstance();
      const mockSessionManager = AgentSessionManager.getInstance();

      // Mock slow processing
      vi.mocked(mockAgentService.processImageWithPrompt).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          editedImageUrl: 'https://example.com/edited-interrupted.jpg',
          originalImageUrl: 'https://example.com/test-image.jpg',
          prompt: 'Interrupted test',
          processingDetails: ['Should not complete'],
          processingTime: 5000
        }), 2000))
      );

      const { unmount } = render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);

      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });

      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');

      await user.type(textarea, 'Interrupted test');
      await user.click(sendButton);

      // Wait for processing to start
      await waitFor(() => {
        expect(screen.getByText(/Preparing image/)).toBeInTheDocument();
      });

      // Unmount component (simulating navigation away)
      unmount();

      // Should cleanup without errors
      expect(() => unmount()).not.toThrow();
    });
  });
});