import { describe, it, expect, beforeEach } from 'vitest';
import { AgentSessionManager } from '@/lib/agentSessionManager';
import { EditMode } from '@/types/agent';

describe('AgentSessionManager', () => {
  let sessionManager: AgentSessionManager;

  beforeEach(() => {
    sessionManager = AgentSessionManager.getInstance();
    sessionManager.reset(); // Reset state for each test
  });

  it('should create a new session', () => {
    const session = sessionManager.startSession('creative', 'test-image-url');
    
    expect(session).toBeDefined();
    expect(session.mode).toBe('creative');
    expect(session.originalImageUrl).toBe('test-image-url');
    expect(session.editHistory).toEqual([]);
  });

  it('should get current session', () => {
    const session = sessionManager.startSession('precision', 'test-image-url');
    const currentSession = sessionManager.getCurrentSession();
    
    expect(currentSession).toEqual(session);
  });

  it('should add edits to current session', () => {
    sessionManager.startSession('creative', 'original-url');
    
    const edit = sessionManager.addEdit({
      prompt: 'Make it dramatic',
      mode: 'creative',
      originalImageUrl: 'original-url',
      editedImageUrl: 'edited-url',
      success: true
    });

    expect(edit).toBeDefined();
    expect(edit?.prompt).toBe('Make it dramatic');
    expect(edit?.success).toBe(true);
    
    const history = sessionManager.getEditHistory();
    expect(history).toHaveLength(1);
    expect(history[0]).toEqual(edit);
  });

  it('should get latest successful edit', () => {
    sessionManager.startSession('creative', 'original-url');
    
    // Add a failed edit
    sessionManager.addEdit({
      prompt: 'Failed edit',
      mode: 'creative',
      originalImageUrl: 'original-url',
      success: false,
      error: 'Processing failed'
    });

    // Add a successful edit
    const successfulEdit = sessionManager.addEdit({
      prompt: 'Successful edit',
      mode: 'creative',
      originalImageUrl: 'original-url',
      editedImageUrl: 'edited-url',
      success: true
    });

    const latestEdit = sessionManager.getLatestSuccessfulEdit();
    expect(latestEdit).toEqual(successfulEdit);
  });

  it('should get base image URL for next edit', () => {
    sessionManager.startSession('creative', 'original-url');
    
    // Initially should return original URL
    expect(sessionManager.getBaseImageUrl()).toBe('original-url');
    
    // After successful edit, should return edited URL
    sessionManager.addEdit({
      prompt: 'Edit 1',
      mode: 'creative',
      originalImageUrl: 'original-url',
      editedImageUrl: 'edited-url-1',
      success: true
    });
    
    expect(sessionManager.getBaseImageUrl()).toBe('edited-url-1');
    
    // After another successful edit, should return latest edited URL
    sessionManager.addEdit({
      prompt: 'Edit 2',
      mode: 'creative',
      originalImageUrl: 'edited-url-1',
      editedImageUrl: 'edited-url-2',
      success: true
    });
    
    expect(sessionManager.getBaseImageUrl()).toBe('edited-url-2');
  });

  it('should support undo functionality', () => {
    sessionManager.startSession('creative', 'original-url');
    
    const edit1 = sessionManager.addEdit({
      prompt: 'Edit 1',
      mode: 'creative',
      originalImageUrl: 'original-url',
      editedImageUrl: 'edited-url-1',
      success: true
    });

    const edit2 = sessionManager.addEdit({
      prompt: 'Edit 2',
      mode: 'creative',
      originalImageUrl: 'edited-url-1',
      editedImageUrl: 'edited-url-2',
      success: true
    });

    expect(sessionManager.canUndo()).toBe(true);
    expect(sessionManager.getEditHistory()).toHaveLength(2);
    
    // Undo last edit
    const undoneEdit = sessionManager.undoLastEdit();
    expect(undoneEdit).toEqual(edit2);
    expect(sessionManager.getEditHistory()).toHaveLength(1);
    expect(sessionManager.getBaseImageUrl()).toBe('edited-url-1');
    
    // Undo another edit
    const undoneEdit2 = sessionManager.undoLastEdit();
    expect(undoneEdit2).toEqual(edit1);
    expect(sessionManager.getEditHistory()).toHaveLength(0);
    expect(sessionManager.getBaseImageUrl()).toBe('original-url');
    
    // Should not be able to undo anymore
    expect(sessionManager.canUndo()).toBe(false);
  });

  it('should track session statistics', () => {
    sessionManager.startSession('creative', 'original-url');
    
    // Add successful edit
    sessionManager.addEdit({
      prompt: 'Success 1',
      mode: 'creative',
      originalImageUrl: 'original-url',
      editedImageUrl: 'edited-url-1',
      success: true,
      processingTime: 1000
    });

    // Add failed edit
    sessionManager.addEdit({
      prompt: 'Failed 1',
      mode: 'creative',
      originalImageUrl: 'edited-url-1',
      success: false,
      error: 'Processing failed',
      processingTime: 500
    });

    // Add another successful edit
    sessionManager.addEdit({
      prompt: 'Success 2',
      mode: 'creative',
      originalImageUrl: 'edited-url-1',
      editedImageUrl: 'edited-url-2',
      success: true,
      processingTime: 1500
    });

    const stats = sessionManager.getSessionStats();
    expect(stats.totalEdits).toBe(3);
    expect(stats.successfulEdits).toBe(2);
    expect(stats.failedEdits).toBe(1);
    expect(stats.totalProcessingTime).toBe(3000);
    expect(stats.averageProcessingTime).toBe(1000);
  });

  it('should end session and save to history', () => {
    const session = sessionManager.startSession('creative', 'original-url');
    sessionManager.addEdit({
      prompt: 'Test edit',
      mode: 'creative',
      originalImageUrl: 'original-url',
      editedImageUrl: 'edited-url',
      success: true
    });

    const endedSession = sessionManager.endSession();
    expect(endedSession).toEqual(session);
    expect(sessionManager.getCurrentSession()).toBeNull();
    
    const history = sessionManager.getSessionHistory();
    expect(history).toHaveLength(1);
    expect(history[0]).toEqual(session);
  });

  it('should check if has successful edits', () => {
    sessionManager.startSession('creative', 'original-url');
    
    expect(sessionManager.hasSuccessfulEdits()).toBe(false);
    
    // Add failed edit
    sessionManager.addEdit({
      prompt: 'Failed edit',
      mode: 'creative',
      originalImageUrl: 'original-url',
      success: false
    });
    
    expect(sessionManager.hasSuccessfulEdits()).toBe(false);
    
    // Add successful edit
    sessionManager.addEdit({
      prompt: 'Successful edit',
      mode: 'creative',
      originalImageUrl: 'original-url',
      editedImageUrl: 'edited-url',
      success: true
    });
    
    expect(sessionManager.hasSuccessfulEdits()).toBe(true);
  });
});