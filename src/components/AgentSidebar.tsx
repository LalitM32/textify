import React, { useState, useRef, useEffect } from 'react';
import { History, Plus, Lightbulb, Paperclip, Send, Edit, CheckSquare, AlertCircle, Loader2, RefreshCw, Undo, LogOut, RotateCcw, Layers, Eye } from 'lucide-react';
import { SubscriptionStatus } from '@/components/ui/subscription-status';
import { AgentService } from '@/lib/agentService';
import { AgentSessionManager } from '@/lib/agentSessionManager';
import { EditMode, AgentError, AgentErrorType, ProcessingStatus, AgentSession, AgentEdit } from '@/types/agent';
import { ImageComparison } from './ImageComparison';
import { CanvasComposition } from '@/lib/canvasAnalyzer';
import { 
  showToast, 
  showSuccessToast, 
  showErrorToast,
  validatePromptWithFeedback,
  showSessionStats
} from '@/lib/errorHandler';

interface AgentSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  currentImage?: HTMLImageElement | null;
  canvasComposition?: CanvasComposition | null;
  onImageUpdate?: (imageUrl: string) => void;
  onExportImage?: (imageUrl: string, filename: string) => void;
  onExitAgentMode?: () => void;
}

interface Message {
  type: 'user' | 'ai';
  content: string;
  details?: string[];
  imageUrl?: string;
  originalImageUrl?: string;
  processingTime?: number;
  error?: string;
}

interface ProcessingState {
  status: ProcessingStatus;
  progress: number;
  message: string;
}

const modeData = {
  creative: {
    greatFor: [
      'Trying out different moods and styles',
      'Enhancing photos without a specific plan',
      'Discovering new creative possibilities'
    ]
  },
  precision: {
    greatFor: [
      'Removing specific objects or blemishes',
      'Professional retouching',
      'Applying a consistent edit across multiple photos'
    ]
  }
};

