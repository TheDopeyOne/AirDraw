
import { GestureType, HandData } from '../types';

declare global {
  interface Window {
    Hands: any;
    Camera: any;
  }
}

export class HandTracker {
  private hands: any;
  private camera: any;
  private videoElement: HTMLVideoElement;
  private onResultsCallback: (data: HandData) => void;
  private isActive: boolean = false;
  
  private lastGesture: GestureType = GestureType.HOVER;
  private gestureFrameCount = 0;
  
  // State for Hysteresis (Sticky Logic)
  private isDrawingState = false;
  
  // Velocity Tracking
  private lastX: number = 0;
  private lastY: number = 0;
  
  private GESTURE_CONFIDENCE_FRAMES = 2; 

  constructor(videoElement: HTMLVideoElement, onResults: (data: HandData) => void) {
    this.videoElement = videoElement;
    this.onResultsCallback = onResults;
  }

  async initialize() {
    this.isActive = true;

    if (!window.Hands) {
      console.error('MediaPipe Hands not loaded');
      throw new Error('MediaPipe Hands library not found');
    }

    this.hands = new window.Hands({
      locateFile: (file: string) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1646424915/${file}`;
      },
    });

    this.hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1, 
      minDetectionConfidence: 0.75, 
      minTrackingConfidence: 0.75,
    });

    this.hands.onResults(this.handleResults.bind(this));

    this.camera = new window.Camera(this.videoElement, {
      onFrame: async () => {
        // Critical Fix: Check isActive before sending to prevent using deleted WASM object
        if (this.isActive && this.hands) {
            try {
                await this.hands.send({ image: this.videoElement });
            } catch (error) {
                // If we are stopping, ignore the error
                if (this.isActive) {
                    console.error("MediaPipe send error:", error);
                }
            }
        }
      },
      width: 640,
      height: 480,
    });

    try {
        await this.camera.start();
    } catch (e) {
        console.error("Failed to start camera:", e);
        throw e;
    }
  }

  private handleResults(results: any) {
    // Safety check
    if (!this.isActive) return;

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      const lm = results.multiHandLandmarks[0];
      
      // Landmark Indices
      // 0: Wrist
      // 4: ThumbTip
      // 8: IndexTip, 6: IndexPIP, 5: IndexMCP
      // 12: MiddleTip, 10: MiddlePIP, 9: MiddleMCP
      // 16: RingTip, 14: RingPIP
      // 20: PinkyTip, 18: PinkyPIP

      const wrist = lm[0];
      const thumbTip = lm[4];
      const indexTip = lm[8]; const indexPIP = lm[6]; const indexMCP = lm[5];
      const middleTip = lm[12]; const middlePIP = lm[10]; const middleMCP = lm[9];
      const ringTip = lm[16]; const ringPIP = lm[14];
      const pinkyTip = lm[20]; const pinkyPIP = lm[18];

      // Helper: Euclidean Distance
      const dist = (p1: any, p2: any) => Math.hypot(p1.x - p2.x, p1.y - p2.y);

      // --- 1. DYNAMIC HAND SIZING ---
      // Wrist to Middle MCP (Knuckle) is a very stable metric for "Palm Size"
      const palmSize = dist(wrist, middleMCP); 

      // --- 2. GESTURE RECOGNITION LOGIC ---

      // Pinch Calculation (needed for both Draw and avoiding false-positive Fist)
      const distThumbIndex = dist(thumbTip, indexTip);
      const distThumbMiddle = dist(thumbTip, middleTip);
      const pinchGap = Math.min(distThumbIndex, distThumbMiddle);

      // "Away from Palm" Check
      const pinchDistanceToWrist = dist(wrist, thumbTip);
      const isPinchExtended = pinchDistanceToWrist > palmSize * 0.7; 

      // A. Fist Detection (ERASE)
      // Check if fingers are curled towards wrist.
      // Tip must be significantly closer to wrist than PIP/MCP.
      // UPDATE: Made threshold stricter (0.95 -> 0.85) to avoid detecting a "claw" or 3-finger pinch as a fist.
      const isCurled = (tip: any, pip: any) => dist(wrist, tip) < dist(wrist, pip) * 0.85;
      
      const indexCurled = isCurled(indexTip, indexPIP);
      const middleCurled = isCurled(middleTip, middlePIP);
      const ringCurled = isCurled(ringTip, ringPIP);
      const pinkyCurled = isCurled(pinkyTip, pinkyPIP);

      // UPDATE: A Fist must NOT look like a Pinch. If tips are touching thumb, it's not an eraser fist.
      const isFist = indexCurled && middleCurled && ringCurled && pinkyCurled && (pinchGap > palmSize * 0.3);

      // B. Pinch Detection (DRAW)
      // Thresholds relative to Palm Size
      const START_DRAW_THRESHOLD = palmSize * 0.22; 
      const STOP_DRAW_THRESHOLD = palmSize * 0.45; 

      let detectedGesture: GestureType = GestureType.HOVER;

      // PRIORITY ADJUSTED: 
      // If we are definitely pinching (DRAW), we prioritize that over ERASE to fix the 3-finger issue.
      // However, to be safe, we check drawing logic first if extended.

      let isDrawing = false;
      if (this.isDrawingState) {
          // Maintaining Draw
          if (pinchGap < STOP_DRAW_THRESHOLD && isPinchExtended) {
              isDrawing = true;
          }
      } else {
          // Starting Draw
          if (pinchGap < START_DRAW_THRESHOLD && isPinchExtended) {
              isDrawing = true;
          }
      }

      if (isDrawing) {
          this.isDrawingState = true;
          detectedGesture = GestureType.DRAW;
      } else if (isFist) {
          this.isDrawingState = false;
          detectedGesture = GestureType.ERASE;
      } else {
          this.isDrawingState = false;
          detectedGesture = GestureType.HOVER;
      }

      // --- 3. STABILITY FILTER (DEBOUNCE) ---
      let finalGesture: GestureType = detectedGesture;
      
      if (detectedGesture !== this.lastGesture) {
          this.gestureFrameCount++;
          if (this.gestureFrameCount <= this.GESTURE_CONFIDENCE_FRAMES) {
              finalGesture = this.lastGesture; 
          } else {
              this.lastGesture = detectedGesture;
              this.gestureFrameCount = 0;
          }
      } else {
          this.gestureFrameCount = 0;
      }

      // --- 4. CURSOR POSITIONING & SMOOTHING ---
      // Cursor is the centroid of the pinch
      let cursorX = (indexTip.x + thumbTip.x) / 2;
      let cursorY = (indexTip.y + thumbTip.y) / 2;
      
      // If 3-finger pinch (middle closer), shift centroid
      if (distThumbMiddle < distThumbIndex) {
          cursorX = (middleTip.x + thumbTip.x) / 2;
          cursorY = (middleTip.y + thumbTip.y) / 2;
      }

      // Mapping 
      const sensitivity = 1.6; 
      const offsetX = 0.5;
      const offsetY = 0.5;

      const mappedX = (cursorX - offsetX) * sensitivity + offsetX;
      const mappedY = (cursorY - offsetY) * sensitivity + offsetY;

      // Clamp
      const finalX = Math.max(0, Math.min(1, mappedX));
      const finalY = Math.max(0, Math.min(1, mappedY));

      // Velocity Calc
      const velocityX = finalX - this.lastX;
      const velocityY = finalY - this.lastY;
      
      this.lastX = finalX;
      this.lastY = finalY;

      this.onResultsCallback({
        x: 1 - finalX, // Mirroring
        y: finalY,
        gesture: finalGesture,
        confidence: 1,
        velocity: { x: -velocityX, y: velocityY }
      });

    } else {
      this.onResultsCallback({
        x: 0, y: 0, gesture: GestureType.IDLE, confidence: 0, velocity: {x:0, y:0}
      });
    }
  }

  stop() {
    this.isActive = false; // Stop processing immediately

    // Stop camera loop first
    if (this.camera) {
        try {
            if (typeof this.camera.stop === 'function') {
                this.camera.stop();
            }
        } catch(e) {
            // Ignore camera stop errors
        }
    }
    
    // Stop tracks
    try {
        if (this.videoElement && this.videoElement.srcObject) {
            const tracks = (this.videoElement.srcObject as MediaStream).getTracks();
            tracks.forEach(track => track.stop());
        }
    } catch(e) {}

    // Close hands graph
    if (this.hands) {
        try {
            this.hands.close();
        } catch(e) {
             console.warn("Error closing MediaPipe Hands:", e);
        }
        this.hands = null;
    }
  }
}
