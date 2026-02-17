import React, { useState, useRef, useEffect } from 'react';
import './VideoAnnotator.css';
import axios from 'axios';

const VideoAnnotator = ({ video, apiBase }) => {
  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  
  const [frames, setFrames] = useState([]);
  const [currentFrameIndex, setCurrentFrameIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [framesExtracted, setFramesExtracted] = useState(false);
  
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [currentBox, setCurrentBox] = useState(null);
  const [annotations, setAnnotations] = useState({});

  const videoName = video.filename.replace(/\.[^/.]+$/, "");

  useEffect(() => {
    checkFrames();
  }, []);

  const checkFrames = async () => {
    try {
      const response = await axios.get(`${apiBase}/api/frames/${videoName}`);
      setFrames(response.data.frames);
      setFramesExtracted(true);
    } catch (err) {
      setFramesExtracted(false);
    }
  };

  const extractFrames = async () => {
    setExtracting(true);
    try {
      const response = await axios.post(`${apiBase}/api/extract-frames/${video.filename}?fps=5`);
      setFrames(response.data.frames);
      setFramesExtracted(true);
      alert(`Extracted ${response.data.frame_count} frames!`);
    } catch (err) {
      alert('Error extracting frames: ' + err.message);
      console.error(err);
    }
    setExtracting(false);
  };

  const getCurrentFrameUrl = () => {
    if (frames.length === 0) return null;
    return `${apiBase}/api/frame-image/${videoName}/${frames[currentFrameIndex]}`;
  };

  const drawAnnotations = () => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!canvas || !image) return;

    const ctx = canvas.getContext('2d');
    canvas.width = image.width;
    canvas.height = image.height;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const frameAnnotations = annotations[currentFrameIndex] || [];
    
    frameAnnotations.forEach((box, index) => {
      ctx.strokeStyle = '#667eea';
      ctx.lineWidth = 3;
      ctx.strokeRect(box.x, box.y, box.width, box.height);
      
      ctx.fillStyle = '#667eea';
      ctx.fillRect(box.x, box.y - 25, 60, 25);
      ctx.fillStyle = 'white';
      ctx.font = 'bold 14px Arial';
      ctx.fillText(`Box ${index + 1}`, box.x + 5, box.y - 7);
    });
    
    if (currentBox) {
      ctx.strokeStyle = '#48bb78';
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(currentBox.x, currentBox.y, currentBox.width, currentBox.height);
      ctx.setLineDash([]);
    }
  };

  useEffect(() => {
    drawAnnotations();
  }, [annotations, currentFrameIndex, currentBox]);

  const handleImageLoad = () => {
    drawAnnotations();
  };

  const handleMouseDown = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    setIsDrawing(true);
    setStartPos({ x, y });
    setCurrentBox({ x, y, width: 0, height: 0 });
  };

  const handleMouseMove = (e) => {
    if (!isDrawing) return;
    
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    setCurrentBox({
      x: startPos.x,
      y: startPos.y,
      width: x - startPos.x,
      height: y - startPos.y
    });
  };

  const handleMouseUp = () => {
    if (!isDrawing || !currentBox) return;
    
    if (Math.abs(currentBox.width) > 10 && Math.abs(currentBox.height) > 10) {
      const normalizedBox = {
        x: currentBox.width < 0 ? currentBox.x + currentBox.width : currentBox.x,
        y: currentBox.height < 0 ? currentBox.y + currentBox.height : currentBox.y,
        width: Math.abs(currentBox.width),
        height: Math.abs(currentBox.height),
      };
      
      const frameAnnotations = annotations[currentFrameIndex] || [];
      setAnnotations({
        ...annotations,
        [currentFrameIndex]: [...frameAnnotations, normalizedBox]
      });
    }
    
    setIsDrawing(false);
    setCurrentBox(null);
  };

  const goToNextFrame = () => {
    if (currentFrameIndex < frames.length - 1) {
      setCurrentFrameIndex(currentFrameIndex + 1);
    }
  };

  const goToPrevFrame = () => {
    if (currentFrameIndex > 0) {
      setCurrentFrameIndex(currentFrameIndex - 1);
    }
  };

  const goToFrame = (index) => {
    setCurrentFrameIndex(index);
  };

  const deleteLastBox = () => {
    const frameAnnotations = annotations[currentFrameIndex] || [];
    if (frameAnnotations.length === 0) return;
    
    setAnnotations({
      ...annotations,
      [currentFrameIndex]: frameAnnotations.slice(0, -1)
    });
  };

  const clearCurrentFrame = () => {
    const newAnnotations = { ...annotations };
    delete newAnnotations[currentFrameIndex];
    setAnnotations(newAnnotations);
  };

  const getTotalAnnotations = () => {
    return Object.values(annotations).reduce((sum, boxes) => sum + boxes.length, 0);
  };

  const getCurrentFrameAnnotations = () => {
    return annotations[currentFrameIndex] || [];
  };

  if (!framesExtracted) {
    return (
      <div className="video-annotator">
        <h2>🎬 {video.filename}</h2>
        <div className="extract-frames-panel">
          <div className="info-box">
            <h3>📹 Frame Extraction Required</h3>
            <p>To annotate this video, we first need to extract frames.</p>
            <p>This will create individual JPEG images from the video.</p>
            <ul>
              <li>Extracts 5 frames per second</li>
              <li>High quality JPEGs</li>
              <li>Takes 10-60 seconds depending on video length</li>
            </ul>
          </div>
          <button 
            className="extract-button"
            onClick={extractFrames}
            disabled={extracting}
          >
            {extracting ? '⏳ Extracting Frames...' : '🎬 Extract Frames'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="video-annotator">
      <h2>🎨 Frame-Based Annotation: {video.filename}</h2>
      
      <div className="annotation-stats">
        <span>Frame {currentFrameIndex + 1} of {frames.length}</span>
        <span>•</span>
        <span>{getCurrentFrameAnnotations().length} boxes on this frame</span>
        <span>•</span>
        <span>{getTotalAnnotations()} total annotations</span>
      </div>

      <div className="frame-viewer">
        <div className="canvas-container">
          <img
            ref={imageRef}
            src={getCurrentFrameUrl()}
            alt={`Frame ${currentFrameIndex + 1}`}
            onLoad={handleImageLoad}
            className="frame-image"
          />
          <canvas
            ref={canvasRef}
            className="annotation-canvas"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          />
        </div>
      </div>

      <div className="controls-panel">
        <div className="navigation-controls">
          <button onClick={goToPrevFrame} disabled={currentFrameIndex === 0}>
            ⏮ Previous
          </button>
          <span className="frame-counter">
            Frame {currentFrameIndex + 1} / {frames.length}
          </span>
          <button onClick={goToNextFrame} disabled={currentFrameIndex === frames.length - 1}>
            Next ⏭
          </button>
        </div>

        <div className="annotation-controls">
          <button onClick={deleteLastBox} disabled={getCurrentFrameAnnotations().length === 0}>
            🗑️ Delete Last
          </button>
          <button onClick={clearCurrentFrame} disabled={getCurrentFrameAnnotations().length === 0}>
            ❌ Clear Frame
          </button>
        </div>
      </div>

      <div className="frame-timeline">
        <h3>Frame Timeline</h3>
        <div className="thumbnail-strip">
          {frames.map((frame, index) => {
            const hasAnnotations = annotations[index] && annotations[index].length > 0;
            return (
              <div
                key={index}
                className={`thumbnail ${currentFrameIndex === index ? 'active' : ''} ${hasAnnotations ? 'annotated' : ''}`}
                onClick={() => goToFrame(index)}
                title={`Frame ${index + 1}${hasAnnotations ? ` (${annotations[index].length} boxes)` : ''}`}
              >
                <img src={`${apiBase}/api/frame-image/${videoName}/${frame}`} alt={`Frame ${index + 1}`} />
                {hasAnnotations && <div className="annotation-badge">{annotations[index].length}</div>}
              </div>
            );
          })}
        </div>
      </div>

      {getCurrentFrameAnnotations().length > 0 && (
        <div className="annotations-list">
          <h3>Annotations on Frame {currentFrameIndex + 1}</h3>
          <div className="box-list">
            {getCurrentFrameAnnotations().map((box, index) => (
              <div key={index} className="box-item">
                <span className="box-number">Box {index + 1}</span>
                <span className="box-coords">
                  x: {Math.round(box.x)}, y: {Math.round(box.y)}, 
                  w: {Math.round(box.width)}, h: {Math.round(box.height)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default VideoAnnotator;