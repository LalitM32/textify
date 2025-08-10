import React, { useState } from 'react';
import { Download, Check, X, ZoomIn, ZoomOut } from 'lucide-react';
import { toast } from 'sonner';

interface ImageComparisonProps {
  originalImageUrl: string;
  editedImageUrl: string;
  prompt: string;
  processingTime?: number;
  onKeepChanges: (editedImageUrl: string) => void;
  onDiscardChanges: () => void;
  onExportImage?: (imageUrl: string, filename: string) => void;
}

export const ImageComparison: React.FC<ImageComparisonProps> = ({
  originalImageUrl,
  editedImageUrl,
  prompt,
  processingTime,
  onKeepChanges,
  onDiscardChanges,
  onExportImage
}) => {
  const [zoom, setZoom] = useState(1);
  const [showOriginal, setShowOriginal] = useState(false);

  const handleKeepChanges = () => {
    onKeepChanges(editedImageUrl);
    toast.success('Changes applied to your image!', {
      description: 'The edited version is now your active image'
    });
  };

  const handleDiscardChanges = () => {
    onDiscardChanges();
    toast.info('Changes discarded', {
      description: 'Reverted to the original image'
    });
  };

  const handleExportImage = async (imageUrl: string, type: 'original' | 'edited') => {
    try {
      if (onExportImage) {
        const filename = `${type}-image-${Date.now()}.png`;
        onExportImage(imageUrl, filename);
      } else {
        // Fallback: trigger browser download
        const response = await fetch(imageUrl);
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${type}-image-${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      }
      
      toast.success(`${type === 'original' ? 'Original' : 'Edited'} image exported!`);
    } catch (error) {
      console.error('Export failed:', error);
      toast.error('Failed to export image', {
        description: 'Please try again or right-click to save manually'
      });
    }
  };

  const zoomIn = () => setZoom(prev => Math.min(prev + 0.25, 3));
  const zoomOut = () => setZoom(prev => Math.max(prev - 0.25, 0.5));
  const resetZoom = () => setZoom(1);

  return (
    <div className="space-y-4">
      {/* Header with prompt and processing time */}
      <div className="bg-[#242626] rounded-lg p-3 border border-[#2A2D2D]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1">
            <div className="text-xs text-[#B4BCD0] font-medium mb-1">Applied Edit</div>
            <p className="text-sm text-white">{prompt}</p>
          </div>
          {processingTime && (
            <div className="text-xs text-[#9CA3AF] whitespace-nowrap">
              {Math.round(processingTime / 1000)}s
            </div>
          )}
        </div>
      </div>

      {/* Image comparison controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowOriginal(!showOriginal)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
              showOriginal 
                ? 'bg-[#20B2AA] text-white' 
                : 'bg-[#2A2D2D] text-[#B4BCD0] hover:bg-[#444949]'
            }`}
          >
            {showOriginal ? 'Showing Original' : 'Show Original'}
          </button>
          <div className="text-xs text-[#9CA3AF]">
            Click to compare
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={zoomOut}
            disabled={zoom <= 0.5}
            className="p-1.5 text-[#B4BCD0] hover:text-white hover:bg-[#2A2D2D] rounded transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            title="Zoom out"
          >
            <ZoomOut size={14} />
          </button>
          <button
            onClick={resetZoom}
            className="px-2 py-1 text-xs text-[#B4BCD0] hover:text-white hover:bg-[#2A2D2D] rounded transition-all"
            title="Reset zoom"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            onClick={zoomIn}
            disabled={zoom >= 3}
            className="p-1.5 text-[#B4BCD0] hover:text-white hover:bg-[#2A2D2D] rounded transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            title="Zoom in"
          >
            <ZoomIn size={14} />
          </button>
        </div>
      </div>

      {/* Image display */}
      <div className="relative bg-[#1A1C1C] rounded-lg border border-[#2A2D2D] overflow-hidden">
        <div className="relative overflow-auto max-h-[400px]">
          <div 
            className="relative transition-all duration-300 ease-in-out"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center top' }}
          >
            <img 
              src={showOriginal ? originalImageUrl : editedImageUrl}
              alt={showOriginal ? "Original image" : "Edited image"}
              className="w-full h-auto block"
              onError={(e) => {
                console.error('Failed to load image');
                toast.error('Failed to load image');
              }}
            />
            
            {/* Overlay indicator */}
            <div className="absolute top-3 left-3">
              <div className={`px-2 py-1 rounded text-xs font-medium ${
                showOriginal 
                  ? 'bg-gray-900/80 text-gray-200' 
                  : 'bg-[#20B2AA]/80 text-white'
              }`}>
                {showOriginal ? 'Original' : 'Edited'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={handleKeepChanges}
          className="flex items-center justify-center gap-2 bg-[#20B2AA] hover:bg-[#1a9b94] text-white font-medium py-3 px-4 rounded-lg transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <Check size={16} />
          Keep Changes
        </button>
        <button
          onClick={handleDiscardChanges}
          className="flex items-center justify-center gap-2 bg-[#444949] hover:bg-[#555] text-white font-medium py-3 px-4 rounded-lg transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <X size={16} />
          Discard Changes
        </button>
      </div>

      {/* Export options */}
      <div className="flex items-center gap-2 pt-2 border-t border-[#2A2D2D]">
        <div className="text-xs text-[#B4BCD0] flex-1">Export options:</div>
        <button
          onClick={() => handleExportImage(originalImageUrl, 'original')}
          className="flex items-center gap-1 px-3 py-1.5 text-xs text-[#B4BCD0] hover:text-white hover:bg-[#2A2D2D] rounded transition-all"
        >
          <Download size={12} />
          Original
        </button>
        <button
          onClick={() => handleExportImage(editedImageUrl, 'edited')}
          className="flex items-center gap-1 px-3 py-1.5 text-xs text-[#20B2AA] hover:text-white hover:bg-[#20B2AA] rounded transition-all"
        >
          <Download size={12} />
          Edited
        </button>
      </div>
    </div>
  );
};