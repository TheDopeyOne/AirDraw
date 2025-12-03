
import React, { useEffect, useRef, useState } from 'react';
import { HandTracker } from '../hand/HandTracker';
import { useAppStore } from '../store';
import { HandData, GestureType } from '../types';
import { Smoother } from '../utils/math';
import { AlertCircle } from 'lucide-react';

interface CameraFeedProps {
  onHandUpdate: (data: HandData) => void;
  isActive: boolean;
}

const CameraFeed: React.FC<CameraFeedProps> = ({ onHandUpdate, isActive }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const setCameraReady = useAppStore((state) => state.setCameraReady);
  
  // Initialize with a default alpha
  const smoother = useRef(new Smoother(0.2)); 
  const [error, setError] = useState<string | null>(null);

  const onHandUpdateRef = useRef(onHandUpdate);

  useEffect(() => {
    onHandUpdateRef.current = onHandUpdate;
  }, [onHandUpdate]);

  useEffect(() => {
    if (!videoRef.current || !isActive) return;

    let tracker: HandTracker | null = null;

    const startCamera = async () => {
      try {
        tracker = new HandTracker(videoRef.current!, (data) => {
          if (data.confidence > 0) {
            
            // --- ADAPTIVE SMOOTHING ---
            // If drawing, we want lower alpha (high smoothing) for clean lines.
            // If hovering or erasing, we want higher alpha (low smoothing) for snappy responsiveness.
            
            let targetAlpha = 0.5; // Default (Hover/Erase)
            
            if (data.gesture === GestureType.DRAW) {
                targetAlpha = 0.12; // Very Smooth for drawing
            } else {
                targetAlpha = 0.6; // Very Snappy for menu navigation/erasing
            }
            
            // Directly update alpha on the existing smoother instance (assuming public property access pattern in JS, or we recreate)
            // Since Smoother class in utils sets alpha in constructor, we can just assign it if we modify Utils, 
            // OR simply recreate the logic here since Smoother is a simple class.
            // Let's modify the alpha directly if possible or re-instantiate if needed, 
            // but re-instantiating loses history.
            // A quick hack is to access it via `(smoother.current as any).alpha = targetAlpha` if the class allows,
            // or just update how we use it.
            
            // Ideally, we add a setAlpha method to Smoother, but to keep changes localized:
            (smoother.current as any).alpha = targetAlpha;

            const smoothed = smoother.current.process(data.x, data.y);
            
            if (onHandUpdateRef.current) {
                onHandUpdateRef.current({
                    ...data,
                    x: smoothed.x,
                    y: smoothed.y
                });
            }
          } else {
            smoother.current.reset();
            if (onHandUpdateRef.current) {
                onHandUpdateRef.current(data);
            }
          }
        });

        await tracker.initialize();
        setCameraReady(true);
        setError(null);
      } catch (err: any) {
        console.error("Camera Feed Error:", err);
        setCameraReady(false);
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setError("Permission denied. Please allow camera access.");
        } else {
          setError("Failed to start camera. Please refresh.");
        }
      }
    };

    startCamera();

    return () => {
      if (tracker) tracker.stop();
    };
  }, [isActive, setCameraReady]);

  if (!isActive) {
      return (
          <div className="w-full h-full bg-black/80 rounded-2xl flex items-center justify-center border border-white/10">
              <span className="text-xs text-white/30 font-mono">OFFLINE</span>
          </div>
      )
  }

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden shadow-2xl border border-white/10 bg-black">
      {error ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-red-900/20 backdrop-blur-sm">
            <AlertCircle className="w-8 h-8 text-red-400 mb-2" />
            <p className="text-xs text-red-200">{error}</p>
        </div>
      ) : (
        <>
            <video
                ref={videoRef}
                className="w-full h-full object-cover transform -scale-x-100"
                playsInline
                muted
            />
        </>
      )}
    </div>
  );
};

export default CameraFeed;
