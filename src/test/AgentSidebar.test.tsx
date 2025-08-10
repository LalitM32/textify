import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AgentSidebar } from '@/components/AgentSidebar';
import { AgentService } from '@/lib/agentService';
import { ProcessingStatus, AgentErrorType } from '@/types/agent';

// Mock the AgentService
vi.mock('@/lib/agentService', () => ({
  AgentService: {
    getInstance: vi.fn(() => ({
      processImageWithPrompt: vi.fn(),
      handleAgentError: vi.fn(),
    }))
  }
}));

// Mock sonner toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  }
}));

describe('AgentSidebar', () => {
  const mockProps = {
    isOpen: true,
    onClose: vi.fn(),
    currentImage: null,
    onImageUpdate: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders when open', () => {
    render(<AgentSidebar {...mockProps} />);
    
    expect(screen.getByText("Let's Create")).toBeInTheDocument();
    expect(screen.getByText('Creative Flow')).toBeInTheDocument();
    expect(screen.getByText('Precision Edit')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    render(<AgentSidebar {...mockProps} isOpen={false} />);
    
    expect(screen.queryByText("Let's Create")).not.toBeInTheDocument();
  });

  it('shows mode selection', () => {
    render(<AgentSidebar {...mockProps} />);
    
    const creativeMode = screen.getByText('Creative Flow');
    const precisionMode = screen.getByText('Precision Edit');
    
    expect(creativeMode).toBeInTheDocument();
    expect(precisionMode).toBeInTheDocument();
  });

  it('shows no image warning when no image is provided', () => {
    render(<AgentSidebar {...mockProps} />);
    
    expect(screen.getByText('No image loaded')).toBeInTheDocument();
    expect(screen.getByText('Upload an image to start using agent mode')).toBeInTheDocument();
  });

  it('enables input when image is provided', async () => {
    // Create a proper mock image with canvas support
    const mockImage = {
      naturalWidth: 100,
      naturalHeight: 100,
      width: 100,
      height: 100
    } as HTMLImageElement;
    
    // Mock canvas and context
    const mockCanvas = document.createElement('canvas');
    const mockContext = {
      drawImage: vi.fn(),
    };
    vi.spyOn(document, 'createElement').mockReturnValue(mockCanvas);
    vi.spyOn(mockCanvas, 'getContext').mockReturnValue(mockContext as any);
    vi.spyOn(mockCanvas, 'toBlob').mockImplementation((callback) => {
      const blob = new Blob(['test'], { type: 'image/png' });
      callback?.(blob);
    });
    
    render(<AgentSidebar {...mockProps} currentImage={mockImage} />);
    
    // Wait for image conversion
    await waitFor(() => {
      const textarea = screen.getByRole('textbox');
      expect(textarea).not.toBeDisabled();
    }, { timeout: 3000 });
  });

  it('shows error when prompt is empty', async () => {
    const mockImage = {
      naturalWidth: 100,
      naturalHeight: 100,
    } as HTMLImageElement;
    
    render(<AgentSidebar {...mockProps} currentImage={mockImage} />);
    
    const sendButton = screen.getByLabelText('Send message');
    fireEvent.click(sendButton);
    
    await waitFor(() => {
      expect(screen.getByText('Please enter an editing instruction')).toBeInTheDocument();
    });
  });

  it('starts new chat correctly', () => {
    render(<AgentSidebar {...mockProps} />);
    
    const newChatButton = screen.getByText('New Chat');
    fireEvent.click(newChatButton);
    
    // Should reset to initial state
    expect(screen.getByText("Let's Create")).toBeInTheDocument();
  });

  it('shows processing state during API call', async () => {
    const mockImage = {
      naturalWidth: 100,
      naturalHeight: 100,
    } as HTMLImageElement;
    
    const mockAgentService = {
      processImageWithPrompt: vi.fn().mockImplementation(() => 
        new Promise(resolve => setTimeout(() => resolve({
          success: true,
          editedImageUrl: 'test-url',
          originalImageUrl: 'original-url',
          processingDetails: ['Test detail']
        }), 100))
      ),
      handleAgentError: vi.fn(),
    };
    
    (AgentService.getInstance as any).mockReturnValue(mockAgentService);
    
    // Mock canvas for image conversion
    const mockCanvas = document.createElement('canvas');
    const mockContext = { drawImage: vi.fn() };
    vi.spyOn(document, 'createElement').mockReturnValue(mockCanvas);
    vi.spyOn(mockCanvas, 'getContext').mockReturnValue(mockContext as any);
    vi.spyOn(mockCanvas, 'toBlob').mockImplementation((callback) => {
      const blob = new Blob(['test'], { type: 'image/png' });
      callback?.(blob);
    });
    
    render(<AgentSidebar {...mockProps} currentImage={mockImage} />);
    
    // Wait for image conversion and enter text
    await waitFor(() => {
      const textarea = screen.getByRole('textbox');
      fireEvent.change(textarea, { target: { value: 'Test prompt' } });
    }, { timeout: 3000 });
    
    const sendButton = screen.getByLabelText('Send message');
    fireEvent.click(sendButton);
    
    // Should show processing state
    await waitFor(() => {
      expect(screen.getByText(/Preparing image/)).toBeInTheDocument();
    });
  });
});