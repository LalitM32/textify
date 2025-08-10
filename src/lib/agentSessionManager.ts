import { AgentSession, AgentEdit, EditMode } from '@/types/agent';

/**
 * Manages agent editing sessions with history tracking and state persistence
 */
export class AgentSessionManager {
  private static instance: AgentSessionManager;
  private currentSession: AgentSession | null = null;
  private sessionHistory: AgentSession[] = [];
  private maxHistorySize = 10;

  private constructor() {}

  /**
   * Get singleton instance
   */
  public static getInstance(): AgentSessionManager {
    if (!AgentSessionManager.instance) {
      AgentSessionManager.instance = new AgentSessionManager();
    }
    return AgentSessionManager.instance;
  }

  /**
   * Start a new agent session
   */
  public startSession(mode: EditMode, originalImageUrl?: string): AgentSession {
    // Save current session to history if it exists
    if (this.currentSession) {
      this.saveSessionToHistory(this.currentSession);
    }

    // Create new session
    this.currentSession = {
      id: this.generateSessionId(),
      startTime: new Date(),
      mode,
      originalImageUrl,
      editHistory: []
    };

    return this.currentSession;
  }

  /**
   * Get current active session
   */
  public getCurrentSession(): AgentSession | null {
    return this.currentSession;
  }

  /**
   * Add an edit to the current session
   */
  public addEdit(edit: Omit<AgentEdit, 'id' | 'timestamp'>): AgentEdit | null {
    if (!this.currentSession) {
      return null;
    }

    const newEdit: AgentEdit = {
      ...edit,
      id: this.generateEditId(),
      timestamp: new Date()
    };

    this.currentSession.editHistory.push(newEdit);
    return newEdit;
  }

  /**
   * Get the latest successful edit from current session
   */
  public getLatestSuccessfulEdit(): AgentEdit | null {
    if (!this.currentSession) {
      return null;
    }

    // Find the most recent successful edit
    for (let i = this.currentSession.editHistory.length - 1; i >= 0; i--) {
      const edit = this.currentSession.editHistory[i];
      if (edit.success && edit.editedImageUrl) {
        return edit;
      }
    }

    return null;
  }

  /**
   * Get the base image URL for the next edit (either latest edit or original)
   */
  public getBaseImageUrl(): string | null {
    const latestEdit = this.getLatestSuccessfulEdit();
    if (latestEdit && latestEdit.editedImageUrl) {
      return latestEdit.editedImageUrl;
    }

    return this.currentSession?.originalImageUrl || null;
  }

  /**
   * Undo the last edit (revert to previous state)
   */
  public undoLastEdit(): AgentEdit | null {
    if (!this.currentSession || this.currentSession.editHistory.length === 0) {
      return null;
    }

    // Remove the last edit
    const removedEdit = this.currentSession.editHistory.pop();
    return removedEdit || null;
  }

  /**
   * Get edit history for current session
   */
  public getEditHistory(): AgentEdit[] {
    return this.currentSession?.editHistory || [];
  }

  /**
   * Get the number of edits that can be undone
   */
  public getUndoCount(): number {
    return this.currentSession?.editHistory.length || 0;
  }

  /**
   * Check if there are any edits in the current session
   */
  public hasAnyEdits(): boolean {
    return this.getUndoCount() > 0;
  }

  /**
   * Get successful edits only
   */
  public getSuccessfulEdits(): AgentEdit[] {
    if (!this.currentSession) {
      return [];
    }

    return this.currentSession.editHistory.filter(edit => edit.success && edit.editedImageUrl);
  }

  /**
   * Check if there are any successful edits in the current session
   */
  public hasSuccessfulEdits(): boolean {
    return this.getSuccessfulEdits().length > 0;
  }

  /**
   * Check if undo is available
   */
  public canUndo(): boolean {
    return this.currentSession ? this.currentSession.editHistory.length > 0 : false;
  }

  /**
   * End current session and save to history
   */
  public endSession(): AgentSession | null {
    if (!this.currentSession) {
      return null;
    }

    const endedSession = { ...this.currentSession };
    this.saveSessionToHistory(endedSession);
    this.currentSession = null;
    
    return endedSession;
  }

  /**
   * Get session statistics
   */
  public getSessionStats(): {
    totalEdits: number;
    successfulEdits: number;
    failedEdits: number;
    totalProcessingTime: number;
    averageProcessingTime: number;
  } {
    if (!this.currentSession) {
      return {
        totalEdits: 0,
        successfulEdits: 0,
        failedEdits: 0,
        totalProcessingTime: 0,
        averageProcessingTime: 0
      };
    }

    const edits = this.currentSession.editHistory;
    const successfulEdits = edits.filter(edit => edit.success);
    const totalProcessingTime = edits.reduce((sum, edit) => sum + (edit.processingTime || 0), 0);

    return {
      totalEdits: edits.length,
      successfulEdits: successfulEdits.length,
      failedEdits: edits.length - successfulEdits.length,
      totalProcessingTime,
      averageProcessingTime: edits.length > 0 ? totalProcessingTime / edits.length : 0
    };
  }

  /**
   * Get session history
   */
  public getSessionHistory(): AgentSession[] {
    return [...this.sessionHistory];
  }

  /**
   * Clear session history
   */
  public clearHistory(): void {
    this.sessionHistory = [];
  }

  /**
   * Export session data for persistence
   */
  public exportSessionData(): {
    currentSession: AgentSession | null;
    sessionHistory: AgentSession[];
  } {
    return {
      currentSession: this.currentSession ? { ...this.currentSession } : null,
      sessionHistory: [...this.sessionHistory]
    };
  }

  /**
   * Import session data from persistence
   */
  public importSessionData(data: {
    currentSession: AgentSession | null;
    sessionHistory: AgentSession[];
  }): void {
    this.currentSession = data.currentSession;
    this.sessionHistory = data.sessionHistory || [];
  }

  /**
   * Save session to history with size limit
   */
  private saveSessionToHistory(session: AgentSession): void {
    this.sessionHistory.unshift(session);
    
    // Maintain history size limit
    if (this.sessionHistory.length > this.maxHistorySize) {
      this.sessionHistory = this.sessionHistory.slice(0, this.maxHistorySize);
    }
  }

  /**
   * Generate unique session ID
   */
  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substring(2)}`;
  }

  /**
   * Generate unique edit ID
   */
  private generateEditId(): string {
    return `edit_${Date.now()}_${Math.random().toString(36).substring(2)}`;
  }

  /**
   * Reset the session manager (for testing)
   */
  public reset(): void {
    this.currentSession = null;
    this.sessionHistory = [];
  }
}

/**
 * Default export for convenience
 */
export default AgentSessionManager.getInstance();