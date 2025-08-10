import { describe, it, expect, beforeEach } from 'vitest';
import { AgentSessionManager } from '@/lib/agentSessionManager';

describe('AgentSidebar Session Integration', () => {
  let sessionManager: AgentSessionManager;

  beforeEach(() => {
    sessionManager = AgentSessionManager.getInstance();
    sessionManager.reset();
  });

  it('should support iterative editing workflow', () => {
    // Start a session
    const session = sessionManager.startSession('creative', 'original-image-url');
    expect(session).toBeDefined();
    expect(sessionManager.getBaseImageUrl()).toBe('original-image-url');

    // First edit
    const edit1 = sessionManager.addEdit({
      prompt: 'Make it more dramatic',
      mode: 'creative',
      originalImageUrl: 'original-image-url',
      editedImageUrl: 'edited-image-1-url',
      success: true,
      processingTime: 1000
    });

    expect(edit1).toBeDefined();
    expect(sessionManager.getBaseImageUrl()).toBe('edited-image-1-url');
    expect(sessionManager.hasSuccessfulEdits()).toBe(true);

    // Second edit (iterative)
    const edit2 = sessionManager.addEdit({
      prompt: 'Now add vintage filter',
      mode: 'creative',
      originalImageUrl: 'edited-image-1-url', // Uses previous edit as base
      editedImageUrl: 'edited-image-2-url',
      success: true,
      processingTime: 1200
    });

    expect(edit2).toBeDefined();
    expect(sessionManager.getBaseImageUrl()).toBe('edited-image-2-url');
    
    const stats = sessionManager.getSessionStats();
    expect(stats.totalEdits).toBe(2);
    expect(stats.successfulEdits).toBe(2);
    expect(stats.totalProcessingTime).toBe(2200);
  });

  it('should support undo functionality in iterative editing', () => {
    // Start session and add multiple edits
    sessionManager.startSession('precision', 'original-image-url');
    
    sessionManager.addEdit({
      prompt: 'Remove background',
      mode: 'precision',
      originalImageUrl: 'original-image-url',
      editedImageUrl: 'edited-1-url',
      success: true
    });

    sessionManager.addEdit({
      prompt: 'Adjust lighting',
      mode: 'precision',
      originalImageUrl: 'edited-1-url',
      editedImageUrl: 'edited-2-url',
      success: true
    });

    expect(sessionManager.getBaseImageUrl()).toBe('edited-2-url');
    expect(sessionManager.canUndo()).toBe(true);

    // Undo last edit
    const undoneEdit = sessionManager.undoLastEdit();
    expect(undoneEdit?.prompt).toBe('Adjust lighting');
    expect(sessionManager.getBaseImageUrl()).toBe('edited-1-url');

    // Undo another edit
    sessionManager.undoLastEdit();
    expect(sessionManager.getBaseImageUrl()).toBe('original-image-url');
    expect(sessionManager.canUndo()).toBe(false);
  });

  it('should handle failed edits in iterative workflow', () => {
    sessionManager.startSession('creative', 'original-image-url');
    
    // Successful edit
    sessionManager.addEdit({
      prompt: 'Make it brighter',
      mode: 'creative',
      originalImageUrl: 'original-image-url',
      editedImageUrl: 'edited-1-url',
      success: true
    });

    expect(sessionManager.getBaseImageUrl()).toBe('edited-1-url');

    // Failed edit
    sessionManager.addEdit({
      prompt: 'Invalid operation',
      mode: 'creative',
      originalImageUrl: 'edited-1-url',
      success: false,
      error: 'Processing failed'
    });

    // Base image should still be the last successful edit
    expect(sessionManager.getBaseImageUrl()).toBe('edited-1-url');
    expect(sessionManager.hasSuccessfulEdits()).toBe(true);

    const stats = sessionManager.getSessionStats();
    expect(stats.totalEdits).toBe(2);
    expect(stats.successfulEdits).toBe(1);
    expect(stats.failedEdits).toBe(1);
  });

  it('should maintain session state across mode changes', () => {
    const session = sessionManager.startSession('creative', 'original-image-url');
    
    // Add edit in creative mode
    sessionManager.addEdit({
      prompt: 'Artistic enhancement',
      mode: 'creative',
      originalImageUrl: 'original-image-url',
      editedImageUrl: 'edited-1-url',
      success: true
    });

    // Add edit in precision mode (mode can change during session)
    sessionManager.addEdit({
      prompt: 'Remove specific object',
      mode: 'precision',
      originalImageUrl: 'edited-1-url',
      editedImageUrl: 'edited-2-url',
      success: true
    });

    expect(session.editHistory).toHaveLength(2);
    expect(session.editHistory[0].mode).toBe('creative');
    expect(session.editHistory[1].mode).toBe('precision');
    expect(sessionManager.getBaseImageUrl()).toBe('edited-2-url');
  });

  it('should properly end session and save to history', () => {
    const session = sessionManager.startSession('creative', 'original-image-url');
    
    sessionManager.addEdit({
      prompt: 'Test edit',
      mode: 'creative',
      originalImageUrl: 'original-image-url',
      editedImageUrl: 'edited-url',
      success: true
    });

    const endedSession = sessionManager.endSession();
    expect(endedSession).toEqual(session);
    expect(sessionManager.getCurrentSession()).toBeNull();
    
    const history = sessionManager.getSessionHistory();
    expect(history).toHaveLength(1);
    expect(history[0].editHistory).toHaveLength(1);
  });
});