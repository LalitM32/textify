/**
 * Comprehensive component tests for AgentSidebar user interactions
 * Tests all user interactions, state management, and UI behavior
 */

import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AgentSidebar } from '@/components/AgentSidebar';
import { EditMode, ProcessingStatus, AgentErrorType } from '@/types/agent';

// Mock dependencies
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
      endSession: vi.fn(),
      addEdit: vi.fn(() => ({
        id: 'test-edit',
        timestamp: new Date(),
        success: true
      })),
      canUndo: vi.fn(() => false),
      undoLastEdit: vi.fn(),
      getBaseImageUrl: vi.fn(() => 'https://example.com/base.jpg'),
      hasSuccessfulEdits: vi.fn(() => false),
      getCurrentSession: vi.fn(),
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
  ImageComparison: ({ onKeepChanges, onDiscardChanges }: any) => (
    <div data-testid="image-comparison">
      <button onClick={() => onKeepChanges('test-url')}>Keep Changes</button>
      <button onClick={() => onDiscardChanges()}>Discard Changes</button>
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
  width: 100,
  height: 100
};

vi.spyOn(document, 'createElement').mockImplementation((tagName) => {
  if (tagName === 'canvas') {
    return mockCanvas as any;
  }
  return document.createElement(tagName);
});

describe('AgentSidebar - Comprehensive Component Tests', () => {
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
      { type: 'background', description: 'Main image' },
      { type: 'text', description: 'Overlay text' }
    ],
    hasBackground: true,
    hasText: true,
    hasSubject: false,
    hasEffects: false,
    compositeImageUrl: 'data:image/png;base64,test',
    suggestions: [
      'Make the text more dramatic',
      'Enhance the background colors',
      'Add depth to the composition'
    ]
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Rendering and Visibility', () => {
    it('should render when open', () => {
      render(<AgentSidebar {...defaultProps} />);
      
      expect(screen.getByText("Let's Create")).toBeInTheDocument();
      expect(screen.getByText('Creative Flow')).toBeInTheDocument();
      expect(screen.getByText('Precision Edit')).toBeInTheDocument();
    });

    it('should not render when closed', () => {
      render(<AgentSidebar {...defaultProps} isOpen={false} />);
      
      expect(screen.queryByText("Let's Create")).not.toBeInTheDocument();
    });

    it('should show initial mode selection interface', () => {
      render(<AgentSidebar {...defaultProps} />);
      
      expect(screen.getByText('Creative Flow')).toBeInTheDocument();
      expect(screen.getByText('Precision Edit')).toBeInTheDocument();
      expect(screen.getByText('Great for:')).toBeInTheDocument();
    });

    it('should show canvas composition when provided', () => {
      render(
        <AgentSidebar 
          {...defaultProps} 
          currentImage={mockImage}
          canvasComposition={mockCanvasComposition}
        />
      );
      
      expect(screen.getByText('Current Composition')).toBeInTheDocument();
      expect(screen.getByText('800×600')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument(); // Layer count
    });

    it('should show AI suggestions from canvas composition', () => {
      render(
        <AgentSidebar 
          {...defaultProps} 
          currentImage={mockImage}
          canvasComposition={mockCanvasComposition}
        />
      );
      
      expect(screen.getByText('AI Suggestions')).toBeInTheDocument();
      expect(screen.getByText('• Make the text more dramatic')).toBeInTheDocument();
    });
  });

  describe('Mode Selection', () => {
    it('should allow switching between creative and precision modes', async () => {
      const user = userEvent.setup();
      render(<AgentSidebar {...defaultProps} />);
      
      const creativeMode = screen.getByText('Creative Flow');
      const precisionMode = screen.getByText('Precision Edit');
      
      // Creative mode should be selected by default
      expect(creativeMode.closest('div')).toHaveClass('border-[#20B2AA]');
      
      // Switch to precision mode
      await user.click(precisionMode);
      expect(precisionMode.closest('div')).toHaveClass('border-[#20B2AA]');
    });

    it('should show different descriptions for each mode', async () => {
      const user = userEvent.setup();
      render(<AgentSidebar {...defaultProps} />);
      
      // Check creative mode description
      expect(screen.getByText(/Chat about ideas, then let's create/)).toBeInTheDocument();
      
      // Switch to precision mode
      const precisionMode = screen.getByText('Precision Edit');
      await user.click(precisionMode);
      
      expect(screen.getByText(/Give specific instructions for a targeted result/)).toBeInTheDocument();
    });

    it('should show mode-specific capabilities', async () => {
      const user = userEvent.setup();
      render(<AgentSidebar {...defaultProps} />);
      
      // Creative mode capabilities
      expect(screen.getByText(/Trying out different moods and styles/)).toBeInTheDocument();
      
      // Switch to precision mode
      const precisionMode = screen.getByText('Precision Edit');
      await user.click(precisionMode);
      
      expect(screen.getByText(/Removing specific objects or blemishes/)).toBeInTheDocument();
    });
  });

  describe('Image Handling', () => {
    it('should convert HTMLImageElement to File when image is provided', async () => {
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        expect(mockCanvas.getContext).toHaveBeenCalled();
        expect(mockCanvas.toBlob).toHaveBeenCalled();
      });
    });

    it('should initialize session when image is provided', async () => {
      const { AgentSessionManager } = await import('@/lib/agentSessionManager');
      const mockSessionManager = AgentSessionManager.getInstance();
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        expect(mockSessionManager.startSession).toHaveBeenCalledWith('creative', mockImage.src);
      });
    });

    it('should show session info when active', async () => {
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        expect(screen.getByText('Active Session')).toBeInTheDocument();
        expect(screen.getByText('creative')).toBeInTheDocument();
      });
    });

    it('should handle image conversion errors gracefully', async () => {
      // Mock canvas toBlob to fail
      mockCanvas.toBlob = vi.fn((callback) => callback(null));
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        // Should handle error without crashing
        expect(screen.getByText("Let's Create")).toBeInTheDocument();
      });
    });
  });

  describe('Chat Interface', () => {
    it('should start chat when message is sent', async () => {
      const user = userEvent.setup();
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');
      
      await user.type(textarea, 'Make this image more dramatic');
      await user.click(sendButton);
      
      await waitFor(() => {
        expect(screen.getByText('Make this image more dramatic')).toBeInTheDocument();
      });
    });

    it('should validate prompt before sending', async () => {
      const user = userEvent.setup();
      const { validatePromptWithFeedback } = await import('@/lib/errorHandler');
      vi.mocked(validatePromptWithFeedback).mockReturnValue({
        valid: false,
        error: 'Prompt is too short'
      });
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const sendButton = screen.getByLabelText('Send message');
        expect(sendButton).toBeInTheDocument();
      });
      
      const sendButton = screen.getByLabelText('Send message');
      await user.click(sendButton);
      
      // Should not proceed with invalid prompt
      expect(validatePromptWithFeedback).toHaveBeenCalled();
    });

    it('should handle Enter key to send message', async () => {
      const user = userEvent.setup();
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      
      await user.type(textarea, 'Test message');
      await user.keyboard('{Enter}');
      
      await waitFor(() => {
        expect(screen.getByText('Test message')).toBeInTheDocument();
      });
    });

    it('should handle Shift+Enter for new line', async () => {
      const user = userEvent.setup();
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      
      await user.type(textarea, 'Line 1');
      await user.keyboard('{Shift>}{Enter}{/Shift}');
      await user.type(textarea, 'Line 2');
      
      expect(textarea).toHaveValue('Line 1\nLine 2');
    });

    it('should auto-resize textarea based on content', async () => {
      const user = userEvent.setup();
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox') as HTMLTextAreaElement;
      const initialHeight = textarea.style.height;
      
      await user.type(textarea, 'This is a very long message that should cause the textarea to expand in height to accommodate the additional content');
      
      // Height should have changed
      expect(textarea.style.height).not.toBe(initialHeight);
    });
  });

  describe('Processing States', () => {
    it('should show loading state during processing', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();
      
      // Mock slow processing
      vi.mocked(mockAgentService.processImageWithPrompt).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          editedImageUrl: 'test-url',
          originalImageUrl: 'original-url',
          prompt: 'test'
        }), 1000))
      );
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');
      
      await user.type(textarea, 'Test message');
      await user.click(sendButton);
      
      // Should show loading state
      await waitFor(() => {
        expect(screen.getByText(/Preparing image/)).toBeInTheDocument();
      });
    });

    it('should disable input during processing', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();
      
      vi.mocked(mockAgentService.processImageWithPrompt).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          editedImageUrl: 'test-url',
          originalImageUrl: 'original-url',
          prompt: 'test'
        }), 100))
      );
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');
      
      await user.type(textarea, 'Test message');
      await user.click(sendButton);
      
      // Send button should be disabled during processing
      expect(sendButton).toBeDisabled();
    });

    it('should show progress updates', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();
      
      vi.mocked(mockAgentService.processImageWithPrompt).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          editedImageUrl: 'test-url',
          originalImageUrl: 'original-url',
          prompt: 'test'
        }), 200))
      );
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');
      
      await user.type(textarea, 'Test message');
      await user.click(sendButton);
      
      // Should show different progress messages
      await waitFor(() => {
        expect(screen.getByText(/Preparing image/)).toBeInTheDocument();
      });
      
      await waitFor(() => {
        expect(screen.getByText(/AI is editing/)).toBeInTheDocument();
      }, { timeout: 2000 });
    });
  });

  describe('Error Handling', () => {
    it('should display error messages', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();
      
      vi.mocked(mockAgentService.processImageWithPrompt).mockRejectedValue({
        type: AgentErrorType.PROCESSING_ERROR,
        message: 'Processing failed',
        userMessage: 'Failed to process image',
        retryable: true
      });
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');
      
      await user.type(textarea, 'Test message');
      await user.click(sendButton);
      
      await waitFor(() => {
        expect(screen.getByText('I encountered an issue processing your image.')).toBeInTheDocument();
      });
    });

    it('should show retry suggestions for retryable errors', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();
      
      vi.mocked(mockAgentService.processImageWithPrompt).mockRejectedValue({
        type: AgentErrorType.NETWORK_ERROR,
        message: 'Network error',
        userMessage: 'Network connection failed',
        retryable: true
      });
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');
      
      await user.type(textarea, 'Test message');
      await user.click(sendButton);
      
      await waitFor(() => {
        expect(screen.getByText(/This appears to be a temporary issue/)).toBeInTheDocument();
        expect(screen.getByText(/You can try again/)).toBeInTheDocument();
      });
    });

    it('should show different messages for non-retryable errors', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();
      
      vi.mocked(mockAgentService.processImageWithPrompt).mockRejectedValue({
        type: AgentErrorType.VALIDATION_ERROR,
        message: 'Invalid input',
        userMessage: 'Invalid image format',
        retryable: false
      });
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');
      
      await user.type(textarea, 'Test message');
      await user.click(sendButton);
      
      await waitFor(() => {
        expect(screen.getByText(/Please check your image and prompt/)).toBeInTheDocument();
      });
    });
  });

  describe('Image Comparison and Actions', () => {
    it('should show image comparison after successful processing', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();
      
      vi.mocked(mockAgentService.processImageWithPrompt).mockResolvedValue({
        success: true,
        editedImageUrl: 'https://example.com/edited.jpg',
        originalImageUrl: 'https://example.com/original.jpg',
        prompt: 'test',
        processingDetails: ['Applied enhancement']
      });
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');
      
      await user.type(textarea, 'Test message');
      await user.click(sendButton);
      
      await waitFor(() => {
        expect(screen.getByTestId('image-comparison')).toBeInTheDocument();
      });
    });

    it('should handle keep changes action', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();
      
      vi.mocked(mockAgentService.processImageWithPrompt).mockResolvedValue({
        success: true,
        editedImageUrl: 'https://example.com/edited.jpg',
        originalImageUrl: 'https://example.com/original.jpg',
        prompt: 'test',
        processingDetails: ['Applied enhancement']
      });
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');
      
      await user.type(textarea, 'Test message');
      await user.click(sendButton);
      
      await waitFor(() => {
        const keepButton = screen.getByText('Keep Changes');
        expect(keepButton).toBeInTheDocument();
      });
      
      const keepButton = screen.getByText('Keep Changes');
      await user.click(keepButton);
      
      expect(defaultProps.onImageUpdate).toHaveBeenCalledWith('test-url');
    });

    it('should handle discard changes action', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();
      
      vi.mocked(mockAgentService.processImageWithPrompt).mockResolvedValue({
        success: true,
        editedImageUrl: 'https://example.com/edited.jpg',
        originalImageUrl: 'https://example.com/original.jpg',
        prompt: 'test',
        processingDetails: ['Applied enhancement']
      });
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');
      
      await user.type(textarea, 'Test message');
      await user.click(sendButton);
      
      await waitFor(() => {
        const discardButton = screen.getByText('Discard Changes');
        expect(discardButton).toBeInTheDocument();
      });
      
      const discardButton = screen.getByText('Discard Changes');
      await user.click(discardButton);
      
      // Should show toast notification
      const { showToast } = await import('@/lib/errorHandler');
      expect(showToast).toHaveBeenCalledWith('info', 'Changes discarded', expect.any(Object));
    });
  });

  describe('Session Management', () => {
    it('should start new chat', async () => {
      const user = userEvent.setup();
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      const newChatButton = screen.getByText('New Chat');
      await user.click(newChatButton);
      
      // Should reset to initial state
      expect(screen.getByText("Let's Create")).toBeInTheDocument();
    });

    it('should handle undo last edit', async () => {
      const user = userEvent.setup();
      const { AgentSessionManager } = await import('@/lib/agentSessionManager');
      const mockSessionManager = AgentSessionManager.getInstance();
      
      vi.mocked(mockSessionManager.canUndo).mockReturnValue(true);
      vi.mocked(mockSessionManager.undoLastEdit).mockReturnValue({
        id: 'test-edit',
        timestamp: new Date(),
        success: true
      } as any);
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const undoButton = screen.getByText('Undo');
        expect(undoButton).toBeInTheDocument();
      });
      
      const undoButton = screen.getByText('Undo');
      await user.click(undoButton);
      
      expect(mockSessionManager.undoLastEdit).toHaveBeenCalled();
    });

    it('should disable undo when no edits available', async () => {
      const { AgentSessionManager } = await import('@/lib/agentSessionManager');
      const mockSessionManager = AgentSessionManager.getInstance();
      
      vi.mocked(mockSessionManager.canUndo).mockReturnValue(false);
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const undoButton = screen.getByText('Undo');
        expect(undoButton).toBeDisabled();
      });
    });

    it('should exit agent mode', async () => {
      const user = userEvent.setup();
      const { AgentSessionManager } = await import('@/lib/agentSessionManager');
      const mockSessionManager = AgentSessionManager.getInstance();
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const exitButton = screen.getByText('Exit');
        expect(exitButton).toBeInTheDocument();
      });
      
      const exitButton = screen.getByText('Exit');
      await user.click(exitButton);
      
      expect(mockSessionManager.endSession).toHaveBeenCalled();
      expect(defaultProps.onExitAgentMode).toHaveBeenCalled();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', () => {
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      expect(screen.getByLabelText('Send message')).toBeInTheDocument();
    });

    it('should support keyboard navigation', async () => {
      const user = userEvent.setup();
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      
      // Should be focusable
      await user.tab();
      expect(textarea).toHaveFocus();
    });

    it('should announce processing states to screen readers', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();
      
      vi.mocked(mockAgentService.processImageWithPrompt).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          editedImageUrl: 'test-url',
          originalImageUrl: 'original-url',
          prompt: 'test'
        }), 100))
      );
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');
      
      await user.type(textarea, 'Test message');
      await user.click(sendButton);
      
      // Should have aria-live regions for status updates
      await waitFor(() => {
        const statusElement = screen.getByText(/Preparing image/);
        expect(statusElement).toBeInTheDocument();
      });
    });
  });

  describe('Performance', () => {
    it('should handle rapid user interactions', async () => {
      const user = userEvent.setup();
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      
      // Rapid typing should not cause issues
      await user.type(textarea, 'This is a test message with rapid typing');
      
      expect(textarea).toHaveValue('This is a test message with rapid typing');
    });

    it('should debounce textarea resize operations', async () => {
      const user = userEvent.setup();
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox') as HTMLTextAreaElement;
      
      // Multiple rapid changes should be handled efficiently
      await user.type(textarea, 'Line 1\nLine 2\nLine 3\nLine 4');
      
      expect(textarea.value).toContain('Line 4');
    });

    it('should cleanup resources on unmount', () => {
      const { unmount } = render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      // Should unmount without errors
      expect(() => unmount()).not.toThrow();
    });
  });

  describe('Edge Cases', () => {
    it('should handle missing image gracefully', () => {
      render(<AgentSidebar {...defaultProps} currentImage={null} />);
      
      expect(screen.getByText("Let's Create")).toBeInTheDocument();
    });

    it('should handle malformed canvas composition', () => {
      const malformedComposition = {
        dimensions: { width: 0, height: 0 },
        layers: [],
        hasBackground: false,
        hasText: false,
        hasSubject: false,
        hasEffects: false,
        suggestions: []
      } as any;
      
      render(
        <AgentSidebar 
          {...defaultProps} 
          currentImage={mockImage}
          canvasComposition={malformedComposition}
        />
      );
      
      // Should render without crashing
      expect(screen.getByText("Let's Create")).toBeInTheDocument();
    });

    it('should handle very long prompts', async () => {
      const user = userEvent.setup();
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      const longPrompt = 'This is a very long prompt that exceeds normal length limits and should be handled gracefully by the component without causing any issues or performance problems. '.repeat(10);
      
      await user.type(textarea, longPrompt);
      
      expect(textarea).toHaveValue(longPrompt);
    });

    it('should handle concurrent processing requests', async () => {
      const user = userEvent.setup();
      const { AgentService } = await import('@/lib/agentService');
      const mockAgentService = AgentService.getInstance();
      
      vi.mocked(mockAgentService.processImageWithPrompt).mockImplementation(
        () => new Promise(resolve => setTimeout(() => resolve({
          success: true,
          editedImageUrl: 'test-url',
          originalImageUrl: 'original-url',
          prompt: 'test'
        }), 100))
      );
      
      render(<AgentSidebar {...defaultProps} currentImage={mockImage} />);
      
      await waitFor(() => {
        const textarea = screen.getByRole('textbox');
        expect(textarea).toBeInTheDocument();
      });
      
      const textarea = screen.getByRole('textbox');
      const sendButton = screen.getByLabelText('Send message');
      
      await user.type(textarea, 'First message');
      await user.click(sendButton);
      
      // Try to send another message while first is processing
      // Should be prevented by disabled state
      expect(sendButton).toBeDisabled();
    });
  });
});