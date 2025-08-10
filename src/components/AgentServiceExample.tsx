import React, { useState } from 'react';
import { useAgentService } from '@/hooks/use-agent-service';
import { EditMode } from '@/types/agent';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Upload, Wand2 } from 'lucide-react';

/**
 * Example component demonstrating AgentService usage
 * This is for testing and demonstration purposes
 */
export const AgentServiceExample: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState<EditMode>('creative');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const {
    isProcessing,
    progress,
    error,
    response,
    processImage,
    clearState,
    canRetry,
    retry
  } = useAgentService();

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      clearState();
    }
  };

  const handleProcess = async () => {
    if (!selectedFile || !prompt.trim()) return;

    await processImage(selectedFile, prompt, mode);
  };

  const handleRetry = async () => {
    if (!selectedFile || !prompt.trim()) return;
    await retry(selectedFile, prompt, mode);
  };

  const handleClear = () => {
    setSelectedFile(null);
    setPrompt('');
    setPreviewUrl(null);
    clearState();
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wand2 className="w-5 h-5" />
            Agent Service Demo
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* File Upload */}
          <div>
            <label className="block text-sm font-medium mb-2">
              Select Image
            </label>
            <div className="flex items-center gap-4">
              <Input
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="flex-1"
              />
              {selectedFile && (
                <span className="text-sm text-gray-600">
                  {selectedFile.name} ({Math.round(selectedFile.size / 1024)}KB)
                </span>
              )}
            </div>
          </div>

          {/* Image Preview */}
          {previewUrl && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h3 className="text-sm font-medium mb-2">Original</h3>
                <img
                  src={previewUrl}
                  alt="Original"
                  className="w-full h-48 object-cover rounded-lg border"
                />
              </div>
              {response?.editedImageUrl && (
                <div>
                  <h3 className="text-sm font-medium mb-2">Edited</h3>
                  <img
                    src={response.editedImageUrl}
                    alt="Edited"
                    className="w-full h-48 object-cover rounded-lg border"
                  />
                </div>
              )}
            </div>
          )}

          {/* Mode Selection */}
          <div>
            <label className="block text-sm font-medium mb-2">
              Edit Mode
            </label>
            <div className="flex gap-2">
              <Button
                variant={mode === 'creative' ? 'default' : 'outline'}
                onClick={() => setMode('creative')}
                size="sm"
              >
                Creative
              </Button>
              <Button
                variant={mode === 'precision' ? 'default' : 'outline'}
                onClick={() => setMode('precision')}
                size="sm"
              >
                Precision
              </Button>
            </div>
          </div>

          {/* Prompt Input */}
          <div>
            <label className="block text-sm font-medium mb-2">
              Editing Prompt
            </label>
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe how you want to edit the image..."
              rows={3}
              disabled={isProcessing}
            />
          </div>

          {/* Processing Status */}
          {isProcessing && (
            <Alert>
              <Loader2 className="w-4 h-4 animate-spin" />
              <AlertDescription>
                {progress || 'Processing...'}
              </AlertDescription>
            </Alert>
          )}

          {/* Error Display */}
          {error && (
            <Alert variant="destructive">
              <AlertDescription>
                {error.userMessage}
                {canRetry && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleRetry}
                    className="ml-2"
                    disabled={isProcessing}
                  >
                    Retry
                  </Button>
                )}
              </AlertDescription>
            </Alert>
          )}

          {/* Success Response */}
          {response && response.success && (
            <Alert>
              <AlertDescription>
                Image processed successfully!
                {response.processingDetails && (
                  <ul className="mt-2 text-sm">
                    {response.processingDetails.map((detail, index) => (
                      <li key={index} className="flex items-center gap-2">
                        <span className="text-green-500">✓</span>
                        {detail}
                      </li>
                    ))}
                  </ul>
                )}
              </AlertDescription>
            </Alert>
          )}

          {/* Action Buttons */}
          <div className="flex gap-2">
            <Button
              onClick={handleProcess}
              disabled={!selectedFile || !prompt.trim() || isProcessing}
              className="flex items-center gap-2"
            >
              {isProcessing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              Process Image
            </Button>
            <Button
              variant="outline"
              onClick={handleClear}
              disabled={isProcessing}
            >
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};