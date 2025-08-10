import { describe, it, expect, beforeEach } from 'vitest';
import { AgentSessionManager } from '@/lib/agentSessionManager';

describe('Iterative Editing Integration', () => {
  let sessionManager: AgentSessionManager;

  beforeEach(() => {
    sessionManager = AgentSessionManager.getInstance();
    sessionManager.reset();
  });

  it('should support complete iterative editing workflow', () => {
    // Requirement 6.1: Start session and verify initial state
    const session = sessionManager.startSession('creative', 'original-image-url');
    expect(session).toBeDefined();
    expect(sessionManager.getBaseImageUrl()).toBe('original-image-url');
    expect(sessionManager.hasSuccessfulEdits()).toBe(false);
    expect(sessionManager.canUndo()).toBe(false);

    // Requirement 6.2: First edit - system should use original as base
    const edit1 = sessionManager.addEdit({
      prompt: 'Make it more dramatic',
      mode: 'creative',
      originalImageUrl: 'original-image-url',
      editedImageUrl: 'edited-1-url',
      success: true,
      processingTime: 1000
    });

    expect(edit1).toBeDefined();
    expect(sessionManager.getBaseImageUrl()).toBe('edited-1-url');
    expect(sessionManager.hasSuccessfulEdits()).toBe(true);
    expect(sessionManager.canUndo()).toBe(true);
    expect(sessionManager.getUndoCount()).toBe(1);

    // Requirement 6.2: Second edit - system should use previous edit as base
    const edit2 = sessionManager.addEdit({
      prompt: 'Add vintage filter',
      mode: 'creative',
      originalImageUrl: 'edited-1-url', // Uses previous edit as base
      editedImageUrl: 'edited-2-url',
      success: true,
      processingTime: 1200
    });

    expect(edit2).toBeDefined();
    expect(sessionManager.getBaseImageUrl()).toBe('edited-2-url');
    expect(sessionManager.getUndoCount()).toBe(2);

    // Requirement 6.2: Third edit - continue iterative process
    const edit3 = sessionManager.addEdit({
      prompt: 'Adjust brightness',
      mode: 'precision',
      originalImageUrl: 'edited-2-url', // Uses latest edit as base
      editedImageUrl: 'edited-3-url',
      success: true,
      processingTime: 800
    });

    expect(edit3).toBeDefined();
    expect(sessionManager.getBaseImageUrl()).toBe('edited-3-url');
    expect(sessionManager.getUndoCount()).toBe(3);

    // Verify session statistics
    const stats = sessionManager.getSessionStats();
    expect(stats.totalEdits).toBe(3);
    expect(stats.successfulEdits).toBe(3);
    expect(stats.failedEdits).toBe(0);
    expect(stats.totalProcessingTime).toBe(3000);

    // Test undo functionality - should revert to previous edit
    const undoneEdit = sessionManager.undoLastEdit();
    expect(undoneEdit?.prompt).toBe('Adjust brightness');
    expect(sessionManager.getBaseImageUrl()).toBe('edited-2-url');
    expect(sessionManager.getUndoCount()).toBe(2);

    // Undo again - should revert to first edit
    sessionManager.undoLastEdit();
    expect(sessionManager.getBaseImageUrl()).toBe('edited-1-url');
    expect(sessionManager.getUndoCount()).toBe(1);

    // Undo final edit - should revert to original
    sessionManager.undoLastEdit();
    expect(sessionManager.getBaseImageUrl()).toBe('original-image-url');
    expect(sessionManager.canUndo()).toBe(false);
    expect(sessionManager.hasSuccessfulEdits()).toBe(false);

    // Requirement 6.3: End session functionality
    const endedSession = sessionManager.endSession();
    expect(endedSession).toBeDefined();
    expect(sessionManager.getCurrentSession()).toBeNull();
    
    // Verify session was saved to history
    const history = sessionManager.getSessionHistory();
    expect(history).toHaveLength(1);
    expect(history[0].editHistory).toHaveLength(0); // All edits were undone
  });

  it('should handle failed edits in iterative workflow without breaking chain', () => {
    sessionManager.startSession('precision', 'original-image-url');
    
    // Successful edit
    sessionManager.addEdit({
      prompt: 'Remove background',
      mode: 'precision',
      originalImageUrl: 'original-image-url',
      editedImageUrl: 'edited-1-url',
      success: true
    });

    expect(sessionManager.getBaseImageUrl()).toBe('edited-1-url');

    // Failed edit - should not change base image
    sessionManager.addEdit({
      prompt: 'Invalid operation',
      mode: 'precision',
      originalImageUrl: 'edited-1-url',
      success: false,
      error: 'Processing failed'
    });

    // Base image should still be the last successful edit
    expect(sessionManager.getBaseImageUrl()).toBe('edited-1-url');
    expect(sessionManager.hasSuccessfulEdits()).toBe(true);

    // Next successful edit should use the last successful edit as base
    sessionManager.addEdit({
      prompt: 'Adjust colors',
      mode: 'precision',
      originalImageUrl: 'edited-1-url',
      editedImageUrl: 'edited-2-url',
      success: true
    });

    expect(sessionManager.getBaseImageUrl()).toBe('edited-2-url');

    const stats = sessionManager.getSessionStats();
    expect(stats.totalEdits).toBe(3);
    expect(stats.successfulEdits).toBe(2);
    expect(stats.failedEdits).toBe(1);
  });

  it('should support mode switching during iterative editing', () => {
    const session = sessionManager.startSession('creative', 'original-image-url');
    
    // Creative mode edit
    sessionManager.addEdit({
      prompt: 'Make it artistic',
      mode: 'creative',
      originalImageUrl: 'original-image-url',
      editedImageUrl: 'edited-1-url',
      success: true
    });

    // Switch to precision mode for next edit
    sessionManager.addEdit({
      prompt: 'Remove specific object',
      mode: 'precision',
      originalImageUrl: 'edited-1-url',
      editedImageUrl: 'edited-2-url',
      success: true
    });

    // Switch back to creative mode
    sessionManager.addEdit({
      prompt: 'Add dramatic lighting',
      mode: 'creative',
      originalImageUrl: 'edited-2-url',
      editedImageUrl: 'edited-3-url',
      success: true
    });

    expect(session.editHistory).toHaveLength(3);
    expect(session.editHistory[0].mode).toBe('creative');
    expect(session.editHistory[1].mode).toBe('precision');
    expect(session.editHistory[2].mode).toBe('creative');
    expect(sessionManager.getBaseImageUrl()).toBe('edited-3-url');
  });

  it('should maintain session integrity across multiple operations', () => {
    // Start session
    const session = sessionManager.startSession('creative', 'original-image-url');
    const sessionId = session.id;

    // Add multiple edits
    for (let i = 1; i <= 5; i++) {
      sessionManager.addEdit({
        prompt: `Edit ${i}`,
        mode: 'creative',
        originalImageUrl: i === 1 ? 'original-image-url' : `edited-${i-1}-url`,
        editedImageUrl: `edited-${i}-url`,
        success: true,
        processingTime: 1000
      });
    }

    // Verify session integrity
    const currentSession = sessionManager.getCurrentSession();
    expect(currentSession?.id).toBe(sessionId);
    expect(currentSession?.editHistory).toHaveLength(5);
    expect(sessionManager.getBaseImageUrl()).toBe('edited-5-url');

    // Undo some edits
    sessionManager.undoLastEdit();
    sessionManager.undoLastEdit();
    
    expect(sessionManager.getBaseImageUrl()).toBe('edited-3-url');
    expect(sessionManager.getUndoCount()).toBe(3);

    // Add new edit after undo
    sessionManager.addEdit({
      prompt: 'New edit after undo',
      mode: 'precision',
      originalImageUrl: 'edited-3-url',
      editedImageUrl: 'edited-new-url',
      success: true
    });

    expect(sessionManager.getBaseImageUrl()).toBe('edited-new-url');
    expect(sessionManager.getUndoCount()).toBe(4);
  });

  it('should export and import session data correctly', () => {
    // Create session with edits
    sessionManager.startSession('creative', 'original-image-url');
    
    sessionManager.addEdit({
      prompt: 'Test edit',
      mode: 'creative',
      originalImageUrl: 'original-image-url',
      editedImageUrl: 'edited-url',
      success: true
    });

    // Export session data
    const exportedData = sessionManager.exportSessionData();
    expect(exportedData.currentSession).toBeDefined();
    expect(exportedData.currentSession?.editHistory).toHaveLength(1);

    // Reset and import
    sessionManager.reset();
    expect(sessionManager.getCurrentSession()).toBeNull();

    sessionManager.importSessionData(exportedData);
    
    // Verify imported data
    const importedSession = sessionManager.getCurrentSession();
    expect(importedSession).toBeDefined();
    expect(importedSession?.editHistory).toHaveLength(1);
    expect(sessionManager.getBaseImageUrl()).toBe('edited-url');
  });
});