export const AgentSidebar: React.FC<AgentSidebarProps> = ({ 
  isOpen, 
  currentImage,
  canvasComposition,
  onImageUpdate,
  onExportImage,
  onExitAgentMode
}) => {
  const [selectedMode, setSelectedMode] = useState<EditMode>('creative');
  const [chatStarted, setChatStarted] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [promptEnhancerEnabled, setPromptEnhancerEnabled] = useState(true);
  const [processingState, setProcessingState] = useState<ProcessingState>({
    status: ProcessingStatus.IDLE,
    progress: 0,
    message: ''
  });
  const [error, setError] = useState<AgentError | null>(null);
  const [currentImageFile, setCurrentImageFile] = useState<File | null>(null);
  const [currentSession, setCurrentSession] = useState<AgentSession | null>(null);
  const [isInAgentMode, setIsInAgentMode] = useState(false);
  
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const agentService = useRef(AgentService.getInstance());
  const sessionManager = useRef(AgentSessionManager.getInstance());

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages]);

  // Initialize session when sidebar opens with an image
  useEffect(() => {
    if (isOpen && currentImage && !currentSession) {
      convertImageToFile(currentImage)
        .then(async (file) => {
          setCurrentImageFile(file);
          
          // Start session with image URL directly (no upload needed initially)
          try {
            const imageUrl = currentImage.src;
            const session = sessionManager.current.startSession(selectedMode, imageUrl);
            setCurrentSession(session);
            setIsInAgentMode(true);
            console.log('Agent session initialized successfully');
          } catch (error) {
            console.error('Failed to initialize session:', error);
            setError({
              type: AgentErrorType.VALIDATION_ERROR,
              message: 'Failed to initialize agent session',
              userMessage: 'Failed to initialize agent session',
              retryable: true,
              name: 'AgentError'
            } as AgentError);
          }
        })
        .catch(error => {
          console.error('Failed to convert image to file:', error);
          setError({
            type: AgentErrorType.VALIDATION_ERROR,
            message: 'Failed to prepare image for processing',
            userMessage: 'Failed to prepare image for processing',
            retryable: false,
            name: 'AgentError'
          } as AgentError);
        });
    } else if (!isOpen && currentSession) {
      // Clean up session when sidebar closes
      setCurrentSession(null);
      setIsInAgentMode(false);
    }
  }, [isOpen, currentImage, currentSession, selectedMode]);

  // Convert HTMLImageElement to File when currentImage changes
  useEffect(() => {
    if (currentImage && !currentImageFile) {
      convertImageToFile(currentImage)
        .then(setCurrentImageFile)
        .catch(error => {
          console.error('Failed to convert image to file:', error);
          setError({
            type: AgentErrorType.VALIDATION_ERROR,
            message: 'Failed to prepare image for processing',
            userMessage: 'Failed to prepare image for processing',
            retryable: false,
            name: 'AgentError'
          } as AgentError);
        });
    }
  }, [currentImage, currentImageFile]);

  // Convert HTMLImageElement to File
  const convertImageToFile = async (img: HTMLImageElement): Promise<File> => {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        reject(new Error('Could not get canvas context'));
        return;
      }

      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      
      ctx.drawImage(img, 0, 0);
      
      canvas.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], 'current-image.png', {
            type: 'image/png',
            lastModified: Date.now()
          });
          resolve(file);
        } else {
          reject(new Error('Failed to convert image to blob'));
        }
      }, 'image/png', 0.9);
    });
  };

  // Create File from URL (for iterative editing)
  const createFileFromUrl = async (url: string, filename: string): Promise<File> => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      return new File([blob], filename, {
        type: blob.type || 'image/png',
        lastModified: Date.now()
      });
    } catch (error) {
      throw new Error(`Failed to create file from URL: ${error}`);
    }
  };

  const handleSendMessage = async () => {
    const message = inputValue.trim();
    
    // Validate prompt with enhanced feedback
    const promptValidation = validatePromptWithFeedback(message);
    if (!promptValidation.valid) {
      return; // Error already shown by validation function
    }

    if (!currentSession) {
      showToast('warning', 'No Active Session', {
        description: 'Please start a new session first',
        duration: 4000
      });
      return;
    }

    if (!chatStarted) {
      setChatStarted(true);
    }

    // Clear any previous errors
    setError(null);

    const newUserMessage: Message = {
      type: 'user',
      content: message
    };

    setMessages(prev => [...prev, newUserMessage]);
    setInputValue('');

    // Auto-resize textarea
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    // Set processing state
    setProcessingState({
      status: ProcessingStatus.UPLOADING,
      progress: 10,
      message: 'Preparing image...'
    });

    // Update progress during processing
    const progressInterval = setInterval(() => {
      setProcessingState(prev => {
        if (prev.status === ProcessingStatus.UPLOADING && prev.progress < 30) {
          return { ...prev, progress: prev.progress + 5, message: 'Uploading image...' };
        } else if (prev.status === ProcessingStatus.UPLOADING && prev.progress >= 30) {
          return { status: ProcessingStatus.PROCESSING, progress: 40, message: 'AI is editing your image...' };
        } else if (prev.status === ProcessingStatus.PROCESSING && prev.progress < 90) {
          return { ...prev, progress: prev.progress + 10 };
        }
        return prev;
      });
    }, 500);

    try {
      // Get the base image URL for this iteration (latest edit or original)
      const baseImageUrl = sessionManager.current.getBaseImageUrl();
      if (!baseImageUrl) {
        throw new Error('No base image available for processing');
      }

      // Create a File object from the base image URL for processing
      let imageFile: File;
      if (sessionManager.current.hasSuccessfulEdits()) {
        // Use the latest edited image as base
        imageFile = await createFileFromUrl(baseImageUrl, 'edited-image.png');
      } else {
        // Use the original image file or create from canvas composition
        if (canvasComposition?.compositeImageUrl && canvasComposition.compositeImageUrl.startsWith('data:')) {
          // Create file from canvas composition if available
          const response = await fetch(canvasComposition.compositeImageUrl);
          const blob = await response.blob();
          imageFile = new File([blob], 'canvas-composition.png', { type: 'image/png' });
        } else if (currentImageFile) {
          imageFile = currentImageFile;
        } else {
          // Fallback: convert current image to file
          imageFile = await convertImageToFile(currentImage!);
        }
      }

      // Enhance prompt with canvas composition context
      let enhancedPrompt = message;
      if (canvasComposition && !sessionManager.current.hasSuccessfulEdits()) {
        // Only add composition context for the first edit in a session
        const compositionDescription = `Current composition: ${canvasComposition.layers.map(l => l.description).join(', ')}. `;
        enhancedPrompt = compositionDescription + message;
      }

      // Process image with AI
      const response = await agentService.current.processImageWithPrompt(
        imageFile,
        enhancedPrompt,
        selectedMode
      );

      setProcessingState({
        status: ProcessingStatus.COMPLETED,
        progress: 100,
        message: 'Processing complete!'
      });

      // Add edit to session
      const edit = sessionManager.current.addEdit({
        prompt: message,
        mode: selectedMode,
        originalImageUrl: baseImageUrl,
        editedImageUrl: response.editedImageUrl,
        processingDetails: response.processingDetails,
        processingTime: response.processingTime,
        success: response.success,
        error: response.error
      });

      if (response.success && response.editedImageUrl && edit) {
        const aiResponse: Message = {
          type: 'ai',
          content: selectedMode === 'creative' 
            ? "Perfect! I've enhanced your image with creative adjustments. Here's what I did:"
            : "Task complete. I've made the precise edits you requested. Here's the summary:",
          details: response.processingDetails || [
            "Applied AI-powered image modifications",
            "Enhanced image quality and composition",
            "Processed with advanced algorithms"
          ],
          imageUrl: response.editedImageUrl,
          originalImageUrl: baseImageUrl,
          processingTime: response.processingTime
        };

        setMessages(prev => [...prev, aiResponse]);

        // Show success toast with iteration info
        const stats = sessionManager.current.getSessionStats();
        showSuccessToast(
          'Image processed successfully!',
          `Edit ${stats.successfulEdits} completed in ${response.processingTime ? Math.round(response.processingTime / 1000) : 'a few'} seconds`
        );

        // Update the main editor with the new image if callback provided
        if (onImageUpdate && response.editedImageUrl) {
          onImageUpdate(response.editedImageUrl);
        }

        // Update current session state
        setCurrentSession(sessionManager.current.getCurrentSession());
      } else {
        throw new Error(response.error || 'Processing failed');
      }
    } catch (error) {
      console.error('Agent processing error:', error);
      
      const agentError = error as AgentError;
      setError(agentError);

      setProcessingState({
        status: ProcessingStatus.FAILED,
        progress: 0,
        message: 'Processing failed'
      });

      // Add failed edit to session
      const baseImageUrl = sessionManager.current.getBaseImageUrl();
      if (baseImageUrl) {
        sessionManager.current.addEdit({
          prompt: message,
          mode: selectedMode,
          originalImageUrl: baseImageUrl,
          processingDetails: [],
          success: false,
          error: agentError.userMessage || agentError.message
        });
        setCurrentSession(sessionManager.current.getCurrentSession());
      }

      const errorMessage: Message = {
        type: 'ai',
        content: "I encountered an issue processing your image.",
        error: agentError.userMessage || agentError.message,
        details: agentError.retryable ? [
          "This appears to be a temporary issue",
          "You can try again with the same or different prompt",
          "Consider using a different image if the problem persists"
        ] : [
          "Please check your image and prompt",
          "Make sure the image is in a supported format",
          "Try with a clearer or more specific instruction"
        ]
      };

      setMessages(prev => [...prev, errorMessage]);

      // Handle error with enhanced error handling (includes retry option)
      showErrorToast(agentError, () => {
        // Retry the same message
        setInputValue(message);
        handleSendMessage();
      });
    } finally {
      // Clear progress interval
      clearInterval(progressInterval);
      
      // Reset processing state after a delay
      setTimeout(() => {
        setProcessingState({
          status: ProcessingStatus.IDLE,
          progress: 0,
          message: ''
        });
      }, 2000);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value);
    // Auto-resize textarea
    e.target.style.height = 'auto';
    e.target.style.height = e.target.scrollHeight + 'px';
  };

  const startNewChat = () => {
    // End current session and start a new one
    if (currentSession) {
      sessionManager.current.endSession();
    }
    
    // Reset UI state
    setChatStarted(false);
    setMessages([]);
    setInputValue('');
    setError(null);
    setProcessingState({
      status: ProcessingStatus.IDLE,
      progress: 0,
      message: ''
    });

    // Start new session if we have an image
    if (currentImage) {
      convertImageToFile(currentImage)
        .then(async (file) => {
          setCurrentImageFile(file);
          try {
            const imageUrl = await agentService.current.uploadImageToStorage(file);
            const session = sessionManager.current.startSession(selectedMode, imageUrl);
            setCurrentSession(session);
          } catch (error) {
            console.error('Failed to start new session:', error);
          }
        })
        .catch(console.error);
    }
  };

  const handleUndoLastEdit = () => {
    if (!sessionManager.current.canUndo()) {
      showToast('info', 'No edits to undo', {
        description: 'You haven\'t made any edits yet in this session',
        duration: 3000
      });
      return;
    }

    const undoneEdit = sessionManager.current.undoLastEdit();
    if (undoneEdit) {
      // Get the previous image URL (either previous edit or original)
      const previousImageUrl = sessionManager.current.getBaseImageUrl();
      
      if (previousImageUrl && onImageUpdate) {
        onImageUpdate(previousImageUrl);
      }

      // Update session state
      setCurrentSession(sessionManager.current.getCurrentSession());

      // Remove the last AI message from chat
      setMessages(prev => {
        const newMessages = [...prev];
        // Find and remove the last AI message
        for (let i = newMessages.length - 1; i >= 0; i--) {
          if (newMessages[i].type === 'ai') {
            newMessages.splice(i, 1);
            break;
          }
        }
        return newMessages;
      });

      showSuccessToast(
        'Edit undone',
        'Reverted to previous version'
      );
    }
  };

  const handleExitAgentMode = () => {
    // End current session
    if (currentSession) {
      const endedSession = sessionManager.current.endSession();
      const stats = sessionManager.current.getSessionStats();
      
      // Show session summary
      showSessionStats({
        edits: stats.successfulEdits,
        successRate: stats.totalEdits > 0 ? stats.successfulEdits / stats.totalEdits : 0,
        totalTime: Date.now() - currentSession.startTime.getTime()
      });
    }

    // Reset all state
    setCurrentSession(null);
    setIsInAgentMode(false);
    setChatStarted(false);
    setMessages([]);
    setInputValue('');
    setError(null);
    setProcessingState({
      status: ProcessingStatus.IDLE,
      progress: 0,
      message: ''
    });

    // Call parent callback if provided
    if (onExitAgentMode) {
      onExitAgentMode();
    }
  };

  const showHistory = () => {
    showToast('info', "History feature coming soon!", {
      description: "We're working on adding chat history functionality.",
      duration: 4000
    });
  };

  const showPromptTips = () => {
    const tips = selectedMode === 'creative' 
      ? [
          "Make this sunset more dramatic",
          "Add a vintage film look to this photo",
          "Create a moody, cinematic atmosphere",
          "Enhance the colors to be more vibrant"
        ]
      : [
          "Remove the person in the background",
          "Fix the lighting on the subject's face",
          "Correct the color balance",
          "Remove the unwanted object on the left"
        ];

    showToast('info', `${selectedMode === 'creative' ? 'Creative' : 'Precision'} Mode Tips`, {
      description: tips.join('\n• '),
      duration: 8000
    });
  };

  const retryLastMessage = async () => {
    const lastUserMessage = messages.slice().reverse().find((msg: Message) => msg.type === 'user');
    if (lastUserMessage && currentImageFile) {
      setInputValue(lastUserMessage.content);
      await handleSendMessage();
    }
  };

  const clearError = () => {
    setError(null);
  };

  const handleKeepChanges = (editedImageUrl: string) => {
    if (onImageUpdate) {
      onImageUpdate(editedImageUrl);
    }
    
    showSuccessToast(
      'Changes kept',
      'Ready for the next edit'
    );
  };

  const handleDiscardChanges = () => {
    // Just show a toast - the original image is already in the editor
    showToast('info', 'Changes discarded', {
      description: 'Returned to previous version',
      duration: 3000
    });
  };

  const handleExportImage = (imageUrl: string, filename: string) => {
    if (onExportImage) {
      onExportImage(imageUrl, filename);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed right-0 top-0 h-full w-[480px] min-w-[280px] max-w-[480px] xl:w-[480px] lg:w-[400px] md:w-[350px] sm:w-full bg-[#1F2121] border-l border-[#2A2D2D] flex flex-col z-50">
      {/* Top Bar */}
      <div className="bg-[#191B1B] border-b border-[#2A2D2D] p-4 flex items-center justify-between gap-2 flex-shrink-0">
        <div className="flex items-center gap-2">
          <button 
            onClick={showHistory}
            className="flex items-center gap-2 px-3 py-2 text-[#B4BCD0] hover:bg-[#2A2D2D] hover:text-white rounded-lg transition-all text-sm font-medium"
          >
            <History size={16} />
            History
          </button>
          <button 
            onClick={startNewChat}
            className="flex items-center gap-2 px-3 py-2 text-[#B4BCD0] hover:bg-[#2A2D2D] hover:text-white rounded-lg transition-all text-sm font-medium"
          >
            <Plus size={16} />
            New Chat
          </button>
        </div>
        
        {/* Session Controls */}
        {isInAgentMode && currentSession && (
          <div className="flex items-center gap-2">
            <button 
              onClick={handleUndoLastEdit}
              disabled={!sessionManager.current.canUndo()}
              className="flex items-center gap-1 px-2 py-1.5 text-[#B4BCD0] hover:bg-[#2A2D2D] hover:text-white rounded-lg transition-all text-xs font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              title="Undo last edit"
            >
              <Undo size={14} />
              Undo
            </button>
            <button 
              onClick={handleExitAgentMode}
              className="flex items-center gap-1 px-2 py-1.5 text-[#B4BCD0] hover:bg-[#2A2D2D] hover:text-red-400 rounded-lg transition-all text-xs font-medium"
              title="Exit agent mode"
            >
              <LogOut size={14} />
              Exit
            </button>
          </div>
        )}
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto flex flex-col">
        {!chatStarted ? (
          <div className="p-6">
            {/* Header */}
            <div className="text-center mb-7">
              <div className="w-11 h-11 mx-auto mb-4 bg-gradient-to-br from-[#20B2AA] to-[#48CAE4] rounded-xl flex items-center justify-center shadow-lg shadow-[#20B2AA]/20">
                <Edit size={24} className="text-white" />
              </div>
              <h1 className="text-[22px] font-medium text-white mb-1.5 tracking-tight">Let's Create</h1>
              <p className="text-sm text-[#B4BCD0]">Describe your vision, and let's bring it to life.</p>
            </div>

            {/* Mode Selection */}
            <div className="grid grid-cols-2 gap-3 mb-7">
              <div 
                onClick={() => setSelectedMode('creative')}
                className={`p-4 rounded-xl cursor-pointer transition-all border ${
                  selectedMode === 'creative' 
                    ? 'bg-[#20B2AA]/8 border-[#20B2AA]' 
                    : 'bg-[#242626] border-[#2A2D2D] hover:bg-[#2A2D2D] hover:border-[#20B2AA]'
                }`}
              >
                <div className={`flex items-center gap-2 text-sm font-medium mb-2 ${
                  selectedMode === 'creative' ? 'text-[#20B2AA]' : 'text-white'
                }`}>
                  <Edit size={16} />
                  Creative Flow
                </div>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">
                  Chat about ideas, then let's create. Experiment with styles and effects.
                </p>
              </div>

              <div 
                onClick={() => setSelectedMode('precision')}
                className={`p-4 rounded-xl cursor-pointer transition-all border ${
                  selectedMode === 'precision' 
                    ? 'bg-[#20B2AA]/8 border-[#20B2AA]' 
                    : 'bg-[#242626] border-[#2A2D2D] hover:bg-[#2A2D2D] hover:border-[#20B2AA]'
                }`}
              >
                <div className={`flex items-center gap-2 text-sm font-medium mb-2 ${
                  selectedMode === 'precision' ? 'text-[#20B2AA]' : 'text-white'
                }`}>
                  <CheckSquare size={16} />
                  Precision Edit
                </div>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">
                  Give specific instructions for a targeted result. Perfect for detailed retouching.
                </p>
              </div>
            </div>

            {/* Great For Section */}
            <div className="mb-7">
              <h3 className="text-sm font-medium text-white mb-3">Great for:</h3>
              <ul className="space-y-2">
                {modeData[selectedMode].greatFor.map((item, index) => (
                  <li key={index} className="text-sm text-[#B4BCD0] pl-4 relative">
                    <span className="absolute left-0 text-[#20B2AA] font-bold">•</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {/* Canvas Composition Analysis */}
            {canvasComposition && (
              <div className="mb-6 p-4 bg-[#242626] border border-[#2A2D2D] rounded-xl">
                <div className="flex items-center gap-2 mb-3">
                  <Layers size={16} className="text-[#20B2AA]" />
                  <span className="text-sm font-medium text-white">Current Composition</span>
                </div>
                
                {/* Canvas Preview */}
                {canvasComposition.compositeImageUrl && (
                  <div className="mb-3 rounded-lg overflow-hidden border border-[#2A2D2D]">
                    <img 
                      src={canvasComposition.compositeImageUrl} 
                      alt="Current composition"
                      className="w-full h-auto max-h-32 object-contain bg-[#1A1C1C]"
                    />
                  </div>
                )}

                {/* Composition Details */}
                <div className="text-xs text-[#B4BCD0] space-y-1 mb-3">
                  <div>Size: <span className="text-[#20B2AA]">{canvasComposition.dimensions.width}×{canvasComposition.dimensions.height}</span></div>
                  <div>Layers: <span className="text-[#20B2AA]">{canvasComposition.layers.length}</span></div>
                  
                  {/* Layer breakdown */}
                  <div className="flex flex-wrap gap-1 mt-2">
                    {canvasComposition.hasBackground && (
                      <span className="px-2 py-1 bg-[#20B2AA]/20 text-[#20B2AA] rounded text-xs">Image</span>
                    )}
                    {canvasComposition.hasText && (
                      <span className="px-2 py-1 bg-blue-500/20 text-blue-400 rounded text-xs">Text</span>
                    )}
                    {canvasComposition.hasSubject && (
                      <span className="px-2 py-1 bg-green-500/20 text-green-400 rounded text-xs">Subject</span>
                    )}
                    {canvasComposition.hasEffects && (
                      <span className="px-2 py-1 bg-purple-500/20 text-purple-400 rounded text-xs">Effects</span>
                    )}
                  </div>
                </div>

                {/* AI Suggestions */}
                {canvasComposition.suggestions.length > 0 && (
                  <div>
                    <div className="flex items-center gap-1 mb-2">
                      <Lightbulb size={12} className="text-yellow-400" />
                      <span className="text-xs font-medium text-white">AI Suggestions</span>
                    </div>
                    <div className="space-y-1">
                      {canvasComposition.suggestions.slice(0, 4).map((suggestion, index) => (
                        <button
                          key={index}
                          onClick={() => setInputValue(suggestion)}
                          className="block w-full text-left text-xs text-[#9CA3AF] hover:text-[#20B2AA] hover:bg-[#20B2AA]/10 p-2 rounded transition-all"
                        >
                          • {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Session Info */}
            {currentSession && (
              <div className="mb-6 p-4 bg-[#242626] border border-[#2A2D2D] rounded-xl">
                <div className="flex items-center gap-2 mb-2">
                  <Edit size={16} className="text-[#20B2AA]" />
                  <span className="text-sm font-medium text-white">Active Session</span>
                </div>
                <div className="text-xs text-[#B4BCD0] space-y-1">
                  <div>Mode: <span className="text-[#20B2AA] capitalize">{currentSession.mode}</span></div>
                  <div>Edits: <span className="text-[#20B2AA]">{sessionManager.current.getSessionStats().successfulEdits}</span></div>
                  {sessionManager.current.hasSuccessfulEdits() && (
                    <div className="text-[#9CA3AF] text-xs mt-2">
                      ✓ Using latest edit as base for next iteration
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Subscription Status */}
            <div className="mb-6">
              <SubscriptionStatus 
                className="bg-[#242626] border-[#2A2D2D] text-white"
                showDetails={false}
                compact={true}
              />
            </div>
          </div>
        ) : (
          <div ref={chatContainerRef} className="flex-1 p-6 flex flex-col gap-5">
            {messages.map((message, index) => (
              <div key={index} className={`max-w-[90%] text-sm leading-relaxed ${
                message.type === 'user' 
                  ? 'self-end bg-[#20B2AA] text-white rounded-[18px_18px_4px_18px] px-4 py-3'
                  : 'self-start bg-[#2A2D2D] text-white rounded-[4px_18px_18px_18px] px-4 py-3 w-full'
              }`}>
                <p>{message.content}</p>
                
                {/* Error display */}
                {message.error && (
                  <div className="mt-3 pt-3 border-t border-red-500/20 bg-red-500/10 rounded-lg p-3">
                    <div className="flex items-center gap-2 text-red-400 text-sm">
                      <AlertCircle size={16} />
                      <span className="font-medium">Error</span>
                    </div>
                    <p className="text-red-300 text-sm mt-1">{message.error}</p>
                  </div>
                )}

                {/* Processing details */}
                {message.details && (
                  <ul className="mt-3 pt-3 border-t border-[#444949] space-y-2">
                    {message.details.map((detail, detailIndex) => (
                      <li key={detailIndex} className="text-[#B4BCD0] text-sm flex items-center">
                        <span className="text-[#20B2AA] font-bold mr-2.5 text-sm">✓</span>
                        {detail}
                      </li>
                    ))}
                  </ul>
                )}

                {/* Image comparison for AI responses */}
                {message.type === 'ai' && message.imageUrl && message.originalImageUrl && (
                  <div className="mt-4 pt-4 border-t border-[#444949]">
                    <ImageComparison
                      originalImageUrl={message.originalImageUrl}
                      editedImageUrl={message.imageUrl}
                      prompt={message.content}
                      processingTime={message.processingTime}
                      onKeepChanges={handleKeepChanges}
                      onDiscardChanges={handleDiscardChanges}
                      onExportImage={handleExportImage}
                    />
                  </div>
                )}

                {/* Processing time */}
                {message.processingTime && (
                  <div className="mt-2 text-xs text-[#9CA3AF]">
                    Processed in {Math.round(message.processingTime / 1000)}s
                  </div>
                )}
              </div>
            ))}

            {/* Processing indicator */}
            {processingState.status !== ProcessingStatus.IDLE && (
              <div className="self-start bg-[#2A2D2D] text-white rounded-[4px_18px_18px_18px] px-4 py-3 w-full">
                <div className="flex items-center gap-3">
                  <Loader2 size={16} className="animate-spin text-[#20B2AA]" />
                  <div className="flex-1">
                    <p className="text-sm">{processingState.message}</p>
                    {processingState.progress > 0 && (
                      <div className="mt-2 bg-[#444949] rounded-full h-2">
                        <div 
                          className="bg-[#20B2AA] h-2 rounded-full transition-all duration-300"
                          style={{ width: `${processingState.progress}%` }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Section */}
      <div className="p-5 border-t border-[#2A2D2D] flex-shrink-0">
        {/* Error display */}
        {error && (
          <div className="mb-4 bg-red-500/10 border border-red-500/20 rounded-lg p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle size={16} className="text-red-400" />
                <span className="text-red-400 text-sm font-medium">Error</span>
              </div>
              <button
                onClick={clearError}
                className="text-red-400 hover:text-red-300 transition-colors"
              >
                ×
              </button>
            </div>
            <p className="text-red-300 text-sm mt-1">{error.userMessage}</p>
            {error.retryable && (
              <button
                onClick={retryLastMessage}
                className="mt-2 flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors"
              >
                <RefreshCw size={12} />
                Retry
              </button>
            )}
          </div>
        )}

        {/* Session status */}
        {!currentSession && (
          <div className="mb-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3">
            <div className="flex items-center gap-2">
              <AlertCircle size={16} className="text-yellow-400" />
              <span className="text-yellow-400 text-sm">No active session</span>
            </div>
            <p className="text-yellow-300 text-xs mt-1">Upload an image to start using agent mode</p>
          </div>
        )}

        {/* Iterative editing info */}
        {currentSession && sessionManager.current.hasSuccessfulEdits() && (
          <div className="mb-4 bg-blue-500/10 border border-blue-500/20 rounded-lg p-3">
            <div className="flex items-center gap-2">
              <Edit size={16} className="text-blue-400" />
              <span className="text-blue-400 text-sm">Iterative editing active</span>
            </div>
            <p className="text-blue-300 text-xs mt-1">Your next edit will build on the current version</p>
          </div>
        )}

        <div className="relative mb-4">
          <textarea
            ref={textareaRef}
            value={inputValue}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder={
              currentSession 
                ? sessionManager.current.hasSuccessfulEdits()
                  ? "Continue editing... e.g., Now make it more vibrant"
                  : "e.g., Make this sunset photo more dramatic"
                : "Upload an image first..."
            }
            disabled={processingState.status !== ProcessingStatus.IDLE || !currentSession}
            className="w-full bg-[#242626] border border-[#2A2D2D] rounded-xl px-4 py-3.5 pr-20 text-sm text-white placeholder-[#9CA3AF] resize-none outline-none transition-all focus:border-[#20B2AA] focus:bg-[#2A2D2D] focus:shadow-[0_0_0_3px_rgba(32,178,170,0.1)] disabled:opacity-50 disabled:cursor-not-allowed"
            rows={1}
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            <button 
              className="p-1.5 text-[#B4BCD0] hover:bg-[#2A2D2D] hover:text-[#20B2AA] rounded-md transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={processingState.status !== ProcessingStatus.IDLE}
              title="Attach file (coming soon)"
            >
              <Paperclip size={16} />
            </button>
            <button 
              onClick={handleSendMessage}
              disabled={processingState.status !== ProcessingStatus.IDLE || !currentSession || !inputValue.trim()}
              className="p-2 bg-[#20B2AA] text-white rounded-lg hover:bg-[#48CAE4] hover:scale-105 transition-all shadow-lg shadow-[#20B2AA]/30 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:bg-[#20B2AA]"
              aria-label="Send message"
            >
              {processingState.status === ProcessingStatus.IDLE ? (
                <Send size={16} />
              ) : (
                <Loader2 size={16} className="animate-spin" />
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <button 
              onClick={showPromptTips}
              className="flex items-center gap-2 px-3 py-2 text-[#B4BCD0] hover:bg-[#2A2D2D] hover:text-white rounded-lg transition-all"
            >
              <Lightbulb size={16} />
              Tips
            </button>
            
            {/* Session controls in bottom bar */}
            {isInAgentMode && currentSession && (
              <>
                <button 
                  onClick={handleUndoLastEdit}
                  disabled={!sessionManager.current.canUndo()}
                  className="flex items-center gap-1 px-2 py-1.5 text-[#B4BCD0] hover:bg-[#2A2D2D] hover:text-white rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Undo last edit"
                >
                  <RotateCcw size={14} />
                  Undo
                </button>
                <button 
                  onClick={handleExitAgentMode}
                  className="flex items-center gap-1 px-2 py-1.5 text-[#B4BCD0] hover:bg-[#2A2D2D] hover:text-red-400 rounded-lg transition-all"
                  title="Exit agent mode"
                >
                  <LogOut size={14} />
                  Exit
                </button>
              </>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            <span className="text-[#B4BCD0]">Creative Boost</span>
            <button
              onClick={() => setPromptEnhancerEnabled(!promptEnhancerEnabled)}
              className={`relative w-9 h-5 rounded-full transition-all ${
                promptEnhancerEnabled ? 'bg-[#20B2AA]' : 'bg-[#2A2D2D]'
              }`}
            >
              <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all ${
                promptEnhancerEnabled ? 'right-0.5' : 'left-0.5'
              }`} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );};
