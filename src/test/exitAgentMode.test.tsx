import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AgentSessionManager } from '@/lib/agentSessionManager';

describe('Exit Agent Mode Functionality', () => {
  let sessionManager: AgentSessionManager;

  beforeEach(() => {
    sessionManager = AgentSessionManager.getInstance();
    sessionManager.reset();
  });

  it('should properly end session when exiting agent mode', () => {
    // Start a session with some edits
    const session = sessionManager.startSession('creative', 'original-image-url');
    
    sessionManager.addEdit({
      prompt: 'Make it dramatic',
      mode: 'creative',
      originalImageUrl: 'original-image-url',
      editedImageUrl: 'edited-url',
      success: true,
      processingTime: 1000
    });

    expect(sessionManager.getCurrentSession()).toBeDefined();
    expect(sessionManager.hasSuccessfulEdits()).toBe(true);

    // End session (simulating exit agent mode)
    const endedSession = sessionManager.endSession();
    
    // Verify session was properly ended
    expect(endedSession).toBeDefined();
    expect(endedSession.editHistory).toHaveLength(1);
    expect(sessionManager.getCurrentSession()).toBeNull();
    
    // Verify session was saved to history
    const history = sessionManager.getSessionHistory();
    expect(history).toHaveLength(1);
    expect(history[0].id).toBe(session.id);
  });

  it('should reset all session state when exiting agent mode', () => {
    // Start session and add multiple edits
    sessionManager.startSession('precision', 'original-image-url');
    
    for (let i = 1; i <= 3; i++) {
      sessionManager.addEdit({
        prompt: `Edit ${i}`,
        mode: 'precision',
        originalImageUrl: i === 1 ? 'original-image-url' : `edited-${i-1}-url`,
        editedImageUrl: `edited-${i}-url`,
        success: true
      });
    }

    // Verify session has data
    expect(sessionManager.getUndoCount()).toBe(3);
    expect(sessionManager.hasSuccessfulEdits()).toBe(true);
    expect(sessionManager.canUndo()).toBe(true);

    // End session
    sessionManager.endSession();

    // Verify all session state is reset
    expect(sessionManager.getCurrentSession()).toBeNull();
    expect(sessionManager.getUndoCount()).toBe(0);
    expect(sessionManager.hasSuccessfulEdits()).toBe(false);
    expect(sessionManager.canUndo()).toBe(false);
    expect(sessionManager.getBaseImageUrl()).toBeNull();
  });

  it('should handle exit agent mode with no active session gracefully', () => {
    // Try to end session when none exists
    const endedSession = sessionManager.endSession();
    
    expect(endedSession).toBeNull();
    expect(sessionManager.getCurrentSession()).toBeNull();
    expect(sessionManager.getSessionHistory()).toHaveLength(0);
  });

  it('should preserve session statistics when ending session', () => {
    // Start session and add edits with different outcomes
    sessionManager.startSession('creative', 'original-image-url');
    
    // Successful edit
    sessionManager.addEdit({
      prompt: 'Successful edit',
      mode: 'creative',
      originalImageUrl: 'original-image-url',
      editedImageUrl: 'edited-url',
      success: true,
      processingTime: 1000
    });

    // Failed edit
    sessionManager.addEdit({
      prompt: 'Failed edit',
      mode: 'creative',
      originalImageUrl: 'edited-url',
      success: false,
      error: 'Processing failed'
    });

    const statsBeforeEnd = sessionManager.getSessionStats();
    
    // End session
    const endedSession = sessionManager.endSession();
    
    // Verify statistics are preserved in ended session
    expect(endedSession?.editHistory).toHaveLength(2);
    expect(endedSession?.editHistory.filter(e => e.success)).toHaveLength(1);
    expect(endedSession?.editHistory.filter(e => !e.success)).toHaveLength(1);
    
    // Verify session is in history with correct data
    const history = sessionManager.getSessionHistory();
    expect(history).toHaveLength(1);
    expect(history[0].editHistory).toHaveLength(2);
  });
});