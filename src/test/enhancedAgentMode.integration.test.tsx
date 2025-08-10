import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AgentSidebar } from '@/components/AgentSidebar';
import { CanvasAnalyzer } from '@/lib/canvasAnalyzer';
import { AgentSessionManager } from '@/lib/agentSessionManager';

// Mock dependencies
vi.mock('@/lib/agentService', () => ({
  AgentService: {
    getInstance: () => ({
      processImageWithPrompt: vi.fn().mockResolvedValue({
        success: true,
        editedImageUrl: 'edited-image-url',
        processingDetails: ['Applied AI enhancement'],
        processingTime: 2000
      }),
      uploadImageToStorage: vi.fn().mockResolvedValue('uploaded-image-url'),
      handleAgentError: vi.fn()
    })
  }
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn()
  }
}));

// Mock canvas composition
const createMockComposition = () => ({
  dimensions: { width: 800, height: 600 },
  layers: [
    {
      type: 'image' as const,
      id: 'main-image',
      description: 'Main image with extracted subject (background removed)',
      properties: {
        width: 800,
        height: 600,
        hasTransparency: true
      }
    },
    {
      type: 'text' as const,
      id: 'main-text',
      description: 'Text layer: "Hello World"',
      properties: {
        content: 'Hello World',
        fontSize: 24,
        fontFamily: 'Arial',
        color: '#FF0000',
        opacity: 80
      }
    },
    {
      type: 'effect' as const,
      id: 'background-removal',
      description: 'Background removal effect applied',
      properties: {
        maskApplied: true,
        subjectExtracted: true
      }
    }
  ],
  hasSubject: true,
  hasBackground: true,
  hasText: true,
  hasEffects: true,
  compositeImageUrl: 'data:image/png;base64,mock-composite-data',
  suggestions: [
    'Change the background to a different scene',
    'Adjust text positioning and size',
    'Enhance colors and lighting',
    'Add artistic filters or effects'
  ]
});

describe('Enhanced Agent Mode Integration', () => {
  let sessionManager: AgentSessionManager;
  let mockComposition: any;

  beforeEach(() => {
    sessionManager = AgentSessionManager.getInstance();
    sessionManager.reset();
    mockComposition = createMockComposition();
    vi.clearAllMocks();
  });

  const mockProps = {
    isOpen: true,
    onClose: vi.fn(),
    currentImage: {
      naturalWidth: 800,
      naturalHeight: 600,
      src: 'test-image.jpg'
    } as HTMLImageElement,
    canvasComposition: mockComposition,
    onImageUpdate: vi.fn(),
    onExportImage: vi.fn(),
    onExitAgentMode: vi.fn()
  };

  it('should display canvas composition analysis when provided', async () => {
    render(<AgentSidebar {...mockProps} />);

    // Wait for component to render and check for composition section
    await waitFor(() => {
      expect(screen.getByText('Current Composition')).toBeInTheDocument();
    });
    
    expect(screen.getByText('800×600')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument(); // Layer count

    // Check for layer tags
    expect(screen.getByText('Image')).toBeInTheDocument();
    expect(screen.getByText('Text')).toBeInTheDocument();
    expect(screen.getByText('Subject')).toBeInTheDocument();
    expect(screen.getByText('Effects')).toBeInTheDocument();

    // Check for AI suggestions
    expect(screen.getByText('AI Suggestions')).toBeInTheDocument();
    expect(screen.getByText('• Change the background to a different scene')).toBeInTheDocument();
  });

  it('should allow clicking on AI suggestions to populate input', async () => {
    render(<AgentSidebar {...mockProps} />);

    // Find and click on a suggestion
    const suggestion = screen.getByText('• Change the background to a different scene');
    fireEvent.click(suggestion);

    // Check if the input is populated (we need to find the textarea)
    await waitFor(() => {
      const textarea = screen.getByRole('textbox');
      expect(textarea).toHaveValue('Change the background to a different scene');
    });
  });

  it('should display composition preview image', () => {
    render(<AgentSidebar {...mockProps} />);

    const previewImage = screen.getByAltText('Current composition');
    expect(previewImage).toBeInTheDocument();
    expect(previewImage).toHaveAttribute('src', 'data:image/png;base64,mock-composite-data');
  });

  it('should work without canvas composition', () => {
    const propsWithoutComposition = {
      ...mockProps,
      canvasComposition: null
    };

    render(<AgentSidebar {...propsWithoutComposition} />);

    // Should not show composition section
    expect(screen.queryByText('Current Composition')).not.toBeInTheDocument();
    
    // Should still show the main interface
    expect(screen.getByText("Let's Create")).toBeInTheDocument();
  });

  it('should handle empty composition gracefully', () => {
    const emptyComposition = {
      dimensions: { width: 0, height: 0 },
      layers: [],
      hasSubject: false,
      hasBackground: false,
      hasText: false,
      hasEffects: false,
      compositeImageUrl: '',
      suggestions: ['Add an image to get started']
    };

    const propsWithEmptyComposition = {
      ...mockProps,
      canvasComposition: emptyComposition
    };

    render(<AgentSidebar {...propsWithEmptyComposition} />);

    expect(screen.getByText('Current Composition')).toBeInTheDocument();
    expect(screen.getByText('0×0')).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument(); // Layer count
    expect(screen.getByText('• Add an image to get started')).toBeInTheDocument();
  });

  it('should show different layer types correctly', () => {
    const compositionWithDifferentLayers = {
      ...mockComposition,
      hasSubject: false,
      hasText: false,
      hasEffects: false,
      hasBackground: true
    };

    const propsWithDifferentLayers = {
      ...mockProps,
      canvasComposition: compositionWithDifferentLayers
    };

    render(<AgentSidebar {...propsWithDifferentLayers} />);

    // Should only show Image tag
    expect(screen.getByText('Image')).toBeInTheDocument();
    expect(screen.queryByText('Text')).not.toBeInTheDocument();
    expect(screen.queryByText('Subject')).not.toBeInTheDocument();
    expect(screen.queryByText('Effects')).not.toBeInTheDocument();
  });

  it('should limit displayed suggestions', () => {
    const compositionWithManySuggestions = {
      ...mockComposition,
      suggestions: [
        'Suggestion 1',
        'Suggestion 2', 
        'Suggestion 3',
        'Suggestion 4',
        'Suggestion 5',
        'Suggestion 6',
        'Suggestion 7',
        'Suggestion 8'
      ]
    };

    const propsWithManySuggestions = {
      ...mockProps,
      canvasComposition: compositionWithManySuggestions
    };

    render(<AgentSidebar {...propsWithManySuggestions} />);

    // Should show only first 4 suggestions (as per the slice(0, 4) in the component)
    expect(screen.getByText('• Suggestion 1')).toBeInTheDocument();
    expect(screen.getByText('• Suggestion 2')).toBeInTheDocument();
    expect(screen.getByText('• Suggestion 3')).toBeInTheDocument();
    expect(screen.getByText('• Suggestion 4')).toBeInTheDocument();
    expect(screen.queryByText('• Suggestion 5')).not.toBeInTheDocument();
  });

  it('should integrate composition context with AI processing', async () => {
    // Mock the AgentService to capture the enhanced prompt
    const mockProcessImageWithPrompt = vi.fn().mockResolvedValue({
      success: true,
      editedImageUrl: 'edited-image-url',
      processingDetails: ['Applied AI enhancement'],
      processingTime: 2000
    });

    vi.doMock('@/lib/agentService', () => ({
      AgentService: {
        getInstance: () => ({
          processImageWithPrompt: mockProcessImageWithPrompt,
          uploadImageToStorage: vi.fn().mockResolvedValue('uploaded-image-url'),
          handleAgentError: vi.fn()
        })
      }
    }));

    render(<AgentSidebar {...mockProps} />);

    // Enter a prompt and send
    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: 'Make it more dramatic' } });
    
    const sendButton = screen.getByLabelText('Send message');
    fireEvent.click(sendButton);

    // Wait for processing
    await waitFor(() => {
      expect(mockProcessImageWithPrompt).toHaveBeenCalled();
    });

    // Verify that the prompt was enhanced with composition context
    const callArgs = mockProcessImageWithPrompt.mock.calls[0];
    const enhancedPrompt = callArgs[1];
    expect(enhancedPrompt).toContain('Current composition:');
    expect(enhancedPrompt).toContain('Make it more dramatic');
  });
});